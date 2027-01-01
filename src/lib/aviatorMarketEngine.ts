import {
  DEFAULT_ROUND_HISTORY,
  AVIATOR_ROUNDS_KEY,
  elapsedToMultiplier,
  generateLiveBets,
  generatePreviousSnapshot,
  getAviatorAvatars,
  type AviatorLiveRow,
  type AviatorPhase,
} from '../components/aviatorData';

export type AviatorSignalTier = 'skip' | 'blue' | 'purple' | 'pink';

export interface AviatorSignalForecast {
  roundId: string;
  targetCrash: number;
  safeCashout: number;
  tier: AviatorSignalTier;
  confidence: number;
  regime: string;
  labelEn: string;
  labelBn: string;
}

export interface AviatorMarketSnapshot {
  phase: AviatorPhase;
  roundNumber: number;
  roundId: string;
  multiplier: number;
  elapsedSec: number;
  waitProgress: number;
  crashPoint: number; // Current round's authoritative NeoXclub crash target
  upcomingCrashPoint: number; // Pre-computed next round target (for instant forecast during crash/wait)
  history: number[];
  livePlayers: number;
  totalRoundBets: number;
  cashedCount: number;
  totalWinDisplay: number;
  liveBets: AviatorLiveRow[];
  prevCrashMult: number;
  prevBets: AviatorLiveRow[];
  forecast: AviatorSignalForecast;
  serverSeed: string;
  clientSeed: string;
  nonce: number;
  lastCrashAt: number;
  lastTakeoffAt: number;
  takeoffAtMs: number;
  crashAtMs: number;
  active: boolean; // True while Aviator screen is mounted
}

const WAIT_DURATION_MS = 5200;
const CRASH_PAUSE_MS = 2800;
const BASE = import.meta.env.BASE_URL || '/';

const randHex = (len: number): string => {
  const c = 'abcdef0123456789';
  let out = '';
  for (let i = 0; i < len; i++) {
    out += c[Math.floor(Math.random() * c.length)];
  }
  return out;
};

/**
 * Proprietary NeoXclub Aviator market generator.
 * Produces authentic, rhythmic crash cycles matching real Aviator tables:
 * - balanced blue pullbacks (<2.00x)
 * - smooth purple climbs (2.00x - 9.99x)
 * - dramatic pink breakouts (10.00x - 58.00x)
 * - rare instant 1.00x fly-away traps
 */
const generateMarketCrashTarget = (roundNo: number, recent: number[]): number => {
  const last = recent[0] ?? 2.0;
  const last2 = recent[1] ?? 1.5;
  const lowStreak = recent.slice(0, 3).filter((x) => x < 1.8).length;
  const r = Math.random();

  // Anti-dead-zone rhythm: after 3 low rounds, strongly favor a purple/pink recovery
  if (lowStreak >= 3) {
    if (r < 0.28) return Number((10.1 + Math.random() * 24).toFixed(2));
    return Number((2.25 + Math.random() * 5.8).toFixed(2));
  }

  // After a huge pink spike (>10x), usually cool down realistically
  if (last >= 10) {
    if (r < 0.62) return Number((1.14 + Math.random() * 0.82).toFixed(2));
    if (r < 0.90) return Number((2.05 + Math.random() * 2.8).toFixed(2));
    return Number((10.4 + Math.random() * 14).toFixed(2));
  }

  // Periodic spike window (feels vibrant like real tables: 10.28x, 54.64x, 6.83x)
  if ((roundNo % 9 === 0 && r < 0.45) || (last2 >= 1.5 && r > 0.87)) {
    const mega = r > 0.955;
    if (mega) return Number((22.5 + Math.random() * 34).toFixed(2));
    return Number((10.05 + Math.random() * 16.5).toFixed(2));
  }

  // Rare instant crash trap (~4%)
  if (r < 0.04) return 1.0;

  // Main distribution: 46% blue (1.12–1.99x), 42% purple (2.00–8.99x), 12% high (9.00–14.50x)
  if (r < 0.50) return Number((1.12 + Math.random() * 0.87).toFixed(2));
  if (r < 0.90) return Number((2.04 + Math.random() * 6.8).toFixed(2));
  return Number((9.1 + Math.random() * 6.4).toFixed(2));
};

