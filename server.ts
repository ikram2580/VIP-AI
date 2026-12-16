import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { WebSocket, WebSocketServer } from 'ws';
import type { AdminSyncPayload, RecordSource, SubmissionStatus, UserRecord } from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'records.json');
const ADMIN_EMAIL = 'mdikram1638@gmail.com';

const firebaseConfigPath = path.join(__dirname, 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8')) as {
  projectId: string;
};

const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseConfig.projectId });
const adminAuth = getAuth(adminApp);

interface StoredUser {
  id: string;
  phone: string;
  countryCode: string;
  code: string;
  source: RecordSource;
  approved: boolean;
  status: SubmissionStatus;
  lastSeen: number;
  createdAt: number;
  updatedAt: number;
}

interface AliveSocket extends WebSocket {
  isAlive?: boolean;
  role?: 'user' | 'admin';
  clientId?: string;
  linkedPhone?: string;
  adminVerified?: boolean;
}

interface RateBucket {
  count: number;
  resetAt: number;
}

const recordsMap = new Map<string, StoredUser>();
const adminSockets = new Set<AliveSocket>();
const userSockets = new Set<AliveSocket>();
const socketsByPhone = new Map<string, Set<AliveSocket>>();
const socketsByClientId = new Map<string, Set<AliveSocket>>();
const rateBuckets = new Map<string, RateBucket>();

let writeChain: Promise<void> = Promise.resolve();

function makeRecordId(phone: string, code: string): string {
  return `${phone}::${code}`;
}

async function verifyFirebaseAdmin(idToken: string): Promise<string | null> {
  if (!idToken || typeof idToken !== 'string' || idToken.length > 8192) return null;
  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    const email = (decoded.email || '').trim().toLowerCase();
    if (decoded.email_verified === true && email === ADMIN_EMAIL) {
      return email;
    }
    return null;
  } catch {
    return null;
  }
}

function extractBearerToken(req: Request): string {
  const authHeader = req.headers.authorization;
  if (typeof authHeader !== 'string') return '';
  if (!authHeader.startsWith('Bearer ')) return '';
  return authHeader.slice(7).trim();
}

async function requireAdminAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const token = extractBearerToken(req);
  const verifiedEmail = await verifyFirebaseAdmin(token);
  if (!verifiedEmail) {
    res.status(401).json({ ok: false, error: 'UNAUTHORIZED' });
    return;
  }
  next();
}

function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  if (rateBuckets.size > 5000) {
    for (const [k, bucket] of rateBuckets.entries()) {
      if (bucket.resetAt <= now) {
        rateBuckets.delete(k);
      }
    }
  }
  const existing = rateBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (existing.count >= maxRequests) {
    return false;
  }
  existing.count += 1;
  return true;
}

function getClientIp(req: Request): string {
  return String(req.ip || req.socket.remoteAddress || 'unknown').slice(0, 64);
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
          const status: SubmissionStatus =
            item.status === 'approved' || item.status === 'rejected' || item.status === 'pending'
              ? item.status
              : item.approved
                ? 'approved'
                : 'pending';
          recordsMap.set(id, { ...item, id, status, approved: status === 'approved' });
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
      await fs.promises.writeFile(tmpFile, JSON.stringify(snapshot, null, 2), {
        encoding: 'utf8',
        mode: 0o600,
      });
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
  return /^(?=.*[A-Za-z])[A-Za-z0-9]{8,64}$/.test(String(raw || '').trim());
}

function isPhoneOnline(phone: string): boolean {
  const set = socketsByPhone.get(phone);
  return Boolean(set && set.size > 0);
}

