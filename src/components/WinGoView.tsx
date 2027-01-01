import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  Copy,
  FileText,
  Headphones,
  HelpCircle,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { WinGoResultPopup, WinGoResultData } from './WinGoResultPopup';
import { DragonPedestalView } from './DragonPedestalView';
import type { DepositRecord } from './DepositView';
import {
  fetchWinGoHistoryForMode,
  getCachedWinGoHistoryForMode,
} from '../lib/wingoSignalEngine';

export type Lang = 'en' | 'bn';

export type GameMode = '30s' | '1m' | '3m' | '5m';
type WinGoTab = 'game' | 'chart' | 'strategy' | 'my';
type BetSelect =
  | 'Green'
  | 'Violet'
  | 'Red'
  | 'Big'
  | 'Small'
  | '0'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9';

interface RoundResult {
  period: string;
  number: number;
}

interface UserBet {
  id: string;
  orderNumber: string;
  mode: GameMode;
  period: string;
  select: BetSelect;
  baseAmount: number;
  multiplier: number;
  totalAmount: number;
  tax: number;
  afterTax: number;
  status: 'pending' | 'win' | 'lose';
  resultNumber?: number;
  winAmount: number;
  createdAt: string;
}

interface WinGoViewProps {
  lang: Lang;
  balance: number;
  initialTab?: WinGoTab;
  onBalanceChange: (next: number) => void;
  onWinRecorded?: (amount: number) => void;
  onBetPlaced?: (amount: number) => void;
  onBalanceSettled?: (finalBalance: number, hasPendingBets: boolean) => void;
  onBack: () => void;
  onOpenDeposit: () => void;
  onOpenWithdraw?: () => void;
  onSupport: () => void;
  onToast: (msg: string) => void;
  onModeChange?: (mode: GameMode) => void;
  deposits?: DepositRecord[];
  userUid?: string;
  isRegistered?: boolean;
  onGoRegister?: () => void;
}

const BETS_KEY = 'hgnice_wingo_bets_v3';
const MULTIPLIERS = [1, 5, 10, 20, 50, 100];
const BASE_AMOUNTS = [1, 10, 100, 1000];

const MODE_META: Record<
  GameMode,
  { duration: number; label: string; short: string; line2: string; code: string }
> = {
  '30s': {
    duration: 30,
    label: 'WinGo 30sec',
    short: 'WinGo',
    line2: '30sec',
    code: '10005',
  },
  '1m': {
    duration: 60,
    label: 'WinGo 1 Min',
    short: 'WinGo',
    line2: '1Min',
    code: '10001',
  },
  '3m': {
    duration: 180,
    label: 'WinGo 3 Min',
    short: 'WinGo',
    line2: '3Min',
    code: '10002',
  },
  '5m': {
    duration: 300,
    label: 'WinGo 5 Min',
    short: 'WinGo',
    line2: '5Min',
    code: '10003',
  },
};

const STRATEGIES = [
  {
    id: 'st-1',
    title: 'BigSmall',
    name: 'Micheal',
    tag: 'follow',
    tagStyle: 'bg-[#10B981]/20 text-[#34D399] border border-[#10B981]/35',
    followers: 2197,
    roi: '+97.55%',
    profit: '৳160,283,597.93',
    totalBet: '৳2,834,069,984.95',
    defaultAmount: 10,
    betType: 'follow' as const,
  },
  {
    id: 'st-2',
    title: 'BigSmall',
    name: 'Micheal',
    tag: 'Big',
    tagStyle: 'bg-[#EA7A36]/20 text-[#F59E0B] border border-[#EA7A36]/35',
    followers: 265,
    roi: '+96%',
    profit: '৳14,394,953.34',
    totalBet: '৳373,224,290.17',
    defaultAmount: 10,
    betType: 'Big' as const,
  },
  {
    id: 'st-3',
    title: 'Color',
    name: 'Micheal',
    tag: 'red',
    tagStyle: 'bg-[#EF4444]/20 text-[#F87171] border border-[#EF4444]/35',
    followers: 104,
    roi: '+120.5%',
    profit: '৳1,893,306.63',
    totalBet: '৳19,949,241.16',
    defaultAmount: 10,
    betType: 'Red' as const,
  },
  {
    id: 'st-4',
    title: 'Color',
    name: 'Micheal',
    tag: 'Green',
    tagStyle: 'bg-[#10B981]/20 text-[#34D399] border border-[#10B981]/35',
    followers: 237,
    roi: '+341%',
    profit: '৳4,554,036.47',
    totalBet: '৳48,134,039.18',
    defaultAmount: 10,
    betType: 'Green' as const,
  },
];

interface ActiveStrategyState {
  strategyId: string;
  title: string;
  tag: string;
  betType: 'follow' | 'Big' | 'Red' | 'Green';
  baseAmount: number;
  currentAmount: number;
  remainingRounds: number;
  totalRounds: number;
  martingale: boolean;
  sessionProfit: number;
  lastPlacedPeriod: string | null;
  lastBetId: string | null;
}

const ACTIVE_STRAT_KEY = 'hgnice_active_strategy_v1';

