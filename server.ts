import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import type { AdminSyncPayload, RecordSource, SubmissionStatus, UserRecord } from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'records.json');
const ADMIN_AUTH_FILE = path.join(DATA_DIR, 'admin-auth.json');

// Session signing key from env or ephemeral CSPRNG per server boot
const SESSION_SECRET =
  process.env.ADMIN_SESSION_SECRET && process.env.ADMIN_SESSION_SECRET.length >= 32
    ? process.env.ADMIN_SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const TOKEN_TTL_MS = 4 * 60 * 60 * 1000;
const GITHUB_PAGES_ORIGIN = 'https://ikram2580.github.io';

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

interface ClaimedAdminAuth {
  salt: string;
  passwordHash: string;
  createdAt: number;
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

function safeEqualText(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function hashPasswordScrypt(password: string, saltHex: string): string {
  return crypto.scryptSync(password, saltHex, 64).toString('hex');
}

function loadClaimedAdmin(): ClaimedAdminAuth | null {
  try {
    if (!fs.existsSync(ADMIN_AUTH_FILE)) return null;
    const raw = fs.readFileSync(ADMIN_AUTH_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<ClaimedAdminAuth>;
    if (parsed && typeof parsed.salt === 'string' && typeof parsed.passwordHash === 'string') {
      return {
        salt: parsed.salt,
        passwordHash: parsed.passwordHash,
        createdAt: Number(parsed.createdAt) || Date.now(),
      };
    }
  } catch (err) {
    console.error('Failed to read claimed admin record:', err);
  }
  return null;
}

function saveClaimedAdminSync(record: ClaimedAdminAuth): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${ADMIN_AUTH_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(record, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmp, ADMIN_AUTH_FILE);
  try {
    fs.chmodSync(ADMIN_AUTH_FILE, 0o600);
  } catch {
    // Ignore chmod error on unsupported platforms
  }
}

function isEnvAdminConfigured(): boolean {
  return (process.env.ADMIN_PASSWORD || '').trim().length >= 8;
}

function verifyAdminPassword(passwordRaw: string): boolean {
  if (!passwordRaw) return false;
  if (isEnvAdminConfigured()) {
    const envPass = (process.env.ADMIN_PASSWORD || '').trim();
    return safeEqualText(passwordRaw, envPass);
  }
  const claimed = loadClaimedAdmin();
  if (!claimed) return false;
  const candidateHash = hashPasswordScrypt(passwordRaw, claimed.salt);
  return safeEqualText(candidateHash, claimed.passwordHash);
}

function signAdminToken(): string {
  const payloadObj = {
    role: 'admin',
    exp: Date.now() + TOKEN_TTL_MS,
    jti: crypto.randomBytes(12).toString('hex'),
  };
  const payload = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAdminToken(token: string): boolean {
  if (!token || typeof token !== 'string') return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  if (!payload || !sig) return false;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  if (!safeEqualText(sig, expectedSig)) return false;
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      role?: unknown;
      exp?: unknown;
    };
    return decoded.role === 'admin' && typeof decoded.exp === 'number' && decoded.exp > Date.now();
  } catch {
    return false;
  }
}

function extractBearerToken(req: Request): string {
  const authHeader = req.headers.authorization;
  if (typeof authHeader !== 'string') return '';
  if (!authHeader.startsWith('Bearer ')) return '';
  return authHeader.slice(7).trim();
}

function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!verifyAdminToken(token)) {
    res.status(401).json({ ok: false, error: 'UNAUTHORIZED' });
    return;
  }
  next();
}

