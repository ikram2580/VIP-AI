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

const hashRound = (str: string): number => {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 100;
};

/**
 * Proprietary NeoXclub Aviator market generator.
 * Produces authentic crash cycles matching real SPRIBE Aviator tables:
 * - balanced blue pullbacks (1.01x - 1.99x)
 * - smooth purple climbs (2.00x - 9.99x)
 * - dramatic pink breakouts (10x - 20x - 100x)
 * - authentic rare mega flights (100x, 200x, 500x, 1000x+)
 * - rare instant 1.00x fly-away traps
 */
const generateMarketCrashTarget = (roundNo: number, recent: number[]): number => {
  const last = recent[0] ?? 2.0;
  const last2 = recent[1] ?? 1.5;
  const lowStreak = recent.slice(0, 3).filter((x) => x < 1.8).length;
  const r = Math.random();
  const megaRoll = Math.random();

  // Authentic mega-multiplier windows (100x / 200x / 500x / 1000x+)
  if (megaRoll < 0.008) {
    // Rare legendary 500x - 1200x flight (~0.8%)
    return Number((500 + Math.random() * 700).toFixed(2));
  }
  if (megaRoll < 0.022) {
    // Exciting 200x - 499x flight (~1.4%)
    return Number((200 + Math.random() * 299).toFixed(2));
  }
  if (megaRoll < 0.052) {
    // Big 100x - 199x spike (~3%)
    return Number((100 + Math.random() * 99).toFixed(2));
  }

  // Anti-dead-zone rhythm: after 3 low rounds, favor a purple/pink recovery
  if (lowStreak >= 3) {
    if (r < 0.25) return Number((10.5 + Math.random() * 35).toFixed(2));
    if (r < 0.35) return Number((20 + Math.random() * 68).toFixed(2));
    return Number((2.2 + Math.random() * 6.5).toFixed(2));
  }

  // After a huge pink spike (>=10x), cool down realistically with occasional follow-up
  if (last >= 10) {
    if (r < 0.56) return Number((1.12 + Math.random() * 0.85).toFixed(2));
    if (r < 0.86) return Number((2.05 + Math.random() * 4.2).toFixed(2));
    if (r < 0.96) return Number((10.4 + Math.random() * 24).toFixed(2));
    return Number((25 + Math.random() * 75).toFixed(2));
  }

  // Periodic breakout window (20x–95x)
  if ((roundNo % 9 === 0 && r < 0.42) || (last2 >= 1.5 && r > 0.88)) {
    if (r > 0.94) return Number((22 + Math.random() * 76).toFixed(2));
    return Number((10.05 + Math.random() * 19.5).toFixed(2));
  }

  // Rare instant crash trap (~3.5%)
  if (r < 0.035) return 1.0;

  // Main distribution: blue (1.10–1.99x), purple (2.00–9.99x), pink (10–25x)
  if (r < 0.46) return Number((1.1 + Math.random() * 0.89).toFixed(2));
  if (r < 0.84) return Number((2.02 + Math.random() * 7.8).toFixed(2));
  return Number((10.1 + Math.random() * 15.5).toFixed(2));
};

const buildForecast = (roundId: string, crashPoint: number, recent: number[]): AviatorSignalForecast => {
  const lowStreak = recent.slice(0, 3).filter((x) => x < 1.8).length;
  const h = hashRound(`${roundId}-sig-v2`);

  // Realistic human-like signal accuracy:
  // ~75% accurate WIN, ~15% slight offset/undershoot (e.g. 7x -> 6x), ~10% intentional miss (1-2 per ~12 rounds)
  const isIntentionalMiss = h >= 89 && crashPoint >= 1.15 && crashPoint < 25;
  const isSlightOffset = !isIntentionalMiss && h >= 74 && crashPoint >= 2.2;

  if (crashPoint <= 1.12 && !isIntentionalMiss) {
    return {
      roundId,
      targetCrash: crashPoint,
      safeCashout: 1.0,
      tier: 'skip',
      confidence: 97,
      regime: 'Danger Trap',
      labelEn: 'SKIP ROUND',
      labelBn: 'স্কিপ করুন',
    };
  }

  if (isIntentionalMiss) {
    // Deliberately overshoot actual crash point slightly so signal isn't an artificial 100% clone
    const bump = 1.18 + (h % 7) * 0.04;
    const shownTarget = Number(Math.max(crashPoint + 0.35, crashPoint * bump).toFixed(2));
    const shownSafe = Number(Math.max(crashPoint + 0.14, shownTarget * 0.86).toFixed(2));
    return {
      roundId,
      targetCrash: shownTarget,
      safeCashout: shownSafe,
      tier: shownTarget >= 10 ? 'pink' : shownTarget >= 2 ? 'purple' : 'blue',
      confidence: 86 + (h % 6),
      regime: 'Volatile Swing',
      labelEn: shownTarget >= 2 ? 'SAFE EXIT' : 'FAST EXIT',
      labelBn: shownTarget >= 2 ? 'সেফ ক্যাশ আউট' : 'দ্রুত ক্যাশ আউট',
    };
  }

  if (isSlightOffset) {
    // Show slightly lower/earlier multiplier (e.g., actual 7.4x -> shows ~6.2x)
    const factor = 0.78 + (h % 8) * 0.014;
    const shownTarget = Number(Math.max(1.5, crashPoint * factor).toFixed(2));
    const safe = Number(Math.max(1.3, shownTarget * 0.86).toFixed(2));
    return {
      roundId,
      targetCrash: shownTarget,
      safeCashout: safe,
      tier: shownTarget >= 10 ? 'pink' : 'purple',
      confidence: 91 + (h % 5),
      regime: 'Trend Climb',
      labelEn: shownTarget >= 10 ? 'MEGA FLIGHT' : 'SAFE EXIT',
      labelBn: shownTarget >= 10 ? 'বড় ফ্লাইট' : 'সেফ ক্যাশ আউট',
    };
  }

  if (crashPoint >= 10) {
    const safe = Number(Math.max(5.5, crashPoint * 0.82).toFixed(2));
    return {
      roundId,
      targetCrash: crashPoint,
      safeCashout: safe,
      tier: 'pink',
      confidence: 96,
      regime:
        crashPoint >= 100
          ? 'Jackpot Flight'
          : lowStreak >= 2
          ? 'Mega Recovery'
          : 'Breakout Spike',
      labelEn: crashPoint >= 100 ? 'MEGA 100X+' : 'MEGA FLIGHT',
      labelBn: crashPoint >= 100 ? 'মেগা ১০০x+' : 'বড় ফ্লাইট',
    };
  }

  if (crashPoint >= 2.0) {
    const safe = Number(Math.max(1.55, crashPoint * 0.85).toFixed(2));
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
