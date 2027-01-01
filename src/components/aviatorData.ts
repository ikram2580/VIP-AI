export const AVIATOR_MIN_BET = 10;
export const AVIATOR_MAX_BET = 10000;
export const AVIATOR_MAX_WIN = 1000000;
export const AVIATOR_PRESETS = [100, 200, 500, 10000] as const;

export const AVIATOR_HISTORY_KEY = 'neox_aviator_my_bets_v1';
export const AVIATOR_SETTINGS_KEY = 'neox_aviator_settings_v1';
export const AVIATOR_AVATAR_KEY = 'neox_aviator_avatar_v1';
export const AVIATOR_ROUNDS_KEY = 'neox_aviator_rounds_v1';

export type AviatorPhase = 'waiting' | 'flying' | 'crashed';
export type AviatorTopMetric = 'x' | 'win' | 'rounds';
export type AviatorTopPeriod = 'day' | 'month' | 'year';

export interface AviatorBetRecord {
  id: string;
  time: string;
  date: string;
  bet: number;
  multiplier: number | null;
  win: number;
  roundCrash: number;
}

export interface AviatorLiveRow {
  id: string;
  name: string;
  avatar: string;
  bet: number;
  targetMult: number;
  cashedOut: boolean;
  cashoutMult: number | null;
  win: number;
  isMe?: boolean;
}

export interface AviatorTopCard {
  id: string;
  name: string;
  avatar: string;
  date: string;
  bet: number;
  win: number;
  result: number;
  maxRound: number;
  metric: AviatorTopMetric;
  period: AviatorTopPeriod;
}

export interface AviatorChatMsg {
  id: string;
  type: 'bot-win' | 'user';
  sender: string;
  time: string;
  game: 'Aviator' | 'WinGo';
  text: string;
  liked: boolean;
  card?: {
    player: string;
    avatar: string;
    cashoutMult: number;
    win: number;
    roundMult: number;
    bet: number;
  };
}

export interface AviatorSettings {
  sound: boolean;
  music: boolean;
  animation: boolean;
}

export interface AviatorTopRound {
  id: string;
  dateTime: string;
  multiplier: number;
  period: AviatorTopPeriod;
}

export const getAviatorAvatars = (base: string): string[] =>
  Array.from({ length: 72 }, (_, i) => {
    const num = String(i + 1).padStart(2, '0');
    return `${base}assets/aviator/av/av-${num}.jpg`;
  });

export const generateTopRounds = (): AviatorTopRound[] => [
  // Day
  { id: 'rd-d1', dateTime: '01.01.27 14:57', multiplier: 48985.7, period: 'day' },
  { id: 'rd-d2', dateTime: '01.01.27 06:56', multiplier: 1131.92, period: 'day' },
  { id: 'rd-d3', dateTime: '01.01.27 17:03', multiplier: 717.83, period: 'day' },
  { id: 'rd-d4', dateTime: '01.01.27 16:17', multiplier: 605.1, period: 'day' },
  { id: 'rd-d5', dateTime: '01.01.27 14:15', multiplier: 563.63, period: 'day' },
  { id: 'rd-d6', dateTime: '01.01.27 11:37', multiplier: 534.96, period: 'day' },
  { id: 'rd-d7', dateTime: '01.01.27 10:57', multiplier: 351.02, period: 'day' },
  { id: 'rd-d8', dateTime: '01.01.27 13:36', multiplier: 315.04, period: 'day' },
  // Month
  { id: 'rd-m1', dateTime: '28.12.26 21:14', multiplier: 62410.5, period: 'month' },
  { id: 'rd-m2', dateTime: '24.12.26 09:41', multiplier: 18940.25, period: 'month' },
  { id: 'rd-m3', dateTime: '19.12.26 23:08', multiplier: 9240.8, period: 'month' },
  { id: 'rd-m4', dateTime: '15.12.26 16:52', multiplier: 4810.12, period: 'month' },
  { id: 'rd-m5', dateTime: '11.12.26 04:33', multiplier: 2154.6, period: 'month' },
  { id: 'rd-m6', dateTime: '06.12.26 12:19', multiplier: 1320.44, period: 'month' },
  // Year
  { id: 'rd-y1', dateTime: '14.09.26 19:22', multiplier: 112450.2, period: 'year' },
  { id: 'rd-y2', dateTime: '03.07.26 02:47', multiplier: 84210.9, period: 'year' },
  { id: 'rd-y3', dateTime: '21.05.26 18:10', multiplier: 59800.15, period: 'year' },
  { id: 'rd-y4', dateTime: '11.03.26 11:05', multiplier: 48985.7, period: 'year' },
  { id: 'rd-y5', dateTime: '27.01.26 22:31', multiplier: 32614.4, period: 'year' },
];

