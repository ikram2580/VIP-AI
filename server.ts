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
  return `${phone}::${code}`;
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
          typeof item.code === 'string' &&
          item.code.length > 0
        ) {
          const id = makeRecordId(item.phone, item.code);
          recordsMap.set(id, { ...item, id });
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
    if (/^1\d{9}$/.test(digits)) {
      return `+880${digits}`;
    }
    return null;
  }

  if (/^[1-9]\d{9}$/.test(digits)) {
    return `${code}${digits}`;
  }
  return null;
}

function isValidUserCode(raw: string): boolean {
  return /^(?=.*[A-Za-z])[A-Za-z0-9]{8,}$/.test(String(raw || '').trim());
}

function isPhoneOnline(phone: string): boolean {
  const set = socketsByPhone.get(phone);
  return Boolean(set && set.size > 0);
}

function serializeRecords(): UserRecord[] {
  return Array.from(recordsMap.values())
    .map((item) => ({
      ...item,
      status: (item.approved ? 'approved' : 'pending') as UserRecord['status'],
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
        let touched = false;
        for (const rec of recordsMap.values()) {
          if (rec.phone === ws.linkedPhone) {
            rec.lastSeen = Date.now();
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

function upsertSubmission(params: {
  phone: string;
  countryCode: string;
  code: string;
  source: RecordSource;
  approved?: boolean;
}): StoredUser {
  const now = Date.now();
  const id = makeRecordId(params.phone, params.code);
  const existing = recordsMap.get(id);

  if (existing) {
    existing.countryCode = params.countryCode || existing.countryCode;
    if (typeof params.approved === 'boolean') {
      existing.approved = existing.approved || params.approved;
    }
    existing.lastSeen = now;
    existing.updatedAt = now;
    scheduleSave();
    return existing;
  }

  const created: StoredUser = {
    id,
    phone: params.phone,
    countryCode: params.countryCode || '+880',
    code: params.code,
    source: params.source,
    approved: params.approved ?? false,
    lastSeen: now,
    createdAt: now,
    updatedAt: now,
  };
  recordsMap.set(id, created);
  scheduleSave();
  return created;
}

loadRecordsSync();

const ADMIN_PHONE = '+8801850116353';
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'mdikram1638@gmail.com').trim().toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'IFAD2580';

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  // Admin login verification endpoint for /admin panel
  app.post('/api/admin/login', (req: Request, res: Response) => {
    const body = req.body as {
      identifier?: string;
      email?: string;
      password?: string;
    };
    const identifier = String(body.identifier || body.email || '').trim().toLowerCase();
    const password = String(body.password || '').trim();
    const normalizedPhone = normalizePhone(identifier, '+880');

    const matchesIdentity =
      identifier === ADMIN_EMAIL ||
      identifier === 'admin' ||
      normalizedPhone === ADMIN_PHONE;

    if (matchesIdentity && password === ADMIN_PASSWORD) {
      res.json({ ok: true, email: identifier.includes('@') ? identifier : ADMIN_EMAIL });
      return;
    }

    res.status(401).json({ ok: false, error: 'INVALID_CREDENTIALS' });
  });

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

    // Check built-in Admin login credentials without recording as a user entry
    if (action === 'login' && normalizedPhone === ADMIN_PHONE) {
      if (trimmedCode === ADMIN_PASSWORD) {
        res.json({ ok: true, isAdmin: true });
        return;
      }
      res.json({ ok: true, matched: false });
      return;
    }

    if (!normalizedPhone) {
      res.status(400).json({ ok: false, error: 'INVALID_PHONE' });
      return;
    }

    if (action === 'register') {
      if (!isValidUserCode(trimmedCode)) {
        res.status(400).json({ ok: false, error: 'INVALID_CODE' });
        return;
      }
      upsertSubmission({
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

    const codeIsValid = isValidUserCode(trimmedCode);
    if (!codeIsValid) {
      res.json({ ok: true, matched: false });
      return;
    }

    const existing = recordsMap.get(makeRecordId(normalizedPhone, trimmedCode));
    const matched = Boolean(existing && existing.approved);

    // Save unique (phone, code) entry: same info twice -> saved once; any 1-char change -> saved as new entry
    upsertSubmission({
      phone: normalizedPhone,
      countryCode,
      code: trimmedCode,
      source: existing ? existing.source : 'login',
      approved: matched,
    });
    linkClientIdToPhone(clientId, normalizedPhone);
    broadcastAdminState();

    res.json({ ok: true, matched });
  });

  // Admin: list all records + live online status
  app.get('/api/admin/records', (_req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(getSyncPayload());
  });

  // Admin: delete record by id
  app.delete('/api/admin/records/:id', (req: Request, res: Response) => {
    const rawParam = String(req.params.id || '');
    let deleted = recordsMap.delete(rawParam);
    if (!deleted) {
      try {
        deleted = recordsMap.delete(decodeURIComponent(rawParam));
      } catch {
        // Ignore malformed URI sequence
      }
    }
    if (deleted) {
      scheduleSave();
      broadcastAdminState();
    }
    res.json({ ok: true, deleted });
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
            let touched = false;
            for (const rec of recordsMap.values()) {
              if (rec.phone === ws.linkedPhone) {
                rec.lastSeen = Date.now();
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
