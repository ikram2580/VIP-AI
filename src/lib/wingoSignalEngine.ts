import type { DepositRecord } from '../components/DepositView';

export const WINGO_API_TIMER = 'https://draw.ar-lottery01.com/WinGo/WinGo_1M.json';
export const WINGO_API_AR =
  'https://draw.ar-lottery01.com/WinGo/WinGo_1M/GetHistoryIssuePage.json';
export const WINGO_API_30S =
  'https://draw.ar-lottery01.com/WinGo/WinGo_30S/GetHistoryIssuePage.json';
export const WINGO_API_500 =
  'https://sky-predictor-1012593186417.asia-southeast1.run.app/api/wingo-history-1m-500';

export type SignalMode = 'big_small' | 'number';

export interface LiveApiRound {
  period: string;
  digit: number;
  size: 'BIG' | 'SMALL';
  color: 'green' | 'red' | 'violet' | 'green-violet' | 'red-violet';
  time?: string;
}

export type WinGoMarketMode = '30s' | '1m' | '3m' | '5m';

export const WINGO_MODE_META: Record<
  WinGoMarketMode,
  { duration: number; code: string; label: string; shortLabel: string }
> = {
  '30s': { duration: 30, code: '10005', label: 'WinGo 30sec', shortLabel: '30S' },
  '1m': { duration: 60, code: '10001', label: 'WinGo 1 Min', shortLabel: '1M' },
  '3m': { duration: 180, code: '10002', label: 'WinGo 3 Min', shortLabel: '3M' },
  '5m': { duration: 300, code: '10003', label: 'WinGo 5 Min', shortLabel: '5M' },
};

export interface LiveWinGoState {
  mode: WinGoMarketMode;
  currentPeriod: string;
  previousPeriod: string | null;
  endTime: number;
  durationSec: number;
  history: LiveApiRound[];
  latestRound: LiveApiRound | null;
  source: 'local-market' | 'api-live' | 'api-partial' | 'utc-sync' | 'api-offline';
  lastSyncedAt: number;
}

export interface BigSmallAnalysis {
  prediction: 'BIG' | 'SMALL';
  confidencePct: number;
  bigCount: number;
  smallCount: number;
  sampleSize: number;
  streakSide: 'BIG' | 'SMALL';
  streakLength: number;
  alternationRatePct: number;
  summaryEn: string;
  summaryBn: string;
}

export interface NumberAnalysis {
  digit: number;
  runnerUps: number[];
  size: 'BIG' | 'SMALL';
  color: LiveApiRound['color'];
  confidencePct: number;
  sampleSize: number;
  summaryEn: string;
  summaryBn: string;
}

export interface SignalLogEntry {
  id: string;
  period: string;
  mode: SignalMode;
  signalValue: string; // 'BIG' | 'SMALL' or '0'..'9'
  runnerUps?: number[];
  confidencePct: number;
  depositOrderId: string;
  depositOrderNumber: string;
  depositAmount: number;
  dateKey: string;
  createdAt: string;
  createdAtMs: number;
  actualDigit?: number;
  actualSize?: 'BIG' | 'SMALL';
  status: 'pending' | 'matched' | 'missed';
  source: LiveWinGoState['source'];
}

export interface DepositQuotaItem {
  depositId: string;
  orderNumber: string;
  amount: number;
  mode: SignalMode;
  totalCredits: number;
  usedCredits: number;
  remainingCredits: number;
  createdAt: string;
}

export interface SignalEntitlement {
  hasAnyVerifiedDeposit: boolean;
  totalEarnedSignals: number;
  totalUsedSignals: number;
  remainingNumberSignals: number;
  remainingBigSmallSignals: number;
  remainingTotal: number;
  todayUsedSignals: number;
  todayDepositCount: number;
  dailyLimit: number;
  dailyLimitReached: boolean;
  nextAvailableQuota: DepositQuotaItem | null;
  quotas: DepositQuotaItem[];
}

const SIGNAL_LOG_KEY = 'hgnice_signal_log_v1';
const MAX_BASE_DAILY_LIMIT = 10;

export function getTodayKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

export function formatSignalTimestamp(ms = Date.now()): string {
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(
    d.getHours()
  )}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

