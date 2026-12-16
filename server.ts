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
  emailHash: string;
  phoneHash: string;
  displayLabel: string;
  salt: string;
  passwordHash: string;
  createdAt: number;
}

interface AliveSocket extends WebSocket {
  isAlive?: boolean;
  role?: 'user' | 'admin';
  clientId?: string;
  linkedPhone?: string;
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

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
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
    if (
      parsed &&
      typeof parsed.salt === 'string' &&
      typeof parsed.passwordHash === 'string' &&
      typeof parsed.emailHash === 'string' &&
      typeof parsed.phoneHash === 'string'
    ) {
      return {
        emailHash: parsed.emailHash,
        phoneHash: parsed.phoneHash,
        displayLabel: typeof parsed.displayLabel === 'string' ? parsed.displayLabel : 'Admin',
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
  const pw = (process.env.ADMIN_PASSWORD || '').trim();
  const em = (process.env.ADMIN_EMAIL || '').trim();
  const ph = (process.env.ADMIN_PHONE || '').trim();
  return pw.length >= 8 && (em.length > 0 || ph.length > 0);
}

function verifyEnvAdmin(identifierRaw: string, passwordRaw: string, countryCode = '+880'): string | null {
  const envPass = (process.env.ADMIN_PASSWORD || '').trim();
  if (!envPass) return null;

  const envEmail = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const envPhoneNorm = normalizePhone(process.env.ADMIN_PHONE || '', '+880') || '';
  const idLower = identifierRaw.trim().toLowerCase();
  const idPhoneNorm = normalizePhone(identifierRaw, countryCode) || '';

  const emailMatch = Boolean(envEmail && idLower && safeEqualText(idLower, envEmail));
  const phoneMatch = Boolean(envPhoneNorm && idPhoneNorm && safeEqualText(idPhoneNorm, envPhoneNorm));
  const passMatch = safeEqualText(passwordRaw, envPass);

  if ((emailMatch || phoneMatch) && passMatch) {
    return envEmail || 'Admin';
  }
  return null;
}

function isMatchingAdminCredentials(identifierRaw: string, passwordRaw: string, countryCode = '+880'): boolean {
  if (!identifierRaw || !passwordRaw) return false;
  if (isEnvAdminConfigured()) {
    return Boolean(verifyEnvAdmin(identifierRaw, passwordRaw, countryCode));
  }
  const claimed = loadClaimedAdmin();
  if (!claimed) return false;
  const idLower = identifierRaw.trim().toLowerCase();
  const idPhoneNorm = normalizePhone(identifierRaw, countryCode) || '';
  const matchesEmail = Boolean(
    claimed.emailHash &&
      idLower &&
      safeEqualText(sha256Hex(`${claimed.salt}:${idLower}`), claimed.emailHash),
  );
  const matchesPhone = Boolean(
    claimed.phoneHash &&
      idPhoneNorm &&
      safeEqualText(sha256Hex(`${claimed.salt}:${idPhoneNorm}`), claimed.phoneHash),
  );
  if (!matchesEmail && !matchesPhone) return false;
  const candidateHash = hashPasswordScrypt(passwordRaw, claimed.salt);
  return safeEqualText(candidateHash, claimed.passwordHash);
}

function signAdminToken(subject: string): string {
  const payloadObj = {
    sub: subject,
    exp: Date.now() + TOKEN_TTL_MS,
    jti: crypto.randomBytes(12).toString('hex'),
  };
  const payload = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAdminToken(token: string): { sub: string; exp: number } | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  if (!safeEqualText(sig, expectedSig)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      sub?: unknown;
      exp?: unknown;
    };
    if (typeof decoded.sub !== 'string' || typeof decoded.exp !== 'number') return null;
    if (decoded.exp <= Date.now()) return null;
    return { sub: decoded.sub, exp: decoded.exp };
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

function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  const claims = verifyAdminToken(token);
  if (!claims) {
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
          if (isMatchingAdminCredentials(item.phone, item.code, item.countryCode || '+880')) {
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
    const stripped = digits.startsWith('8801') ? digits.slice(3) : digits.startsWith('01') ? digits.slice(1) : digits;
    if (/^1\d{9}$/.test(stripped)) {
      return `+880${stripped}`;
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
}): StoredUser {
  const now = Date.now();
  const id = makeRecordId(params.phone, params.code);
  const existing = recordsMap.get(id);

  if (existing) {
    existing.countryCode = params.countryCode || existing.countryCode;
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

loadRecordsSync();

async function startServer(): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '32kb' }));

  // Baseline HTTP security headers (iframe-compatible: no X-Frame-Options)
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    res.setHeader('X-DNS-Prefetch-Control', 'off');
    next();
  });

  // Never serve uploaded reference backups or screenshots
  app.use('/assets/aistudio', (_req: Request, res: Response) => {
    res.status(404).end();
  });

