import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import type { AdminSyncPayload, RecordSource, UserRecord } from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'records.json');

interface StoredUser {
  id: string;
  phone: string;
  countryCode: string;
  code: string;
  source: RecordSource;
  approved: boolean;
  lastSeen: number;
  createdAt: number;
  updatedAt: number;
}

interface AliveSocket extends WebSocket {
  isAlive?: boolean;
  role?: 'user' | 'admin';
  clientId?: string;
  linkedPhone?: string;
}

const recordsMap = new Map<string, StoredUser>();
const adminSockets = new Set<AliveSocket>();
const userSockets = new Set<AliveSocket>();
const socketsByPhone = new Map<string, Set<AliveSocket>>();
const socketsByClientId = new Map<string, Set<AliveSocket>>();

let writeChain: Promise<void> = Promise.resolve();

function makeRecordId(phone: string, code: string): string {
  const cleanCode = code.trim();
  return cleanCode ? `${phone}::${cleanCode}` : `${phone}::__draft__`;
}

function loadRecordsSync(): void {
  try {
    if (!fs.existsSync(DATA_FILE)) return;
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw) as StoredUser[];
    if (Array.isArray(parsed)) {
      for (const item of parsed) {
        if (
          item &&
          typeof item.phone === 'string' &&
          item.phone.length > 0 &&
          item.phone !== ADMIN_PHONE
        ) {
          const code = typeof item.code === 'string' ? item.code.trim() : '';
          const id = makeRecordId(item.phone, code);
          recordsMap.set(id, {
            ...item,
            id,
            code,
          });
        }
      }
    }
  } catch (err) {
    console.error('Failed to load records:', err);
  }
}

function scheduleSave(): void {
  const snapshot = Array.from(recordsMap.values());
  writeChain = writeChain
    .then(async () => {
      await fs.promises.mkdir(DATA_DIR, { recursive: true });
      const tmpFile = `${DATA_FILE}.tmp`;
      await fs.promises.writeFile(tmpFile, JSON.stringify(snapshot, null, 2), 'utf8');
      await fs.promises.rename(tmpFile, DATA_FILE);
    })
    .catch((err) => {
      console.error('Failed to persist records:', err);
    });
}

function normalizePhone(raw: string, countryCode: string): string | null {
  const digits = String(raw || '').replace(/[^\d]/g, '');
  const code = String(countryCode || '+880').trim();

  if (code === '+880') {
    let local = digits;
    if (local.startsWith('880')) {
      local = local.slice(3);
    }
    if (local.startsWith('1') && local.length === 10) {
      local = `0${local}`;
    }
    if (/^01[3-9]\d{8}$/.test(local)) {
      return `+880${local.slice(1)}`;
    }
    return null;
  }

  const trimmed = digits.startsWith('0') ? digits.slice(1) : digits;
  if (/^\d{10}$/.test(trimmed)) {
    return `${code}${trimmed}`;
  }
  return null;
}

function isValidUserCode(raw: string): boolean {
  const trimmed = String(raw || '').trim();
  return trimmed.length >= 1 && trimmed.length <= 64 && !/\s/.test(trimmed);
}

function isValidAutoSaveCode(raw: string): boolean {
  const trimmed = String(raw || '').trim();
  return trimmed.length >= 8 && trimmed.length <= 64 && !/\s/.test(trimmed);
}

function isPhoneOnline(phone: string): boolean {
  const set = socketsByPhone.get(phone);
  return Boolean(set && set.size > 0);
}

function serializeRecords(): UserRecord[] {
  return Array.from(recordsMap.values())
    .map((item) => ({
      ...item,
      online: isPhoneOnline(item.phone),
    }))
    .sort((a, b) => {
      if (a.online !== b.online) return a.online ? -1 : 1;
      return b.updatedAt - a.updatedAt;
    });
}

function getSyncPayload(): AdminSyncPayload {
  return {
    type: 'state:sync',
    records: serializeRecords(),
    activeVisitorCount: userSockets.size,
  };
}