export function utcFallbackPeriod(d = new Date()): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  const seq = 10000 + d.getUTCHours() * 60 + d.getUTCMinutes() + 1;
  return `${y}${m}${day}100${String(seq).padStart(6, '0')}`;
}

function parseDigit(v: unknown): number | null {
  if (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 9) return v;
  if (typeof v === 'string' && /^[0-9]$/.test(v.trim())) return Number(v.trim());
  return null;
}

export function getDigitColor(n: number): LiveApiRound['color'] {
  if (n === 0) return 'red-violet';
  if (n === 5) return 'green-violet';
  return n % 2 === 0 ? 'red' : 'green';
}

export function getDigitSize(n: number): 'BIG' | 'SMALL' {
  return n >= 5 ? 'BIG' : 'SMALL';
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 3500): Promise<unknown> {
  const controller = new AbortController();
  const tid = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const sep = url.includes('?') ? '&' : '?';
    const res = await fetch(`${url}${sep}ts=${Date.now()}`, {
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  } finally {
    window.clearTimeout(tid);
  }
}

function extractHistoryList(payload: unknown): LiveApiRound[] {
  if (!payload || typeof payload !== 'object') return [];
  const obj = payload as Record<string, unknown>;
  const data = obj.data && typeof obj.data === 'object' ? (obj.data as Record<string, unknown>) : null;
  const rawList = Array.isArray(data?.list)
    ? data.list
    : Array.isArray(obj.list)
    ? obj.list
    : Array.isArray(payload)
    ? payload
    : [];

  const out: LiveApiRound[] = [];
  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const period = String(rec.issueNumber ?? rec.issue ?? '').trim();
    const digit = parseDigit(rec.number ?? rec.num);
    if (period.length > 4 && digit !== null) {
      out.push({
        period,
        digit,
        size: getDigitSize(digit),
        color: getDigitColor(digit),
        time: typeof rec.time === 'string' ? rec.time : undefined,
      });
    }
  }
  return out;
}

function comparePeriodDesc(a: string, b: string): number {
  try {
    const ba = BigInt(a);
    const bb = BigInt(b);
    if (ba === bb) return 0;
    return bb > ba ? 1 : -1;
  } catch {
    return b.localeCompare(a);
  }
}

// Exact same local market clock & deterministic past history as WinGoView.tsx
function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function getLocalDateStamp(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}`;
}

function localHashNumber(seedStr: string): number {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) % 10;
}

export function getLocalRoundInfo(
  mode: WinGoMarketMode,
  nowMs = Date.now()
): { period: string; remaining: number; endTime: number; durationSec: number; roundIndex: number } {
  const meta = WINGO_MODE_META[mode];
  const duration = meta.duration;
  const code = meta.code;
  const nowSec = Math.floor(nowMs / 1000);
  const elapsedInDay = nowSec % 86400;
  const roundIndex = Math.floor(elapsedInDay / duration) + 1;
  const remaining = duration - (elapsedInDay % duration);
  const period = `${getLocalDateStamp(nowMs)}${code}${String(roundIndex).padStart(4, '0')}`;
  const endTime = (Math.floor(nowSec / duration) + 1) * duration * 1000;
  return { period, remaining, endTime, durationSec: duration, roundIndex };
}

export function buildLocalMarketHistory(
  mode: WinGoMarketMode,
  nowMs = Date.now(),
  count = 60
): LiveApiRound[] {
  const duration = WINGO_MODE_META[mode].duration;
  const list: LiveApiRound[] = [];
  for (let i = 1; i <= count; i++) {
    const pastMs = nowMs - i * duration * 1000;
    const { period } = getLocalRoundInfo(mode, pastMs);
    const digit = localHashNumber(`${mode}-${period}-res`);
    list.push({
      period,
      digit,
      size: getDigitSize(digit),
      color: getDigitColor(digit),
    });
  }
  return list;
}

export function buildLiveWinGoStateSync(
  mode: WinGoMarketMode = '30s',
  now = Date.now()
): LiveWinGoState {
  const current = getLocalRoundInfo(mode, now);
  return {
    mode,
    currentPeriod: current.period,
    previousPeriod: null,
    endTime: current.endTime,
    durationSec: current.durationSec,
    history: [],
    latestRound: null,
    source: 'api-offline',
    lastSyncedAt: 0,
  };
}

const MODE_API_KEY: Record<WinGoMarketMode, string> = {
  '30s': 'WinGo_30S',
  '1m': 'WinGo_1M',
  '3m': 'WinGo_3M',
  '5m': 'WinGo_5M',
};

function getHistoryApiUrl(mode: WinGoMarketMode): string {
  return `https://draw.ar-lottery01.com/WinGo/${MODE_API_KEY[mode]}/GetHistoryIssuePage.json`;
}