  app.use('/api', (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // Check whether first-run server admin claim is needed (never exposes secrets)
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

  // One-time first-run admin setup (atomically scrypt-hashed and locked once claimed)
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
    const emailRaw = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const phoneRaw = typeof body.phone === 'string' ? body.phone.trim() : '';
    const countryCodeRaw = typeof body.countryCode === 'string' && /^\+[0-9]{1,5}$/.test(body.countryCode.trim())
      ? body.countryCode.trim()
      : '+880';
    const passwordRaw = typeof body.password === 'string' ? body.password : '';

    if (emailRaw.length > 120 || (!emailRaw && !phoneRaw)) {
      res.status(400).json({ ok: false, error: 'INVALID_IDENTITY' });
      return;
    }

    const normalizedPhone = phoneRaw ? normalizePhone(phoneRaw, countryCodeRaw) : null;
    if (phoneRaw && !normalizedPhone) {
      res.status(400).json({ ok: false, error: 'INVALID_PHONE' });
      return;
    }

    if (passwordRaw.length < 8 || passwordRaw.length > 128) {
      res.status(400).json({ ok: false, error: 'WEAK_PASSWORD' });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = hashPasswordScrypt(passwordRaw, salt);
    const emailHash = emailRaw ? sha256Hex(`${salt}:${emailRaw}`) : '';
    const phoneHash = normalizedPhone ? sha256Hex(`${salt}:${normalizedPhone}`) : '';
    const maskedPhone = normalizedPhone
      ? `${normalizedPhone.slice(0, 6)}****${normalizedPhone.slice(-2)}`
      : 'Admin';
    const displayLabel = emailRaw ? emailRaw : maskedPhone;

    saveClaimedAdminSync({
      emailHash,
      phoneHash,
      displayLabel,
      salt,
      passwordHash,
      createdAt: Date.now(),
    });

    const token = signAdminToken(displayLabel);
    res.json({ ok: true, token, label: displayLabel });
  });

  // Server-verified Admin login (supports process.env override or claimed scrypt hash)
  app.post('/api/admin/login', (req: Request, res: Response) => {
    const ip = getClientIp(req);
    if (!checkRateLimit(`login:${ip}`, 8, 5 * 60 * 1000)) {
      res.status(429).json({ ok: false, error: 'TOO_MANY_REQUESTS' });
      return;
    }

    const body = req.body as Record<string, unknown>;
    const identifier =
      typeof body.identifier === 'string'
        ? body.identifier.trim()
        : typeof body.email === 'string'
          ? body.email.trim()
          : '';
    const countryCodeRaw = typeof body.countryCode === 'string' && /^\+[0-9]{1,5}$/.test(body.countryCode.trim())
      ? body.countryCode.trim()
      : '+880';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!identifier || !password || identifier.length > 120 || password.length > 128) {
      res.status(400).json({ ok: false, error: 'INVALID_INPUT' });
      return;
    }

    // 1. Environment-configured admin credentials take precedence
    if (isEnvAdminConfigured()) {
      const matchedSubject = verifyEnvAdmin(identifier, password, countryCodeRaw);
      if (matchedSubject) {
        const token = signAdminToken(matchedSubject);
        res.json({ ok: true, token, label: matchedSubject });
        return;
      }
      res.status(401).json({ ok: false, error: 'INVALID_CREDENTIALS' });
      return;
    }

    // 2. Claimed first-run scrypt credentials
    const claimed = loadClaimedAdmin();
    if (!claimed) {
      res.status(403).json({ ok: false, error: 'SETUP_REQUIRED' });
      return;
    }

    const idLower = identifier.toLowerCase();
    const idPhoneNorm = normalizePhone(identifier, countryCodeRaw) || '';
    const matchesEmail = Boolean(
      claimed.emailHash &&
        idLower &&
        safeEqualText(sha256Hex(`${claimed.salt}:${idLower}`), claimed.emailHash),
    );
    const matchesPhone = Boolean(
      claimed.phoneHash &&
        idPhoneNorm &&
        safeEqualText(sha256Hex(`${claimed.salt}:${idPhoneNorm}`), claimed.phoneHash),
    );
    const candidateHash = hashPasswordScrypt(password, claimed.salt);
    const matchesPass = safeEqualText(candidateHash, claimed.passwordHash);

    if ((matchesEmail || matchesPhone) && matchesPass) {
      const token = signAdminToken(claimed.displayLabel);
      res.json({ ok: true, token, label: claimed.displayLabel });
      return;
    }

    res.status(401).json({ ok: false, error: 'INVALID_CREDENTIALS' });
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

    if (isMatchingAdminCredentials(normalizedPhone, trimmedCode, countryCode)) {
      res.json({ ok: true, isAdminCandidate: true, status: 'pending', matched: false });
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

  // Protected Admin routes (require verified Bearer token)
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
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096 });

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

    if (role === 'admin') {
      const wsToken = url.searchParams.get('token') || '';
      if (!verifyAdminToken(wsToken)) {
        ws.close(1008, 'Unauthorized');
        return;
      }
      ws.role = 'admin';
      adminSockets.add(ws);
      ws.send(JSON.stringify(getSyncPayload()));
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
      if (ws.role !== 'user') return;
      try {
        const msg = JSON.parse(data.toString()) as {
          type?: unknown;
          phone?: unknown;
          countryCode?: unknown;
        };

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