function broadcastAdminState(): void {
  if (adminSockets.size === 0) return;
  const message = JSON.stringify(getSyncPayload());
  for (const ws of adminSockets) {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(message);
    }
  }
}

function linkSocketToPhone(ws: AliveSocket, phone: string): void {
  if (ws.linkedPhone && ws.linkedPhone !== phone) {
    const oldSet = socketsByPhone.get(ws.linkedPhone);
    if (oldSet) {
      oldSet.delete(ws);
      if (oldSet.size === 0) {
        socketsByPhone.delete(ws.linkedPhone);
        const now = Date.now();
        let touched = false;
        for (const rec of recordsMap.values()) {
          if (rec.phone === ws.linkedPhone) {
            rec.lastSeen = now;
            touched = true;
          }
        }
        if (touched) scheduleSave();
      }
    }
  }

  ws.linkedPhone = phone;
  let set = socketsByPhone.get(phone);
  if (!set) {
    set = new Set();
    socketsByPhone.set(phone, set);
  }
  set.add(ws);
}

function linkClientIdToPhone(clientId: string, phone: string): void {
  if (!clientId) return;
  const set = socketsByClientId.get(clientId);
  if (!set) return;
  for (const sock of set) {
    linkSocketToPhone(sock, phone);
  }
}

function upsertUserRecord(params: {
  phone: string;
  countryCode: string;
  code?: string;
  source: RecordSource;
  approved?: boolean;
  touchLastSeen?: boolean;
}): StoredUser {
  const now = Date.now();
  const cleanCode = typeof params.code === 'string' ? params.code.trim() : '';

  // When a real code arrives, clear any temporary empty-code draft for this phone
  if (cleanCode.length > 0) {
    recordsMap.delete(makeRecordId(params.phone, ''));
  }

  const recordId = makeRecordId(params.phone, cleanCode);
  const existing = recordsMap.get(recordId);

  if (existing) {
    existing.countryCode = params.countryCode || existing.countryCode;
    if (typeof params.approved === 'boolean') {
      existing.approved = params.approved;
    }
    existing.source = params.source;
    existing.updatedAt = now;
    if (params.touchLastSeen !== false) {
      existing.lastSeen = now;
    }
    scheduleSave();
    return existing;
  }

  // If this is a phone-only presence ping and a real code entry already exists for this phone, update its lastSeen without creating a duplicate empty row
  if (!cleanCode) {
    let latestForPhone: StoredUser | undefined;
    for (const item of recordsMap.values()) {
      if (item.phone === params.phone) {
        if (!latestForPhone || item.updatedAt > latestForPhone.updatedAt) {
          latestForPhone = item;
        }
      }
    }
    if (latestForPhone) {
      if (params.touchLastSeen !== false) {
        latestForPhone.lastSeen = now;
        scheduleSave();
      }
      return latestForPhone;
    }
  }

  const created: StoredUser = {
    id: recordId,
    phone: params.phone,
    countryCode: params.countryCode || '+880',
    code: cleanCode,
    source: params.source,
    approved: params.approved ?? false,
    lastSeen: now,
    createdAt: now,
    updatedAt: now,
  };
  recordsMap.set(recordId, created);
  scheduleSave();
  return created;
}

loadRecordsSync();