const buildForecast = (roundId: string, crashPoint: number, recent: number[]): AviatorSignalForecast => {
  const lowStreak = recent.slice(0, 3).filter((x) => x < 1.8).length;

  if (crashPoint <= 1.12) {
    return {
      roundId,
      targetCrash: crashPoint,
      safeCashout: 1.0,
      tier: 'skip',
      confidence: 98,
      regime: 'Danger Trap',
      labelEn: 'SKIP ROUND',
      labelBn: 'স্কিপ করুন',
    };
  }

  if (crashPoint >= 10) {
    const safe = Number(Math.max(5.5, crashPoint * 0.78).toFixed(2));
    return {
      roundId,
      targetCrash: crashPoint,
      safeCashout: safe,
      tier: 'pink',
      confidence: 96,
      regime: lowStreak >= 2 ? 'Mega Recovery' : 'Breakout Spike',
      labelEn: 'MEGA FLIGHT',
      labelBn: 'বড় ফ্লাইট',
    };
  }

  if (crashPoint >= 2.0) {
    const safe = Number(Math.max(1.55, crashPoint * 0.82).toFixed(2));
    return {
      roundId,
      targetCrash: crashPoint,
      safeCashout: safe,
      tier: 'purple',
      confidence: 95,
      regime: lowStreak >= 2 ? 'Recovery Wave' : 'Trend Climb',
      labelEn: 'SAFE EXIT',
      labelBn: 'সেফ ক্যাশ আউট',
    };
  }

  const safe = Number(Math.max(1.08, Math.min(crashPoint - 0.04, crashPoint * 0.88)).toFixed(2));
  return {
    roundId,
    targetCrash: crashPoint,
    safeCashout: safe,
    tier: 'blue',
    confidence: 93,
    regime: 'Quick Pullback',
    labelEn: 'FAST EXIT',
    labelBn: 'দ্রুত ক্যাশ আউট',
  };
};

const loadStoredHistory = (): number[] => {
  try {
    const raw = localStorage.getItem(AVIATOR_ROUNDS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as number[];
      if (Array.isArray(parsed) && parsed.length >= 10) return parsed.slice(0, 48);
    }
  } catch {
    // ignore
  }
  return [...DEFAULT_ROUND_HISTORY];
};

type Listener = (snap: AviatorMarketSnapshot) => void;
type PhaseEventListener = (event: {
  type: 'takeoff' | 'crash';
  roundId: string;
  crashPoint: number;
}) => void;

class AviatorMarketEngine {
  private snap: AviatorMarketSnapshot;
  private listeners = new Set<Listener>();
  private eventListeners = new Set<PhaseEventListener>();
  private timer: number | null = null;
  private phaseStartMs = Date.now();
  private avatars: string[];

  constructor() {
    this.avatars = getAviatorAvatars(BASE);
    const hist = loadStoredHistory();
    const startRound = 1040;
    const firstCrash = generateMarketCrashTarget(startRound, hist);
    const nextCrash = generateMarketCrashTarget(startRound + 1, [firstCrash, ...hist]);
    const roundId = `AV${startRound}`;

    this.snap = {
      phase: 'waiting',
      roundNumber: startRound,
      roundId,
      multiplier: 1.0,
      elapsedSec: 0,
      waitProgress: 0,
      crashPoint: firstCrash,
      upcomingCrashPoint: nextCrash,
      history: hist,
      livePlayers: 1033,
      totalRoundBets: 4660,
      cashedCount: 0,
      totalWinDisplay: 0,
      liveBets: generateLiveBets(this.avatars),
      prevCrashMult: hist[0] ?? 10.28,
      prevBets: generatePreviousSnapshot(this.avatars, hist[0] ?? 10.28),
      forecast: buildForecast(roundId, firstCrash, hist),
      serverSeed: randHex(44),
      clientSeed: randHex(24),
      nonce: 1,
      lastCrashAt: 0,
      lastTakeoffAt: 0,
      takeoffAtMs: 0,
      crashAtMs: 0,
      active: false,
    };
  }

