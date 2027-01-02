import type { DepositRecord } from '../components/DepositView';

export const WINGO_API_TIMER = 'https://draw.ar-lottery01.com/WinGo/WinGo_1M.json';
export const WINGO_API_AR =
  'https://draw.ar-lottery01.com/WinGo/WinGo_1M/GetHistoryIssuePage.json';
export const WINGO_API_30S =
  'https://draw.ar-lottery01.com/WinGo/WinGo_30S/GetHistoryIssuePage.json';
export const WINGO_API_500 =
  'https://sky-predictor-1012593186417.asia-southeast1.run.app/api/wingo-history-1m-500';
export const WINGO_API_30S_500 =
  'https://sky-predictor-1012593186417.asia-southeast1.run.app/api/wingo-history-30s-500';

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
  regimeLabelEn?: string;
  regimeLabelBn?: string;
  agreementPct?: number;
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
const SIGNAL_USAGE_KEY = 'hgnice_signal_usage_v1';
const MAX_BASE_DAILY_LIMIT = 10;

export interface SignalUsageMap {
  byDepositMode: Record<string, number>;
  byDate: Record<string, number>;
}

export interface ColorAnalysis {
  prediction: 'GREEN' | 'RED';
  confidencePct: number;
  greenCount: number;
  redCount: number;
  violetCount: number;
  streakColor: 'GREEN' | 'RED';
  streakLength: number;
  transitionNoteEn: string;
  transitionNoteBn: string;
}

export interface CombinedSignalAnalysis {
  direction: 'BIG' | 'SMALL';
  directionConfidencePct: number;
  color: 'GREEN' | 'RED';
  colorConfidencePct: number;
  digit: number;
  digitColor: LiveApiRound['color'];
  runnerUps: number[];
  confidencePct: number;
  sampleSize: number;
  bigSmall: BigSmallAnalysis;
  colorInfo: ColorAnalysis;
  regimeLabelEn?: string;
  regimeLabelBn?: string;
  consensusAgreed?: number;
  consensusTotal?: number;
  summaryEn: string;
  summaryBn: string;
}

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