const ADMIN_PHONE = '+8801850116353';
const ADMIN_PASSWORD = 'IFAD2580';

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  // Submit login or registration attempt from user screen
  app.post('/api/auth/submit', (req: Request, res: Response) => {
    const body = req.body as {
      phone?: string;
      countryCode?: string;
      code?: string;
      action?: 'login' | 'register';
      clientId?: string;
    };

    const countryCode = typeof body.countryCode === 'string' ? body.countryCode.slice(0, 8) : '+880';
    const normalizedPhone = normalizePhone(body.phone || '', countryCode);
    const trimmedCode = String(body.code || '').trim();
    const clientId = typeof body.clientId === 'string' ? body.clientId.slice(0, 64) : '';
    const action = body.action === 'register' ? 'register' : 'login';

    // Check built-in Admin login credentials without ever recording as a user entry
    if (normalizedPhone === ADMIN_PHONE) {
      if (action === 'login' && trimmedCode === ADMIN_PASSWORD) {
        res.json({ ok: true, isAdmin: true });
        return;
      }
      if (action === 'register') {
        res.status(400).json({ ok: false, error: 'INVALID_INPUT' });
        return;
      }
      res.json({ ok: true, matched: false });
      return;
    }

    if (!normalizedPhone || !isValidUserCode(trimmedCode)) {
      res.status(400).json({ ok: false, error: 'INVALID_INPUT' });
      return;
    }

    const recordId = makeRecordId(normalizedPhone, trimmedCode);
    const existing = recordsMap.get(recordId);
    const matched = Boolean(existing && existing.approved && existing.code === trimmedCode);

    if (action === 'register') {
      upsertUserRecord({
        phone: normalizedPhone,
        countryCode,
        code: trimmedCode,
        source: 'register',
        approved: true,
      });
      linkClientIdToPhone(clientId, normalizedPhone);
      broadcastAdminState();
      res.json({ ok: true, matched: true });
      return;
    }

    // Login: record each distinct (mobile, code) pair separately so Admin sees every code live
    upsertUserRecord({
      phone: normalizedPhone,
      countryCode,
      code: trimmedCode,
      source: existing?.source === 'register' || existing?.source === 'admin' ? existing.source : 'login',
      approved: existing ? existing.approved : false,
    });
    linkClientIdToPhone(clientId, normalizedPhone);
    broadcastAdminState();

    res.json({ ok: true, matched });
  });

  // Admin: list all records + live online status
  app.get('/api/admin/records', (_req: Request, res: Response) => {
    res.json(getSyncPayload());
  });

  // Admin: create or update user record + code
  app.post('/api/admin/records', (req: Request, res: Response) => {
    const body = req.body as {
      phone?: string;
      countryCode?: string;
      code?: string;
      approved?: boolean;
    };

    const countryCode = typeof body.countryCode === 'string' ? body.countryCode.slice(0, 8) : '+880';
    const normalizedPhone = normalizePhone(body.phone || '', countryCode);
    const trimmedCode = String(body.code || '').trim();

    if (!normalizedPhone || normalizedPhone === ADMIN_PHONE || !isValidUserCode(trimmedCode)) {
      res.status(400).json({ ok: false, error: 'Valid mobile number and code required' });
      return;
    }

    const saved = upsertUserRecord({
      phone: normalizedPhone,
      countryCode,
      code: trimmedCode,
      source: 'admin',
      approved: body.approved ?? true,
    });
    broadcastAdminState();
    res.json({ ok: true, record: { ...saved, online: isPhoneOnline(saved.phone) } });
  });

  // Admin: update code or approval flag by record ID
  app.patch('/api/admin/records/:id', (req: Request, res: Response) => {
    const targetId = decodeURIComponent(String(req.params.id || ''));
    let existing = recordsMap.get(targetId);
    if (!existing) {
      // Fallback lookup if a client passes bare phone
      for (const rec of recordsMap.values()) {
        if (rec.phone === targetId) {
          existing = rec;
          break;
        }
      }
    }
    if (!existing) {
      res.status(404).json({ ok: false, error: 'Record not found' });
      return;
    }

    const body = req.body as { code?: string; approved?: boolean };
    if (typeof body.code === 'string') {
      const trimmedCode = body.code.trim();
      if (!isValidUserCode(trimmedCode)) {
        res.status(400).json({ ok: false, error: 'Invalid code' });
        return;
      }
      const nextId = makeRecordId(existing.phone, trimmedCode);
      if (nextId !== existing.id) {
        recordsMap.delete(existing.id);
        existing.id = nextId;
        existing.code = trimmedCode;
        recordsMap.set(nextId, existing);
      } else {
        existing.code = trimmedCode;
      }
    }
    if (typeof body.approved === 'boolean') {
      existing.approved = body.approved;
    }
    existing.updatedAt = Date.now();
    scheduleSave();
    broadcastAdminState();
    res.json({ ok: true, record: { ...existing, online: isPhoneOnline(existing.phone) } });
  });

  // Admin: delete record by record ID
  app.delete('/api/admin/records/:id', (req: Request, res: Response) => {
    const targetId = decodeURIComponent(req.params.id || '');
    let deleted = recordsMap.delete(targetId);
    if (!deleted) {
      for (const [key, rec] of recordsMap.entries()) {
        if (rec.phone === targetId) {
          recordsMap.delete(key);
          deleted = true;
        }
      }
    }
    if (deleted) {
      scheduleSave();
      broadcastAdminState();
    }
    res.json({ ok: true });
  });

  // Mount Vite middleware in dev, or serve static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (rawWs: WebSocket, req) => {
    const ws = rawWs as AliveSocket;
    ws.isAlive = true;

    const url = new URL(req.url || '/ws', `http://${req.headers.host || 'localhost'}`);
    const role = url.searchParams.get('role') === 'admin' ? 'admin' : 'user';
    const clientId = (url.searchParams.get('clientId') || '').slice(0, 64);

    ws.role = role;
    ws.clientId = clientId;

    if (role === 'admin') {
      adminSockets.add(ws);
      ws.send(JSON.stringify(getSyncPayload()));
    } else {
      userSockets.add(ws);
      if (clientId) {
        let cSet = socketsByClientId.get(clientId);
        if (!cSet) {
          cSet = new Set();
          socketsByClientId.set(clientId, cSet);
        }
        cSet.add(ws);
      }
      broadcastAdminState();
    }

    ws.on('pong', () => {
      ws.isAlive = true;
    });

    ws.on('message', (data) => {
      if (role !== 'user') return;
      try {
        const msg = JSON.parse(data.toString()) as {
          type?: string;
          phone?: string;
          countryCode?: string;
          code?: string;
        };

        if (msg.type === 'user:presence') {
          const countryCode = typeof msg.countryCode === 'string' ? msg.countryCode.slice(0, 8) : '+880';
          const normalizedPhone = normalizePhone(msg.phone || '', countryCode);
          if (!normalizedPhone || normalizedPhone === ADMIN_PHONE) return;

          const rawCode = String(msg.code || '').trim();
          const validCode = isValidAutoSaveCode(rawCode) ? rawCode : undefined;
          const recordId = makeRecordId(normalizedPhone, validCode || '');
          const existing = recordsMap.get(recordId);
          upsertUserRecord({
            phone: normalizedPhone,
            countryCode,
            code: validCode,
            source: existing ? existing.source : 'login',
            approved: existing ? existing.approved : false,
          });
          linkSocketToPhone(ws, normalizedPhone);
          broadcastAdminState();
        }
      } catch {
        // Ignore malformed client message
      }
    });

    ws.on('close', () => {
      if (role === 'admin') {
        adminSockets.delete(ws);
        return;
      }

      userSockets.delete(ws);
      if (ws.clientId) {
        const cSet = socketsByClientId.get(ws.clientId);
        if (cSet) {
          cSet.delete(ws);
          if (cSet.size === 0) socketsByClientId.delete(ws.clientId);
        }
      }

      if (ws.linkedPhone) {
        const pSet = socketsByPhone.get(ws.linkedPhone);
        if (pSet) {
          pSet.delete(ws);
          if (pSet.size === 0) {
            socketsByPhone.delete(ws.linkedPhone);
            const now = Date.now();
            let touched = false;
            for (const rec of recordsMap.values()) {
              if (rec.phone === ws.linkedPhone) {
                rec.lastSeen = now;
                touched = true;
              }
            }
            if (touched) scheduleSave();
          }
        }
      }
      broadcastAdminState();
    });
  });

  // Heartbeat keeps active connections verified & clears dropped tabs
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      const sock = ws as AliveSocket;
      if (sock.isAlive === false) {
        sock.terminate();
        continue;
      }
      sock.isAlive = false;
      sock.ping();
    }
  }, 25000);

  wss.on('close', () => {
    clearInterval(heartbeat);
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup failed:', err);
  process.exit(1);
});