function loadActiveStrategy(): ActiveStrategyState | null {
  try {
    const raw = localStorage.getItem(ACTIVE_STRAT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed.remainingRounds === 'number' ? parsed : null;
  } catch {
    return null;
  }
}

function saveActiveStrategy(state: ActiveStrategyState | null) {
  try {
    if (!state) localStorage.removeItem(ACTIVE_STRAT_KEY);
    else localStorage.setItem(ACTIVE_STRAT_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

function getColorsForNumber(n: number): Array<'green' | 'red' | 'violet'> {
  if (n === 0) return ['red', 'violet'];
  if (n === 5) return ['green', 'violet'];
  return n % 2 === 0 ? ['red'] : ['green'];
}

function isBig(n: number): boolean {
  return n >= 5;
}

function hashNumber(seedStr: string): number {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) % 10;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function getDateStamp(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(
    d.getUTCDate()
  )}`;
}

function getRoundInfo(mode: GameMode, nowMs: number) {
  const duration = MODE_META[mode].duration;
  const nowSec = Math.floor(nowMs / 1000);
  const elapsedInDay = nowSec % 86400;
  const roundIndex = Math.floor(elapsedInDay / duration) + 1;
  const remaining = duration - (elapsedInDay % duration);
  const stamp = getDateStamp(nowMs);
  const period = `${stamp}${MODE_META[mode].code}${String(roundIndex).padStart(
    4,
    '0'
  )}`;
  return { period, remaining, roundIndex };
}

function buildRecentHistory(
  mode: GameMode,
  nowMs: number,
  count = 100
): RoundResult[] {
  const duration = MODE_META[mode].duration;
  const list: RoundResult[] = [];
  for (let i = 1; i <= count; i++) {
    const pastMs = nowMs - i * duration * 1000;
    const { period } = getRoundInfo(mode, pastMs);
    list.push({ period, number: hashNumber(`${mode}-${period}-res`) });
  }
  return list;
}

function calcWinAmount(
  select: BetSelect,
  resultNumber: number,
  afterTax: number
): number {
  if (select === 'Green') {
    if (resultNumber === 5) return Number((afterTax * 1.5).toFixed(2));
    if ([1, 3, 7, 9].includes(resultNumber))
      return Number((afterTax * 2).toFixed(2));
    return 0;
  }
  if (select === 'Red') {
    if (resultNumber === 0) return Number((afterTax * 1.5).toFixed(2));
    if ([2, 4, 6, 8].includes(resultNumber))
      return Number((afterTax * 2).toFixed(2));
    return 0;
  }
  if (select === 'Violet') {
    return resultNumber === 0 || resultNumber === 5
      ? Number((afterTax * 4.5).toFixed(2))
      : 0;
  }
  if (select === 'Big') {
    return resultNumber >= 5 ? Number((afterTax * 2).toFixed(2)) : 0;
  }
  if (select === 'Small') {
    return resultNumber < 5 ? Number((afterTax * 2).toFixed(2)) : 0;
  }
  return Number(select) === resultNumber
    ? Number((afterTax * 9).toFixed(2))
    : 0;
}

function loadBets(): UserBet[] {
  try {
    const raw = localStorage.getItem(BETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveBets(bets: UserBet[]) {
  try {
    localStorage.setItem(BETS_KEY, JSON.stringify(bets.slice(0, 50)));
  } catch {
    // ignore storage errors
  }
}

function translateSelect(s: BetSelect, isBn: boolean): string {
  if (!isBn) return s;
  if (s === 'Green') return 'সবুজ';
  if (s === 'Violet') return 'বেগুনি';
  if (s === 'Red') return 'লাল';
  if (s === 'Big') return 'বড়';
  if (s === 'Small') return 'ছোট';
  return s;
}

function translateColorName(c: 'green' | 'red' | 'violet', isBn: boolean): string {
  if (!isBn) return c[0].toUpperCase() + c.slice(1);
  if (c === 'green') return 'সবুজ';
  if (c === 'red') return 'লাল';
  return 'বেগুনি';
}

function toBnDigits(input: string | number): string {
  const map = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return String(input).replace(/\d/g, (d) => map[Number(d)]);
}

function formatMoney(amount: number): string {
  return amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/**
 * Real screenshot-extracted glossy poker-chip lottery balls (0..9)
 * cropped cleanly with transparent circular alpha masks.
 */
const HdBall: React.FC<{ num: number; size?: 'sm' | 'lg' }> = ({
  num,
  size = 'lg',
}) => (
  <img
    src={`${import.meta.env.BASE_URL}assets/wingo-ball-${num}.png`}
    alt={`Ball ${num}`}
    draggable={false}
    className={
      size === 'sm'
        ? 'w-[27px] h-[27px] shrink-0 object-contain drop-shadow-[0_2px_3px_rgba(0,0,0,0.2)] select-none pointer-events-none'
        : 'w-full h-full object-contain drop-shadow-[0_3px_5px_rgba(16,24,40,0.16)] select-none pointer-events-none'
    }
  />
);

/** Real 1080px screenshot-extracted HD clock badge for the 4 Win Go mode tabs */
const ClockBadge: React.FC<{ active: boolean }> = ({ active }) => (
  <img
    src={`${import.meta.env.BASE_URL}assets/${
      active ? 'wingo-clock-active-hd.png' : 'wingo-clock-inactive-hd.png'
    }`}
    alt=""
    draggable={false}
    className="w-[42px] h-[42px] shrink-0 object-contain select-none pointer-events-none"
  />
);

function selectBadgeStyle(s: BetSelect): string {
  if (s === 'Big') return 'bg-[#FFA63F] text-white';
  if (s === 'Small') return 'bg-[#6EA7F4] text-white';
  if (s === 'Green') return 'bg-[#27B963] text-white';
  if (s === 'Red') return 'bg-[#F95959] text-white';
  if (s === 'Violet') return 'bg-[#DC3FF5] text-white';
  const n = Number(s);
  if (n === 0 || n === 5) return 'text-white';
  return n % 2 === 0 ? 'bg-[#F95959] text-white' : 'bg-[#27B963] text-white';
}

function selectBadgeInlineStyle(s: BetSelect): React.CSSProperties | undefined {
  if (s === '0') {
    return {
      backgroundImage:
        'linear-gradient(135deg, #F95959 0%, #F95959 50%, #DC3FF5 50%, #DC3FF5 100%)',
    };
  }
  if (s === '5') {
    return {
      backgroundImage:
        'linear-gradient(135deg, #27B963 0%, #27B963 50%, #DC3FF5 50%, #DC3FF5 100%)',
    };
  }
  return undefined;
}

function getBetSheetTheme(s: BetSelect): { bg: string; solid: string } {
  if (s === 'Big') return { bg: '#FFA63F', solid: '#FFA63F' };
  if (s === 'Small') return { bg: '#6EA7F4', solid: '#6EA7F4' };
  if (s === 'Green') return { bg: '#27B963', solid: '#27B963' };
  if (s === 'Violet') return { bg: '#DC3FF5', solid: '#DC3FF5' };
  if (s === 'Red') return { bg: '#F95959', solid: '#F95959' };
  const n = Number(s);
  if (n === 0)
    return {
      bg: 'linear-gradient(125deg, #F95959 0%, #F95959 50%, #DC3FF5 50%, #DC3FF5 100%)',
      solid: '#F95959',
    };
  if (n === 5)
    return {
      bg: 'linear-gradient(125deg, #27B963 0%, #27B963 50%, #DC3FF5 50%, #DC3FF5 100%)',
      solid: '#27B963',
    };
  return n % 2 === 0
    ? { bg: '#F95959', solid: '#F95959' }
    : { bg: '#27B963', solid: '#27B963' };
}

export const WinGoView: React.FC<WinGoViewProps> = ({
  lang,
  balance,
  initialTab = 'game',
  onBalanceChange,
  onWinRecorded,
  onBetPlaced,
  onBalanceSettled,
  onBack,
  onOpenDeposit,
  onOpenWithdraw,
  onSupport,
  onToast,
  onModeChange,
  deposits = [],
  userUid = '',
  isRegistered = false,
  onGoRegister,
}) => {
  const isBn = lang === 'bn';
  const [mode, setMode] = useState<GameMode>('30s');
  useEffect(() => {
    onModeChange?.(mode);
  }, [mode, onModeChange]);
  const [tab, setTab] = useState<WinGoTab>(initialTab);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [multiplier, setMultiplier] = useState(1);
  const [page, setPage] = useState(1);
  const [bets, setBets] = useState<UserBet[]>(loadBets);
  const [myPage, setMyPage] = useState(1);
  const [expandedBetId, setExpandedBetId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [soundOn, setSoundOn] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('hgnice_wingo_sound_v1');
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });
  const beepAudioRef = useRef<HTMLAudioElement | null>(null);
  const beepEndAudioRef = useRef<HTMLAudioElement | null>(null);
  const lastBeepKeyRef = useRef<string>('');
  const prevPeriodRef = useRef<string>('');
  const prevModeRef = useRef<GameMode>(mode);
  const tabBarRef = useRef<HTMLDivElement | null>(null);

  // Bet sheet state
  const [activeSelect, setActiveSelect] = useState<BetSelect | null>(null);
  const [sheetBaseAmount, setSheetBaseAmount] = useState(1);
  const [sheetQty, setSheetQty] = useState(1);
  const [preSaleAgreed, setPreSaleAgreed] = useState(true);
  const [preSaleModalOpen, setPreSaleModalOpen] = useState(false);
  const [howToPlayOpen, setHowToPlayOpen] = useState(false);
  const [dragonOpen, setDragonOpen] = useState(false);

  // Center pill toast inside Win Go betting panel (matching reference screenshot)
  const [betPillToast, setBetPillToast] = useState<string | null>(null);
  const pillToastTimerRef = useRef<number | null>(null);

  // Animated Win/Loss Popup state
  const [resultPopup, setResultPopup] = useState<WinGoResultData | null>(null);
  const handleCloseResultPopup = useCallback(() => setResultPopup(null), []);

  // Strategy modal & live active strategy state
  const [strategyModalOpen, setStrategyModalOpen] = useState(false);
  const [selectedStrategy, setSelectedStrategy] = useState<(typeof STRATEGIES)[number]>(
    STRATEGIES[0]
  );
  const [activeStrategy, setActiveStrategy] = useState<ActiveStrategyState | null>(
    loadActiveStrategy
  );
  const [stratAmount, setStratAmount] = useState(10);
  const [stratRounds, setStratRounds] = useState(10);
  const [stratMartingale, setStratMartingale] = useState(false);
  const [stratExpanded, setStratExpanded] = useState(true);

  const betsRef = useRef<UserBet[]>(bets);
  const balanceRef = useRef<number>(balance);
  const activeStrategyRef = useRef<ActiveStrategyState | null>(activeStrategy);
  const onWinRecordedRef = useRef(onWinRecorded);

  useEffect(() => {
    betsRef.current = bets;
  }, [bets]);

  useEffect(() => {
    balanceRef.current = balance;
  }, [balance]);

  useEffect(() => {
    activeStrategyRef.current = activeStrategy;
    saveActiveStrategy(activeStrategy);
  }, [activeStrategy]);

  useEffect(() => {
    onWinRecordedRef.current = onWinRecorded;
  }, [onWinRecorded]);

  const onBetPlacedRef = useRef(onBetPlaced);
  useEffect(() => {
    onBetPlacedRef.current = onBetPlaced;
  }, [onBetPlaced]);

  const onBalanceSettledRef = useRef(onBalanceSettled);
  useEffect(() => {
    onBalanceSettledRef.current = onBalanceSettled;
  }, [onBalanceSettled]);

  // Energy Boost round state
  const [energyEarned, setEnergyEarned] = useState(0);
  const [energySpent, setEnergySpent] = useState(0);
  const [energyUnlocked, setEnergyUnlocked] = useState(false);
  const [energyBackedNums, setEnergyBackedNums] = useState<number[]>([]);
  const [userBoosts, setUserBoosts] = useState<number[]>(() =>
    Array.from({ length: 10 }, () => 0)
  );
  const [lastRoundBoosts, setLastRoundBoosts] = useState<number[]>(() =>
    Array.from({ length: 10 }, () => 0)
  );
  const energyTop3Ref = useRef<[number, number, number]>([0, 1, 2]);
  const energySnapshotsRef = useRef<
    Record<string, { spent: number; top3: [number, number, number] }>
  >({});
  const energyPeriodKeyRef = useRef<string>('');

  // Keep active tab scrolled smoothly into view (matching 3-visible horizontal tab bar)
  useEffect(() => {
    const bar = tabBarRef.current;
    if (!bar) return;
    const btn = bar.querySelector<HTMLButtonElement>(`[data-tab="${tab}"]`);
    if (btn) {
      btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [tab]);

  // Real 1s UTC-synced clock ticker (paused while tab is hidden for lower CPU usage)
  useEffect(() => {
    const tick = () => {
      if (!document.hidden) setNowMs(Date.now());
    };
    const id = window.setInterval(tick, 1000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);

  const round = useMemo(() => getRoundInfo(mode, nowMs), [mode, nowMs]);
  const [liveHistoryByMode, setLiveHistoryByMode] = useState<
    Partial<Record<GameMode, RoundResult[]>>
  >(() => {
    const initial: Partial<Record<GameMode, RoundResult[]>> = {};
    (['30s', '1m', '3m', '5m'] as GameMode[]).forEach((m) => {
      const cached = getCachedWinGoHistoryForMode(m);
      if (cached.length > 0) {
        initial[m] = cached.map((r) => ({ period: r.period, number: r.digit }));
      }
    });
    return initial;
  });
  const [loadingLiveHistory, setLoadingLiveHistory] = useState(false);
  const liveHistoryRef = useRef<Partial<Record<GameMode, RoundResult[]>>>(liveHistoryByMode);

  useEffect(() => {
    let alive = true;
    const syncHistory = async (showSpin = false, force = false) => {
      if (showSpin) setLoadingLiveHistory(true);
      try {
        const list = await fetchWinGoHistoryForMode(mode, force);
        if (!alive || list.length === 0) return;
        const mapped: RoundResult[] = list.map((r) => ({
          period: r.period,
          number: r.digit,
        }));
        const prevFirst = liveHistoryRef.current[mode]?.[0]?.period;
        const nextFirst = mapped[0]?.period;
        if (prevFirst && prevFirst === nextFirst && liveHistoryRef.current[mode]?.length === mapped.length) {
          return;
        }
        liveHistoryRef.current = {
          ...liveHistoryRef.current,
          [mode]: mapped,
        };
        setLiveHistoryByMode((prev) => ({
          ...prev,
          [mode]: mapped,
        }));
      } finally {
        if (alive && showSpin) setLoadingLiveHistory(false);
      }
    };

    const hasCached = Boolean(liveHistoryRef.current[mode]?.length);
    void syncHistory(!hasCached, true);
    const retryTimer = window.setTimeout(() => {
      void syncHistory(false, true);
    }, 2200);
    return () => {
      alive = false;
      window.clearTimeout(retryTimer);
    };
  }, [mode, round.period]);

  const history = liveHistoryByMode[mode] ?? [];

  // Reset Energy Boost state cleanly on each new round & snapshot previous round for bonus payout
  useEffect(() => {
    const key = `${mode}::${round.period}`;
    if (energyPeriodKeyRef.current && energyPeriodKeyRef.current !== key) {
      energySnapshotsRef.current[energyPeriodKeyRef.current] = {
        spent: energySpent,
        top3: energyTop3Ref.current,
      };
      if (userBoosts.some((v) => v > 0)) {
        setLastRoundBoosts([...userBoosts]);
      }
      setEnergyEarned(0);
      setEnergySpent(0);
      setEnergyUnlocked(false);
      setEnergyBackedNums([]);
      setUserBoosts(Array.from({ length: 10 }, () => 0));
    }
    energyPeriodKeyRef.current = key;
  }, [mode, round.period]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSpendEnergy = useCallback(
    (deltas: number[]) => {
      const spendSum = deltas.reduce((a, b) => a + b, 0);
      if (spendSum <= 0) return;
      setUserBoosts((prev) => prev.map((v, i) => v + (deltas[i] || 0)));
      setEnergySpent((prev) => {
        const nextSpent = prev + spendSum;
        const key = `${mode}::${round.period}`;
        energySnapshotsRef.current[key] = {
          spent: nextSpent,
          top3: energyTop3Ref.current,
        };
        return nextSpent;
      });
    },
    [mode, round.period]
  );

  const handleEnergyTop3Change = useCallback(
    (top3: [number, number, number]) => {
      energyTop3Ref.current = top3;
      const key = `${mode}::${round.period}`;
      energySnapshotsRef.current[key] = {
        spent: energySpent,
        top3,
      };
    },
    [mode, round.period, energySpent]
  );

  useEffect(() => {
    return () => {
      if (pillToastTimerRef.current) {
        window.clearTimeout(pillToastTimerRef.current);
      }
    };
  }, []);

  const showBetPillToast = (msg: string) => {
    setBetPillToast(msg);
    if (pillToastTimerRef.current) {
      window.clearTimeout(pillToastTimerRef.current);
    }
    pillToastTimerRef.current = window.setTimeout(() => {
      setBetPillToast(null);
    }, 2000);
  };

  // Auto-settle ALL pending bets across ANY mode as soon as their round closes
  useEffect(() => {
    const currentBets = betsRef.current;
    const dueBets = currentBets.filter((b) => {
      if (b.status !== 'pending') return false;
      const activeRoundForMode = getRoundInfo(b.mode, nowMs);
      if (b.period === activeRoundForMode.period) return false;
      const list = liveHistoryRef.current[b.mode] ?? [];
      return list.some((r) => r.period === b.period);
    });
    if (dueBets.length === 0) return;

    let payoutSum = 0;
    const grouped = new Map<
      string,
      { mode: GameMode; period: string; resultNumber: number; totalWin: number }
    >();

    const nextBets = currentBets.map((b) => {
      if (b.status !== 'pending') return b;
      const activeRoundForMode = getRoundInfo(b.mode, nowMs);
      if (b.period === activeRoundForMode.period) return b;
      const modeHist = liveHistoryRef.current[b.mode] ?? [];
      const realRow = modeHist.find((r) => r.period === b.period);
      if (!realRow) return b;

      const resNum = realRow.number;
      const winAmt = calcWinAmount(b.select, resNum, b.afterTax);
      const groupKey = `${b.mode}::${b.period}`;
      const existing = grouped.get(groupKey);
      if (existing) {
        existing.totalWin = Number((existing.totalWin + winAmt).toFixed(2));
      } else {
        grouped.set(groupKey, {
          mode: b.mode,
          period: b.period,
          resultNumber: resNum,
          totalWin: winAmt,
        });
      }

      if (winAmt > 0) {
        let bonusExtra = 0;
        const snap = energySnapshotsRef.current[groupKey];
        const isNumBet = /^[0-9]$/.test(b.select);
        if (snap && snap.spent >= 1 && isNumBet) {
          const betNum = Number(b.select);
          if (betNum === resNum) {
            const rankIdx = snap.top3.indexOf(resNum);
            const rate =
              rankIdx === 0 ? 1.0 : rankIdx === 1 ? 0.8 : rankIdx === 2 ? 0.5 : 0;
            if (rate > 0) {
              bonusExtra = Number((b.afterTax * rate).toFixed(2));
            }
          }
        }
        const totalLineWin = Number((winAmt + bonusExtra).toFixed(2));
        payoutSum = Number((payoutSum + totalLineWin).toFixed(2));
        if (bonusExtra > 0) {
          const prevGrp = grouped.get(groupKey);
          if (prevGrp) {
            prevGrp.totalWin = Number((prevGrp.totalWin + bonusExtra).toFixed(2));
          }
        }
        return {
          ...b,
          status: 'win' as const,
          resultNumber: resNum,
          winAmount: totalLineWin,
        };
      }
      return {
        ...b,
        status: 'lose' as const,
        resultNumber: resNum,
        winAmount: 0,
      };
    });

    betsRef.current = nextBets;
    setBets(nextBets);
    saveBets(nextBets);

    let settledBalance = balanceRef.current;
    if (payoutSum > 0) {
      settledBalance = Number((balanceRef.current + payoutSum).toFixed(2));
      balanceRef.current = settledBalance;
      onBalanceChange(settledBalance);
      if (onWinRecordedRef.current) onWinRecordedRef.current(payoutSum);
    }
    const hasPendingLeft = nextBets.some((b) => b.status === 'pending');
    onBalanceSettledRef.current?.(settledBalance, hasPendingLeft);

    // Update active strategy profit/loss & martingale sizing when its bet settles
    const strat = activeStrategyRef.current;
    if (strat && strat.lastBetId) {
      const settled = nextBets.find((b) => b.id === strat.lastBetId);
      if (settled && settled.status !== 'pending') {
        const delta =
          settled.status === 'win'
            ? Number((settled.winAmount - settled.totalAmount).toFixed(2))
            : -settled.totalAmount;
        const nextAmt =
          settled.status === 'win'
            ? strat.baseAmount
            : strat.martingale
            ? Math.min(50000, strat.currentAmount * 2)
            : strat.baseAmount;
        const updated: ActiveStrategyState | null =
          strat.remainingRounds <= 0
            ? null
            : {
                ...strat,
                currentAmount: nextAmt,
                sessionProfit: Number((strat.sessionProfit + delta).toFixed(2)),
                lastBetId: null,
              };
        activeStrategyRef.current = updated;
        setActiveStrategy(updated);
        saveActiveStrategy(updated);
      }
    }

    // Show animated Win/Loss popup (prioritizing active mode or winning entry)
    const entries = Array.from(grouped.values());
    const preferred =
      entries.find((e) => e.mode === mode) ??
      entries.find((e) => e.totalWin > 0) ??
      entries[entries.length - 1];
    if (preferred) {
      setResultPopup({
        isWin: preferred.totalWin > 0,
        bonus: preferred.totalWin,
        period: preferred.period,
        modeLabel: MODE_META[preferred.mode].label,
        resultNumber: preferred.resultNumber,
        triggerId: Date.now(),
      });
    }
  }, [nowMs, mode, liveHistoryByMode, onBalanceChange]);

  // Auto-place bet once per round while Follow Strategy is active
  useEffect(() => {
    const strat = activeStrategyRef.current;
    if (!strat || strat.remainingRounds <= 0) return;
    if (round.remaining <= 6) return;
    if (strat.lastPlacedPeriod === round.period) return;
    if (strat.lastBetId !== null) return;

    const wager = strat.currentAmount;
    if (wager > balanceRef.current) {
      activeStrategyRef.current = null;
      setActiveStrategy(null);
      saveActiveStrategy(null);
      onToast(
        isBn
          ? 'ব্যালেন্স কম থাকায় কৌশল বন্ধ করা হয়েছে'
          : 'Strategy stopped: insufficient balance'
      );
      return;
    }

    const pick: BetSelect =
      strat.betType === 'follow'
        ? history[0] && isBig(history[0].number)
          ? 'Big'
          : 'Small'
        : strat.betType;

    const tax = Number((wager * 0.02).toFixed(2));
    const afterTax = Number((wager - tax).toFixed(2));
    const now = new Date();
    const orderNumber = `WG${getDateStamp(now.getTime())}${pad2(
      now.getHours()
    )}${pad2(now.getMinutes())}${pad2(now.getSeconds())}${Math.floor(
      100000000 + Math.random() * 899999999
    )}`;
    const betId = `b-${Date.now()}-st`;
    const bet: UserBet = {
      id: betId,
      orderNumber,
      mode,
      period: round.period,
      select: pick,
      baseAmount: wager,
      multiplier: 1,
      totalAmount: wager,
      tax,
      afterTax,
      status: 'pending',
      winAmount: 0,
      createdAt: `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(
        now.getDate()
      )} ${pad2(now.getHours())}:${pad2(now.getMinutes())}:${pad2(
        now.getSeconds()
      )}`,
    };

    const nextBal = Number((balanceRef.current - wager).toFixed(2));
    balanceRef.current = nextBal;
    onBalanceChange(nextBal);
    onBetPlacedRef.current?.(wager);

    const nextBets = [bet, ...betsRef.current].slice(0, 50);
    betsRef.current = nextBets;
    setBets(nextBets);
    saveBets(nextBets);

    const nextStrat: ActiveStrategyState = {
      ...strat,
      remainingRounds: Math.max(0, strat.remainingRounds - 1),
      lastPlacedPeriod: round.period,
      lastBetId: betId,
    };
    activeStrategyRef.current = nextStrat;
    setActiveStrategy(nextStrat);
    saveActiveStrategy(nextStrat);
  }, [round.period, round.remaining, mode, activeStrategy, history, isBn, onBalanceChange, onToast]);

  const mins = Math.floor(round.remaining / 60);
  const secs = round.remaining % 60;
  const mm = pad2(mins);
  const ss = pad2(secs);
  const locked = round.remaining <= 5;
  const [sheetClosing, setSheetClosing] = useState(false);

  // Persist sound toggle preference
  useEffect(() => {
    try {
      localStorage.setItem('hgnice_wingo_sound_v1', soundOn ? '1' : '0');
    } catch {
      // ignore storage error
    }
  }, [soundOn]);

  // Preload exact countdown beep clips extracted from user video & unlock on first interaction
  useEffect(() => {
    const base = import.meta.env.BASE_URL;
    const beep = new Audio(`${base}assets/sounds/wingo-beep.mp3`);
    beep.preload = 'auto';
    beep.volume = 0.85;
    const beepEnd = new Audio(`${base}assets/sounds/wingo-beep-end.mp3`);
    beepEnd.preload = 'auto';
    beepEnd.volume = 0.9;
    beepAudioRef.current = beep;
    beepEndAudioRef.current = beepEnd;

    const unlock = () => {
      try {
        [beep, beepEnd].forEach((el) => {
          const prevMuted = el.muted;
          el.muted = true;
          const p = el.play();
          if (p && typeof p.then === 'function') {
            p.then(() => {
              el.pause();
              el.currentTime = 0;
              el.muted = prevMuted;
            }).catch(() => {
              el.muted = prevMuted;
            });
          } else {
            el.muted = prevMuted;
          }
        });
      } catch {
        // ignore unlock failure
      }
      window.removeEventListener('pointerdown', unlock);
    };
    window.addEventListener('pointerdown', unlock, { once: true });

    return () => {
      window.removeEventListener('pointerdown', unlock);
      beep.pause();
      beepEnd.pause();
      beepAudioRef.current = null;
      beepEndAudioRef.current = null;
    };
  }, []);

  // Play countdown beep strictly during the last 5 seconds (5, 4, 3, 2, 1) — never on entry, mode switch, or rollover
  useEffect(() => {
    const prevPeriod = prevPeriodRef.current;
    const prevMode = prevModeRef.current;
    prevPeriodRef.current = round.period;
    prevModeRef.current = mode;

    if (!soundOn) return;
    if (prevMode !== mode || !prevPeriod || prevPeriod !== round.period) return;

    if (round.remaining >= 1 && round.remaining <= 5) {
      const tickKey = `${mode}-${round.period}-${round.remaining}`;
      if (lastBeepKeyRef.current === tickKey) return;
      lastBeepKeyRef.current = tickKey;
      const el = beepAudioRef.current;
      if (el) {
        try {
          el.currentTime = 0;
          void el.play().catch(() => {});
        } catch {
          // ignore playback failure
        }
      }
    }
  }, [round.remaining, round.period, mode, soundOn]);

  // Automatically slide down & close the trade sheet when the last 5 seconds countdown starts
  useEffect(() => {
    if (!locked) {
      if (sheetClosing) setSheetClosing(false);
      return;
    }
    if (activeSelect === null || sheetClosing) return;
    setSheetClosing(true);
    const id = window.setTimeout(() => {
      setActiveSelect(null);
      setSheetClosing(false);
    }, 260);
    return () => window.clearTimeout(id);
  }, [locked, activeSelect, sheetClosing]);

  // Pagination (10 per page)
  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(history.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = history.slice((safePage - 1) * pageSize, safePage * pageSize);

  // Live statistics for Chart tab
  const stats = useMemo(() => {
    const missing = Array(10).fill(0);
    const freq = Array(10).fill(0);
    const maxCons = Array(10).fill(0);
    const curCons = Array(10).fill(0);
    const seen = Array(10).fill(false);

    history.forEach((item, idx) => {
      const n = item.number;
      freq[n] += 1;
      if (!seen[n]) {
        missing[n] = idx;
        seen[n] = true;
      }
      for (let d = 0; d < 10; d++) {
        if (d === n) {
          curCons[d] += 1;
          if (curCons[d] > maxCons[d]) maxCons[d] = curCons[d];
        } else {
          curCons[d] = 0;
        }
      }
    });

    for (let d = 0; d < 10; d++) {
      if (!seen[d]) missing[d] = history.length;
    }

    const avgMissing = freq.map((f) =>
      f > 0 ? Math.max(1, Math.round((history.length - f) / f)) : history.length
    );

    return { missing, avgMissing, freq, maxCons };
  }, [history]);

  const handleRefreshBalance = () => {
    setRefreshing(true);
    window.setTimeout(() => setRefreshing(false), 600);
  };

  const openBetSheet = (sel: BetSelect) => {
    if (locked) {
      showBetPillToast(
        isBn
          ? 'শেষ ৫ সেকেন্ডে বেট বন্ধ থাকে'
          : 'Betting closed in last 5 seconds'
      );
      return;
    }
    setSheetClosing(false);
    setActiveSelect(sel);
    setSheetBaseAmount(1);
    setSheetQty(multiplier);
    setPreSaleAgreed(true);
  };

  const handleRandomPick = () => {
    const n = Math.floor(Math.random() * 10);
    openBetSheet(String(n) as BetSelect);
  };

  const handleConfirmBet = () => {
    if (!activeSelect) return;
    if (!preSaleAgreed) {
      onToast(
        isBn
          ? 'অনুগ্রহ করে প্রাক-বিক্রয় নিয়মে সম্মত হন'
          : 'Please agree to the Pre-sale rules'
      );
      return;
    }
    if (locked) {
      showBetPillToast(
        isBn ? 'সময় শেষ, পরের রাউন্ডে চেষ্টা করুন' : 'Round closing, wait for next'
      );
      return;
    }
    const total = sheetBaseAmount * sheetQty;
    if (total <= 0) return;
    if (total > balanceRef.current) {
      onToast(
        isBn
          ? 'পর্যাপ্ত ব্যালেন্স নেই, অনুগ্রহ করে ডিপোজিট করুন'
          : 'Insufficient balance, please deposit'
      );
      return;
    }
    const tax = Number((total * 0.02).toFixed(2));
    const afterTax = Number((total - tax).toFixed(2));
    const now = new Date();
    const orderNumber = `WG${getDateStamp(now.getTime())}${pad2(
      now.getHours()
    )}${pad2(now.getMinutes())}${pad2(now.getSeconds())}${Math.floor(
      100000000 + Math.random() * 899999999
    )}`;

    const bet: UserBet = {
      id: `b-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      orderNumber,
      mode,
      period: round.period,
      select: activeSelect,
      baseAmount: sheetBaseAmount,
      multiplier: sheetQty,
      totalAmount: total,
      tax,
      afterTax,
      status: 'pending',
      winAmount: 0,
      createdAt: `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(
        now.getDate()
      )} ${pad2(now.getHours())}:${pad2(now.getMinutes())}:${pad2(
        now.getSeconds()
      )}`,
    };

    const nextBal = Number((balanceRef.current - total).toFixed(2));
    balanceRef.current = nextBal;
    onBalanceChange(nextBal);
    onBetPlacedRef.current?.(total);

    // Earn Energy Boost points: +10 on 1st bet per number this round + 1 per ৳50 wagered (max 100/round)
    const wagerEnergy = Math.floor(total / 50);
    if (/^[0-9]$/.test(activeSelect)) {
      const betNum = Number(activeSelect);
      const isFirstOnNum = !energyBackedNums.includes(betNum);
      if (isFirstOnNum) {
        setEnergyBackedNums((prev) => [...prev, betNum]);
      }
      setEnergyUnlocked(true);
      const gain = (isFirstOnNum ? 10 : 0) + wagerEnergy;
      if (gain > 0) {
        setEnergyEarned((prev) => Math.min(100, prev + gain));
      }
    } else if (wagerEnergy > 0) {
      setEnergyEarned((prev) => Math.min(100, prev + wagerEnergy));
    }

    const next = [bet, ...betsRef.current].slice(0, 50);
    betsRef.current = next;
    setActiveSelect(null);
    setBets(next);
    setMyPage(1);
    // Defer synchronous JSON persistence so the trade button closes instantly on the tap frame
    window.setTimeout(() => saveBets(next), 0);
  };

  const recentFive = history.slice(0, 5);

  return (
    <div className="relative w-full h-full bg-[#131313] text-white flex flex-col overflow-hidden select-none">
      {/* FIXED DARK NEOXCLUB TOP HEADER matching bc738eeb / 2e71be77 */}
      <header className="relative shrink-0 h-[52px] bg-[#1F1F1F] px-3 flex items-center justify-between text-white z-20 border-b border-[#2B2B2E]/70">
        <button
          type="button"
          aria-label="Back to Home"
          onClick={onBack}
          className="w-[30px] h-[30px] rounded-full border-[1.6px] border-white flex items-center justify-center active:bg-white/10 cursor-pointer z-10"
        >
          <ChevronLeft size={18} strokeWidth={1.9} className="-ml-[1px]" />
        </button>

        <img
          src={`${import.meta.env.BASE_URL}assets/neox/neox-logo-header.png`}
          alt="neoXclub"
          draggable={false}
          className="absolute left-1/2 -translate-x-1/2 h-[33px] w-auto object-contain pointer-events-none select-none"
        />

        <div className="flex items-center gap-3 z-10">
          {/* Exact bold white outlined headset-agent icon -> navigates to Support ID */}
          <button
            type="button"
            aria-label={isBn ? 'কাস্টমার সাপোর্ট' : 'Customer Support'}
            onClick={onSupport}
            className="w-8 h-8 flex items-center justify-center rounded-full text-white active:bg-white/10 cursor-pointer select-none"
          >
            <svg
              viewBox="0 0 32 32"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-[23px] h-[23px]"
            >
              {/* Outer headband arch */}
              <path d="M6.5 16.5V14a9.5 9.5 0 0 1 19 0v2.5" />
              {/* Left & right earcups */}
              <rect x="3.5" y="13.5" width="4.2" height="7.5" rx="2" />
              <rect x="24.3" y="13.5" width="4.2" height="7.5" rx="2" />
              {/* Hair bangs curve across forehead */}
              <path d="M9.5 13c2.4 0 4.2-.8 5.2-2.2 1.2 1.4 3.5 2.2 7.8 2.2" />
              {/* Chin contour */}
              <path d="M8.5 21.5c0 2.6 1.8 4.4 4.8 4.8" />
              <path d="M23.5 21.5c0 2.6-1.8 4.4-4.8 4.8" />
              {/* Mic pill box centered at chin */}
              <rect x="13" y="23.5" width="6" height="3.6" rx="1.8" />
            </svg>
          </button>

          {/* Exact thin circled music-note mute/sound toggle matching bc738eeb */}
          <button
            type="button"
            aria-label={soundOn ? 'Mute sound' : 'Unmute sound'}
            onClick={() => {
              setSoundOn((prev) => {
                const next = !prev;
                if (next) {
                  try {
                    const el = beepAudioRef.current;
                    if (el) {
                      el.currentTime = 0;
                      void el.play().catch(() => {});
                    }
                  } catch {
                    // ignore audio playback block
                  }
                }
                return next;
              });
            }}
            className="w-8 h-8 flex items-center justify-center rounded-full active:bg-white/10 cursor-pointer text-white"
          >
            {soundOn ? (
              <svg
                viewBox="0 0 32 32"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-[24px] h-[24px]"
              >
                <circle cx="16" cy="16" r="11.5" />
                <path d="M17.2 19.6V8.6" />
                <circle cx="14" cy="19.6" r="3.2" />
                <circle cx="20.4" cy="9.2" r="2.1" />
              </svg>
            ) : (
              <svg
                viewBox="0 0 32 32"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-[24px] h-[24px]"
              >
                <circle cx="16" cy="16" r="11.5" />
                <path d="M17.2 19.6V8.6" />
                <circle cx="14" cy="19.6" r="3.2" />
                <circle cx="20.4" cy="9.2" r="2.1" />
                <line x1="6.8" y1="6.8" x2="25.2" y2="25.2" strokeWidth="1.9" />
              </svg>
            )}
          </button>
        </div>
      </header>

      {/* SCROLLABLE DARK NEOXCLUB WIN GO BODY */}
      <div className="flex-1 w-full overflow-y-auto bg-[#131313] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {/* Dark Wallet Balance Card matching 2e71be77 */}
        <div className="px-3 pt-3 pb-2">
          <div className="bg-[#1F1F1F] border border-[#2B2B2E]/80 rounded-[16px] px-4 pt-4 pb-4">
            <div className="flex items-center justify-center gap-2">
              <span aria-hidden="true" className="w-[22px] shrink-0" />
              <span className="text-[22px] font-bold text-white tracking-[-0.01em] leading-none tabular-nums">
                ৳{formatMoney(balance)}
              </span>
              <button
                type="button"
                aria-label="Refresh balance"
                onClick={handleRefreshBalance}
                className="w-[24px] h-[24px] flex items-center justify-center cursor-pointer active:opacity-70 shrink-0 text-white"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className={`w-[18px] h-[18px] ${refreshing ? 'animate-spin' : ''}`}
                >
                  <path d="M21 12a9 9 0 1 1-2.64-6.36" />
                  <path d="M21 3v6h-6" />
                </svg>
              </button>
            </div>
            <div className="mt-2 flex items-center justify-center gap-2 text-[13.5px] font-normal text-[#E5E5EC]">
              <span className="w-[20px] h-[16px] rounded-[4px] bg-gradient-to-br from-[#A875F8] to-[#6366F1] inline-flex items-center justify-end pr-[3px] shrink-0">
                <span className="w-[4px] h-[4px] rounded-full bg-white" />
              </span>
              <span>{isBn ? 'ওয়ালেট ব্যালেন্স' : 'Wallet balance'}</span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-5 px-1">
              <button
                type="button"
                onClick={() => {
                  if (onOpenWithdraw) onOpenWithdraw();
                  else
                    onToast(
                      isBn
                        ? 'উত্তোলন অপশন খোলা হচ্ছে'
                        : 'Opening withdraw section'
                    );
                }}
                className="h-[40px] rounded-full bg-[#F64849] text-white text-[15px] font-semibold active:opacity-90 cursor-pointer"
              >
                {isBn ? 'উত্তোলন' : 'Withdraw'}
              </button>
              <button
                type="button"
                onClick={onOpenDeposit}
                className="h-[40px] rounded-full bg-[#18B661] text-white text-[15px] font-semibold active:opacity-90 cursor-pointer"
              >
                {isBn ? 'ডিপোজিট' : 'Deposit'}
              </button>
            </div>
          </div>
        </div>

        {/* 4 Exact NeoXclub Mode Selector Tabs matching 2e71be77 */}
        <div className="px-3 mt-1.5 relative z-10">
          <div className="bg-[#1F1F1F] rounded-[12px] grid grid-cols-4 overflow-hidden border border-[#2B2B2E]/60">
            {(['30s', '1m', '3m', '5m'] as GameMode[]).map((m) => {
              const active = mode === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setMode(m);
                    setPage(1);
                  }}
                  className={`py-2.5 px-1 flex flex-col items-center justify-center gap-1 rounded-[12px] cursor-pointer transition-all ${
                    active
                      ? 'text-white shadow-[0_4px_14px_rgba(144,84,182,0.32)]'
                      : 'bg-transparent text-[#9CA3AF] active:bg-white/5'
                  }`}
                  style={
                    active
                      ? {
                          background:
                            'linear-gradient(180deg, #A136E8 0%, #9054B6 100%)',
                        }
                      : undefined
                  }
                >
                  <ClockBadge active={active} />
                  <span className="text-[12px] font-medium leading-[1.2] text-center">
                    {MODE_META[m].short}
                    <br />
                    {MODE_META[m].line2}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Exact Notched Purple Countdown Ticket matching 2e71be77 & bdc7170c */}
        <div className="px-3 mt-3">
          <div
            className="relative rounded-[12px] px-3.5 py-3 text-white flex items-stretch justify-between overflow-hidden shadow-[0_8px_22px_rgba(126,34,206,0.28)]"
            style={{
              background:
                'linear-gradient(90deg, #962CDC 0%, #8C25D5 55%, #7A15BD 100%)',
            }}
          >
            {/* Semicircular #131313 ticket notches */}
            <span
              aria-hidden="true"
              className="absolute left-1/2 -translate-x-1/2 -top-[9px] w-[18px] h-[18px] rounded-full bg-[#131313]"
            />
            <span
              aria-hidden="true"
              className="absolute left-1/2 -translate-x-1/2 -bottom-[9px] w-[18px] h-[18px] rounded-full bg-[#131313]"
            />
            {/* Dashed vertical tear line */}
            <span
              aria-hidden="true"
              className="absolute left-1/2 -translate-x-1/2 top-[13px] bottom-[13px] border-l border-dashed border-white/65"
            />

            {/* Left Half: How to play + mode + 5 glossy balls */}
            <div className="w-[48%] flex flex-col justify-between pr-2">
              <button
                type="button"
                onClick={() => setHowToPlayOpen(true)}
                className="w-full h-[27px] rounded-full border border-white/80 flex items-center justify-center gap-1.5 text-[12px] font-medium active:bg-white/15 cursor-pointer"
              >
                <FileText size={13} />
                {isBn ? 'কিভাবে খেলবেন' : 'How to play'}
              </button>

              <div className="text-[12.5px] font-medium text-white mt-2">
                {MODE_META[mode].label}
              </div>

              <div className="mt-1.5 flex items-center justify-between gap-1">
                {recentFive.map((r) => (
                  <HdBall key={r.period} num={r.number} size="sm" />
                ))}
              </div>
            </div>

            {/* Right Half: Time remaining + white digit boxes + period */}
            <div className="w-[48%] flex flex-col items-end justify-between pl-2">
              <span className="text-[12.5px] font-semibold tracking-wide">
                {isBn ? 'বাকি সময়' : 'Time remaining'}
              </span>

              <div className="my-1.5 flex items-center gap-[5px]">
                {[mm[0], mm[1], ':', ss[0], ss[1]].map((ch, idx) =>
                  ch === ':' ? (
                    <span
                      key={idx}
                      className="w-[12px] h-[30px] bg-white text-[#ED4E4E] font-bold text-[18px] flex items-center justify-center rounded-[2px]"
                    >
                      :
                    </span>
                  ) : (
                    <span
                      key={idx}
                      className="w-[23px] h-[30px] bg-white text-[#ED4E4E] font-bold text-[19px] flex items-center justify-center tabular-nums rounded-[2px]"
                      style={
                        idx === 0
                          ? {
                              clipPath:
                                'polygon(7px 0, 100% 0, 100% 100%, 0 100%, 0 7px)',
                            }
                          : idx === 4
                          ? {
                              clipPath:
                                'polygon(0 0, 100% 0, 100% calc(100% - 7px), calc(100% - 7px) 100%, 0 100%)',
                            }
                          : undefined
                      }
                    >
                      {ch}
                    </span>
                  )
                )}
              </div>

              <span className="text-[13.5px] font-bold tracking-[0.015em] tabular-nums">
                {round.period}
              </span>
            </div>
          </div>
        </div>

        {/* Dark NeoXclub Betting Panel matching 2e71be77 & bdc7170c */}
        <div className="px-3 mt-3">
          <div className="relative bg-[#131313] rounded-[14px] pt-1 pb-2">
            {/* Green / Violet / Red */}
            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => openBetSheet('Green')}
                className="h-[38px] rounded-tr-[10px] rounded-bl-[10px] bg-[#10B981] text-white text-[14.5px] font-semibold active:scale-[0.97] cursor-pointer touch-manipulation"
              >
                {isBn ? 'সবুজ' : 'Green'}
              </button>
              <button
                type="button"
                onClick={() => openBetSheet('Violet')}
                className="h-[38px] rounded-[8px] bg-[#A855F7] text-white text-[14.5px] font-semibold active:scale-[0.97] cursor-pointer touch-manipulation"
              >
                {isBn ? 'বেগুনি' : 'Violet'}
              </button>
              <button
                type="button"
                onClick={() => openBetSheet('Red')}
                className="h-[38px] rounded-tl-[10px] rounded-br-[10px] bg-[#EF4444] text-white text-[14.5px] font-semibold active:scale-[0.97] cursor-pointer touch-manipulation"
              >
                {isBn ? 'লাল' : 'Red'}
              </button>
            </div>

            {/* 10 HD 3D Lottery Balls (0–9) in dark #1F1F1F tray */}
            <div className="mt-3 bg-[#1F1F1F] border border-[#2B2B2E]/60 rounded-[12px] p-2.5 grid grid-cols-5 gap-2.5">
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-label={`Number ${n}`}
                  onClick={() => openBetSheet(String(n) as BetSelect)}
                  className="aspect-square flex items-center justify-center rounded-full active:scale-95 transition-transform duration-75 cursor-pointer touch-manipulation"
                >
                  <HdBall num={n} size="lg" />
                </button>
              ))}
            </div>

            {/* Random + X1..X100 Multipliers */}
            <div className="mt-3 flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <button
                type="button"
                onClick={handleRandomPick}
                className="shrink-0 h-[32px] px-3 rounded-[7px] border border-[#EF4444] text-[#F87171] bg-transparent text-[12px] font-medium active:bg-[#EF4444]/15 cursor-pointer whitespace-nowrap touch-manipulation"
              >
                {isBn ? 'র‍্যান্ডম' : 'Random'}
              </button>
              {MULTIPLIERS.map((m) => {
                const active = multiplier === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMultiplier(m)}
                    className={`flex-1 min-w-[36px] h-[32px] rounded-[7px] text-[12px] font-semibold cursor-pointer touch-manipulation ${
                      active
                        ? 'bg-[#10B981] text-white'
                        : 'bg-[#1F1F1F] text-[#B8B8C4] active:bg-[#2B2B30]'
                    }`}
                  >
                    X{m}
                  </button>
                );
              })}
            </div>

            {/* Big / Small Split Pill */}
            <div className="mt-3 px-1 grid grid-cols-2">
              <button
                type="button"
                onClick={() => openBetSheet('Big')}
                className="h-[40px] rounded-l-full bg-[#EA7A36] text-white text-[15px] font-bold active:opacity-90 cursor-pointer touch-manipulation"
              >
                {isBn ? 'বড়' : 'Big'}
              </button>
              <button
                type="button"
                onClick={() => openBetSheet('Small')}
                className="h-[40px] rounded-r-full bg-[#6EA8FE] text-white text-[15px] font-bold active:opacity-90 cursor-pointer touch-manipulation"
              >
                {isBn ? 'ছোট' : 'Small'}
              </button>
            </div>

            {/* Exact Last 5s Lock Overlay matching df361e71.jpg (#313131 borderless cards, #8C64D4 digits) */}
            {locked && (
              <div
                aria-hidden="true"
                className="absolute inset-0 rounded-[14px] bg-black/45 z-20 flex items-center justify-center gap-[9%] pointer-events-auto"
              >
                <span className="w-[34%] aspect-[302/462] rounded-[14px] bg-[#313131] flex items-center justify-center overflow-hidden shadow-[0_8px_24px_rgba(0,0,0,0.42)]">
                  <svg viewBox="0 0 302 462" className="w-full h-full">
                    <text
                      x="151"
                      y="238"
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill="#8C64D4"
                      fontFamily="DM Sans, -apple-system, BlinkMacSystemFont, sans-serif"
                      fontSize="398"
                      fontWeight="600"
                    >
                      0
                    </text>
                  </svg>
                </span>
                <span className="w-[34%] aspect-[302/462] rounded-[14px] bg-[#313131] flex items-center justify-center overflow-hidden shadow-[0_8px_24px_rgba(0,0,0,0.42)]">
                  <svg viewBox="0 0 302 462" className="w-full h-full">
                    <text
                      x="151"
                      y="238"
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill="#8C64D4"
                      fontFamily="DM Sans, -apple-system, BlinkMacSystemFont, sans-serif"
                      fontSize="398"
                      fontWeight="600"
                    >
                      {secs}
                    </text>
                  </svg>
                </span>
              </div>
            )}

            {/* Transient dark center pill toast */}
            {betPillToast && (
              <div className="pointer-events-none absolute left-1/2 top-[34%] -translate-x-1/2 -translate-y-1/2 z-30 bg-[#1F1F1F] border border-[#A875F8]/50 text-white text-[13px] font-medium px-5 py-2.5 rounded-[8px] shadow-xl whitespace-nowrap">
                {betPillToast}
              </div>
            )}
          </div>
        </div>

        {/* Exact Horizontally-Scrollable Tab Bar matching bdc7170c */}
        <div
          ref={tabBarRef}
          className="px-3 pt-2.5 pb-3 flex items-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {(
            [
              { id: 'game', label: isBn ? 'গেম ইতিহাস' : 'Game history' },
              { id: 'chart', label: isBn ? 'চার্ট' : 'Chart' },
              { id: 'strategy', label: isBn ? 'কৌশল অনুসরণ' : 'Follow Strategy' },
              { id: 'my', label: isBn ? 'আমার ইতিহাস' : 'My history' },
            ] as Array<{ id: WinGoTab; label: string }>
          ).map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                data-tab={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`shrink-0 min-w-[104px] h-[36px] rounded-[8px] px-3.5 text-[13px] whitespace-nowrap cursor-pointer transition-all ${
                  active
                    ? 'text-white font-semibold shadow-[0_4px_14px_rgba(159,103,250,0.32)]'
                    : 'bg-[#1F1F1F] text-[#B8B8C4] font-normal'
                }`}
                style={
                  active
                    ? {
                        background:
                          'linear-gradient(180deg, #E693FA 0%, #D763F2 38%, #A54AEB 74%, #6C60F2 100%)',
                      }
                    : undefined
                }
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* TAB 1: EXACT DARK GAME HISTORY TABLE MATCHING bdc7170c */}
        {tab === 'game' && (
          <div className="px-3 pb-10">
            <div className="rounded-[10px] overflow-hidden bg-[#1F1F1F]">
              <div
                className="grid grid-cols-[1.7fr_0.75fr_0.95fr_0.7fr] bg-[#8C64D4] text-white text-[13.5px] font-semibold h-[44px] items-center text-center"
                style={{ fontFamily: "'Roboto', 'Helvetica Neue', Arial, sans-serif" }}
              >
                <span>{isBn ? 'পর্ব' : 'Period'}</span>
                <span>{isBn ? 'সংখ্যা' : 'Number'}</span>
                <span>{isBn ? 'বড় ছোট' : 'Big Small'}</span>
                <span>{isBn ? 'রং' : 'Color'}</span>
              </div>
              {pageRows.length === 0 && (
                <div className="py-10 px-4 text-center text-[12.5px] text-[#9E9EA8]">
                  {loadingLiveHistory
                    ? isBn
                      ? 'আসল মার্কেট হিস্টোরি লোড হচ্ছে...'
                      : 'Loading live market history...'
                    : isBn
                    ? 'আসল API হিস্টোরি পাওয়া যায়নি। নেটওয়ার্ক চেক করুন।'
                    : 'Live API history unavailable. Please check connection.'}
                </div>
              )}
              {pageRows.map((row) => {
                const colors = getColorsForNumber(row.number);
                const big = isBig(row.number);
                const solidColor =
                  row.number % 2 === 0 ? '#F04A4B' : '#29B66A';
                const numFont = "'Roboto', 'Helvetica Neue', Arial, sans-serif";
                return (
                  <div
                    key={row.period}
                    className="grid grid-cols-[1.7fr_0.75fr_0.95fr_0.7fr] h-[42px] items-center text-center border-b border-[#2B2B2E] last:border-b-0"
                    style={{ fontFamily: numFont }}
                  >
                    <span className="text-[13px] text-[#E5E5EC] font-normal tabular-nums">
                      {row.period}
                    </span>
                    <span className="flex items-center justify-center">
                      {row.number === 0 ? (
                        <svg
                          viewBox="0 0 22 26"
                          className="w-[22px] h-[26px] block"
                          aria-label="0"
                        >
                          <defs>
                            <linearGradient
                              id={`wg-hist-grad-0-${row.period}`}
                              gradientUnits="userSpaceOnUse"
                              x1="0"
                              y1="3.2"
                              x2="0"
                              y2="22"
                            >
                              <stop offset="0%" stopColor="#EF4D4D" />
                              <stop offset="44%" stopColor="#EF5252" />
                              <stop offset="58%" stopColor="#D669C2" />
                              <stop offset="72%" stopColor="#B660FA" />
                              <stop offset="100%" stopColor="#B660FA" />
                            </linearGradient>
                          </defs>
                          <text
                            x="11"
                            y="22"
                            textAnchor="middle"
                            fontSize="26.5"
                            fontWeight="700"
                            fontFamily={numFont}
                            fill={`url(#wg-hist-grad-0-${row.period})`}
                          >
                            0
                          </text>
                        </svg>
                      ) : row.number === 5 ? (
                        <svg
                          viewBox="0 0 22 26"
                          className="w-[22px] h-[26px] block"
                          aria-label="5"
                        >
                          <defs>
                            <linearGradient
                              id={`wg-hist-grad-5-${row.period}`}
                              gradientUnits="userSpaceOnUse"
                              x1="0"
                              y1="3.2"
                              x2="0"
                              y2="22"
                            >
                              <stop offset="0%" stopColor="#4CB87D" />
                              <stop offset="42%" stopColor="#4EB77E" />
                              <stop offset="58%" stopColor="#9A8FB0" />
                              <stop offset="74%" stopColor="#E75ADD" />
                              <stop offset="100%" stopColor="#E75ADD" />
                            </linearGradient>
                          </defs>
                          <text
                            x="11"
                            y="22"
                            textAnchor="middle"
                            fontSize="26.5"
                            fontWeight="700"
                            fontFamily={numFont}
                            fill={`url(#wg-hist-grad-5-${row.period})`}
                          >
                            5
                          </text>
                        </svg>
                      ) : (
                        <span
                          className="inline-block text-[26.5px] font-bold leading-none tabular-nums"
                          style={{ color: solidColor, fontFamily: numFont }}
                        >
                          {row.number}
                        </span>
                      )}
                    </span>
                    <span className="text-[13px] text-[#E5E5EC] font-normal">
                      {isBn ? (big ? 'বড়' : 'ছোট') : big ? 'Big' : 'Small'}
                    </span>
                    <div className="flex items-center justify-center gap-2">
                      {colors.map((c) => (
                        <span
                          key={c}
                          className="w-[10px] h-[10px] rounded-full"
                          style={{
                            backgroundColor:
                              c === 'green'
                                ? row.number === 5
                                  ? '#4DB97E'
                                  : '#3BB876'
                                : c === 'red'
                                ? row.number === 0
                                  ? '#EE4949'
                                  : '#F46363'
                                : '#E953DD',
                          }}
                        />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-3 bg-[#1F1F1F] rounded-[10px] py-3 flex items-center justify-center gap-8">
              <button
                type="button"
                aria-label="Previous page"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="w-[34px] h-[34px] rounded-[7px] bg-[#2D2D32] text-[#D1D5DB] flex items-center justify-center disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="text-[12.5px] text-[#E5E5EC] font-semibold tabular-nums">
                {safePage}/{totalPages}
              </span>
              <button
                type="button"
                aria-label="Next page"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="w-[34px] h-[34px] rounded-[7px] bg-[#8C64D4] text-white flex items-center justify-center disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: DARK CHART WITH RED POLYLINE MATCHING 5b5e4552 & 9405523e */}
        {tab === 'chart' && (
          <div className="px-3 pb-10">
            <div className="rounded-[10px] overflow-hidden bg-[#1F1F1F]">
              <div className="grid grid-cols-[36%_56%_8%] bg-[#8C64D4] text-white text-[13px] font-semibold h-[42px] items-center px-2">
                <span className="pl-0.5">{isBn ? 'পর্ব' : 'Period'}</span>
                <span className="text-center">{isBn ? 'সংখ্যা' : 'Number'}</span>
                <span />
              </div>

              {/* Statistic (last 100 Periods) */}
              <div className="px-2 py-2.5 border-b border-[#2B2B2E] text-[10.5px] text-[#B8B8C4] space-y-1.5">
                <div className="grid grid-cols-[36%_56%_8%] items-center">
                  <span className="font-bold text-white text-[12px] pl-0.5">
                    {isBn ? 'পরিসংখ্যান' : 'Statistic'}
                  </span>
                  <span className="text-[#E5E5EC] font-medium pl-0.5">
                    {isBn
                      ? '(শেষ 100 পর্ব)'
                      : '(last 100 Periods)'}
                  </span>
                  <span />
                </div>
                <div className="grid grid-cols-[36%_56%_8%] items-center">
                  <span className="truncate pr-1 pl-0.5">
                    {isBn ? 'বিজয়ী সংখ্যা' : 'Winning Numbers'}
                  </span>
                  <div className="grid grid-cols-10 items-center text-center">
                    {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                      <span
                        key={n}
                        className="w-[clamp(14px,4.1vw,16px)] h-[clamp(14px,4.1vw,16px)] mx-auto rounded-full border border-[#F95959]/75 text-[#F95959] text-[clamp(8.5px,2.4vw,9.5px)] font-medium flex items-center justify-center leading-none"
                      >
                        {n}
                      </span>
                    ))}
                  </div>
                  <span />
                </div>
                {[
                  {
                    label: isBn ? 'কত পিরিয়ড খোলেনি' : 'Missing',
                    data: stats.missing,
                  },
                  {
                    label: isBn ? 'গড়' : 'Avg missing',
                    data: stats.avgMissing,
                  },
                  {
                    label: isBn ? 'মোট' : 'Frequency',
                    data: stats.freq,
                  },
                  {
                    label: isBn ? 'সর্বোচ্চ ধারাবাহিক' : 'Max consecutive',
                    data: stats.maxCons,
                  },
                ].map((statRow) => (
                  <div
                    key={statRow.label}
                    className="grid grid-cols-[36%_56%_8%] items-center"
                  >
                    <span className="truncate pr-1 pl-0.5">{statRow.label}</span>
                    <div className="grid grid-cols-10 text-center text-[10px] text-[#9E9EA8] tabular-nums">
                      {statRow.data.map((v, idx) => (
                        <span key={idx}>{v}</span>
                      ))}
                    </div>
                    <span />
                  </div>
                ))}
              </div>

              {/* Trend rows with exact fixed height = pageRows.length * 44px matching SVG polyline 1:1 */}
              <div className="relative" style={{ height: `${pageRows.length * 44}px` }}>
                {/* Continuous red trendline layered ABOVE hollow circles (z-0) and BELOW solid winning balls (z-20) */}
                <div className="pointer-events-none absolute inset-0 z-10 grid grid-cols-[36%_56%_8%] px-2">
                  <div />
                  <svg
                    viewBox={`0 0 100 ${pageRows.length * 44}`}
                    preserveAspectRatio="none"
                    className="w-full block overflow-visible"
                    style={{ height: `${pageRows.length * 44}px` }}
                  >
                    <polyline
                      fill="none"
                      stroke="#F95959"
                      strokeWidth="1.25"
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      vectorEffect="non-scaling-stroke"
                      points={pageRows
                        .map(
                          (r, i) => `${(r.number + 0.5) * 10},${i * 44 + 22}`
                        )
                        .join(' ')}
                    />
                  </svg>
                  <div />
                </div>

                {pageRows.map((row) => {
                  const big = isBig(row.number);
                  return (
                    <div
                      key={row.period}
                      className="relative grid grid-cols-[36%_56%_8%] h-[44px] items-center px-2 border-b border-[#2B2B2E] last:border-b-0"
                    >
                      <span className="text-[clamp(10px,2.95vw,11.5px)] text-[#E5E5EC] font-normal tabular-nums tracking-[-0.02em] truncate pr-1 pl-0.5">
                        {row.period}
                      </span>
                      <div className="grid grid-cols-10 items-center text-center">
                        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => {
                          const hit = d === row.number;
                          const hitStyle: React.CSSProperties | undefined = !hit
                            ? undefined
                            : d === 0
                            ? {
                                backgroundImage:
                                  'linear-gradient(135deg, #F95959 0%, #F95959 50%, #DC3FF5 50%, #DC3FF5 100%)',
                              }
                            : d === 5
                            ? {
                                backgroundImage:
                                  'linear-gradient(135deg, #27B963 0%, #27B963 50%, #DC3FF5 50%, #DC3FF5 100%)',
                              }
                            : undefined;
                          const hitClass =
                            d === 0 || d === 5
                              ? 'text-white'
                              : d % 2 === 0
                              ? 'bg-[#F95959] text-white'
                              : 'bg-[#2EB56B] text-white';
                          return (
                            <span
                              key={d}
                              style={hitStyle}
                              className={`w-[clamp(14px,4.1vw,16px)] h-[clamp(14px,4.1vw,16px)] mx-auto rounded-full text-[clamp(8.5px,2.4vw,9.5px)] leading-none flex items-center justify-center ${
                                hit
                                  ? `relative z-20 ${hitClass} font-semibold shadow-sm`
                                  : 'relative z-0 border border-[#52525B] text-[#9E9EA8] bg-transparent'
                              }`}
                            >
                              {d}
                            </span>
                          );
                        })}
                      </div>
                      <span
                        className={`relative z-20 w-[clamp(14px,4.1vw,16px)] h-[clamp(14px,4.1vw,16px)] ml-auto rounded-full text-[clamp(8.5px,2.4vw,9.5px)] font-medium text-white flex items-center justify-center leading-none ${
                          big ? 'bg-[#F5B138]' : 'bg-[#5BA2F5]'
                        }`}
                      >
                        {isBn ? (big ? 'ব' : 'ছ') : big ? 'B' : 'S'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mt-3 bg-[#1F1F1F] rounded-[10px] py-3 flex items-center justify-center gap-8">
              <button
                type="button"
                aria-label="Previous page"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="w-[34px] h-[34px] rounded-[7px] bg-[#2D2D32] text-[#D1D5DB] flex items-center justify-center disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="text-[12.5px] text-[#E5E5EC] font-semibold tabular-nums">
                {safePage}/{totalPages}
              </span>
              <button
                type="button"
                aria-label="Next page"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="w-[34px] h-[34px] rounded-[7px] bg-[#A875F8] text-white flex items-center justify-center disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        )}

        {/* TAB 3: DARK FOLLOW STRATEGY MATCHING 6b4eadeb */}
        {tab === 'strategy' && (
          <div className="px-3 pb-10 space-y-3">
            {/* Top Betting Strategy Status Card */}
            <div className="bg-[#1F1F1F] rounded-[12px] p-3 border border-[#2B2B2E]">
              <div className="flex items-center justify-between mb-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="text-[14.5px] font-bold text-white">
                    {isBn ? 'বাজির কৌশল' : 'Betting Strategy'}
                  </span>
                  <HelpCircle size={14} className="text-[#8E8E98]" />
                </div>
                <button
                  type="button"
                  onClick={() => setTab('my')}
                  className="h-[26px] px-2.5 rounded-[6px] bg-[#10B981]/15 border border-[#10B981]/40 text-[#34D399] text-[12px] font-medium flex items-center gap-1 cursor-pointer active:opacity-80"
                >
                  <Clock size={12} />
                  {isBn ? 'ইতিহাস' : 'History'}
                </button>
              </div>

              {activeStrategy ? (
                <div className="bg-[#26262B] rounded-[10px] p-3 space-y-2 text-[12px]">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <img
                        src={`${import.meta.env.BASE_URL}assets/wingo-lion-avatar.png`}
                        alt="Strategy"
                        className="w-[30px] h-[30px] rounded-full object-cover shrink-0"
                      />
                      <div>
                        <div className="font-bold text-white leading-tight">
                          {activeStrategy.title} · {activeStrategy.tag}
                        </div>
                        <div className="text-[10.5px] text-[#34D399] font-semibold">
                          {isBn ? 'সক্রিয় কৌশল চলছে' : 'Active strategy running'}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        activeStrategyRef.current = null;
                        setActiveStrategy(null);
                        saveActiveStrategy(null);
                      }}
                      className="px-2.5 py-1 rounded-[5px] bg-[#EF4444]/20 text-[#F87171] text-[11px] font-semibold cursor-pointer"
                    >
                      {isBn ? 'বন্ধ' : 'Stop'}
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                    <div className="bg-[#1B1B1E] rounded-[6px] py-1.5 px-1">
                      <div className="text-[10px] text-[#9E9EA8]">
                        {isBn ? 'বাকি রাউন্ড' : 'Remaining'}
                      </div>
                      <div className="font-bold text-white tabular-nums">
                        {activeStrategy.remainingRounds}/{activeStrategy.totalRounds}
                      </div>
                    </div>
                    <div className="bg-[#1B1B1E] rounded-[6px] py-1.5 px-1">
                      <div className="text-[10px] text-[#9E9EA8]">
                        {isBn ? 'পরের বেট' : 'Next wager'}
                      </div>
                      <div className="font-bold text-[#F2C94C] tabular-nums">
                        ৳{activeStrategy.currentAmount.toFixed(0)}
                      </div>
                    </div>
                    <div className="bg-[#1B1B1E] rounded-[6px] py-1.5 px-1">
                      <div className="text-[10px] text-[#9E9EA8]">
                        {isBn ? 'লাভ/ক্ষতি' : 'Session P/L'}
                      </div>
                      <div
                        className={`font-bold tabular-nums ${
                          activeStrategy.sessionProfit >= 0
                            ? 'text-[#34D399]'
                            : 'text-[#F87171]'
                        }`}
                      >
                        {activeStrategy.sessionProfit >= 0 ? '+' : ''}৳
                        {activeStrategy.sessionProfit.toFixed(2)}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-[#262629] rounded-[10px] py-6 px-3 flex flex-col items-center justify-center gap-2">
                  <img
                    src={`${import.meta.env.BASE_URL}assets/neox/neox-empty-records.png`}
                    alt=""
                    draggable={false}
                    className="w-[74px] h-[74px] object-contain select-none pointer-events-none opacity-80"
                  />
                  <span className="text-[13px] text-[#9E9EA8] font-normal">
                    {isBn ? 'একটি কৌশল বাছুন' : 'Please select a strategy'}
                  </span>
                </div>
              )}
            </div>

            {/* Strategy Cards matching 6b4eadeb */}
            {STRATEGIES.map((st) => (
              <div
                key={st.id}
                className="bg-[#1F1F1F] rounded-[12px] p-3.5 border border-[#2B2B2E]"
              >
                <div className="flex items-start gap-3">
                  <img
                    src={`${import.meta.env.BASE_URL}assets/wingo-lion-avatar.png`}
                    alt={st.name}
                    draggable={false}
                    className="w-[46px] h-[46px] rounded-full object-cover shrink-0 pointer-events-none"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[14.5px] font-bold text-white leading-tight">
                      {isBn
                        ? st.title === 'BigSmall'
                          ? 'বড়ছোট'
                          : 'রং'
                        : st.title}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1 text-[11.5px] text-[#9E9EA8]">
                      <Users size={12} className="text-[#F87171] shrink-0" />
                      <span className="text-[#F87171] font-semibold tabular-nums">
                        {st.followers}
                      </span>
                      <span>{isBn ? 'অনুসৃত' : 'followed'}</span>
                    </div>
                    <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
                      <span className="text-[11.5px] text-[#8E8E98] mr-0.5">
                        {st.name}
                      </span>
                      <span
                        className={`px-2.5 py-[2px] rounded-full text-[11px] font-medium ${st.tagStyle}`}
                      >
                        {isBn
                          ? st.tag === 'follow'
                            ? 'ফলো'
                            : st.tag === 'Big'
                            ? 'বনাম'
                            : st.tag === 'red'
                            ? 'লাল'
                            : st.tag === 'Green'
                            ? 'সবুজ'
                            : st.tag
                          : st.tag}
                      </span>
                      <span className="px-2.5 py-[2px] rounded-full text-[11px] font-medium bg-[#2C2C32] text-[#B8B8C4]">
                        {isBn ? 'মার্টিংগেল' : 'martingale'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-3 space-y-1.5 text-[12.5px]">
                  <div className="flex items-center justify-between">
                    <span className="text-[#9E9EA8]">
                      {isBn ? 'বিনিয়োগ রিটার্ন' : 'Return on Investment'}
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="text-[#F87171] font-bold text-[15.5px] tabular-nums">
                        {st.roi}
                      </span>
                      <HelpCircle size={12} className="text-[#73737C]" />
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1 text-[#9E9EA8]">
                      {isBn ? 'মোট লাভ' : 'Total Profit'}
                      <HelpCircle size={12} className="text-[#73737C]" />
                    </span>
                    <span className="text-white font-semibold tabular-nums">
                      {st.profit}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1 text-[#9E9EA8]">
                      {isBn ? 'মোট পরিমাণ' : 'Total bet amount'}
                      <HelpCircle size={12} className="text-[#73737C]" />
                    </span>
                    <span className="text-white font-semibold tabular-nums">
                      {st.totalBet}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedStrategy(st);
                    setStratAmount(st.defaultAmount);
                    setStratRounds(10);
                    setStratMartingale(false);
                    setStratExpanded(true);
                    setStrategyModalOpen(true);
                  }}
                  className="mt-3 w-full h-[40px] rounded-[8px] text-white text-[14px] font-semibold shadow-[0_4px_14px_rgba(159,103,250,0.3)] active:opacity-90 cursor-pointer"
                  style={{
                    background:
                      'linear-gradient(90deg, #E879F9 0%, #9F67FA 52%, #6366F1 100%)',
                  }}
                >
                  {isBn ? 'কৌশল অনুসরণ' : 'Follow Strategy'}
                </button>
              </div>
            ))}
          </div>
        )}

        {/* TAB 4: EXACT MY HISTORY MATCHING SCREENSHOTS cf17979b.jpg & 3fc1b017.jpg */}
        {tab === 'my' && (() => {
          const myPageSize = 10;
          const myTotalPages = Math.max(1, Math.ceil(bets.length / myPageSize));
          const safeMyPage = Math.min(myPage, myTotalPages);
          const myRows = bets.slice(
            (safeMyPage - 1) * myPageSize,
            safeMyPage * myPageSize
          );
          return (
            <div className="px-3 pb-10">
              <div className="rounded-[12px] bg-[#1F1F1F] border border-[#2B2B2E] overflow-hidden">
                {/* Top-right Detail outlined pill */}
                <div className="px-3 pt-2.5 pb-1.5 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      if (bets.length === 0) return;
                      setExpandedBetId((prev) =>
                        prev ? null : myRows[0]?.id ?? null
                      );
                    }}
                    className="h-[26px] px-3 rounded-full border border-[#A875F8]/60 text-[#A875F8] text-[12px] font-medium flex items-center gap-1 cursor-pointer active:bg-[#A875F8]/10"
                  >
                    <span>{isBn ? 'বিস্তারিত' : 'Detail'}</span>
                    <span className="w-[15px] h-[15px] rounded-full border border-[#A875F8]/65 flex items-center justify-center">
                      <ChevronRight size={10} strokeWidth={2.4} />
                    </span>
                  </button>
                </div>

                {bets.length === 0 ? (
                  <div className="py-14 px-4 text-center">
                    <img
                      src={`${import.meta.env.BASE_URL}assets/neox/neox-empty-records.png`}
                      alt=""
                      draggable={false}
                      className="w-[76px] h-[76px] mx-auto mb-2.5 object-contain opacity-80 pointer-events-none"
                    />
                    <p className="text-[13px] font-medium text-[#B8B8C4]">
                      {isBn ? 'কোনো বেট হিস্ট্রি নেই' : 'No betting history yet'}
                    </p>
                    <p className="text-[11.5px] text-[#8E8E98] mt-1">
                      {isBn
                        ? 'উপর থেকে যেকোনো কালার, নাম্বার বা বড়/ছোট বেট করলে এখানে দেখাবে'
                        : 'Place a bet above to see your live history here'}
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-[#2B2B2E]">
                    {myRows.map((b) => {
                      const open = expandedBetId === b.id;
                      const resColors =
                        b.resultNumber !== undefined
                          ? getColorsForNumber(b.resultNumber)
                          : [];
                      const isSolidColorBet =
                        b.select === 'Green' ||
                        b.select === 'Red' ||
                        b.select === 'Violet';
                      return (
                        <div key={b.id} className="px-3 py-2.5">
                          <button
                            type="button"
                            onClick={() => setExpandedBetId(open ? null : b.id)}
                            className="w-full flex items-center justify-between text-left cursor-pointer"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                style={selectBadgeInlineStyle(b.select)}
                                className={`w-[43px] h-[43px] rounded-[10px] flex items-center justify-center shrink-0 text-center leading-tight ${
                                  b.select === 'Big' || b.select === 'Small'
                                    ? 'text-[11.5px] font-medium'
                                    : 'text-[21px] font-semibold'
                                } ${selectBadgeStyle(b.select)}`}
                              >
                                {isSolidColorBet
                                  ? ''
                                  : isBn
                                  ? translateSelect(b.select, true)
                                  : b.select}
                              </span>
                              <div className="min-w-0 leading-tight">
                                <div className="text-[14.5px] font-normal text-white truncate tabular-nums flex items-center gap-1.5">
                                  <span>{b.period}</span>
                                  <svg
                                    viewBox="0 0 10 6"
                                    aria-hidden="true"
                                    className={`w-[6.5px] h-[4.5px] shrink-0 text-[#9E9EA8] transition-transform ${
                                      open ? 'rotate-180' : ''
                                    }`}
                                  >
                                    <path d="M5 6L0 0h10L5 6z" fill="currentColor" />
                                  </svg>
                                </div>
                                <div className="mt-[2px] text-[12px] text-[#9E9EA8] tabular-nums">
                                  {b.createdAt}
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-col items-end gap-1 shrink-0">
                              <span
                                className={`min-w-[80px] h-[24px] inline-flex items-center justify-center px-2.5 rounded-[5px] border text-[12px] font-medium ${
                                  b.status === 'win'
                                    ? 'border-[#10B981]/80 text-[#10B981]'
                                    : b.status === 'lose'
                                    ? 'border-[#EF4444]/80 text-[#EF4444]'
                                    : 'border-[#F59E0B]/80 text-[#F59E0B]'
                                }`}
                              >
                                {b.status === 'win'
                                  ? isBn
                                    ? 'জয়'
                                    : 'Win'
                                  : b.status === 'lose'
                                  ? isBn
                                    ? 'হার'
                                    : 'Lose'
                                  : isBn
                                  ? 'অপেক্ষমান'
                                  : 'Pending'}
                              </span>
                              <span
                                className={`text-[12.5px] font-medium tabular-nums leading-tight ${
                                  b.status === 'win'
                                    ? 'text-[#10B981]'
                                    : b.status === 'lose'
                                    ? 'text-[#EF4444]'
                                    : 'text-[#F2C94C]'
                                }`}
                              >
                                {b.status === 'win'
                                  ? `+৳${formatMoney(b.winAmount)}`
                                  : b.status === 'lose'
                                  ? `-৳${formatMoney(b.totalAmount)}`
                                  : `৳${formatMoney(b.totalAmount)}`}
                              </span>
                            </div>
                          </button>

                          {open && (
                            <div className="mt-2 pt-2 border-t border-[#2B2B2E] space-y-1.5 text-[13px]">
                              <div className="font-semibold text-white text-[16px] mb-1 leading-tight">
                                {isBn ? 'বিস্তারিত' : 'Details'}
                              </div>
                              <div className="bg-[#26262B] rounded-[6px] px-2.5 py-2">
                                <div className="text-[#E5E5EC] text-[12.5px] leading-snug">
                                  {isBn ? 'অর্ডার নম্বর' : 'Order number'}
                                </div>
                                <div className="mt-0.5 flex items-center gap-1.5">
                                  <span className="text-[#9E9EA8] font-normal text-[12px] break-all tabular-nums">
                                    {b.orderNumber}
                                  </span>
                                  <button
                                    type="button"
                                    aria-label="Copy order number"
                                    onClick={async () => {
                                      try {
                                        await navigator.clipboard.writeText(
                                          b.orderNumber
                                        );
                                      } catch {
                                        // ignore clipboard failure
                                      }
                                      onToast(
                                        isBn
                                          ? 'অর্ডার নম্বর কপি হয়েছে'
                                          : 'Order copied'
                                      );
                                    }}
                                    className="p-0.5 text-[#9E9EA8] cursor-pointer shrink-0 active:opacity-60"
                                  >
                                    <Copy size={14} />
                                  </button>
                                </div>
                              </div>

                              <div className="bg-[#2A2A2D] rounded-[6px] px-2.5 py-2 flex items-center justify-between">
                                <span className="text-[#E5E5EC]">
                                  {isBn ? 'পর্ব' : 'Period'}
                                </span>
                                <span className="text-[#B8B8C4] tabular-nums">
                                  {b.period}
                                </span>
                              </div>
                              <div className="bg-[#2A2A2D] rounded-[6px] px-2.5 py-2 flex items-center justify-between">
                                <span className="text-[#E5E5EC]">
                                  {isBn ? 'পরিমাণ' : 'Purchase amount'}
                                </span>
                                <span className="text-[#B8B8C4] tabular-nums">
                                  ৳{formatMoney(b.totalAmount)}
                                </span>
                              </div>
                              <div className="bg-[#2A2A2D] rounded-[6px] px-2.5 py-2 flex items-center justify-between">
                                <span className="text-[#E5E5EC]">
                                  {isBn ? 'সংখ্যা' : 'Quantity'}
                                </span>
                                <span className="text-[#B8B8C4] tabular-nums">
                                  {b.multiplier}
                                </span>
                              </div>
                              <div className="bg-[#2A2A2D] rounded-[6px] px-2.5 py-2 flex items-center justify-between">
                                <span className="text-[#E5E5EC]">
                                  {isBn ? 'কর পরের পরিমাণ' : 'Amount after tax'}
                                </span>
                                <span className="text-[#F04A4B] font-normal tabular-nums">
                                  ৳{formatMoney(b.afterTax)}
                                </span>
                              </div>
                              <div className="bg-[#26262B] rounded-[6px] px-2.5 py-2 flex items-center justify-between">
                                <span className="text-[#E5E5EC]">
                                  {isBn ? 'কর' : 'Tax'}
                                </span>
                                <span className="text-[#B8B8C4] tabular-nums">
                                  ৳{formatMoney(b.tax)}
                                </span>
                              </div>
                              <div className="bg-[#26262B] rounded-[6px] px-2.5 py-2 flex items-center justify-between">
                                <span className="text-[#E5E5EC]">
                                  {isBn ? 'ফলাফল' : 'Result'}
                                </span>
                                {b.resultNumber !== undefined ? (
                                  <span className="flex items-center gap-1.5 font-normal">
                                    <span className="text-[#E5E5EC] tabular-nums">
                                      {b.resultNumber}
                                    </span>
                                    {resColors.map((c) => (
                                      <span
                                        key={c}
                                        className={
                                          c === 'green'
                                            ? 'text-[#10B981]'
                                            : c === 'red'
                                            ? 'text-[#EF4444]'
                                            : 'text-[#C084FC]'
                                        }
                                      >
                                        {translateColorName(c, isBn)}
                                      </span>
                                    ))}
                                    <span
                                      className={
                                        isBig(b.resultNumber)
                                          ? 'text-[#F59E0B]'
                                          : 'text-[#6EA8FE]'
                                      }
                                    >
                                      {isBn
                                        ? isBig(b.resultNumber)
                                          ? 'বড়'
                                          : 'ছোট'
                                        : isBig(b.resultNumber)
                                        ? 'Big'
                                        : 'Small'}
                                    </span>
                                  </span>
                                ) : (
                                  <span className="text-[#F59E0B]">
                                    {isBn ? 'অপেক্ষমান...' : 'Waiting...'}
                                  </span>
                                )}
                              </div>
                              <div className="bg-[#26262B] rounded-[6px] px-2.5 py-2 flex items-center justify-between">
                                <span className="text-[#E5E5EC]">
                                  {isBn ? 'নির্বাচন' : 'Select'}
                                </span>
                                <span className="text-[#B8B8C4]">
                                  {translateSelect(b.select, isBn)}
                                </span>
                              </div>
                              <div className="bg-[#26262B] rounded-[6px] px-2.5 py-2 flex items-center justify-between">
                                <span className="text-[#E5E5EC]">
                                  {isBn ? 'স্ট্যাটাস' : 'Status'}
                                </span>
                                <span
                                  className={`font-medium ${
                                    b.status === 'win'
                                      ? 'text-[#10B981]'
                                      : b.status === 'lose'
                                      ? 'text-[#EF4444]'
                                      : 'text-[#F59E0B]'
                                  }`}
                                >
                                  {b.status === 'win'
                                    ? isBn
                                      ? 'জয়'
                                      : 'Win'
                                    : b.status === 'lose'
                                    ? isBn
                                      ? 'হার'
                                      : 'Lose'
                                    : isBn
                                    ? 'অপেক্ষমান'
                                    : 'Pending'}
                                </span>
                              </div>
                              <div className="bg-[#26262B] rounded-[6px] px-2.5 py-2 flex items-center justify-between">
                                <span className="text-[#E5E5EC]">
                                  {isBn ? 'জয় বা হার' : 'Win/lose'}
                                </span>
                                <span
                                  className={`font-medium tabular-nums ${
                                    b.status === 'win'
                                      ? 'text-[#10B981]'
                                      : b.status === 'lose'
                                      ? 'text-[#EF4444]'
                                      : 'text-[#9E9EA8]'
                                  }`}
                                >
                                  {b.status === 'win'
                                    ? `+ ৳${formatMoney(b.winAmount)}`
                                    : b.status === 'lose'
                                    ? `- ৳${formatMoney(b.totalAmount)}`
                                    : '--'}
                                </span>
                              </div>
                              <div className="bg-[#26262B] rounded-[6px] px-2.5 py-2 flex items-center justify-between">
                                <span className="text-[#E5E5EC]">
                                  {isBn ? 'তৈরির সময়' : 'Order time'}
                                </span>
                                <span className="text-[#B8B8C4] tabular-nums">
                                  {b.createdAt}
                                </span>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Exact bottom pagination card */}
              <div className="mt-3 bg-[#1F1F1F] rounded-[10px] py-3 flex items-center justify-center gap-8">
                <button
                  type="button"
                  aria-label="Previous page"
                  disabled={safeMyPage <= 1}
                  onClick={() => setMyPage((p) => Math.max(1, p - 1))}
                  className="w-[34px] h-[34px] rounded-[7px] bg-[#2D2D32] text-[#D1D5DB] flex items-center justify-center disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft size={16} />
                </button>
                <span className="text-[12.5px] text-[#E5E5EC] font-semibold tabular-nums">
                  {safeMyPage}/{myTotalPages}
                </span>
                <button
                  type="button"
                  aria-label="Next page"
                  disabled={safeMyPage >= myTotalPages}
                  onClick={() => setMyPage((p) => Math.min(myTotalPages, p + 1))}
                  className="w-[34px] h-[34px] rounded-[7px] bg-[#A875F8] text-white flex items-center justify-center disabled:opacity-40 cursor-pointer"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          );
        })()}
      </div>

      {/* DARK NEOXCLUB BET CONFIRMATION SHEET */}
      {activeSelect && (() => {
        const theme = getBetSheetTheme(activeSelect);
        const totalAmt = sheetBaseAmount * sheetQty;
        return (
          <div
            onClick={() => setActiveSelect(null)}
            className="absolute inset-0 z-40 bg-black/65 flex items-end justify-center"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`w-full bg-[#1F1F1F] text-white rounded-t-[16px] overflow-hidden shadow-2xl border-t border-[#2E2E35] ${
                sheetClosing ? 'animate-sheet-down pointer-events-none' : 'animate-sheet-up'
              }`}
            >
              {/* Downward Chevron V-Shape Header */}
              <div
                className="text-white pt-3.5 pb-7 px-5 text-center relative"
                style={{
                  background: theme.bg,
                  clipPath: 'polygon(0 0, 100% 0, 100% 76%, 50% 100%, 0 76%)',
                }}
              >
                <div className="text-[16px] font-bold leading-snug">
                  {MODE_META[mode].label}
                </div>
                <div className="mt-2.5 w-[86%] mx-auto bg-white text-[#1E2637] text-[13.5px] font-semibold py-1.5 rounded-[6px] shadow-sm">
                  {isBn
                    ? `পছন্দ করা ${translateSelect(activeSelect, true)}`
                    : `Select ${activeSelect}`}
                </div>
              </div>

              <div className="px-4 pt-3 pb-4 space-y-4 text-[14px]">
                {/* Balance Chips Row */}
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-[#E5E5EC] text-[15px]">
                    {isBn ? 'পরিমাণ' : 'Balance'}
                  </span>
                  <div className="flex gap-2">
                    {BASE_AMOUNTS.map((amt) => {
                      const active = sheetBaseAmount === amt;
                      return (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => setSheetBaseAmount(amt)}
                          className={`min-w-[38px] px-2.5 py-1.5 rounded-[4px] text-[13px] font-semibold cursor-pointer touch-manipulation ${
                            active
                              ? 'text-white shadow-sm'
                              : 'bg-[#2C2C32] text-[#D1D5DB]'
                          }`}
                          style={active ? { backgroundColor: theme.solid } : undefined}
                        >
                          {amt}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Quantity Stepper Row */}
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-[#E5E5EC] text-[15px]">
                    {isBn ? 'সংখ্যা' : 'Quantity'}
                  </span>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setSheetQty((q) => Math.max(1, q - 1))}
                      className="w-[30px] h-[30px] rounded-[5px] text-white text-[18px] font-bold flex items-center justify-center cursor-pointer active:opacity-85 touch-manipulation"
                      style={{ backgroundColor: theme.solid }}
                    >
                      −
                    </button>
                    <input
                      type="text"
                      inputMode="numeric"
                      aria-label={isBn ? 'সংখ্যা' : 'Quantity'}
                      value={isBn ? toBnDigits(sheetQty) : sheetQty}
                      onChange={(e) => {
                        const ascii = e.target.value.replace(/[০-৯]/g, (d) =>
                          String('০১২৩৪৫৬৭৮৯'.indexOf(d))
                        );
                        const num = parseInt(ascii.replace(/\D/g, ''), 10);
                        setSheetQty(
                          Number.isFinite(num)
                            ? Math.max(1, Math.min(999, num))
                            : 1
                        );
                      }}
                      className="w-[74px] h-[30px] text-center bg-[#2C2C32] rounded-[4px] font-semibold text-white outline-none tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => setSheetQty((q) => Math.min(999, q + 1))}
                      className="w-[30px] h-[30px] rounded-[5px] text-white text-[18px] font-bold flex items-center justify-center cursor-pointer active:opacity-85 touch-manipulation"
                      style={{ backgroundColor: theme.solid }}
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* Multiplier Pills Row */}
                <div className="flex justify-end gap-1.5 flex-wrap">
                  {MULTIPLIERS.map((m) => {
                    const active = sheetQty === m;
                    return (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setSheetQty(m)}
                        className={`px-3 py-1.5 rounded-[5px] text-[12.5px] font-semibold cursor-pointer touch-manipulation ${
                          active
                            ? 'text-white shadow-sm'
                            : 'bg-[#2C2C32] text-[#D1D5DB]'
                        }`}
                        style={active ? { backgroundColor: theme.solid } : undefined}
                      >
                        X{m}
                      </button>
                    );
                  })}
                </div>

                {/* I agree Pre-sale rules Toggle */}
                <div className="flex items-center gap-2 pt-0.5 text-[12.5px]">
                  <button
                    type="button"
                    aria-label={isBn ? 'প্রাক-বিক্রয় নিয়মে সম্মতি' : 'Agree to Pre-sale rules'}
                    onClick={() => setPreSaleAgreed((v) => !v)}
                    className={`w-[20px] h-[20px] rounded-full flex items-center justify-center cursor-pointer transition-colors shrink-0 ${
                      preSaleAgreed
                        ? 'bg-[#A875F8] text-white'
                        : 'border border-[#6B7280] bg-transparent'
                    }`}
                  >
                    {preSaleAgreed && <Check size={13} strokeWidth={3} />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreSaleAgreed((v) => !v)}
                    className="text-[#C8C8D2] cursor-pointer"
                  >
                    {isBn ? 'আমি রাজী' : 'I agree'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreSaleModalOpen(true)}
                    className="text-[#A875F8] font-medium cursor-pointer"
                  >
                    {isBn ? 'প্রাক-বিক্রয় নিয়ম' : 'Pre-sale rules'}
                  </button>
                </div>
              </div>

              {/* Split Footer Bar */}
              <div className="grid grid-cols-[1fr_2fr] h-[46px]">
                <button
                  type="button"
                  onClick={() => setActiveSelect(null)}
                  className="bg-[#2C2C32] text-[#C8C8D2] text-[14px] font-medium cursor-pointer active:bg-[#3A3A42] touch-manipulation"
                >
                  {isBn ? 'বাতিল করুন' : 'Cancel'}
                </button>
                <button
                  type="button"
                  onClick={handleConfirmBet}
                  className="text-white text-[14px] font-semibold cursor-pointer active:opacity-85 active:scale-[0.99] truncate px-2 touch-manipulation"
                  style={{ background: theme.bg }}
                >
                  {isBn
                    ? `ট্রেড নিশ্চিত করুন ৳${totalAmt.toFixed(2)}`
                    : `Confirm Trade ৳${totalAmt.toFixed(2)}`}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* EXACT DARK HOW TO PLAY / PRE-SALE RULES MODAL MATCHING a223a141 */}
      {(preSaleModalOpen || howToPlayOpen) && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => {
            setPreSaleModalOpen(false);
            setHowToPlayOpen(false);
          }}
          className="absolute inset-0 z-50 bg-black/65 flex items-center justify-center p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[336px] bg-[#1F1F1F] rounded-[16px] overflow-hidden shadow-2xl border border-[#2E2E35]"
          >
            <div
              className="text-white text-center py-3 text-[16px] font-semibold"
              style={{
                background:
                  'linear-gradient(90deg, #E879F9 0%, #9F67FA 52%, #6366F1 100%)',
              }}
            >
              {howToPlayOpen
                ? `· wingo${mode} ·`
                : isBn
                ? 'প্রাক-বিক্রয় নিয়ম'
                : 'Pre-sale rules'}
            </div>
            <div className="p-4 text-[13.5px] leading-relaxed text-[#E5E5EC] max-h-[300px] overflow-y-auto space-y-2.5">
              {howToPlayOpen ? (
                isBn ? (
                  <>
                    <p>
                      {MODE_META[mode].duration} সেকেন্ডে ১টি পর্ব, শেষ ৫ সেকেন্ড ড্র এর জন্য অপেক্ষা। দিনরাত ২৪ ঘণ্টা খোলা থাকে।
                    </p>
                    <p>
                      আপনি যদি ৳100 ট্রেড করেন, 2% সার্ভিস ফি কাটার পর আপনার কন্ট্রাক্ট পরিমাণ হবে ৳98:
                    </p>
                    <p>
                      ১. সবুজ নির্বাচন: ফলাফল 1,3,7,9 হলে (98×2) = 196; ফলাফল 5 হলে (98×1.5) = 147।
                    </p>
                    <p>
                      ২. লাল নির্বাচন: ফলাফল 2,4,6,8 হলে (98×2) = 196; ফলাফল 0 হলে (98×1.5) = 147।
                    </p>
                    <p>
                      ৩. বেগুনি নির্বাচন: ফলাফল 0 বা 5 হলে (98×4.5) = 441। সংখ্যা (0–9): 9x। বড়/ছোট: 2x।
                    </p>
                  </>
                ) : (
                  <>
                    <p>
                      {MODE_META[mode].duration} seconds 1 issue, {MODE_META[mode].duration - 5} seconds to order, 5 seconds waiting for the draw. It opens all day.
                    </p>
                    <p>
                      If you spend 100 to trade, after deducting 2 service fee, your contract amount is 98:
                    </p>
                    <p>
                      1. Select green: if the result shows 1,3,7,9 you will get (98×2) 196; If the result shows 5, you will get (98×1.5) 147.
                    </p>
                    <p>
                      2. Select red: if the result shows 2,4,6,8 you will get (98×2) 196; If the result shows 0, you will get (98×1.5) 147.
                    </p>
                    <p>
                      3. Violet: 4.5x on 0 or 5. Number (0–9): 9x. Big/Small: 2x.
                    </p>
                  </>
                )
              ) : isBn ? (
                <>
                  <p>
                    ১. প্রতিটি অর্ডার থেকে ২% সার্ভিস ফি কাটা হয়। উদাহরণ: ৳100 বেট করলে ফি ৳2 এবং ট্রেড পরিমাণ ৳98।
                  </p>
                  <p>
                    ২. সবুজ (Green): 1,3,7,9 এ 2x এবং 5 এ 1.5x রিটার্ন। লাল (Red): 2,4,6,8 এ 2x এবং 0 এ 1.5x রিটার্ন।
                  </p>
                  <p>
                    ৩. বেগুনি (Violet): 0 বা 5 এ 4.5x। বড় (5–9) ও ছোট (0–4): 2x। সঠিক সংখ্যা (0–9): 9x।
                  </p>
                  <p>
                    ৪. প্রতিটি রাউন্ড শেষ হওয়ার ৫ সেকেন্ড আগে বেট গ্রহণ বন্ধ হয়ে যায়।
                  </p>
                </>
              ) : (
                <>
                  <p>
                    1. A 2% service fee applies to every order. For example, a ৳100 order has a ৳2 fee and ৳98 trade amount.
                  </p>
                  <p>
                    2. Green: 2x on 1,3,7,9 and 1.5x on 5. Red: 2x on 2,4,6,8 and 1.5x on 0.
                  </p>
                  <p>
                    3. Violet: 4.5x on 0 or 5. Big (5–9) & Small (0–4): 2x. Exact Number (0–9): 9x.
                  </p>
                  <p>
                    4. Betting locks automatically during the final 5 seconds of each round.
                  </p>
                </>
              )}
            </div>
            <div className="px-8 pb-5 pt-1 flex justify-center">
              <button
                type="button"
                onClick={() => {
                  setPreSaleModalOpen(false);
                  setHowToPlayOpen(false);
                }}
                className="w-full h-[40px] rounded-full bg-[#A875F8] text-white text-[14.5px] font-semibold cursor-pointer active:opacity-90"
              >
                {isBn ? 'বন্ধ' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EXACT STRATEGY SETTINGS MODAL MATCHING SCREENSHOT 0438eafe.jpg */}
      {strategyModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setStrategyModalOpen(false)}
          className="absolute inset-0 z-40 bg-black/55 flex items-center justify-center p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[356px] flex flex-col items-center gap-4"
          >
            <div className="w-full bg-[#1F1F1F] text-white rounded-[14px] overflow-hidden shadow-2xl border border-[#2E2E35]">
              <div
                className="text-white text-center py-2.5 text-[15.5px] font-semibold"
                style={{
                  background:
                    'linear-gradient(90deg, #E879F9 0%, #9F67FA 52%, #6366F1 100%)',
                }}
              >
                {isBn ? '· কৌশল সেটিংস ·' : '· Strategy settings ·'}
              </div>
              <div className="p-4 space-y-3.5">
                <div>
                  <label className="flex items-center gap-1.5 text-[13px] font-medium text-[#B8B8C4] mb-1.5">
                    <img
                      src={`${import.meta.env.BASE_URL}assets/wingo-strat-coin.png`}
                      alt=""
                      className="w-[18px] h-[18px] object-contain shrink-0 pointer-events-none"
                    />
                    <span>
                      {isBn ? 'বেট পরিমাণ' : 'Bet Amount'}
                      <span className="text-[#F95959]">*</span>
                    </span>
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      value={stratAmount}
                      onChange={(e) =>
                        setStratAmount(Math.max(1, Number(e.target.value) || 1))
                      }
                      className="flex-1 h-[38px] rounded-[6px] bg-[#2C2C32] border border-[#3A3A44] px-3 text-[14.5px] font-medium text-white outline-none tabular-nums focus:border-[#A875F8]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setStratAmount((v) => Math.max(1, Math.floor(v / 2)))
                      }
                      className="h-[38px] min-w-[54px] px-3 rounded-[6px] bg-[#A875F8] text-white font-semibold text-[13px] cursor-pointer active:opacity-85"
                    >
                      1/2
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setStratAmount((v) => Math.min(50000, v * 2))
                      }
                      className="h-[38px] min-w-[54px] px-3 rounded-[6px] bg-[#A875F8] text-white font-semibold text-[13px] cursor-pointer active:opacity-85"
                    >
                      2X
                    </button>
                  </div>
                </div>

                <div>
                  <label className="flex items-center gap-1.5 text-[13px] font-medium text-[#B8B8C4] mb-1.5">
                    <img
                      src={`${import.meta.env.BASE_URL}assets/wingo-strat-alarm.png`}
                      alt=""
                      className="w-[18px] h-[18px] object-contain shrink-0 pointer-events-none"
                    />
                    <span>
                      {isBn ? 'রাউন্ড' : 'Round'}
                      <span className="text-[#F95959]">*</span>
                    </span>
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={stratRounds}
                    onChange={(e) =>
                      setStratRounds(
                        Math.max(1, Math.min(100, Number(e.target.value) || 1))
                      )
                    }
                    className="w-full h-[38px] rounded-[6px] bg-[#2C2C32] border border-[#3A3A44] px-3 text-[14.5px] font-medium text-white outline-none tabular-nums focus:border-[#A875F8]"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setStratExpanded((v) => !v)}
                  className="mx-auto flex items-center gap-1 text-[12px] text-[#B8B8C4] cursor-pointer"
                >
                  <span>{isBn ? 'আরও দেখুন' : 'Expand more'}</span>
                  {stratExpanded ? (
                    <ChevronUp size={13} />
                  ) : (
                    <ChevronDown size={13} />
                  )}
                </button>

                {stratExpanded && (
                  <div className="space-y-1.5">
                    <div className="text-[12.5px] font-medium text-[#B8B8C4]">
                      {isBn ? 'কৌশলের প্যারামিটার' : 'Strategy parameters'}
                    </div>
                    <div className="bg-[#26262B] border border-[#35353E] rounded-[8px] p-3 space-y-2.5 text-[12.5px]">
                      <div className="flex items-center justify-between">
                        <span className="text-[#E5E5EC]">
                          {isBn ? 'বাকি রাউন্ড' : 'Remaining Rounds'}
                        </span>
                        <span className="font-semibold text-white tabular-nums">
                          {stratRounds}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#E5E5EC]">
                          {isBn ? 'জয়ের পরে বেট' : 'wager after a win'}
                        </span>
                        <span className="font-semibold text-[#F2C94C] tabular-nums">
                          ৳{stratAmount.toFixed(2)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#E5E5EC]">
                          {isBn ? 'হারের পরে বেট' : 'wager after a loss'}
                        </span>
                        <span className="font-semibold text-[#F2C94C] tabular-nums">
                          ৳
                          {(stratMartingale
                            ? stratAmount * 2
                            : stratAmount
                          ).toFixed(2)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#E5E5EC]">
                          {isBn
                            ? 'মার্টিংগেল চালু করবেন কি'
                            : 'Whether to enable martingale'}
                        </span>
                        <button
                          type="button"
                          aria-label="Toggle martingale"
                          onClick={() => setStratMartingale((v) => !v)}
                          className={`w-[42px] h-[22px] rounded-full p-[2px] cursor-pointer transition-colors ${
                            stratMartingale ? 'bg-[#18B660]' : 'bg-[#45454F]'
                          }`}
                        >
                          <span
                            className={`block h-[18px] w-[18px] rounded-full bg-white shadow transition-transform ${
                              stratMartingale
                                ? 'translate-x-[20px]'
                                : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      const simNum = Math.floor(Math.random() * 10);
                      const simPick: BetSelect =
                        selectedStrategy.betType === 'follow'
                          ? history[0] && isBig(history[0].number)
                            ? 'Big'
                            : 'Small'
                          : selectedStrategy.betType;
                      const afterTax = Number((stratAmount * 0.98).toFixed(2));
                      const simWin = calcWinAmount(simPick, simNum, afterTax);
                      setStrategyModalOpen(false);
                      onToast(
                        simWin > 0
                          ? isBn
                            ? `ডেমো টেস্ট জয়! (${simNum}) +৳${simWin.toFixed(2)}`
                            : `Demo win! (${simNum}) +৳${simWin.toFixed(2)}`
                          : isBn
                          ? `ডেমো টেস্ট হার (${simNum}) -৳${stratAmount.toFixed(2)}`
                          : `Demo lose (${simNum}) -৳${stratAmount.toFixed(2)}`
                      );
                    }}
                    className="h-[38px] px-3.5 rounded-[6px] bg-[#2C2C32] border border-[#3E3E48] text-[#E5E5EC] font-medium text-[13px] flex items-center gap-1.5 cursor-pointer active:bg-[#383842] shrink-0"
                  >
                    <img
                      src={`${import.meta.env.BASE_URL}assets/wingo-strat-gamepad.png`}
                      alt=""
                      className="w-[18px] h-[14px] object-contain shrink-0 pointer-events-none"
                    />
                    <span>{isBn ? 'চেষ্টা করুন' : 'Try it'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const nextState: ActiveStrategyState = {
                        strategyId: selectedStrategy.id,
                        title: selectedStrategy.title,
                        tag: selectedStrategy.tag,
                        betType: selectedStrategy.betType,
                        baseAmount: stratAmount,
                        currentAmount: stratAmount,
                        remainingRounds: stratRounds,
                        totalRounds: stratRounds,
                        martingale: stratMartingale,
                        sessionProfit: 0,
                        lastPlacedPeriod: null,
                        lastBetId: null,
                      };
                      activeStrategyRef.current = nextState;
                      setActiveStrategy(nextState);
                      saveActiveStrategy(nextState);
                      setStrategyModalOpen(false);
                      setTab('strategy');
                    }}
                    className="flex-1 h-[38px] rounded-[6px] text-white font-semibold text-[13.5px] cursor-pointer active:opacity-90"
                    style={{
                      background:
                        'linear-gradient(90deg, #E879F9 0%, #9F67FA 52%, #6366F1 100%)',
                    }}
                  >
                    {isBn ? 'নিশ্চিত করুন' : 'Confirm'}
                  </button>
                </div>
              </div>
            </div>

            <button
              type="button"
              aria-label="Close modal"
              onClick={() => setStrategyModalOpen(false)}
              className="w-8 h-8 rounded-full border-2 border-white/90 text-white flex items-center justify-center cursor-pointer active:bg-white/15"
            >
              <X size={18} strokeWidth={2.4} />
            </button>
          </div>
        </div>
      )}

      {/* DRAGGABLE FLOATING NEOXCLUB DRAGON PEDESTAL MASCOT BUTTON */}
      {!dragonOpen && (
        <button
          type="button"
          aria-label={isBn ? 'সর্বশেষ পেডেস্টাল' : 'Latest Pedestal'}
          onPointerDown={(e) => {
            const btn = e.currentTarget;
            const parent = btn.offsetParent as HTMLElement | null;
            if (!parent) return;
            btn.setPointerCapture(e.pointerId);
            const startX = e.clientX;
            const startY = e.clientY;
            const rect = btn.getBoundingClientRect();
            const pRect = parent.getBoundingClientRect();
            const origLeft = rect.left - pRect.left;
            const origTop = rect.top - pRect.top;
            let moved = false;

            const onMove = (ev: PointerEvent) => {
              const dx = ev.clientX - startX;
              const dy = ev.clientY - startY;
              if (Math.hypot(dx, dy) > 6) moved = true;
              const nextLeft = Math.max(4, Math.min(pRect.width - rect.width - 4, origLeft + dx));
              const nextTop = Math.max(56, Math.min(pRect.height - rect.height - 8, origTop + dy));
              btn.style.left = `${nextLeft}px`;
              btn.style.top = `${nextTop}px`;
              btn.style.right = 'auto';
              btn.style.bottom = 'auto';
            };
            const onUp = () => {
              btn.removeEventListener('pointermove', onMove);
              btn.removeEventListener('pointerup', onUp);
              btn.removeEventListener('pointercancel', onUp);
              if (!moved) setDragonOpen(true);
            };
            btn.addEventListener('pointermove', onMove);
            btn.addEventListener('pointerup', onUp);
            btn.addEventListener('pointercancel', onUp);
          }}
          className="absolute right-2.5 bottom-[118px] z-30 w-[56px] h-[56px] rounded-full shadow-[0_6px_18px_rgba(0,0,0,0.45)] cursor-grab active:cursor-grabbing touch-none select-none"
        >
          <img
            src={`${import.meta.env.BASE_URL}assets/neox/neox-dragon-btn.png`}
            alt="Dragon Pedestal"
            draggable={false}
            className="w-full h-full object-contain pointer-events-none select-none"
          />
        </button>
      )}


      {/* DRAGON PEDESTAL LIVE STREAK VIEW (bc738eeb) */}
      {dragonOpen && (
        <DragonPedestalView
          lang={lang}
          balance={balance}
          soundOn={soundOn}
          onToggleSound={() => setSoundOn((v) => !v)}
          onBalanceChange={onBalanceChange}
          onBetPlaced={onBetPlaced}
          onWinRecorded={onWinRecorded}
          onBack={() => setDragonOpen(false)}
          onSupport={onSupport}
          onToast={onToast}
        />
      )}

      {/* ANIMATED WIN / LOSS RESULT POPUP */}
      <WinGoResultPopup
        data={resultPopup}
        lang={lang}
        onClose={handleCloseResultPopup}
      />
    </div>
  );
};