export async function fetchLiveWinGoState(
  mode: WinGoMarketMode = '30s'
): Promise<LiveWinGoState> {
  const now = Date.now();
  const base = buildLiveWinGoStateSync(mode, now);

  try {
    const payload = await fetchJsonWithTimeout(getHistoryApiUrl(mode), 3500);
    const liveList = extractHistoryList(payload);
    if (liveList.length > 0) {
      liveList.sort((a, b) => comparePeriodDesc(a.period, b.period));
      const latestRound = liveList[0];
      return {
        mode,
        currentPeriod: base.currentPeriod,
        previousPeriod: latestRound.period,
        endTime: base.endTime,
        durationSec: base.durationSec,
        history: liveList.slice(0, 60),
        latestRound,
        source: 'api-live',
        lastSyncedAt: Date.now(),
      };
    }
  } catch {
    // Do NOT fabricate fake history when real API is unreachable
  }

  return base;
}

export async function fetchWinGoHistoryForMode(
  mode: WinGoMarketMode
): Promise<LiveApiRound[]> {
  try {
    const payload = await fetchJsonWithTimeout(getHistoryApiUrl(mode), 3500);
    const liveList = extractHistoryList(payload);
    if (liveList.length > 0) {
      liveList.sort((a, b) => comparePeriodDesc(a.period, b.period));
      return liveList.slice(0, 60);
    }
  } catch {
    // Return empty instead of fake history
  }
  return [];
}

export async function fetchWinGo30SHistory(): Promise<LiveApiRound[]> {
  return fetchWinGoHistoryForMode('30s');
}

// Kept for reference when external API is re-enabled later
export { extractHistoryList, fetchJsonWithTimeout, comparePeriodDesc };

export function computeBigSmallAnalysis(history: LiveApiRound[]): BigSmallAnalysis {
  const sample = history.slice(0, 30);
  if (sample.length === 0) {
    return {
      prediction: 'BIG',
      confidencePct: 50,
      bigCount: 0,
      smallCount: 0,
      sampleSize: 0,
      streakSide: 'BIG',
      streakLength: 0,
      alternationRatePct: 0,
      summaryEn: 'Waiting for live API history to analyze BIG/SMALL trend.',
      summaryBn: 'BIG/SMALL বিশ্লেষণের জন্য লাইভ API হিস্টোরির অপেক্ষা করা হচ্ছে।',
    };
  }

  let bigCount = 0;
  let smallCount = 0;
  for (const r of sample) {
    if (r.size === 'BIG') bigCount += 1;
    else smallCount += 1;
  }

  const streakSide = sample[0].size;
  let streakLength = 0;
  for (const r of sample) {
    if (r.size === streakSide) streakLength += 1;
    else break;
  }

  let flips = 0;
  for (let i = 1; i < sample.length; i++) {
    if (sample[i].size !== sample[i - 1].size) flips += 1;
  }
  const alternationRatePct =
    sample.length > 1 ? Math.round((flips / (sample.length - 1)) * 100) : 50;

  // Transparent statistical mean-reversion vs momentum summary
  const imbalance = bigCount - smallCount;
  let prediction: 'BIG' | 'SMALL';
  let confidencePct = 52;
  if (streakLength >= 4) {
    prediction = streakSide === 'BIG' ? 'SMALL' : 'BIG';
    confidencePct = Math.min(72, 54 + streakLength * 3);
  } else if (Math.abs(imbalance) >= 4) {
    prediction = imbalance > 0 ? 'SMALL' : 'BIG';
    confidencePct = Math.min(70, 52 + Math.abs(imbalance) * 2);
  } else if (alternationRatePct >= 58) {
    prediction = sample[0].size === 'BIG' ? 'SMALL' : 'BIG';
    confidencePct = Math.min(66, 52 + Math.round((alternationRatePct - 50) * 0.6));
  } else {
    prediction = streakSide;
    confidencePct = 55;
  }

  const summaryEn = `Last ${sample.length} market rounds: ${bigCount} BIG / ${smallCount} SMALL · Streak ${streakLength}x ${streakSide} · Flip ${alternationRatePct}%. Statistical estimate only.`;
  const summaryBn = `সর্বশেষ ${sample.length}টি মার্কেট রাউন্ড: ${bigCount} BIG / ${smallCount} SMALL · ধারা ${streakLength}x ${streakSide} · পরিবর্তন ${alternationRatePct}%। এটি শুধুমাত্র পরিসংখ্যানগত বিশ্লেষণ।`;

  return {
    prediction,
    confidencePct,
    bigCount,
    smallCount,
    sampleSize: sample.length,
    streakSide,
    streakLength,
    alternationRatePct,
    summaryEn,
    summaryBn,
  };
}

function deterministicHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function computeNumberSignalCandidate(
  history: LiveApiRound[],
  currentPeriod: string
): NumberAnalysis {
  const sample = history.slice(0, 50);
  const counts = Array.from({ length: 10 }, () => 0);
  for (const r of sample) {
    counts[r.digit] += 1;
  }

  const seed = deterministicHash(`${currentPeriod}:${sample[0]?.period ?? 'init'}`);
  // Score digits using inverse recent frequency + deterministic period tie-breaker
  const scored = Array.from({ length: 10 }, (_, d) => {
    const tie = ((seed + d * 17) % 97) / 1000;
    const recentBoost = sample.length > 0 && sample[0].digit === d ? 0.5 : 0;
    return { digit: d, score: counts[d] + recentBoost + tie, count: counts[d] };
  }).sort((a, b) => a.score - b.score);

  const primary = scored[0].digit;
  const runnerUps = [scored[1].digit, scored[2].digit];
  const spread = Math.max(0, (scored[9].count || 0) - (scored[0].count || 0));
  const confidencePct = Math.min(68, 42 + spread * 4);

  return {
    digit: primary,
    runnerUps,
    size: getDigitSize(primary),
    color: getDigitColor(primary),
    confidencePct,
    sampleSize: sample.length,
    summaryEn: `Synced to Period #${currentPeriod.slice(-4)} (${sample.length} market rounds analyzed). Frequency balance highlights ${primary} (alt: ${runnerUps.join(', ')}). Not guaranteed.`,
    summaryBn: `পিরিয়ড #${currentPeriod.slice(-4)}-এর সাথে সিঙ্ককৃত (${sample.length}টি মার্কেট রাউন্ড বিশ্লেষণ)। সম্ভাব্য ফোকাস: ${primary} (বিকল্প: ${runnerUps.join(', ')})। নিশ্চিত ফলাফল নয়।`,
  };
}