async function fetchJsonWithTimeout(url: string, timeoutMs = 4500, bustCache = false): Promise<unknown> {
  const controller = new AbortController();
  const tid = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const finalUrl = bustCache
      ? `${url}${url.includes('?') ? '&' : '?'}ts=${Math.floor(Date.now() / 4000)}`
      : url;
    const res = await fetch(finalUrl, {
      cache: bustCache ? 'no-cache' : 'default',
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

const REAL_HISTORY_CACHE_KEY = 'hgnice_real_wingo_cache_v1';
const CACHE_TTL_MS = 4000;
const memoryCacheByMode: Partial<Record<WinGoMarketMode, { list: LiveApiRound[]; fetchedAt: number }>> = {};
const inFlightByMode: Partial<Record<WinGoMarketMode, Promise<LiveApiRound[]>>> = {};

function readPersistedRealHistory(mode: WinGoMarketMode): LiveApiRound[] {
  try {
    const raw = localStorage.getItem(REAL_HISTORY_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Record<string, LiveApiRound[]>;
    const list = parsed?.[mode];
    if (!Array.isArray(list)) return [];
    return list.filter(
      (r) => r && typeof r.period === 'string' && Number.isInteger(r.digit) && r.digit >= 0 && r.digit <= 9
    );
  } catch {
    return [];
  }
}

function writePersistedRealHistory(mode: WinGoMarketMode, list: LiveApiRound[]) {
  try {
    const raw = localStorage.getItem(REAL_HISTORY_CACHE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, LiveApiRound[]>) : {};
    parsed[mode] = list.slice(0, 500);
    localStorage.setItem(REAL_HISTORY_CACHE_KEY, JSON.stringify(parsed));
  } catch {
    // ignore storage quota errors
  }
}

export function getCachedWinGoHistoryForMode(mode: WinGoMarketMode): LiveApiRound[] {
  const mem = memoryCacheByMode[mode]?.list;
  if (mem && mem.length > 0) return mem;
  const saved = readPersistedRealHistory(mode);
  if (saved.length > 0) {
    memoryCacheByMode[mode] = { list: saved, fetchedAt: 0 };
    return saved;
  }
  return [];
}

function nextIssueFromPeriod(period: string): string | null {
  try {
    return (BigInt(period) + 1n).toString();
  } catch {
    return null;
  }
}

export function buildLiveWinGoStateSync(
  mode: WinGoMarketMode = '30s',
  now = Date.now()
): LiveWinGoState {
  const current = getLocalRoundInfo(mode, now);
  const cached = getCachedWinGoHistoryForMode(mode);
  const latest = cached[0] ?? null;
  return {
    mode,
    currentPeriod: current.period,
    previousPeriod: latest?.period ?? null,
    endTime: current.endTime,
    durationSec: current.durationSec,
    history: cached,
    latestRound: latest,
    source: cached.length > 0 ? 'api-partial' : 'api-offline',
    lastSyncedAt: memoryCacheByMode[mode]?.fetchedAt ?? 0,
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

export async function fetchWinGoHistoryForMode(
  mode: WinGoMarketMode,
  forceRefresh = false
): Promise<LiveApiRound[]> {
  const now = Date.now();
  const cached = memoryCacheByMode[mode];
  if (!forceRefresh && cached && cached.list.length > 0 && now - cached.fetchedAt < CACHE_TTL_MS) {
    return cached.list;
  }

  const existing = inFlightByMode[mode];
  if (existing) return existing;

  const task = (async (): Promise<LiveApiRound[]> => {
    try {
      // Fetch primary fast head (10 latest issues) + 500-row live archive in parallel for 30s/1m
      const full500Url =
        mode === '30s' ? WINGO_API_30S_500 : mode === '1m' ? WINGO_API_500 : null;

      const [primaryPayload, fullPayload] = await Promise.all([
        fetchJsonWithTimeout(getHistoryApiUrl(mode), 4000, forceRefresh).catch(() => null),
        full500Url ? fetchJsonWithTimeout(full500Url, 5000, false).catch(() => null) : Promise.resolve(null),
      ]);

      const headList = primaryPayload ? extractHistoryList(primaryPayload) : [];
      const archiveList = fullPayload ? extractHistoryList(fullPayload) : [];
      const prevCached = getCachedWinGoHistoryForMode(mode);

      // Deduplicate by period, preferring freshest primary head over archive/cache
      const byPeriod = new Map<string, LiveApiRound>();
      for (const r of prevCached) byPeriod.set(r.period, r);
      for (const r of archiveList) byPeriod.set(r.period, r);
      for (const r of headList) byPeriod.set(r.period, r);

      let liveList = Array.from(byPeriod.values());

      // Retry once cleanly with no-cache toggle if still empty
      if (liveList.length === 0) {
        const retryPayload = await fetchJsonWithTimeout(getHistoryApiUrl(mode), 4500, !forceRefresh);
        liveList = extractHistoryList(retryPayload);
      }

      if (liveList.length > 0) {
        liveList.sort((a, b) => comparePeriodDesc(a.period, b.period));
        const trimmed = liveList.slice(0, 500);
        memoryCacheByMode[mode] = { list: trimmed, fetchedAt: Date.now() };
        writePersistedRealHistory(mode, trimmed);
        return trimmed;
      }
    } catch {
      // Fall back to last real cached API history (never fake numbers)
    } finally {
      delete inFlightByMode[mode];
    }

    return getCachedWinGoHistoryForMode(mode);
  })();

  inFlightByMode[mode] = task;
  return task;
}

export async function fetchLiveWinGoState(
  mode: WinGoMarketMode = '30s',
  forceRefresh = false
): Promise<LiveWinGoState> {
  const now = Date.now();
  const base = buildLiveWinGoStateSync(mode, now);
  const liveList = await fetchWinGoHistoryForMode(mode, forceRefresh);

  if (liveList.length > 0) {
    const latestRound = liveList[0];
    const derivedNext = nextIssueFromPeriod(latestRound.period);
    const localPeriod = base.currentPeriod;
    // Use server-aligned next issue if local clock is behind/ahead by a small offset
    let currentPeriod = localPeriod;
    if (derivedNext) {
      try {
        const diff = BigInt(derivedNext) - BigInt(localPeriod);
        if (diff >= -3n && diff <= 3n) {
          currentPeriod = derivedNext;
        }
      } catch {
        currentPeriod = localPeriod;
      }
    }
    return {
      mode,
      currentPeriod,
      previousPeriod: latestRound.period,
      endTime: base.endTime,
      durationSec: base.durationSec,
      history: liveList,
      latestRound,
      source: 'api-live',
      lastSyncedAt: memoryCacheByMode[mode]?.fetchedAt ?? Date.now(),
    };
  }

  return base;
}

export async function fetchWinGo30SHistory(): Promise<LiveApiRound[]> {
  return fetchWinGoHistoryForMode('30s');
}

// Kept for reference when external API is re-enabled later
export { extractHistoryList, fetchJsonWithTimeout, comparePeriodDesc };

export function computeBigSmallAnalysis(history: LiveApiRound[]): BigSmallAnalysis {
  const sample = history.slice(0, 120);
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
      regimeLabelEn: 'Syncing Market',
      regimeLabelBn: 'মার্কেট সিঙ্ক হচ্ছে',
      agreementPct: 50,
      summaryEn: 'Waiting for live API history to analyze BIG/SMALL trend.',
      summaryBn: 'BIG/SMALL বিশ্লেষণের জন্য লাইভ API হিস্টোরির অপেক্ষা করা হচ্ছে।',
    };
  }

  const recent30 = sample.slice(0, 30);
  let bigCount = 0;
  let smallCount = 0;
  for (const r of recent30) {
    if (r.size === 'BIG') bigCount += 1;
    else smallCount += 1;
  }

  // Multi-scale exponential balance (fast 8 / mid 24 / slow 60)
  const calcEmaBalance = (tau: number) => {
    let eb = 0;
    let es = 0;
    for (let i = 0; i < sample.length; i++) {
      const w = Math.exp(-i / tau);
      if (sample[i].size === 'BIG') eb += w;
      else es += w;
    }
    return (eb - es) / Math.max(1e-6, eb + es);
  };
  const emaFast = calcEmaBalance(8);
  const emaMid = calcEmaBalance(24);
  const emaSlow = calcEmaBalance(60);

  // Current streak + empirical mean run length
  const streakSide = sample[0].size;
  let streakLength = 0;
  for (const r of sample) {
    if (r.size === streakSide) streakLength += 1;
    else break;
  }
  let runCount = 1;
  let flips = 0;
  const recentWindow = sample.slice(0, 24);
  for (let i = 1; i < recentWindow.length; i++) {
    if (recentWindow[i].size !== recentWindow[i - 1].size) {
      flips += 1;
      runCount += 1;
    }
  }
  const avgRunLen = recentWindow.length / Math.max(1, runCount);
  const alternationRatePct =
    recentWindow.length > 1 ? Math.round((flips / (recentWindow.length - 1)) * 100) : 50;

  // Detect double-pair (AABB) rhythm in recent rounds
  const isDoublePair =
    sample.length >= 6 &&
    sample[0].size === sample[1].size &&
    sample[2].size === sample[3].size &&
    sample[1].size !== sample[2].size &&
    sample[3].size !== sample[4].size;
  const isSingleInPair =
    sample.length >= 5 &&
    sample[0].size !== sample[1].size &&
    sample[1].size === sample[2].size &&
    sample[2].size !== sample[3].size &&
    sample[3].size === sample[4].size;

  let bigScore = 0;
  let smallScore = 0;
  const votes: Array<'BIG' | 'SMALL'> = [];
  let regimeLabelEn = 'Balanced Reversion';
  let regimeLabelBn = 'ব্যালেন্সড রিভার্সন';

  // 1) Adaptive regime & streak model
  if (streakLength >= Math.max(3, Math.ceil(avgRunLen + 1.0))) {
    const revWeight = 1.6 + Math.min(2.4, (streakLength - avgRunLen) * 0.6);
    const v: 'BIG' | 'SMALL' = streakSide === 'BIG' ? 'SMALL' : 'BIG';
    if (v === 'BIG') bigScore += revWeight;
    else smallScore += revWeight;
    votes.push(v);
    regimeLabelEn = `Streak Reversal (${streakLength}x)`;
    regimeLabelBn = `স্ট্রিক রিভার্সাল (${streakLength}x)`;
  } else if (isDoublePair) {
    const v: 'BIG' | 'SMALL' = streakSide === 'BIG' ? 'SMALL' : 'BIG';
    if (v === 'BIG') bigScore += 1.35;
    else smallScore += 1.35;
    votes.push(v);
    regimeLabelEn = 'Double-Pair (AABB)';
    regimeLabelBn = 'ডাবল-পেয়ার (AABB)';
  } else if (isSingleInPair) {
    const v: 'BIG' | 'SMALL' = streakSide;
    if (v === 'BIG') bigScore += 1.1;
    else smallScore += 1.1;
    votes.push(v);
    regimeLabelEn = 'Pair Completion';
    regimeLabelBn = 'পেয়ার কমপ্লিশন';
  } else if (alternationRatePct >= 60) {
    const v: 'BIG' | 'SMALL' = streakSide === 'BIG' ? 'SMALL' : 'BIG';
    const w = 1.0 + (alternationRatePct - 56) * 0.045;
    if (v === 'BIG') bigScore += w;
    else smallScore += w;
    votes.push(v);
    regimeLabelEn = 'Alternation (ABAB)';
    regimeLabelBn = 'জিগজ্যাগ (ABAB)';
  } else if (streakLength === 2 && alternationRatePct <= 45) {
    const v: 'BIG' | 'SMALL' = streakSide;
    if (v === 'BIG') bigScore += 0.9;
    else smallScore += 0.9;
    votes.push(v);
    regimeLabelEn = 'Trend Momentum';
    regimeLabelBn = 'ট্রেন্ড মোমেন্টাম';
  }

  // 2) Multi-scale EMA mean-reversion
  const emaCombined = emaFast * 0.52 + emaMid * 0.31 + emaSlow * 0.17;
  if (Math.abs(emaCombined) >= 0.09) {
    const rev = Math.abs(emaCombined) * 3.0;
    const v: 'BIG' | 'SMALL' = emaCombined > 0 ? 'SMALL' : 'BIG';
    if (v === 'BIG') bigScore += rev;
    else smallScore += rev;
    votes.push(v);
  }

  // 3) Window count imbalance (last 12 & last 30)
  const w12 = sample.slice(0, 12);
  const w12Imb = w12.filter((r) => r.size === 'BIG').length - w12.length / 2;
  const imbalance30 = bigCount - smallCount;
  if (w12.length >= 8 && Math.abs(w12Imb) >= 2) {
    const v: 'BIG' | 'SMALL' = w12Imb > 0 ? 'SMALL' : 'BIG';
    if (v === 'BIG') bigScore += Math.abs(w12Imb) * 0.28;
    else smallScore += Math.abs(w12Imb) * 0.28;
    votes.push(v);
  }
  if (Math.abs(imbalance30) >= 4) {
    if (imbalance30 > 0) smallScore += Math.abs(imbalance30) * 0.16;
    else bigScore += Math.abs(imbalance30) * 0.16;
  }

  // 4) Bayesian-smoothed 1, 2, 3 & 4-step Markov pattern matching across up to 120 rounds
  const addSizeMarkov = (order: number, weight: number, minSamples: number) => {
    if (sample.length <= order + 2) return;
    let mBig = 0;
    let mSmall = 0;
    for (let i = 1; i + order - 1 < sample.length; i++) {
      let ok = true;
      for (let k = 0; k < order; k++) {
        if (sample[i + k].size !== sample[k].size) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      const recencyW = Math.exp(-i / 65);
      if (sample[i - 1].size === 'BIG') mBig += recencyW;
      else mSmall += recencyW;
    }
    const tot = mBig + mSmall;
    if (tot >= minSamples) {
      const rate = (mBig + 0.85) / (tot + 1.7);
      const reliability = Math.min(1, tot / (minSamples + 4));
      bigScore += (rate - 0.5) * weight * reliability * 2.2;
      smallScore += (0.5 - rate) * weight * reliability * 2.2;
      if (Math.abs(rate - 0.5) >= 0.08) {
        votes.push(rate >= 0.5 ? 'BIG' : 'SMALL');
      }
    }
  };
  addSizeMarkov(1, 0.8, 5);
  addSizeMarkov(2, 1.35, 3.8);
  addSizeMarkov(3, 1.75, 2.5);
  addSizeMarkov(4, 2.05, 1.8);

  const prediction: 'BIG' | 'SMALL' = bigScore >= smallScore ? 'BIG' : 'SMALL';
  const margin = Math.abs(bigScore - smallScore);
  const agreed = votes.filter((v) => v === prediction).length;
  const agreementPct =
    votes.length > 0 ? Math.round((agreed / votes.length) * 100) : 55;
  const confidencePct = Math.min(
    84,
    Math.max(52, Math.round(52 + margin * 5.8 + (agreementPct - 50) * 0.2))
  );

  const summaryEn = `${regimeLabelEn} · Last ${sample.length} rounds analyzed (${bigCount}B/${smallCount}S in 30) · ${agreementPct}% consensus. Statistical estimate only.`;
  const summaryBn = `${regimeLabelBn} · সর্বশেষ ${sample.length}টি রাউন্ড বিশ্লেষণ (৩০-এ ${bigCount}B/${smallCount}S) · ${agreementPct}% ঐকমত্য। এটি পরিসংখ্যানগত অনুমান মাত্র।`;

  return {
    prediction,
    confidencePct,
    bigCount,
    smallCount,
    sampleSize: sample.length,
    streakSide,
    streakLength,
    alternationRatePct,
    regimeLabelEn,
    regimeLabelBn,
    agreementPct,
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
  const sample = history.slice(0, 60);
  const counts = Array.from({ length: 10 }, () => 0);
  for (const r of sample) {
    counts[r.digit] += 1;
  }

  const seed = deterministicHash(`${currentPeriod}:${sample[0]?.period ?? 'init'}`);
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

export function getBaseColor(n: number): 'GREEN' | 'RED' {
  return n % 2 === 0 ? 'RED' : 'GREEN';
}

export function computeColorAnalysis(history: LiveApiRound[]): ColorAnalysis {
  const sample = history.slice(0, 120);
  if (sample.length === 0) {
    return {
      prediction: 'GREEN',
      confidencePct: 50,
      greenCount: 0,
      redCount: 0,
      violetCount: 0,
      streakColor: 'GREEN',
      streakLength: 0,
      transitionNoteEn: 'Waiting for live API history.',
      transitionNoteBn: 'লাইভ API হিস্টোরির অপেক্ষা করা হচ্ছে।',
    };
  }

  const recent30 = sample.slice(0, 30);
  let greenCount = 0;
  let redCount = 0;
  let violetCount = 0;
  for (const r of recent30) {
    if (r.digit === 0 || r.digit === 5) violetCount += 1;
    if (getBaseColor(r.digit) === 'GREEN') greenCount += 1;
    else redCount += 1;
  }

  const calcColorEma = (tau: number) => {
    let eg = 0;
    let er = 0;
    for (let i = 0; i < sample.length; i++) {
      const w = Math.exp(-i / tau);
      if (getBaseColor(sample[i].digit) === 'GREEN') eg += w;
      else er += w;
    }
    return (eg - er) / Math.max(1e-6, eg + er);
  };
  const emaBalance = calcColorEma(8) * 0.54 + calcColorEma(24) * 0.3 + calcColorEma(60) * 0.16;

  const latestColor = getBaseColor(sample[0].digit);
  let streakLength = 0;
  for (const r of sample) {
    if (getBaseColor(r.digit) === latestColor) streakLength += 1;
    else break;
  }

  let flips = 0;
  const w24 = sample.slice(0, 24);
  for (let i = 1; i < w24.length; i++) {
    if (getBaseColor(w24[i].digit) !== getBaseColor(w24[i - 1].digit)) flips += 1;
  }
  const altRate = w24.length > 1 ? flips / (w24.length - 1) : 0.5;

  let greenScore = 0;
  let redScore = 0;

  if (streakLength >= 3) {
    const rev = 1.55 + streakLength * 0.32;
    if (latestColor === 'GREEN') redScore += rev;
    else greenScore += rev;
  } else if (altRate >= 0.58) {
    if (latestColor === 'GREEN') redScore += 1.05;
    else greenScore += 1.05;
  }

  if (Math.abs(emaBalance) >= 0.1) {
    const rev = Math.abs(emaBalance) * 2.8;
    if (emaBalance > 0) redScore += rev;
    else greenScore += rev;
  }

  const imbalance = greenCount - redCount;
  if (Math.abs(imbalance) >= 3) {
    if (imbalance > 0) redScore += Math.abs(imbalance) * 0.25;
    else greenScore += Math.abs(imbalance) * 0.25;
  }

  const recent8 = sample.slice(0, 8);
  const r8Green = recent8.filter((r) => getBaseColor(r.digit) === 'GREEN').length;
  const r8Imb = r8Green - (recent8.length - r8Green);
  if (recent8.length >= 6 && Math.abs(r8Imb) >= 3) {
    if (r8Imb > 0) redScore += Math.abs(r8Imb) * 0.28;
    else greenScore += Math.abs(r8Imb) * 0.28;
  }

  // Bayesian recency-weighted 1, 2, 3, and 4-step Markov transitions for color
  const addColorMarkov = (order: number, weight: number, minSamples: number) => {
    if (sample.length <= order + 2) return;
    let mG = 0;
    let mR = 0;
    for (let i = 1; i + order - 1 < sample.length; i++) {
      let ok = true;
      for (let k = 0; k < order; k++) {
        if (getBaseColor(sample[i + k].digit) !== getBaseColor(sample[k].digit)) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      const recW = Math.exp(-i / 65);
      if (getBaseColor(sample[i - 1].digit) === 'GREEN') mG += recW;
      else mR += recW;
    }
    const tot = mG + mR;
    if (tot >= minSamples) {
      const gRate = (mG + 0.85) / (tot + 1.7);
      const reliability = Math.min(1, tot / (minSamples + 4));
      greenScore += (gRate - 0.5) * weight * reliability * 2.2;
      redScore += (0.5 - gRate) * weight * reliability * 2.2;
    }
  };
  addColorMarkov(1, 0.85, 5);
  addColorMarkov(2, 1.35, 3.8);
  addColorMarkov(3, 1.7, 2.5);
  addColorMarkov(4, 1.95, 1.8);

  if (Math.abs(greenScore - redScore) < 0.12) {
    if (latestColor === 'GREEN') redScore += 0.3;
    else greenScore += 0.3;
  }

  const prediction: 'GREEN' | 'RED' = greenScore >= redScore ? 'GREEN' : 'RED';
  const confidencePct = Math.min(
    83,
    Math.max(52, Math.round(52 + Math.abs(greenScore - redScore) * 5.8))
  );

  return {
    prediction,
    confidencePct,
    greenCount,
    redCount,
    violetCount,
    streakColor: latestColor,
    streakLength,
    transitionNoteEn: `${greenCount}G/${redCount}R (${violetCount}V) · Streak ${streakLength}x ${latestColor}`,
    transitionNoteBn: `${greenCount}G/${redCount}R (${violetCount}V) · ধারা ${streakLength}x ${latestColor}`,
  };
}

export function computeCombinedSignalAnalysis(
  history: LiveApiRound[],
  currentPeriod: string
): CombinedSignalAnalysis {
  const bigSmall = computeBigSmallAnalysis(history);
  const colorInfo = computeColorAnalysis(history);
  const sample = history.slice(0, 120);

  let pairBigScore = bigSmall.prediction === 'BIG' ? 1.65 : 0;
  let pairSmallScore = bigSmall.prediction === 'SMALL' ? 1.65 : 0;
  let pairGreenScore = colorInfo.prediction === 'GREEN' ? 1.65 : 0;
  let pairRedScore = colorInfo.prediction === 'RED' ? 1.65 : 0;

  let jointAgreeDir = false;
  let jointAgreeCol = false;

  if (sample.length >= 8) {
    const curSize = sample[0].size;
    const curColor = getBaseColor(sample[0].digit);
    const pairCounts: Record<string, number> = {
      'BIG:GREEN': 0,
      'BIG:RED': 0,
      'SMALL:GREEN': 0,
      'SMALL:RED': 0,
    };
    let pairTot = 0;
    for (let i = 1; i < sample.length; i++) {
      if (sample[i].size === curSize && getBaseColor(sample[i].digit) === curColor) {
        const recW = Math.exp(-i / 75);
        const nextKey = `${sample[i - 1].size}:${getBaseColor(sample[i - 1].digit)}`;
        pairCounts[nextKey] = (pairCounts[nextKey] || 0) + recW;
        pairTot += recW;
      }
    }
    if (pairTot >= 2.5) {
      const pBG = (pairCounts['BIG:GREEN'] + 0.5) / (pairTot + 2);
      const pBR = (pairCounts['BIG:RED'] + 0.5) / (pairTot + 2);
      const pSG = (pairCounts['SMALL:GREEN'] + 0.5) / (pairTot + 2);
      const pSR = (pairCounts['SMALL:RED'] + 0.5) / (pairTot + 2);
      pairBigScore += (pBG + pBR) * 1.5;
      pairSmallScore += (pSG + pSR) * 1.5;
      pairGreenScore += (pBG + pSG) * 1.5;
      pairRedScore += (pBR + pSR) * 1.5;
      jointAgreeDir = (pBG + pBR >= pSG + pSR ? 'BIG' : 'SMALL') === bigSmall.prediction;
      jointAgreeCol = (pBG + pSG >= pBR + pSR ? 'GREEN' : 'RED') === colorInfo.prediction;
    }
  }

  const direction: 'BIG' | 'SMALL' = pairBigScore >= pairSmallScore ? 'BIG' : 'SMALL';
  const colorPred: 'GREEN' | 'RED' = pairGreenScore >= pairRedScore ? 'GREEN' : 'RED';
  const consensusChecks = [
    true,
    jointAgreeDir,
    jointAgreeCol,
    (bigSmall.agreementPct ?? 55) >= 65,
    bigSmall.streakLength >= 3 || bigSmall.alternationRatePct >= 60,
  ];
  const consensusAgreed = consensusChecks.filter(Boolean).length;
  const consensusTotal = consensusChecks.length;

  const dirConf = Math.min(
    84,
    Math.max(
      52,
      Math.round(
        bigSmall.confidencePct * 0.78 +
          (52 + Math.abs(pairBigScore - pairSmallScore) * 6.0) * 0.22 +
          (jointAgreeDir ? 2 : 0)
      )
    )
  );
  const colorConf = Math.min(
    84,
    Math.max(
      52,
      Math.round(
        colorInfo.confidencePct * 0.78 +
          (52 + Math.abs(pairGreenScore - pairRedScore) * 6.0) * 0.22 +
          (jointAgreeCol ? 2 : 0)
      )
    )
  );

  // Score digits 0–9 with joint direction/color, overdue gap Z-score, EMA balance, and 1/2/3-step digit Markov
  const emaCounts = Array.from({ length: 10 }, () => 0);
  const lastSeen = Array.from({ length: 10 }, () => sample.length + 5);
  const trans1 = Array.from({ length: 10 }, () => 0);
  const trans2 = Array.from({ length: 10 }, () => 0);
  const trans3 = Array.from({ length: 10 }, () => 0);
  const latestDigit = sample[0]?.digit ?? -1;
  const prevDigit = sample[1]?.digit ?? -1;
  const prev2Digit = sample[2]?.digit ?? -1;

  let emaSum = 0;
  let violetRecent = 0;
  for (let i = 0; i < sample.length; i++) {
    const d = sample[i].digit;
    const w = Math.exp(-i / 24);
    emaSum += w;
    emaCounts[d] += w;
    if (i < 15 && (d === 0 || d === 5)) violetRecent += 1;
    if (lastSeen[d] > i) lastSeen[d] = i;
    if (i > 0 && sample[i].digit === latestDigit) {
      const rw = Math.exp(-i / 80);
      trans1[sample[i - 1].digit] += rw;
      if (prevDigit >= 0 && i + 1 < sample.length && sample[i + 1].digit === prevDigit) {
        trans2[sample[i - 1].digit] += rw;
        if (prev2Digit >= 0 && i + 2 < sample.length && sample[i + 2].digit === prev2Digit) {
          trans3[sample[i - 1].digit] += rw;
        }
      }
    }
  }

  const expectedEma = Math.max(0.2, emaSum / 10);
  const seed = deterministicHash(`${currentPeriod}:${sample[0]?.period ?? 'init'}`);
  const trans1Tot = trans1.reduce((a, b) => a + b, 0);
  const trans2Tot = trans2.reduce((a, b) => a + b, 0);
  const trans3Tot = trans3.reduce((a, b) => a + b, 0);

  const scored = Array.from({ length: 10 }, (_, d) => {
    const dSize = getDigitSize(d);
    const dColor = getBaseColor(d);
    const isDirOk = dSize === direction;
    const isColOk = dColor === colorPred;
    const dirMatch = isDirOk ? 3.4 : 0;
    const colorMatch = isColOk ? 2.75 : 0;
    const jointBonus = isDirOk && isColOk ? 1.4 : 0;
    const gapZ = Math.max(-0.6, Math.min(2.8, (lastSeen[d] - 9) / 5.4));
    const emaBalance = Math.max(-1.05, Math.min(1.95, (expectedEma - emaCounts[d]) * 0.95));
    const markov1 = trans1Tot >= 2 ? ((trans1[d] + 0.5) / (trans1Tot + 5)) * 7.0 : 0;
    const markov2 = trans2Tot >= 0.8 ? ((trans2[d] + 0.5) / (trans2Tot + 5)) * 8.8 : 0;
    const markov3 = trans3Tot >= 0.6 ? ((trans3[d] + 0.5) / (trans3Tot + 5)) * 10.2 : 0;
    const repeatPenalty = sample.length > 0 && sample[0].digit === d ? -0.75 : 0;
    const violetAdj = (d === 0 || d === 5) && violetRecent >= 5 ? -0.45 : (d === 0 || d === 5) && violetRecent <= 1 ? 0.35 : 0;
    const tie = ((seed + d * 19) % 97) / 1000;
    return {
      digit: d,
      total:
        dirMatch +
        colorMatch +
        jointBonus +
        gapZ +
        emaBalance +
        markov1 +
        markov2 +
        markov3 +
        repeatPenalty +
        violetAdj +
        tie,
    };
  }).sort((a, b) => b.total - a.total);

  const primary = scored[0].digit;
  const runnerUps = [scored[1].digit, scored[2].digit];
  const combinedConf = Math.min(
    84,
    Math.max(52, Math.round(dirConf * 0.56 + colorConf * 0.44))
  );

  return {
    direction,
    directionConfidencePct: dirConf,
    color: colorPred,
    colorConfidencePct: colorConf,
    digit: primary,
    digitColor: getDigitColor(primary),
    runnerUps,
    confidencePct: combinedConf,
    sampleSize: sample.length,
    bigSmall,
    colorInfo: { ...colorInfo, prediction: colorPred, confidencePct: colorConf },
    regimeLabelEn: bigSmall.regimeLabelEn,
    regimeLabelBn: bigSmall.regimeLabelBn,
    consensusAgreed,
    consensusTotal,
    summaryEn: `${bigSmall.regimeLabelEn} (${consensusAgreed}/${consensusTotal}) · Direction: ${direction} (${dirConf}%) · Color: ${colorPred} (${colorConf}%) · Number: ${primary} (alt: ${runnerUps.join(', ')}). Statistical estimate only.`,
    summaryBn: `${bigSmall.regimeLabelBn} (${consensusAgreed}/${consensusTotal}) · ডিরেকশন: ${direction} (${dirConf}%) · কালার: ${colorPred} (${colorConf}%) · নাম্বার: ${primary} (বিকল্প: ${runnerUps.join(', ')})। পরিসংখ্যানগত অনুমান মাত্র।`,
  };
}

export function loadSignalUsage(uid: string): SignalUsageMap {
  try {
    const raw = localStorage.getItem(SIGNAL_USAGE_KEY);
    if (!raw) return { byDepositMode: {}, byDate: {} };
    const all = JSON.parse(raw) as Record<string, SignalUsageMap>;
    const rec = all?.[uid];
    if (!rec || typeof rec !== 'object') return { byDepositMode: {}, byDate: {} };
    return {
      byDepositMode: rec.byDepositMode && typeof rec.byDepositMode === 'object' ? rec.byDepositMode : {},
      byDate: rec.byDate && typeof rec.byDate === 'object' ? rec.byDate : {},
    };
  } catch {
    return { byDepositMode: {}, byDate: {} };
  }
}

export function recordSignalUsage(
  uid: string,
  depositOrderId: string,
  mode: SignalMode,
  dateKey = getTodayKey()
): SignalUsageMap {
  const current = loadSignalUsage(uid);
  const key = `${depositOrderId}::${mode}`;
  const next: SignalUsageMap = {
    byDepositMode: {
      ...current.byDepositMode,
      [key]: (current.byDepositMode[key] || 0) + 1,
    },
    byDate: {
      ...current.byDate,
      [dateKey]: (current.byDate[dateKey] || 0) + 1,
    },
  };
  try {
    const raw = localStorage.getItem(SIGNAL_USAGE_KEY);
    const all = raw ? (JSON.parse(raw) as Record<string, SignalUsageMap>) : {};
    all[uid] = next;
    localStorage.setItem(SIGNAL_USAGE_KEY, JSON.stringify(all));
  } catch {
    // ignore storage errors
  }
  return next;
}

// Visible signal history is intentionally NOT accumulated in persistent storage.
export function loadSignalLog(_uid: string): SignalLogEntry[] {
  try {
    localStorage.removeItem(SIGNAL_LOG_KEY);
  } catch {
    // ignore storage errors
  }
  return [];
}

export function saveSignalLog(_uid: string, _entries: SignalLogEntry[]) {
  // No-op: user requested signal history not be stored permanently
}

export function clearSignalLog(uid: string) {
  try {
    const raw = localStorage.getItem(SIGNAL_LOG_KEY);
    if (!raw) return;
    const map = JSON.parse(raw) as Record<string, SignalLogEntry[]>;
    delete map[uid];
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
  usageSource: SignalLogEntry[] | SignalUsageMap,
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

  if (Array.isArray(usageSource)) {
    for (const entry of usageSource) {
      const key = `${entry.depositOrderId}::${entry.mode}`;
      usedByKey.set(key, (usedByKey.get(key) || 0) + 1);
      if (entry.dateKey === todayKey) {
        todayUsedSignals += 1;
      }
    }
  } else {
    for (const [key, count] of Object.entries(usageSource.byDepositMode)) {
      usedByKey.set(key, count);
    }
    todayUsedSignals = usageSource.byDate[todayKey] || 0;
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
      // ৳500+ deposits unlock Number signals ONLY (1 per ৳500)
      const numTotal = Math.floor(dep.amount / 500);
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
    } else if (dep.amount >= 100) {
      // Below ৳500 deposits unlock BIG/SMALL signals ONLY (1 per ৳100 deposited)
      const bsTotal = Math.floor(dep.amount / 100);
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