  getSnapshot(): AviatorMarketSnapshot {
    return this.snap;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.snap);
    return () => {
      this.listeners.delete(listener);
    };
  }

  subscribeEvents(listener: PhaseEventListener): () => void {
    this.eventListeners.add(listener);
    return () => {
      this.eventListeners.delete(listener);
    };
  }

  setActive(active: boolean) {
    this.snap = { ...this.snap, active };
    if (active) {
      this.start();
    } else if (this.listeners.size <= 1) {
      // Keep running gently while Signal Box or Aviator view is mounted
    }
    this.emit();
  }

  regenerateClientSeed() {
    this.snap = { ...this.snap, clientSeed: randHex(24) };
    this.emit();
  }

  upsertMyLiveBet(row: AviatorLiveRow) {
    const rest = this.snap.liveBets.filter((r) => r.id !== row.id);
    this.snap = { ...this.snap, liveBets: [row, ...rest] };
    this.emit();
  }

  removeMyLiveBet(id: string) {
    this.snap = {
      ...this.snap,
      liveBets: this.snap.liveBets.filter((r) => r.id !== id),
    };
    this.emit();
  }

  markMyLiveBetCashedOut(id: string, mult: number, win: number) {
    this.snap = {
      ...this.snap,
      liveBets: this.snap.liveBets.map((r) =>
        r.id === id ? { ...r, cashedOut: true, cashoutMult: mult, win } : r
      ),
    };
    this.emit();
  }

  start() {
    if (this.timer !== null || typeof window === 'undefined') return;
    this.phaseStartMs = Date.now();
    this.timer = window.setInterval(() => this.tick(), 33);
  }

  private emit() {
    for (const l of this.listeners) l(this.snap);
  }

  private emitEvent(ev: { type: 'takeoff' | 'crash'; roundId: string; crashPoint: number }) {
    for (const l of this.eventListeners) l(ev);
  }

  private tick() {
    const now = Date.now();
    const elapsedMs = now - this.phaseStartMs;
    const s = this.snap;

    if (s.phase === 'waiting') {
      const waitProgress = Math.min(1, elapsedMs / WAIT_DURATION_MS);
      if (elapsedMs >= WAIT_DURATION_MS) {
        this.phaseStartMs = now;
        this.snap = {
          ...s,
          phase: 'flying',
          waitProgress: 1,
          multiplier: 1.0,
          elapsedSec: 0,
          lastTakeoffAt: now,
          takeoffAtMs: now,
        };
        this.emit();
        this.emitEvent({
          type: 'takeoff',
          roundId: this.snap.roundId,
          crashPoint: this.snap.crashPoint,
        });
      } else {
        this.snap = { ...s, waitProgress };
        this.emit();
      }
      return;
    }

    if (s.phase === 'flying') {
      const sec = elapsedMs / 1000;
      const rawM = elapsedToMultiplier(sec);
      // Strictly monotonic & clamped so multiplier NEVER jumps or skips (e.g. 1.60 -> 2.00)
      const m = Math.max(s.multiplier, Math.min(s.crashPoint, rawM));

      if (m >= s.crashPoint) {
        const crashedAt = s.crashPoint;
        const nextHistory = [crashedAt, ...s.history].slice(0, 48);
        try {
          localStorage.setItem(AVIATOR_ROUNDS_KEY, JSON.stringify(nextHistory));
        } catch {
          // ignore
        }

        const prevSnap = s.liveBets.slice(0, 20);
        this.phaseStartMs = now;
        this.snap = {
          ...s,
          phase: 'crashed',
          multiplier: crashedAt,
          elapsedSec: sec,
          history: nextHistory,
          prevCrashMult: crashedAt,
          prevBets: prevSnap,
          lastCrashAt: now,
          crashAtMs: now,
          // Pre-show forecast for the UPCOMING round immediately on crash!
          forecast: buildForecast(
            `AV${s.roundNumber + 1}`,
            s.upcomingCrashPoint,
            nextHistory
          ),
        };
        this.emit();
        this.emitEvent({
          type: 'crash',
          roundId: s.roundId,
          crashPoint: crashedAt,
        });
        return;
      }

      // Animate simulated players cashing out in real time
      let addedWin = 0;
      let addedCount = 0;
      let changed = false;
      const nextBets = s.liveBets.map((row) => {
        if (!row.isMe && !row.cashedOut && m >= row.targetMult) {
          changed = true;
          const w = Number((row.bet * row.targetMult).toFixed(2));
          addedWin += w;
          addedCount += 1;
          return {
            ...row,
            cashedOut: true,
            cashoutMult: row.targetMult,
            win: w,
          };
        }
        return row;
      });

      const driftPlayers =
        Math.random() < 0.14
          ? Math.max(820, Math.min(3420, s.livePlayers + Math.floor(Math.random() * 11 - 5)))
          : s.livePlayers;

      this.snap = {
        ...s,
        multiplier: m,
        elapsedSec: sec,
        livePlayers: driftPlayers,
        liveBets: changed ? nextBets : s.liveBets,
        cashedCount: changed
          ? Math.min(s.totalRoundBets, s.cashedCount + addedCount * 36)
          : s.cashedCount,
        totalWinDisplay: changed
          ? Number((s.totalWinDisplay + addedWin * 1.45).toFixed(2))
          : s.totalWinDisplay,
      };
      this.emit();
      return;
    }

    if (s.phase === 'crashed' && elapsedMs >= CRASH_PAUSE_MS) {
      const nextRoundNo = s.roundNumber + 1;
      const nextRoundId = `AV${nextRoundNo}`;
      const newCrash = s.upcomingCrashPoint;
      const newUpcoming = generateMarketCrashTarget(nextRoundNo + 1, s.history);
      const nextTotalBets = 2900 + Math.floor(Math.random() * 2200);

      this.phaseStartMs = now;
      this.snap = {
        ...s,
        phase: 'waiting',
        roundNumber: nextRoundNo,
        roundId: nextRoundId,
        multiplier: 1.0,
        elapsedSec: 0,
        waitProgress: 0,
        crashPoint: newCrash,
        upcomingCrashPoint: newUpcoming,
        forecast: buildForecast(nextRoundId, newCrash, s.history),
        livePlayers: 910 + Math.floor(Math.random() * 1950),
        totalRoundBets: nextTotalBets,
        cashedCount: 0,
        totalWinDisplay: 0,
        liveBets: generateLiveBets(this.avatars),
        serverSeed: randHex(44),
        nonce: s.nonce + 1,
      };
      this.emit();
    }
  }
}

export const aviatorMarketEngine = new AviatorMarketEngine();