export function loadSignalLog(uid: string): SignalLogEntry[] {
  try {
    const raw = localStorage.getItem(SIGNAL_LOG_KEY);
    if (!raw) return [];
    const map = JSON.parse(raw) as Record<string, SignalLogEntry[]>;
    const list = map?.[uid];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function saveSignalLog(uid: string, entries: SignalLogEntry[]) {
  try {
    const raw = localStorage.getItem(SIGNAL_LOG_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, SignalLogEntry[]>) : {};
    map[uid] = entries.slice(0, 100);
    localStorage.setItem(SIGNAL_LOG_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function settleSignalLogWithHistory(
  entries: SignalLogEntry[],
  history: LiveApiRound[]
): { entries: SignalLogEntry[]; changed: boolean } {
  if (history.length === 0 || entries.length === 0) {
    return { entries, changed: false };
  }
  const byPeriod = new Map<string, LiveApiRound>();
  for (const r of history) byPeriod.set(r.period, r);

  let changed = false;
  const next = entries.map((entry) => {
    if (entry.status !== 'pending') return entry;
    const real = byPeriod.get(entry.period);
    if (!real) return entry;
    changed = true;
    const matched =
      entry.mode === 'number'
        ? Number(entry.signalValue) === real.digit
        : entry.signalValue === real.size;
    return {
      ...entry,
      actualDigit: real.digit,
      actualSize: real.size,
      status: matched ? ('matched' as const) : ('missed' as const),
    };
  });

  return { entries: next, changed };
}

export function calculateSignalEntitlement(
  deposits: DepositRecord[],
  usageLog: SignalLogEntry[],
  todayKey = getTodayKey(),
  userUid?: string
): SignalEntitlement {
  const verified = deposits
    .filter(
      (d) =>
        d.status === 'complete' &&
        Number.isFinite(d.amount) &&
        d.amount > 0 &&
        Boolean(userUid && d.userUid === userUid)
    )
    .slice()
    .reverse(); // oldest first so FIFO credits are consumed cleanly

  const usedByKey = new Map<string, number>();
  let todayUsedSignals = 0;

  for (const entry of usageLog) {
    const key = `${entry.depositOrderId}::${entry.mode}`;
    usedByKey.set(key, (usedByKey.get(key) || 0) + 1);
    if (entry.dateKey === todayKey) {
      todayUsedSignals += 1;
    }
  }

  let totalEarnedSignals = 0;
  let totalUsedSignals = 0;
  let remainingNumberSignals = 0;
  let remainingBigSmallSignals = 0;
  let todayDepositCount = 0;

  const quotas: DepositQuotaItem[] = [];
  for (const dep of verified) {
    if ((dep.createdAt || '').startsWith(todayKey)) {
      todayDepositCount += 1;
    }

    if (dep.amount >= 500) {
      const units = Math.floor(dep.amount / 500);
      const numTotal = units; // ৳500=1, ৳1000=2, ৳1500=3...
      const numUsed = Math.min(numTotal, usedByKey.get(`${dep.id}::number`) || 0);
      const numRem = Math.max(0, numTotal - numUsed);
      totalEarnedSignals += numTotal;
      totalUsedSignals += numUsed;
      remainingNumberSignals += numRem;
      quotas.push({
        depositId: dep.id,
        orderNumber: dep.orderNumber,
        amount: dep.amount,
        mode: 'number',
        totalCredits: numTotal,
        usedCredits: numUsed,
        remainingCredits: numRem,
        createdAt: dep.createdAt,
      });

      const bsTotal = units * 5; // 5 BIG/SMALL analysis signals per ৳500
      const bsUsed = Math.min(bsTotal, usedByKey.get(`${dep.id}::big_small`) || 0);
      const bsRem = Math.max(0, bsTotal - bsUsed);
      totalEarnedSignals += bsTotal;
      totalUsedSignals += bsUsed;
      remainingBigSmallSignals += bsRem;
      quotas.push({
        depositId: dep.id,
        orderNumber: dep.orderNumber,
        amount: dep.amount,
        mode: 'big_small',
        totalCredits: bsTotal,
        usedCredits: bsUsed,
        remainingCredits: bsRem,
        createdAt: dep.createdAt,
      });
    } else {
      const bsTotal = 1;
      const bsUsed = Math.min(bsTotal, usedByKey.get(`${dep.id}::big_small`) || 0);
      const bsRem = Math.max(0, bsTotal - bsUsed);
      totalEarnedSignals += bsTotal;
      totalUsedSignals += bsUsed;
      remainingBigSmallSignals += bsRem;
      quotas.push({
        depositId: dep.id,
        orderNumber: dep.orderNumber,
        amount: dep.amount,
        mode: 'big_small',
        totalCredits: bsTotal,
        usedCredits: bsUsed,
        remainingCredits: bsRem,
        createdAt: dep.createdAt,
      });
    }
  }

  // Prefer number-signal credit if available, else BIG/SMALL credit
  const nextAvailableQuota =
    quotas.find((q) => q.mode === 'number' && q.remainingCredits > 0) ||
    quotas.find((q) => q.remainingCredits > 0) ||
    null;

  const remainingTotal = remainingNumberSignals + remainingBigSmallSignals;
  const dailyLimit = Math.max(
    MAX_BASE_DAILY_LIMIT,
    Math.min(30, totalEarnedSignals)
  );
  const dailyLimitReached = todayUsedSignals >= dailyLimit;

  return {
    hasAnyVerifiedDeposit: verified.length > 0,
    totalEarnedSignals,
    totalUsedSignals,
    remainingNumberSignals,
    remainingBigSmallSignals,
    remainingTotal,
    todayUsedSignals,
    todayDepositCount,
    dailyLimit,
    dailyLimitReached,
    nextAvailableQuota,
    quotas: quotas.slice().reverse(),
  };
}