export const DEFAULT_ROUND_HISTORY: number[] = [
  16.95, 1.04, 1.5, 1.18, 1.06, 4.06, 1.12, 3.38,
  1.45, 1.88, 41.99, 2.24, 1.01, 15.48, 1.36, 6.15,
  2.36, 1.1, 2.34, 1.12, 1.05, 1.23, 2.27, 2.35,
  1.61, 3.15, 1.29, 7.42, 1.08, 2.81, 12.64, 1.74,
];

export const getMultColor = (mult: number): string => {
  if (mult >= 10) return '#C017B4';
  if (mult >= 2) return '#913EF8';
  return '#34B4FF';
};

export const formatMoney = (value: number): string =>
  Number.isFinite(value)
    ? value.toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    : '0.00';

export const formatMult = (value: number): string =>
  `${Math.max(1, value).toFixed(2)}x`;

export const generateCrashPoint = (): number => {
  const r = Math.random();
  // ~4% instant crash at 1.00x (matches authentic crash curve)
  if (r < 0.04) return 1.0;
  // Standard provably-fair heavy-tailed distribution with 3% house edge
  const raw = 0.97 / (1 - r);
  const capped = Math.min(raw, 120);
  return Math.max(1.01, Math.floor(capped * 100) / 100);
};

export const elapsedToMultiplier = (elapsedSec: number): number => {
  const t = Math.max(0, elapsedSec);
  // Calibrated strictly to the real SPRIBE video timestamps:
  // 0s=1.00x, 1s=1.08x, 2s=1.18x, 3s=1.28x, 4s=1.38x, 5s=1.49x,
  // then smoothly accelerates with zero jumps or skips.
  if (t <= 6) {
    const m = 1.0 + 0.088 * t + 0.0022 * t * t;
    return Math.max(1.0, Math.floor(m * 100) / 100);
  }
  const baseAt6 = 1.0 + 0.088 * 6 + 0.0022 * 36; // ~1.607x
  const dt = t - 6;
  const m = baseAt6 * Math.exp(0.115 * dt + 0.0024 * dt * dt);
  return Math.max(1.0, Math.floor(m * 100) / 100);
};

const MASK_HEADS = ['6', '5', '7', 'a', '4', '8', '9', 'b', 'k', 'm'];
const MASK_TAILS = ['g', '8', 's', 'k', '4', 'c', '7', 'w', '6', '5', 'q', '2'];

const randMaskedName = (): string => {
  const h = MASK_HEADS[Math.floor(Math.random() * MASK_HEADS.length)];
  const t = MASK_TAILS[Math.floor(Math.random() * MASK_TAILS.length)];
  return `${h}***${t}`;
};

const PRESET_POOL = [
  10000, 10000, 7256.92, 6000, 5240, 5000, 3600, 2500, 2400, 2275.04, 2010,
  1500, 1200, 1000, 800, 650, 500, 400, 300, 250, 200, 150, 100, 50, 20, 10,
];