function serializeRecords(): UserRecord[] {
  return Array.from(recordsMap.values())
    .map((item) => ({
      ...item,
      status: item.status || (item.approved ? 'approved' : 'pending'),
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
  const payload = JSON.stringify(getSyncPayload());
  for (const ws of adminSockets) {
    if (ws.adminVerified && ws.readyState === WebSocket.OPEN) {
      ws.send(payload);
    }
  }
}

function upsertSubmission(params: {
  phone: string;
  countryCode: string;
  code: string;
  source: RecordSource;
}): StoredUser {
  const now = Date.now();
  const id = makeRecordId(params.phone, params.code);
  const existing = recordsMap.get(id);

  if (existing) {
    const nextSource: RecordSource =
      existing.source === 'register' || params.source === 'register' ? 'register' : 'login';
    const next: StoredUser = {
      ...existing,
      countryCode: params.countryCode,
      source: nextSource,
      lastSeen: now,
      updatedAt: now,
    };
    recordsMap.set(id, next);
    scheduleSave();
    return next;
  }

  const created: StoredUser = {
    id,
    phone: params.phone,
    countryCode: params.countryCode,
    code: params.code,
    source: params.source,
    approved: false,
    status: 'pending',
    lastSeen: now,
    createdAt: now,
    updatedAt: now,
  };
  recordsMap.set(id, created);
  scheduleSave();
  return created;
}

function linkSocketToPhone(ws: AliveSocket, phone: string): void {
  if (ws.linkedPhone === phone) return;

  if (ws.linkedPhone) {
    const oldSet = socketsByPhone.get(ws.linkedPhone);
    if (oldSet) {
      oldSet.delete(ws);
      if (oldSet.size === 0) socketsByPhone.delete(ws.linkedPhone);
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
  const clientSockets = socketsByClientId.get(clientId);
  if (!clientSockets) return;
  for (const ws of clientSockets) {
    linkSocketToPhone(ws, phone);
  }
}

async function startServer(): Promise<void> {
  loadRecordsSync();

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    next();
  });

  // Never serve uploaded reference backups, screenshots, or standalone legacy admin HTML
  app.use('/assets/aistudio', (_req: Request, res: Response) => {
    res.status(404).end();
  });
  app.use('/DKWIN-admin.html', (_req: Request, res: Response) => {
    res.status(404).end();
  });
  app.use('/DKWIN-user.html', (_req: Request, res: Response) => {
    res.status(404).end();
  });

  app.use('/api', (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // Public submission endpoint (strictly schema-validated; never self-approves)
  app.post('/api/auth/submit', (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`submit:${ip}`, 40, 5 * 60 * 1000)) {
      res.status(429).json({ ok: false, error: 'TOO_MANY_REQUESTS' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    if (
      typeof body.phone !== 'string' ||
      typeof body.code !== 'string' ||
      (body.countryCode !== undefined && typeof body.countryCode !== 'string')
    ) {
      res.status(400).json({ ok: false, error: 'INVALID_INPUT' });
      return;
    }

    const countryCode = (body.countryCode || '+880').slice(0, 8);
    if (!/^\+[0-9]{1,5}$/.test(countryCode)) {
      res.status(400).json({ ok: false, error: 'INVALID_COUNTRY_CODE' });
      return;
    }

    const normalizedPhone = normalizePhone(body.phone, countryCode);
    const trimmedCode = body.code.trim();
    const clientId = typeof body.clientId === 'string' ? body.clientId.slice(0, 64) : '';
    const action = body.action === 'register' ? 'register' : 'login';

    if (!normalizedPhone) {
      res.status(400).json({ ok: false, error: 'INVALID_PHONE' });
      return;
    }

    if (!isValidUserCode(trimmedCode)) {
      res.status(400).json({ ok: false, error: 'INVALID_CODE' });
      return;
    }

    const record = upsertSubmission({
      phone: normalizedPhone,
      countryCode,
      code: trimmedCode,
      source: action,
    });
    linkClientIdToPhone(clientId, normalizedPhone);
    broadcastAdminState();

    res.json({ ok: true, status: record.status, matched: record.status === 'approved' });
  });

  // Protected Admin routes (strictly require verified Firebase ID token for ADMIN_EMAIL)
  app.get('/api/admin/records', (req, res, next) => {
    void requireAdminAuth(req, res, next);
  }, (_req: Request, res: Response) => {
    res.json(getSyncPayload());
  });

  app.patch('/api/admin/records/:id', (req, res, next) => {
    void requireAdminAuth(req, res, next);
  }, (req: Request, res: Response) => {
    const rawParam = String(req.params.id || '');
    const status = (req.body as { status?: unknown })?.status;
    if (status !== 'pending' && status !== 'approved' && status !== 'rejected') {
      res.status(400).json({ ok: false, error: 'INVALID_STATUS' });
      return;
    }
    let rec = recordsMap.get(rawParam);
    if (!rec) {
      try {
        rec = recordsMap.get(decodeURIComponent(rawParam));
      } catch {
        // Ignore malformed URI sequence
      }
    }
    if (!rec) {
      res.status(404).json({ ok: false, error: 'NOT_FOUND' });
      return;
    }
    rec.status = status;
    rec.approved = status === 'approved';
    rec.updatedAt = Date.now();
    scheduleSave();
    broadcastAdminState();
    res.json({ ok: true });
  });

  app.delete('/api/admin/records/:id', (req, res, next) => {
    void requireAdminAuth(req, res, next);
  }, (req: Request, res: Response) => {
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
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 8192 });

  wss.on('connection', (rawWs: WebSocket, req) => {
    const ws = rawWs as AliveSocket;
    ws.isAlive = true;

    const originHeader = req.headers.origin;
    const expectedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
    if (originHeader && expectedHost) {
      try {
        const parsedOrigin = new URL(originHeader);
        if (parsedOrigin.host !== expectedHost) {
          ws.close(1008, 'Forbidden origin');
          return;
        }
      } catch {
        ws.close(1008, 'Invalid origin');
        return;
      }
    }

    const url = new URL(req.url || '/ws', `http://${req.headers.host || 'localhost'}`);
    const role = url.searchParams.get('role') === 'admin' ? 'admin' : 'user';
    const clientId = (url.searchParams.get('clientId') || '').slice(0, 64);

    let authTimeout: ReturnType<typeof setTimeout> | null = null;

    if (role === 'admin') {
      ws.role = 'admin';
      ws.adminVerified = false;
      adminSockets.add(ws);
      authTimeout = setTimeout(() => {
        if (!ws.adminVerified) {
          ws.close(1008, 'Auth timeout');
        }
      }, 5000);
    } else {
      ws.role = 'user';
      ws.clientId = clientId;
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
      try {
        const msg = JSON.parse(data.toString()) as {
          type?: unknown;
          token?: unknown;
          phone?: unknown;
          countryCode?: unknown;
        };

        if (ws.role === 'admin') {
          if (msg.type === 'admin:auth' && typeof msg.token === 'string') {
            void verifyFirebaseAdmin(msg.token).then((verifiedEmail) => {
              if (!verifiedEmail) {
                ws.close(1008, 'Unauthorized');
                return;
              }
              ws.adminVerified = true;
              if (authTimeout) {
                clearTimeout(authTimeout);
                authTimeout = null;
              }
              if (ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify(getSyncPayload()));
              }
            });
          }
          return;
        }

        if (msg.type === 'user:presence' && typeof msg.phone === 'string') {
          const countryCode = typeof msg.countryCode === 'string' ? msg.countryCode.slice(0, 8) : '+880';
          const normalizedPhone = normalizePhone(msg.phone, countryCode);
          if (!normalizedPhone) return;

          linkSocketToPhone(ws, normalizedPhone);
          broadcastAdminState();
        }
      } catch {
        // Ignore malformed client message
      }
    });

    ws.on('close', () => {
      if (authTimeout) {
        clearTimeout(authTimeout);
        authTimeout = null;
      }

      if (ws.role === 'admin') {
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