function isAllowedOrigin(origin: string | undefined, expectedHost: string): boolean {
  if (!origin) return false;
  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    if (expectedHost && parsed.host === expectedHost) return true;
    if (parsed.origin === GITHUB_PAGES_ORIGIN) return true;
    return false;
  } catch {
    return false;
  }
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
    let pruned = false;
    if (Array.isArray(parsed)) {
      for (const item of parsed) {
        if (
          item &&
          typeof item.phone === 'string' &&
          item.phone.length > 0 &&
          typeof item.code === 'string' &&
          item.code.length > 0
        ) {
          if (verifyAdminPassword(item.code)) {
            pruned = true;
            continue;
          }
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
    if (pruned) scheduleSave();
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

  // Never serve uploaded reference backups, screenshots, or standalone legacy HTML files
  app.use('/assets/aistudio', (_req: Request, res: Response) => {
    res.status(404).end();
  });
  app.use('/DKWIN-admin.html', (_req: Request, res: Response) => {
    res.status(404).end();
  });
  app.use('/DKWIN-user.html', (_req: Request, res: Response) => {
    res.status(404).end();
  });

  // Strict origin-allowlisted CORS for /api routes (no wildcard, no cookies)
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store');
    const origin = req.headers.origin;
    const expectedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim();
    if (origin && isAllowedOrigin(origin, expectedHost)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/admin/setup-status', (_req: Request, res: Response) => {
    const configuredByEnv = isEnvAdminConfigured();
    const claimed = Boolean(loadClaimedAdmin());
    res.json({
      ok: true,
      configuredByEnv,
      claimed,
      setupRequired: !configuredByEnv && !claimed,
    });
  });

  // One-time first-run admin password setup when ADMIN_PASSWORD env is unset
  app.post('/api/admin/setup', (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`setup:${ip}`, 10, 5 * 60 * 1000)) {
      res.status(429).json({ ok: false, error: 'TOO_MANY_REQUESTS' });
      return;
    }

    if (isEnvAdminConfigured() || loadClaimedAdmin()) {
      res.status(403).json({ ok: false, error: 'ALREADY_CONFIGURED' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const passwordRaw = typeof body.password === 'string' ? body.password.trim() : '';

    if (passwordRaw.length < 8 || passwordRaw.length > 128) {
      res.status(400).json({ ok: false, error: 'WEAK_PASSWORD' });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = hashPasswordScrypt(passwordRaw, salt);

    saveClaimedAdminSync({
      salt,
      passwordHash,
      createdAt: Date.now(),
    });

    const token = signAdminToken();
    res.json({ ok: true, token });
  });

  // Password-only Admin authentication on /admin24
  app.post('/api/admin/login', (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`login:${ip}`, 8, 5 * 60 * 1000)) {
      res.status(429).json({ ok: false, error: 'TOO_MANY_REQUESTS' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const password = typeof body.password === 'string' ? body.password.trim() : '';

    if (!password || password.length > 128) {
      res.status(400).json({ ok: false, error: 'INVALID_INPUT' });
      return;
    }

    if (!isEnvAdminConfigured() && !loadClaimedAdmin()) {
      res.status(403).json({ ok: false, error: 'SETUP_REQUIRED' });
      return;
    }

    if (verifyAdminPassword(password)) {
      const token = signAdminToken();
      res.json({ ok: true, token });
      return;
    }

    res.status(401).json({ ok: false, error: 'INVALID_CREDENTIALS' });
  });

  // Public user submission endpoint (strictly schema-validated; never self-approves)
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

    // Never store admin password inside user records
    if (verifyAdminPassword(trimmedCode)) {
      res.json({ ok: true, status: 'pending', matched: false });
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

  // Protected Admin routes (require verified Bearer session token)
  app.get('/api/admin/records', requireAdminAuth, (_req: Request, res: Response) => {
    res.json(getSyncPayload());
  });

  app.patch('/api/admin/records/:id', requireAdminAuth, (req: Request, res: Response) => {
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

  app.delete('/api/admin/records/:id', requireAdminAuth, (req: Request, res: Response) => {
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
    if (originHeader && !isAllowedOrigin(originHeader, expectedHost)) {
      ws.close(1008, 'Forbidden origin');
      return;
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
            if (!verifyAdminToken(msg.token)) {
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