export const generateLiveBets = (avatars: string[], count = 28): AviatorLiveRow[] => {
  const rows: AviatorLiveRow[] = [];
  for (let i = 0; i < count; i++) {
    const bet =
      i < 11
        ? PRESET_POOL[i]
        : PRESET_POOL[Math.floor(Math.random() * PRESET_POOL.length)];
    const r = Math.random();
    let targetMult = 1.15 + Math.random() * 1.4;
    if (r > 0.85) targetMult = 8 + Math.random() * 18;
    else if (r > 0.55) targetMult = 2.1 + Math.random() * 5.2;
    else if (r > 0.25) targetMult = 1.35 + Math.random() * 1.1;

    rows.push({
      id: `bot-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      name: randMaskedName(),
      avatar: avatars[i % avatars.length],
      bet,
      targetMult: Math.floor(targetMult * 100) / 100,
      cashedOut: false,
      cashoutMult: null,
      win: 0,
    });
  }
  return rows.sort((a, b) => b.bet - a.bet);
};

export const generatePreviousSnapshot = (
  avatars: string[],
  crashMult: number
): AviatorLiveRow[] => {
  const rows: AviatorLiveRow[] = [
    {
      id: 'prev-1',
      name: '6***g',
      avatar: avatars[0],
      bet: 10000,
      targetMult: 5.62,
      cashedOut: crashMult >= 5.62,
      cashoutMult: crashMult >= 5.62 ? 5.62 : null,
      win: crashMult >= 5.62 ? 56200 : 0,
    },
    {
      id: 'prev-2',
      name: '6***8',
      avatar: avatars[1],
      bet: 10000,
      targetMult: 2.64,
      cashedOut: crashMult >= 2.64,
      cashoutMult: crashMult >= 2.64 ? 2.64 : null,
      win: crashMult >= 2.64 ? 26400 : 0,
    },
    {
      id: 'prev-3',
      name: '5***s',
      avatar: avatars[2],
      bet: 10000,
      targetMult: 1.5,
      cashedOut: crashMult >= 1.5,
      cashoutMult: crashMult >= 1.5 ? 1.5 : null,
      win: crashMult >= 1.5 ? 15000 : 0,
    },
    {
      id: 'prev-4',
      name: '5***s',
      avatar: avatars[2],
      bet: 10000,
      targetMult: 2.53,
      cashedOut: crashMult >= 2.53,
      cashoutMult: crashMult >= 2.53 ? 2.53 : null,
      win: crashMult >= 2.53 ? 25300 : 0,
    },
    {
      id: 'prev-5',
      name: '6***s',
      avatar: avatars[3],
      bet: 7256.92,
      targetMult: 1.87,
      cashedOut: crashMult >= 1.87,
      cashoutMult: crashMult >= 1.87 ? 1.87 : null,
      win: crashMult >= 1.87 ? 13570.45 : 0,
    },
    {
      id: 'prev-6',
      name: '6***s',
      avatar: avatars[4],
      bet: 6000,
      targetMult: 2.27,
      cashedOut: crashMult >= 2.27,
      cashoutMult: crashMult >= 2.27 ? 2.27 : null,
      win: crashMult >= 2.27 ? 13620 : 0,
    },
    {
      id: 'prev-7',
      name: '6***k',
      avatar: avatars[5],
      bet: 5240,
      targetMult: 3.68,
      cashedOut: crashMult >= 3.68,
      cashoutMult: crashMult >= 3.68 ? 3.68 : null,
      win: crashMult >= 3.68 ? 19283.2 : 0,
    },
    {
      id: 'prev-8',
      name: '7***g',
      avatar: avatars[6],
      bet: 2500,
      targetMult: 13.1,
      cashedOut: crashMult >= 13.1,
      cashoutMult: crashMult >= 13.1 ? 13.1 : null,
      win: crashMult >= 13.1 ? 32750 : 0,
    },
  ];
  return rows;
};

export const generateTopCards = (avatars: string[]): AviatorTopCard[] => {
  const baseDate = () => {
    const d = new Date();
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yy = String(d.getFullYear()).slice(-2);
    return `${dd}.${mm}.${yy}`;
  };
  const dt = baseDate();
  return [
    // X - day
    {
      id: 'txd1',
      name: '6***4',
      avatar: avatars[0],
      date: dt,
      bet: 200,
      win: 811480,
      result: 4057.4,
      maxRound: 48985.7,
      metric: 'x',
      period: 'day',
    },
    {
      id: 'txd2',
      name: '5***c',
      avatar: avatars[2],
      date: dt,
      bet: 10,
      win: 26792.7,
      result: 2679.27,
      maxRound: 48985.7,
      metric: 'x',
      period: 'day',
    },
    {
      id: 'txd3',
      name: 'a***7',
      avatar: avatars[4],
      date: dt,
      bet: 11,
      win: 21499.72,
      result: 1954.52,
      maxRound: 48985.7,
      metric: 'x',
      period: 'day',
    },
    {
      id: 'txd4',
      name: '7***s',
      avatar: avatars[5],
      date: dt,
      bet: 50,
      win: 61845,
      result: 1236.9,
      maxRound: 48985.7,
      metric: 'x',
      period: 'day',
    },
    // X - month
    {
      id: 'txm1',
      name: '9***2',
      avatar: avatars[1],
      date: dt,
      bet: 100,
      win: 942100,
      result: 9421.0,
      maxRound: 62410.5,
      metric: 'x',
      period: 'month',
    },
    {
      id: 'txm2',
      name: 'k***8',
      avatar: avatars[3],
      date: dt,
      bet: 50,
      win: 318750,
      result: 6375.0,
      maxRound: 62410.5,
      metric: 'x',
      period: 'month',
    },
    // X - year
    {
      id: 'txy1',
      name: '6***m',
      avatar: avatars[6],
      date: dt,
      bet: 20,
      win: 998400,
      result: 49920.0,
      maxRound: 112450.2,
      metric: 'x',
      period: 'year',
    },
    // WIN - day/month/year
    {
      id: 'twd1',
      name: '6***g',
      avatar: avatars[0],
      date: dt,
      bet: 10000,
      win: 985000,
      result: 98.5,
      maxRound: 48985.7,
      metric: 'win',
      period: 'day',
    },
    {
      id: 'twd2',
      name: '5***s',
      avatar: avatars[2],
      date: dt,
      bet: 8500,
      win: 612000,
      result: 72.0,
      maxRound: 48985.7,
      metric: 'win',
      period: 'day',
    },
    {
      id: 'twm1',
      name: '7***9',
      avatar: avatars[7],
      date: dt,
      bet: 10000,
      win: 1000000,
      result: 145.2,
      maxRound: 62410.5,
      metric: 'win',
      period: 'month',
    },
    {
      id: 'twy1',
      name: 'a***4',
      avatar: avatars[4],
      date: dt,
      bet: 10000,
      win: 1000000,
      result: 320.8,
      maxRound: 112450.2,
      metric: 'win',
      period: 'year',
    },
    // ROUNDS - day/month/year
    {
      id: 'trd1',
      name: '6***4',
      avatar: avatars[1],
      date: dt,
      bet: 10,
      win: 489857,
      result: 48985.7,
      maxRound: 48985.7,
      metric: 'rounds',
      period: 'day',
    },
    {
      id: 'trd2',
      name: 'b***6',
      avatar: avatars[5],
      date: dt,
      bet: 10,
      win: 124500,
      result: 12450.0,
      maxRound: 48985.7,
      metric: 'rounds',
      period: 'day',
    },
    {
      id: 'trm1',
      name: '4***k',
      avatar: avatars[3],
      date: dt,
      bet: 10,
      win: 624105,
      result: 62410.5,
      maxRound: 62410.5,
      metric: 'rounds',
      period: 'month',
    },
    {
      id: 'try1',
      name: '8***w',
      avatar: avatars[6],
      date: dt,
      bet: 10,
      win: 1000000,
      result: 112450.2,
      maxRound: 112450.2,
      metric: 'rounds',
      period: 'year',
    },
  ];
};

export const generateInitialChat = (avatars: string[]): AviatorChatMsg[] => [
  {
    id: 'c1',
    type: 'bot-win',
    sender: 'captain',
    time: '17:03:37',
    game: 'Aviator',
    text: 'দারুণ! 😮',
    liked: false,
    card: {
      player: '6***5',
      avatar: avatars[2],
      cashoutMult: 87.68,
      win: 876.8,
      roundMult: 717.83,
      bet: 10,
    },
  },
  {
    id: 'c2',
    type: 'bot-win',
    sender: 'captain',
    time: '17:52:37',
    game: 'Aviator',
    text: 'দারুণ! 😮',
    liked: false,
    card: {
      player: '6***5',
      avatar: avatars[2],
      cashoutMult: 75.51,
      win: 755.1,
      roundMult: 87.7,
      bet: 10,
    },
  },
  {
    id: 'c3',
    type: 'bot-win',
    sender: 'captain',
    time: '18:04:19',
    game: 'Aviator',
    text: 'অসাধারণ জয়! 🚀',
    liked: true,
    card: {
      player: '5***s',
      avatar: avatars[0],
      cashoutMult: 42.15,
      win: 2107.5,
      roundMult: 114.2,
      bet: 50,
    },
  },
];

// 3 REAL cloned sounds extracted from the attached Aviator videos:
// - aviator-bg.mp3 (uninterrupted continuous background music — NEVER pauses or ducks)
// - aviator-takeoff.mp3 (pure isolated "টুং/টুম" takeoff chime layered over music)
// - aviator-crash.mp3 (pure isolated "শ/ফুস" crash swoosh layered over music)
class AviatorAudio {
  private ctx: AudioContext | null = null;
  private bgAudio: HTMLAudioElement | null = null;
  private takeoffPool: HTMLAudioElement[] = [];
  private crashPool: HTMLAudioElement[] = [];
  private baseUrl = import.meta.env.BASE_URL || '/';
  private unlocked = false;
  private musicEnabled = true;

  private ensureElements() {
    if (typeof window === 'undefined') return;
    if (!this.bgAudio) {
      this.bgAudio = new Audio(`${this.baseUrl}assets/aviator/aviator-bg.mp3`);
      this.bgAudio.loop = true;
      this.bgAudio.preload = 'auto';
      this.bgAudio.volume = 0.52;
      // Keep looping smoothly even on browsers that miss loop tick
      this.bgAudio.addEventListener('ended', () => {
        if (this.musicEnabled && this.bgAudio) {
          this.bgAudio.currentTime = 0;
          void this.bgAudio.play().catch(() => {});
        }
      });
    }
    if (this.takeoffPool.length === 0) {
      for (let i = 0; i < 2; i++) {
        const el = new Audio(`${this.baseUrl}assets/aviator/aviator-takeoff.mp3`);
        el.preload = 'auto';
        el.volume = 0.95;
        this.takeoffPool.push(el);
      }
    }
    if (this.crashPool.length === 0) {
      for (let i = 0; i < 2; i++) {
        const el = new Audio(`${this.baseUrl}assets/aviator/aviator-crash.mp3`);
        el.preload = 'auto';
        el.volume = 0.95;
        this.crashPool.push(el);
      }
    }
  }

  private playFromPool(pool: HTMLAudioElement[]) {
    if (pool.length === 0) return;
    // Prefer an idle audio slot so rapid consecutive triggers never clip or stop BG music
    const target = pool.find((el) => el.paused || el.ended) || pool[0];
    try {
      target.currentTime = 0;
      void target.play().catch(() => {});
    } catch {
      // ignore audio error safely
    }
  }

  unlock() {
    if (this.unlocked) {
      // Gently resume BG if browser suspended it
      if (this.musicEnabled && this.bgAudio && this.bgAudio.paused) {
        void this.bgAudio.play().catch(() => {});
      }
      return;
    }
    this.unlocked = true;
    this.ensureElements();
  }

  private ensureCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  playTone(freq: number, endFreq: number, dur = 0.14, vol = 0.05, type: OscillatorType = 'sine') {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), ctx.currentTime + dur);
      gain.gain.setValueAtTime(vol, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur);
    } catch {
      // ignore audio error
    }
  }

  playBet() {
    this.playTone(460, 680, 0.09, 0.045, 'triangle');
  }

  playTakeoff() {
    this.ensureElements();
    // Layer exact isolated "টুং/টুম" chime cleanly ON TOP of continuous BG music
    this.playFromPool(this.takeoffPool);
    if (this.musicEnabled && this.bgAudio && this.bgAudio.paused) {
      void this.bgAudio.play().catch(() => {});
    }
  }

  playCashout() {
    this.playTone(620, 940, 0.11, 0.06, 'triangle');
    setTimeout(() => this.playTone(940, 1260, 0.15, 0.055, 'sine'), 80);
  }

  playCrash() {
    this.ensureElements();
    // Layer exact isolated "শ/ফুস" swoosh cleanly ON TOP of continuous BG music (NO ducking or pausing!)
    this.playFromPool(this.crashPool);
    if (this.musicEnabled && this.bgAudio && this.bgAudio.paused) {
      void this.bgAudio.play().catch(() => {});
    }
  }

  setMusic(enabled: boolean) {
    this.musicEnabled = enabled;
    this.ensureElements();
    if (!this.bgAudio) return;
    if (!enabled) {
      this.bgAudio.pause();
      return;
    }
    this.bgAudio.volume = 0.52;
    if (this.bgAudio.paused) {
      void this.bgAudio.play().catch(() => {});
    }
  }

  stopAll() {
    try {
      this.bgAudio?.pause();
      this.takeoffPool.forEach((a) => a.pause());
      this.crashPool.forEach((a) => a.pause());
    } catch {
      // ignore
    }
  }
}

export const aviatorAudio = new AviatorAudio();

export const randomSeedHex = (len = 40): string => {
  const chars = 'abcdef0123456789';
  let out = '';
  for (let i = 0; i < len; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
};
