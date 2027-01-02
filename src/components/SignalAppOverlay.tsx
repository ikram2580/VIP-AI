import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Activity, History, Lock, RefreshCw, ShieldCheck, Sparkles, Wallet, X } from 'lucide-react';
import type { DepositRecord } from './DepositView';
import type { Lang } from './WinGoView';
import {
  buildLiveWinGoStateSync,
  calculateSignalEntitlement,
  clearSignalLog,
  computeCombinedSignalAnalysis,
  fetchLiveWinGoState,
  fetchWinGoHistoryForMode,
  formatSignalTimestamp,
  getDigitColor,
  getLocalRoundInfo,
  getTodayKey,
  loadSignalUsage,
  recordSignalUsage,
  settleSignalLogWithHistory,
  WINGO_MODE_META,
  type LiveApiRound,
  type LiveWinGoState,
  type SignalLogEntry,
  type SignalUsageMap,
  type WinGoMarketMode,
} from '../lib/wingoSignalEngine';
import {
  aviatorMarketEngine,
  type AviatorMarketSnapshot,
} from '../lib/aviatorMarketEngine';
import { AviatorMiniRadar } from './AviatorMiniRadar';

const BASE = import.meta.env.BASE_URL;
const CREST_IMG = `${BASE}assets/signal/crest.jpg`;
const HEAD_IMG = `${BASE}assets/signal/dragon-head.png`;
const HAND_IMG = `${BASE}assets/signal/hand.png`;
const POSTER_IMG = `${BASE}assets/signal/bg-poster.jpg`;
const BG_VIDEO = `${BASE}assets/signal/bg-video.mp4`;
const CIRC = 2 * Math.PI * 11.5;
const ORB_CIRC = 2 * Math.PI * 31;

interface PuffParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  l: number;
  m: number;
  k: number;
}

interface FlameParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  l: number;
  m: number;
  h: number;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  a: number;
  d: number;
  k: 'i' | 'a' | 'g' | 'r';
}

export interface SignalBoxAlert {
  id: number;
  text: string;
}

interface SignalAppOverlayProps {
  containerRef: React.RefObject<HTMLDivElement | null>;
  dockElement?: HTMLElement | null;
  lang: Lang;
  activeScreen: string;
  activeMarketMode?: WinGoMarketMode;
  balance?: number;
  hasBottomNav: boolean;
  isAuthenticated: boolean;
  uid: string;
  deposits: DepositRecord[];
  signalBoxAlert?: SignalBoxAlert | null;
  onGoRegister: (notice: string) => void;
  onGoDeposit: (presetAmount?: string) => void;
  onToast: (msg: string) => void;
}

function getBallBgClass(color: LiveApiRound['color']): string {
  if (color === 'green') return 'bg-[#18B660] text-white';
  if (color === 'red') return 'bg-[#F95959] text-white';
  if (color === 'violet') return 'bg-[#9B51E0] text-white';
  if (color === 'green-violet') {
    return 'bg-gradient-to-br from-[#18B660] via-[#18B660] to-[#9B51E0] text-white';
  }
  return 'bg-gradient-to-br from-[#F95959] via-[#F95959] to-[#9B51E0] text-white';
}

export const SignalAppOverlay: React.FC<SignalAppOverlayProps> = ({
  containerRef,
  dockElement = null,
  lang,
  activeScreen,
  activeMarketMode = '30s',
  balance = 0,
  hasBottomNav,
  isAuthenticated,
  uid,
  deposits,
  signalBoxAlert = null,
  onGoRegister,
  onGoDeposit,
  onToast,
}) => {
  const isBn = lang === 'bn';
  const [minimized, setMinimized] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelTab, setPanelTab] = useState<'signal' | 'history' | 'log'>('signal');
  const [historyMode, setHistoryMode] = useState<WinGoMarketMode>(activeMarketMode);
  const [altHistory, setAltHistory] = useState<LiveApiRound[]>([]);
  const [loadingAltHistory, setLoadingAltHistory] = useState(false);
  const [localBoxNotice, setLocalBoxNotice] = useState<string | null>(null);
  const hideDock = activeScreen === 'cashier' || activeScreen === 'receipt';
  const hideOverlayChrome = hideDock;
  const isAviatorMode = activeScreen === 'aviator';
  const [aviatorSnap, setAviatorSnap] = useState<AviatorMarketSnapshot>(() =>
    aviatorMarketEngine.getSnapshot()
  );
  const [aviatorSignalRevealed, setAviatorSignalRevealed] = useState(false);
  const [aviatorAutoSignal, setAviatorAutoSignal] = useState<boolean>(() => {
    try {
      return localStorage.getItem('neox_aviator_auto_signal_v1') === '1';
    } catch {
      return false;
    }
  });
  const [aviatorUsedRoundIds, setAviatorUsedRoundIds] = useState<string[]>(() => {
    try {
      if (!uid) return [];
      const raw = localStorage.getItem(`neox_aviator_signal_usage_v1_${uid}`);
      const parsed = raw ? (JSON.parse(raw) as string[]) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const prevAviatorRoundRef = useRef(aviatorSnap.forecast.roundId);

  // Per-user game lock: with ৳500–৳699 deposit, user can claim signals in ONE game only (WinGo OR Aviator).
  // Total verified deposit >= ৳700 unlocks BOTH games simultaneously!
  const [signalGameLock, setSignalGameLock] = useState<'wingo' | 'aviator' | null>(() => {
    try {
      if (!uid) return null;
      const raw = localStorage.getItem(`neox_signal_game_lock_v1_${uid}`);
      return raw === 'wingo' || raw === 'aviator' ? raw : null;
    } catch {
      return null;
    }
  });

  // Sync Aviator signal credit history & game lock whenever active uid changes
  useEffect(() => {
    if (!uid) {
      setAviatorUsedRoundIds([]);
      setSignalGameLock(null);
      return;
    }
    try {
      const raw = localStorage.getItem(`neox_aviator_signal_usage_v1_${uid}`);
      const parsed = raw ? (JSON.parse(raw) as string[]) : [];
      setAviatorUsedRoundIds(Array.isArray(parsed) ? parsed : []);
    } catch {
      setAviatorUsedRoundIds([]);
    }
    try {
      const rawLock = localStorage.getItem(`neox_signal_game_lock_v1_${uid}`);
      setSignalGameLock(rawLock === 'wingo' || rawLock === 'aviator' ? rawLock : null);
    } catch {
      setSignalGameLock(null);
    }
  }, [uid]);

  const persistGameLock = useCallback(
    (game: 'wingo' | 'aviator') => {
      setSignalGameLock((prev) => {
        if (prev) return prev;
        try {
          if (uid) localStorage.setItem(`neox_signal_game_lock_v1_${uid}`, game);
        } catch {
          // ignore
        }
        return game;
      });
    },
    [uid]
  );

  // Total verified deposit sum for this user (determines ৳700 dual-game unlock!)
  const totalVerifiedDepositAmount = useMemo(
    () =>
      deposits
        .filter(
          (d) =>
            d.status === 'complete' &&
            Number.isFinite(d.amount) &&
            d.amount > 0 &&
            Boolean(uid && d.userUid === uid)
        )
        .reduce((sum, d) => sum + Number(d.amount), 0),
    [deposits, uid]
  );

  const dualGameUnlocked = totalVerifiedDepositAmount >= 700;
  const wingoBlockedByAviatorLock =
    !dualGameUnlocked && signalGameLock === 'aviator';
  const aviatorBlockedByWingoLock =
    !dualGameUnlocked && signalGameLock === 'wingo';

  // ৳500+ verified deposit unlocks Aviator Signal: 1 credit per ৳500 deposited
  // (< ৳500 deposits allow playing Aviator & seeing live preview, but Signal stays LOCKED)
  // Balance below ৳10 (Aviator min bet) automatically disables Aviator signal!
  const aviatorEntitlement = useMemo(() => {
    const verified = deposits.filter(
      (d) =>
        d.status === 'complete' &&
        Number.isFinite(d.amount) &&
        d.amount >= 500 &&
        Boolean(uid && d.userUid === uid)
    );
    const totalCredits = verified.reduce(
      (sum, d) => sum + Math.floor(Number(d.amount) / 500),
      0
    );
    const usedCredits = aviatorUsedRoundIds.length;
    const remainingCredits = Math.max(0, totalCredits - usedCredits);
    const unlockedBy500 = totalCredits > 0;
    const lowBalance = !Number.isFinite(balance) || balance < 10;
    const currentRoundAlreadyGranted = aviatorUsedRoundIds.includes(
      aviatorSnap.forecast.roundId
    );
    return {
      unlockedBy500,
      dualGameUnlocked,
      blockedByWingoLock: aviatorBlockedByWingoLock,
      lowBalance,
      totalCredits,
      usedCredits,
      remainingCredits,
      currentRoundAlreadyGranted,
      canRevealNow:
        unlockedBy500 &&
        !aviatorBlockedByWingoLock &&
        !lowBalance &&
        (remainingCredits > 0 || currentRoundAlreadyGranted),
    };
  }, [
    deposits,
    uid,
    aviatorUsedRoundIds,
    aviatorSnap.forecast.roundId,
    dualGameUnlocked,
    aviatorBlockedByWingoLock,
    balance,
  ]);

  // Auto-stop Aviator signal immediately whenever balance falls below minimum bet (৳10)
  useEffect(() => {
    if (isAviatorMode && aviatorEntitlement.lowBalance) {
      if (aviatorAutoSignal) setAviatorAutoSignal(false);
      if (aviatorSignalRevealed) setAviatorSignalRevealed(false);
    }
  }, [isAviatorMode, aviatorEntitlement.lowBalance, aviatorAutoSignal, aviatorSignalRevealed]);

  const tryRevealAviatorSignal = useCallback(
    (roundId: string, tier: string, silentIfExhausted = false): boolean => {
      if (aviatorEntitlement.lowBalance) {
        setAviatorAutoSignal(false);
        setAviatorSignalRevealed(false);
        if (!silentIfExhausted) {
          onToast(
            isBn
              ? 'ব্যালেন্স ৳১০-এর নিচে থাকায় এভিয়েটর সিগন্যাল বন্ধ হয়েছে। আগে ডিপোজিট করুন!'
              : 'Balance below ৳10 — Aviator signal auto-stopped. Please deposit!'
          );
          setPanelTab('signal');
          setPanelOpen(true);
        }
        return false;
      }

      if (!aviatorEntitlement.unlockedBy500) {
        if (!silentIfExhausted) {
          onToast(
            isBn
              ? 'এভিয়েটর সিগন্যাল আনলক করতে সর্বনিম্ন ৳৫০০ ডিপোজিট করুন!'
              : 'Minimum ৳500 deposit is required to unlock Aviator Signal!'
          );
          setPanelTab('signal');
          setPanelOpen(true);
        }
        return false;
      }

      if (aviatorEntitlement.blockedByWingoLock) {
        setAviatorAutoSignal(false);
        setAviatorSignalRevealed(false);
        if (!silentIfExhausted) {
          onToast(
            isBn
              ? '৳৫০০ ডিপোজিটে আপনি উইনগোতে সিগন্যাল নিয়েছেন! দুটি একসাথে নিতে ৳৭০০ ডিপোজিট করুন।'
              : 'Signal locked to WinGo on ৳500 deposit! Deposit ৳700 to unlock both games.'
          );
          setPanelTab('signal');
          setPanelOpen(true);
        }
        return false;
      }

      const alreadyGranted = aviatorUsedRoundIds.includes(roundId);
      if (alreadyGranted) {
        setAviatorSignalRevealed(true);
        setMinimized(false);
        return true;
      }

      if (aviatorEntitlement.remainingCredits <= 0) {
        if (!silentIfExhausted) {
          onToast(
            isBn
              ? 'আপনার এভিয়েটর সিগন্যাল শেষ! নতুন সিগন্যাল পেতে ৳৫০০ ডিপোজিট করুন।'
              : 'Aviator signal limit reached! Deposit ৳500 for another signal.'
          );
          setPanelTab('signal');
          setPanelOpen(true);
        }
        return false;
      }

      // Lock to Aviator if user has < ৳700 total verified deposit
      if (!dualGameUnlocked) {
        persistGameLock('aviator');
      }

      // Skip trap rounds warn the user WITHOUT consuming their paid win credit!
      if (tier === 'skip') {
        setAviatorSignalRevealed(true);
        setMinimized(false);
        return true;
      }

      // Consume 1 Aviator signal credit for this round
      setAviatorUsedRoundIds((prev) => {
        if (prev.includes(roundId)) return prev;
        const next = [...prev, roundId];
        try {
          if (uid) {
            localStorage.setItem(
              `neox_aviator_signal_usage_v1_${uid}`,
              JSON.stringify(next)
            );
          }
        } catch {
          // ignore
        }
        return next;
      });
      setAviatorSignalRevealed(true);
      setMinimized(false);
      return true;
    },
    [
      aviatorEntitlement,
      aviatorUsedRoundIds,
      dualGameUnlocked,
      isBn,
      onToast,
      persistGameLock,
      uid,
    ]
  );

  const [apiState, setApiState] = useState<LiveWinGoState>(() =>
    buildLiveWinGoStateSync(activeMarketMode)
  );
  const [syncing, setSyncing] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(
    () => getLocalRoundInfo(activeMarketMode).remaining
  );
  const [signalLog, setSignalLog] = useState<SignalLogEntry[]>([]);
  const [usageMap, setUsageMap] = useState<SignalUsageMap>(() =>
    isAuthenticated ? loadSignalUsage(uid) : { byDepositMode: {}, byDate: {} }
  );

  const [activeSignal, setActiveSignal] = useState<SignalLogEntry | null>(null);
  const [flashActive, setFlashActive] = useState(false);
  const [impactActive, setImpactActive] = useState(false);
  const [digitPopKey, setDigitPopKey] = useState(0);

  const floatRef = useRef<HTMLDivElement>(null);
  const orbRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const handLRef = useRef<HTMLImageElement>(null);
  const handRRef = useRef<HTMLImageElement>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement>(null);
  const fireCanvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const posRef = useRef({ x: 80, y: 112 });
  const orbPosRef = useRef({ x: 14, y: 420 });
  const initializedPosRef = useRef(false);

  const gPhaseRef = useRef<'idle' | 'liquid' | 'freeze_hold' | 'charge' | 'fire'>('idle');
  const pStartRef = useRef(0);
  const didHitRef = useRef(false);
  const gTickRef = useRef(0);
  const puffsRef = useRef<PuffParticle[]>([]);
  const lastRingRef = useRef(0);
  const lastIceRingRef = useRef(0);

  const activeCharRef = useRef<string | null>(null);
  const dIgnitedRef = useRef(false);
  const igniteAmtRef = useRef(0);
  const wasIgnRef = useRef(false);
  const flashBRef = useRef(0);
  const fdTickRef = useRef(0);
  const ignFbRef = useRef<number | null>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const bufCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fFlamesRef = useRef<FlameParticle[]>([]);
  const oTongRef = useRef<FlameParticle[]>([]);
  const fPartsRef = useRef<SparkParticle[]>([]);

  const busyPollRef = useRef(false);
  const apiStateRef = useRef(apiState);
  apiStateRef.current = apiState;
  const minimizedRef = useRef(minimized);
  minimizedRef.current = minimized;

  useEffect(() => {
    setSignalLog([]);
    setUsageMap(isAuthenticated ? loadSignalUsage(uid) : { byDepositMode: {}, byDate: {} });
    setActiveSignal(null);
    activeCharRef.current = null;
  }, [isAuthenticated, uid]);

  const entitlement = useMemo(
    () => calculateSignalEntitlement(deposits, usageMap, getTodayKey(), uid),
    [deposits, usageMap, uid]
  );

  const combinedAnalysis = useMemo(
    () => computeCombinedSignalAnalysis(apiState.history, apiState.currentPeriod),
    [apiState.history, apiState.currentPeriod]
  );

  const nextQuota = entitlement.nextAvailableQuota;
  const showNumberMode = nextQuota
    ? nextQuota.mode === 'number'
    : entitlement.remainingNumberSignals > 0;

  const settledStats = useMemo(() => {
    const matched = signalLog.filter((e) => e.status === 'matched').length;
    const missed = signalLog.filter((e) => e.status === 'missed').length;
    const pending = signalLog.filter((e) => e.status === 'pending').length;
    const settled = matched + missed;
    const winRatePct = settled > 0 ? Math.round((matched / settled) * 100) : 0;
    const uniqueDeposits = new Map<string, number>();
    for (const q of entitlement.quotas) {
      if (!uniqueDeposits.has(q.depositId)) uniqueDeposits.set(q.depositId, q.amount);
    }
    return {
      matched,
      missed,
      pending,
      settled,
      winRatePct,
      totalVerifiedDeposits: uniqueDeposits.size,
      totalDepositedAmount: Array.from(uniqueDeposits.values()).reduce((sum, amt) => sum + amt, 0),
    };
  }, [signalLog, entitlement.quotas]);

  useEffect(() => {
    if (!signalBoxAlert?.text) return;
    setLocalBoxNotice(signalBoxAlert.text);
    setMinimized(false);
    setPanelOpen(false);
  }, [signalBoxAlert?.id, signalBoxAlert?.text]);

  useEffect(() => {
    if (isAuthenticated && entitlement.remainingTotal > 0) {
      setLocalBoxNotice(null);
    }
  }, [isAuthenticated, entitlement.remainingTotal]);

  const prevScreenRef = useRef(activeScreen);
  useEffect(() => {
    const prev = prevScreenRef.current;
    prevScreenRef.current = activeScreen;
    if (
      activeScreen === 'wingo' &&
      prev !== 'wingo' &&
      isAuthenticated &&
      entitlement.remainingTotal > 0 &&
      !entitlement.dailyLimitReached
    ) {
      setMinimized(false);
    }
    if (activeScreen === 'aviator' && prev !== 'aviator' && isAuthenticated) {
      setMinimized(false);
      setLocalBoxNotice(null);
      if (aviatorAutoSignal && aviatorEntitlement.canRevealNow) {
        setAviatorSignalRevealed(true);
      } else {
        setAviatorSignalRevealed(false);
      }
    } else if (prev === 'aviator' && activeScreen !== 'aviator') {
      setAviatorSignalRevealed(false);
    }
  }, [
    activeScreen,
    isAuthenticated,
    entitlement.remainingTotal,
    entitlement.dailyLimitReached,
    aviatorAutoSignal,
    aviatorEntitlement.canRevealNow,
  ]);

  useEffect(() => {
    if (!isAviatorMode) return;
    const unsub = aviatorMarketEngine.subscribe((snap) => {
      setAviatorSnap(snap);
    });
    return () => unsub();
  }, [isAviatorMode]);

  // Persist Auto-Active mode & disable automatically if locked / credits exhausted
  useEffect(() => {
    try {
      localStorage.setItem('neox_aviator_auto_signal_v1', aviatorAutoSignal ? '1' : '0');
    } catch {
      // ignore
    }
  }, [aviatorAutoSignal]);

  useEffect(() => {
    if (!isAviatorMode) return;
    const nextRound = aviatorSnap.forecast.roundId;
    if (prevAviatorRoundRef.current !== nextRound) {
      prevAviatorRoundRef.current = nextRound;
      if (aviatorAutoSignal && aviatorEntitlement.unlockedBy500) {
        const revealed = tryRevealAviatorSignal(nextRound, aviatorSnap.forecast.tier, true);
        if (!revealed) {
          setAviatorSignalRevealed(false);
          setAviatorAutoSignal(false);
        }
      } else {
        // Manual mode or locked: hide target on next round until unlocked & clicked
        setAviatorSignalRevealed(false);
      }
    }
  }, [
    isAviatorMode,
    aviatorSnap.forecast.roundId,
    aviatorSnap.forecast.tier,
    aviatorAutoSignal,
    aviatorEntitlement.unlockedBy500,
    tryRevealAviatorSignal,
  ]);

  const clampBox = useCallback(
    (x: number, y: number, isOrb: boolean) => {
      const box = containerRef.current?.getBoundingClientRect();
      const cw = box?.width || 420;
      const ch = box?.height || 760;
      const w = isOrb ? 68 : 228;
      const h = isOrb ? 68 : 158;
      const padX = 12;
      const padTop = isOrb ? 14 : 90;
      const padBottom = hasBottomNav ? 104 : 16;
      return {
        x: Math.min(Math.max(padX, cw - w - padX), Math.max(padX, x)),
        y: Math.min(Math.max(padTop, ch - h - padBottom), Math.max(padTop, y)),
      };
    },
    [containerRef, hasBottomNav]
  );

  const applyPositions = useCallback(() => {
    if (orbRef.current) {
      const p = clampBox(orbPosRef.current.x, orbPosRef.current.y, true);
      orbPosRef.current = p;
      orbRef.current.style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`;
    }
    if (floatRef.current) {
      const p = clampBox(posRef.current.x, posRef.current.y, false);
      posRef.current = p;
      floatRef.current.style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`;
    }
  }, [clampBox]);

  useEffect(() => {
    if (initializedPosRef.current) return;
    const rect = containerRef.current?.getBoundingClientRect();
    const cw = rect?.width || 400;
    const ch = rect?.height || 760;
    orbPosRef.current = clampBox(12, ch - 230, true);
    posRef.current = clampBox(Math.round((cw - 228) / 2), Math.max(120, ch - 190), false);
    initializedPosRef.current = true;
    applyPositions();
  }, [applyPositions, clampBox, containerRef]);

  useEffect(() => {
    applyPositions();
    const onResize = () => applyPositions();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [applyPositions, minimized, hasBottomNav, hideOverlayChrome]);

  const tryPlayVideo = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    v.defaultMuted = true;
    v.muted = true;
    v.volume = 0;
    const p = v.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  }, []);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (!minimized && !hideOverlayChrome) tryPlayVideo();
    else v.pause();
  }, [minimized, hideOverlayChrome, tryPlayVideo]);

  useEffect(() => {
    setHistoryMode(activeMarketMode);
  }, [activeMarketMode]);

  const pollAltHistory = useCallback(async (modeToLoad: WinGoMarketMode, showSpinner = false) => {
    if (showSpinner) setLoadingAltHistory(true);
    try {
      const list = await fetchWinGoHistoryForMode(modeToLoad);
      if (list.length > 0) setAltHistory(list);
    } finally {
      if (showSpinner) setLoadingAltHistory(false);
    }
  }, []);

  useEffect(() => {
    if (!panelOpen || panelTab !== 'history') return;
    if (historyMode === activeMarketMode) return;
    void pollAltHistory(historyMode, true);
  }, [panelOpen, panelTab, historyMode, activeMarketMode, pollAltHistory]);

  const pollApi = useCallback(
    async (manual = false) => {
      if (busyPollRef.current) return;
      busyPollRef.current = true;
      if (manual) setSyncing(true);
      try {
        const next = await fetchLiveWinGoState(activeMarketMode);
        setApiState((prev) =>
          !manual &&
          prev.mode === next.mode &&
          prev.currentPeriod === next.currentPeriod &&
          prev.source === next.source &&
          prev.latestRound?.period === next.latestRound?.period &&
          prev.history.length > 0
            ? prev
            : next
        );
        const rem = Math.max(0, Math.ceil((next.endTime - Date.now()) / 1000));
        setSecondsLeft((prev) => (prev === rem ? prev : rem));
        if (isAuthenticated && uid && next.history.length > 0) {
          setSignalLog((prev) => {
            const { entries, changed } = settleSignalLogWithHistory(prev, next.history);
            return changed ? entries : prev;
          });
        }
      } finally {
        busyPollRef.current = false;
        if (manual) setSyncing(false);
      }
    },
    [activeMarketMode, isAuthenticated, uid]
  );

  useEffect(() => {
    const next = buildLiveWinGoStateSync(activeMarketMode);
    setApiState(next);
    const rem = Math.max(0, Math.ceil((next.endTime - Date.now()) / 1000));
    setSecondsLeft(rem);
    if (isAuthenticated && uid && next.history.length > 0) {
      setSignalLog((prev) => {
        const { entries, changed } = settleSignalLogWithHistory(prev, next.history);
        return changed ? entries : prev;
      });
    }
    void pollApi(false);
  }, [activeMarketMode, isAuthenticated, uid, pollApi]);

  const drawGlyph = (ctx: CanvasRenderingContext2D, ch: string, mode: 'f' | 's') => {
    const isLetter = !/^[0-9]$/.test(ch);
    ctx.font =
      ch.length >= 4
        ? '900 50px "Outfit","Arial Black",sans-serif'
        : ch.length >= 2
        ? '900 62px "Outfit","Arial Black",sans-serif'
        : isLetter
        ? '900 112px "Outfit","Arial Black",sans-serif'
        : '900 132px "Outfit","Arial Black",sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (mode === 'f') ctx.fillText(ch, 100, 104);
    else ctx.strokeText(ch, 100, 104);
  };

  useEffect(() => {
    if (!activeSignal) return;
    if (apiState.currentPeriod !== '----' && activeSignal.period !== apiState.currentPeriod) {
      setActiveSignal(null);
      activeCharRef.current = null;
      return;
    }
    const updated = signalLog.find((e) => e.id === activeSignal.id);
    if (updated && updated.status !== activeSignal.status) {
      setActiveSignal(updated);
    }
  }, [activeSignal, apiState.currentPeriod, signalLog]);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.hidden) return;
      const lm = apiStateRef.current.endTime - Date.now();
      const s = Math.max(0, Math.ceil(lm / 1000));
      setSecondsLeft((prev) => (prev === s ? prev : s));
      if (lm <= 0) void pollApi(false);
    }, 500);
    return () => window.clearInterval(id);
  }, [pollApi]);

  useEffect(() => {
    const FW = 200;
    const FH = 200;
    const mc = document.createElement('canvas');
    mc.width = FW;
    mc.height = FH;
    maskCanvasRef.current = mc;
    const bc = document.createElement('canvas');
    bc.width = FW;
    bc.height = FH;
    bufCanvasRef.current = bc;
    const seed: FlameParticle[] = [];
    for (let i = 0; i < 65; i++) {
      const r = Math.random();
      const h = r < 0.14 ? 4 : r < 0.3 ? 0 : r < 0.58 ? 1 : r < 0.84 ? 2 : 3;
      seed.push({
        x: 42 + Math.random() * 116,
        y: 45 + Math.random() * 140,
        vx: (Math.random() - 0.5) * 1.3,
        vy: -(2.4 + Math.random() * 3.1),
        r: h === 4 ? 12 + Math.random() * 10 : 18 + Math.random() * 24,
        l: Math.random() * 24,
        m: 30 + Math.random() * 30,
        h,
      });
    }
    fFlamesRef.current = seed;
  }, []);

  const setAnimatedGlyph = useCallback((ch: string, igniteNow: boolean) => {
    activeCharRef.current = ch;
    dIgnitedRef.current = igniteNow;
    igniteAmtRef.current = igniteNow ? 1 : 0;
    wasIgnRef.current = igniteNow;
    const mc = maskCanvasRef.current;
    if (mc) {
      const mctx = mc.getContext('2d');
      if (mctx) {
        mctx.clearRect(0, 0, 200, 200);
        mctx.fillStyle = '#fff';
        drawGlyph(mctx, ch, 'f');
      }
    }
  }, []);

  const igniteDigit = useCallback(() => {
    if (ignFbRef.current) {
      window.clearTimeout(ignFbRef.current);
      ignFbRef.current = null;
    }
    dIgnitedRef.current = true;
    setFlashActive(false);
    setImpactActive(false);
    window.requestAnimationFrame(() => {
      setFlashActive(true);
      setImpactActive(true);
      window.setTimeout(() => setFlashActive(false), 450);
      window.setTimeout(() => setImpactActive(false), 320);
    });
  }, []);

  const triggerDragonAnimation = useCallback(
    (glyph: string) => {
      if (ignFbRef.current) {
        window.clearTimeout(ignFbRef.current);
        ignFbRef.current = null;
      }
      setAnimatedGlyph(glyph, false);
      setDigitPopKey((k) => k + 1);
      gPhaseRef.current = 'liquid';
      pStartRef.current = performance.now();
      didHitRef.current = false;
      ignFbRef.current = window.setTimeout(igniteDigit, 5600);
    },
    [igniteDigit, setAnimatedGlyph]
  );

  useEffect(() => {
    if (minimized || hideOverlayChrome) return;
    const FW = 200;
    const FH = 200;
    const getPad = () => ({ top: 104, side: 36, bot: 24 });
    let fxW = 0;
    let fxH = 0;
    let boxW = 228;
    let boxH = 154;

    const resizeFx = () => {
      const fxC = fxCanvasRef.current;
      const boxEl = floatRef.current?.querySelector('.dx-box-shell');
      if (!fxC || !boxEl) return;
      const r = boxEl.getBoundingClientRect();
      if (r.width === 0) return;
      const pd = getPad();
      boxW = r.width;
      boxH = r.height;
      fxW = Math.ceil(boxW + pd.side * 2);
      fxH = Math.ceil(boxH + pd.top + pd.bot);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      fxC.width = Math.floor(fxW * dpr);
      fxC.height = Math.floor(fxH * dpr);
      fxC.style.left = `${-pd.side}px`;
      fxC.style.top = `${-pd.top}px`;
      fxC.style.width = `${fxW}px`;
      fxC.style.height = `${fxH}px`;
      fxC.getContext('2d')?.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resizeFx();
    window.addEventListener('resize', resizeFx);

    const drawGlint = (
      ctx: CanvasRenderingContext2D,
      x: number,
      y: number,
      r: number,
      al: number,
      col: string
    ) => {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = al;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(x, y - r);
      ctx.quadraticCurveTo(x + r * 0.14, y - r * 0.14, x + r, y);
      ctx.quadraticCurveTo(x + r * 0.14, y + r * 0.14, x, y + r);
      ctx.quadraticCurveTo(x - r * 0.14, y + r * 0.14, x - r, y);
      ctx.quadraticCurveTo(x - r * 0.14, y - r * 0.14, x, y - r);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const drawIrisFlare = (
      fxCtx: CanvasRenderingContext2D,
      ex: number,
      ey: number,
      al: number,
      dir: number,
      gTick: number
    ) => {
      fxCtx.save();
      fxCtx.globalCompositeOperation = 'lighter';
      const h = fxCtx.createRadialGradient(ex, ey, 0.5, ex, ey, 19);
      h.addColorStop(0, `rgba(255,255,255,${0.95 * al})`);
      h.addColorStop(0.28, `rgba(125,211,252,${0.78 * al})`);
      h.addColorStop(0.65, `rgba(56,189,248,${0.32 * al})`);
      h.addColorStop(1, 'rgba(14,165,233,0)');
      fxCtx.fillStyle = h;
      fxCtx.beginPath();
      fxCtx.arc(ex, ey, 19, 0, Math.PI * 2);
      fxCtx.fill();
      fxCtx.translate(ex, ey);
      fxCtx.rotate(gTick * 2.1 * dir);
      fxCtx.strokeStyle = `rgba(255,236,178,${0.88 * al})`;
      fxCtx.lineWidth = 1.2;
      fxCtx.setLineDash([3.8, 3.8]);
      fxCtx.beginPath();
      fxCtx.arc(0, 0, 9.2 + Math.sin(gTick * 8) * 0.8, 0, Math.PI * 2);
      fxCtx.stroke();
      fxCtx.setLineDash([]);
      fxCtx.strokeStyle = `rgba(224,247,255,${0.94 * al})`;
      fxCtx.lineWidth = 0.95;
      fxCtx.beginPath();
      fxCtx.arc(0, 0, 4.8, 0, Math.PI * 2);
      fxCtx.stroke();
      fxCtx.restore();
      drawGlint(fxCtx, ex, ey, 7.6 + Math.sin(gTick * 14) * 1.4, al * 0.94, '#e0f7ff');
    };

    const drawLiquid = (
      fxCtx: CanvasRenderingContext2D,
      sx: number,
      sy: number,
      tx: number,
      ty: number,
      pr: number,
      pOff: number,
      gTick: number
    ) => {
      const al = pr < 0.8 ? Math.min(1, pr * 5.2) : Math.max(0, (1 - pr) / 0.2);
      const reach = Math.min(1, pr / 0.24);
      const ex = sx + (tx - sx) * reach;
      const ey = sy + (ty - sy) * reach;
      fxCtx.save();
      fxCtx.globalCompositeOperation = 'lighter';
      fxCtx.lineCap = 'round';
      const og = fxCtx.createLinearGradient(sx, sy, ex, ey);
      og.addColorStop(0, `rgba(56,189,248,${al * 0.72})`);
      og.addColorStop(0.55, `rgba(125,211,252,${al * 0.58})`);
      og.addColorStop(1, `rgba(255,226,132,${al * 0.68})`);
      fxCtx.strokeStyle = og;
      fxCtx.lineWidth = 7.2;
      fxCtx.beginPath();
      fxCtx.moveTo(sx, sy);
      fxCtx.lineTo(ex, ey);
      fxCtx.stroke();
      const mg = fxCtx.createLinearGradient(sx, sy, ex, ey);
      mg.addColorStop(0, `rgba(186,230,253,${al * 0.94})`);
      mg.addColorStop(0.35, `rgba(255,228,130,${al * 0.96})`);
      mg.addColorStop(0.75, `rgba(245,198,86,${al * 0.92})`);
      mg.addColorStop(1, `rgba(224,247,255,${al * 0.96})`);
      fxCtx.strokeStyle = mg;
      fxCtx.lineWidth = 2.9;
      fxCtx.beginPath();
      fxCtx.moveTo(sx, sy);
      fxCtx.lineTo(ex, ey);
      fxCtx.stroke();
      fxCtx.strokeStyle = `rgba(255,255,255,${al * 0.94})`;
      fxCtx.lineWidth = 1.25;
      fxCtx.beginPath();
      fxCtx.moveTo(sx, sy);
      fxCtx.lineTo(ex, ey);
      fxCtx.stroke();
      fxCtx.restore();
      for (let k = 0; k < 2; k++) {
        const u = ((gTick * 1.1 + pOff + k * 0.5) % 1) * reach;
        drawGlint(
          fxCtx,
          sx + (tx - sx) * u,
          sy + (ty - sy) * u,
          4.6,
          al * 0.95,
          k === 0 ? '#ffffff' : '#ffe8a3'
        );
      }
      if (Math.random() < 0.45 * al) {
        const u = Math.random() * reach;
        puffsRef.current.push({
          x: sx + (tx - sx) * u + (Math.random() - 0.5) * 2.5,
          y: sy + (ty - sy) * u + (Math.random() - 0.5) * 2.5,
          vx: (Math.random() - 0.5) * 0.45,
          vy: 0.25 + Math.random() * 0.6,
          r: 1 + Math.random() * 1.3,
          l: 0,
          m: 16 + Math.random() * 10,
          k: Math.random() < 0.55 ? 6 : 7,
        });
      }
    };

    const drawFireBeam = (
      fxCtx: CanvasRenderingContext2D,
      mx: number,
      my: number,
      tx: number,
      ty: number,
      it: number,
      gTick: number
    ) => {
      fxCtx.save();
      fxCtx.globalCompositeOperation = 'lighter';
      fxCtx.lineCap = 'round';
      const og = fxCtx.createLinearGradient(mx, my, tx, ty);
      og.addColorStop(0, `rgba(255,212,82,${0.86 * it})`);
      og.addColorStop(0.45, `rgba(255,58,16,${0.82 * it})`);
      og.addColorStop(1, `rgba(210,14,18,${0.46 * it})`);
      fxCtx.strokeStyle = og;
      fxCtx.lineWidth = (15 + Math.sin(gTick * 28) * 2.4) * it;
      fxCtx.beginPath();
      fxCtx.moveTo(mx, my);
      fxCtx.lineTo(tx, ty);
      fxCtx.stroke();
      const mg = fxCtx.createLinearGradient(mx, my, tx, ty);
      mg.addColorStop(0, `rgba(255,240,160,${0.95 * it})`);
      mg.addColorStop(0.55, `rgba(255,134,24,${0.9 * it})`);
      mg.addColorStop(1, `rgba(255,48,16,${0.65 * it})`);
      fxCtx.strokeStyle = mg;
      fxCtx.lineWidth = (8.2 + Math.sin(gTick * 32) * 1.4) * it;
      fxCtx.beginPath();
      fxCtx.moveTo(mx, my);
      fxCtx.lineTo(tx, ty);
      fxCtx.stroke();
      const cg = fxCtx.createLinearGradient(mx, my, tx, ty);
      cg.addColorStop(0, `rgba(255,255,252,${0.98 * it})`);
      cg.addColorStop(0.55, `rgba(255,242,178,${0.92 * it})`);
      cg.addColorStop(1, `rgba(255,190,62,${0.6 * it})`);
      fxCtx.strokeStyle = cg;
      fxCtx.lineWidth = (4.2 + Math.sin(gTick * 36) * 0.9) * it;
      fxCtx.beginPath();
      fxCtx.moveTo(mx, my);
      fxCtx.lineTo(tx, ty);
      fxCtx.stroke();
      fxCtx.restore();
    };

    const spawnBreath = (
      mx: number,
      my: number,
      tx: number,
      ty: number,
      now: number,
      fa: number
    ) => {
      const ba = Math.atan2(ty - my, tx - mx);
      for (let i = 0; i < 7; i++) {
        const a = ba + (Math.random() - 0.5) * 0.2;
        const sp = 3.8 + Math.random() * 4.2;
        const k = i === 0 ? 8 : i <= 2 ? 0 : i <= 4 ? 1 : i === 5 ? 2 : 3;
        puffsRef.current.push({
          x: mx + (Math.random() - 0.5) * 5,
          y: my + (Math.random() - 0.5) * 2,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          r:
            k === 8
              ? 4.6 + Math.random() * 2.4
              : k === 0
              ? 6 + Math.random() * 3.4
              : k === 3
              ? 7.8 + Math.random() * 4
              : 8.2 + Math.random() * 5.2,
          l: 0,
          m: k === 3 ? 22 + Math.random() * 10 : 18 + Math.random() * 10,
          k,
        });
      }
      if (fa > 0.35) {
        for (let i = 0; i < 3; i++) {
          const dr = Math.random() < 0.5 ? -1 : 1;
          puffsRef.current.push({
            x: tx + (Math.random() - 0.5) * 10,
            y: ty + (Math.random() - 0.5) * 8,
            vx: dr * (1.6 + Math.random() * 3),
            vy: -(0.7 + Math.random() * 2.4),
            r: 1.1 + Math.random() * 1.4,
            l: 0,
            m: 18 + Math.random() * 12,
            k: 4,
          });
        }
        if (now - lastRingRef.current > 260) {
          lastRingRef.current = now;
          puffsRef.current.push({
            x: tx,
            y: ty,
            vx: 0,
            vy: 0,
            r: 8,
            l: 0,
            m: 20,
            k: 9,
          });
        }
      }
    };

    const paintFlame = (tgt: CanvasRenderingContext2D, f: FlameParticle, a: number) => {
      const g = tgt.createRadialGradient(f.x, f.y, 1, f.x, f.y, f.r);
      if (f.h === 4) {
        g.addColorStop(0, `rgba(240,252,255,${a})`);
        g.addColorStop(0.42, `rgba(255,224,128,${a * 0.85})`);
        g.addColorStop(1, 'rgba(255,92,16,0)');
      } else if (f.h === 0) {
        g.addColorStop(0, `rgba(255,253,224,${a})`);
        g.addColorStop(0.45, `rgba(255,212,72,${a * 0.88})`);
        g.addColorStop(1, 'rgba(255,90,0,0)');
      } else if (f.h === 1) {
        g.addColorStop(0, `rgba(255,218,72,${a})`);
        g.addColorStop(0.52, `rgba(255,118,12,${a * 0.8})`);
        g.addColorStop(1, 'rgba(200,12,12,0)');
      } else if (f.h === 2) {
        g.addColorStop(0, `rgba(255,128,18,${a})`);
        g.addColorStop(0.55, `rgba(235,26,14,${a * 0.72})`);
        g.addColorStop(1, 'rgba(130,0,8,0)');
      } else {
        g.addColorStop(0, `rgba(245,32,22,${a * 0.9})`);
        g.addColorStop(0.55, `rgba(165,6,12,${a * 0.62})`);
        g.addColorStop(1, 'rgba(55,0,4,0)');
      }
      tgt.fillStyle = g;
      tgt.beginPath();
      tgt.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      tgt.fill();
    };

    const spawnFlameParticle = () => {
      const r = Math.random();
      const h = r < 0.14 ? 4 : r < 0.3 ? 0 : r < 0.58 ? 1 : r < 0.84 ? 2 : 3;
      fFlamesRef.current.push({
        x: 42 + Math.random() * 116,
        y: 158 + Math.random() * 22,
        vx: (Math.random() - 0.5) * 1.3,
        vy: -(2.4 + Math.random() * 3.1),
        r: h === 4 ? 12 + Math.random() * 10 : 18 + Math.random() * 24,
        l: 0,
        m: 30 + Math.random() * 30,
        h,
      });
    };

    let rafId = 0;
    let lastFrameTime = 0;

    const loop = (ts: number) => {
      rafId = window.requestAnimationFrame(loop);
      if (document.hidden || minimizedRef.current) return;
      const isAnimating = gPhaseRef.current !== 'idle' || Boolean(activeCharRef.current);
      const minDelta = isAnimating ? 32 : 66;
      if (ts - lastFrameTime < minDelta) return;
      lastFrameTime = ts;

      const fxC = fxCanvasRef.current;
      const fxCtx = fxC?.getContext('2d');
      const headEl = headRef.current;
      const puffs = puffsRef.current;

      if (fxC && fxCtx && headEl && fxW > 0) {
        const now = performance.now();
        gTickRef.current += isAnimating ? 0.068 : 0.095;
        const gTick = gTickRef.current;
        fxCtx.clearRect(0, 0, fxW, fxH);
        const el = now - pStartRef.current;

        if (gPhaseRef.current === 'liquid' && el >= 1500) {
          gPhaseRef.current = 'freeze_hold';
          pStartRef.current = now;
        } else if (gPhaseRef.current === 'freeze_hold' && el >= 2450) {
          gPhaseRef.current = 'charge';
          pStartRef.current = now;
        } else if (gPhaseRef.current === 'charge' && el >= 700) {
          gPhaseRef.current = 'fire';
          pStartRef.current = now;
        } else if (gPhaseRef.current === 'fire') {
          if (!didHitRef.current && el >= 260) {
            didHitRef.current = true;
            igniteDigit();
          }
          if (el >= 1350) {
            gPhaseRef.current = 'idle';
            pStartRef.current = now;
          }
        }

        const gPhase = gPhaseRef.current;
        const chg = gPhase === 'charge' ? Math.min(1, el / 700) : 0;
        const fir = gPhase === 'fire' ? Math.sin(Math.min(1, el / 1350) * Math.PI) : 0;
        const sEye = Math.min(0.85, 0.14 + chg * 0.44 + fir * 0.56);
        const bY = Math.sin(gTick * 1.8) * 0.9;
        const hS = 1 + chg * 0.03 + fir * 0.06 + Math.sin(gTick * 1.8) * 0.006;
        const hD = fir * 2.5 - chg * 0.8;
        headEl.style.transform = `translate3d(-50%, ${(bY + hD).toFixed(2)}px, 0) scale(${hS.toFixed(3)})`;
        const cOff = boxW < 240 ? 50 : 56;
        const cFl = Math.sin(gTick * 1.8) * 0.35 + fir;
        if (handLRef.current) {
          handLRef.current.style.transform = `translate3d(calc(-50% - ${cOff}px), ${cFl.toFixed(2)}px, 0)`;
        }
        if (handRRef.current) {
          handRRef.current.style.transform = `translate3d(calc(-50% + ${cOff}px), ${cFl.toFixed(2)}px, 0) scaleX(-1)`;
        }

        const hr = headEl.getBoundingClientRect();
        const cr = fxC.getBoundingClientRect();
        if (cr.width > 0) {
          const hx = hr.left - cr.left;
          const hy = hr.top - cr.top;
          const hw = hr.width;
          const hh = hr.height;
          const dLx = hx + hw * 0.31;
          const dRx = hx + hw * 0.685;
          const dEy = hy + hh * 0.453;
          const mx = hx + hw * 0.5;
          const my = hy + hh * 0.745;
          const fLx = hx + hw * 0.38;
          const fRx = hx + hw * 0.615;
          const fY = hy + hh * 0.725;
          const pd = getPad();
          const tx = pd.side + boxW * 0.5;
          const ty = pd.top + boxH * 0.64;
          const vIns = boxW < 240 ? 6 : 7;
          const vW = Math.max(80, boxW - vIns * 2);
          const vH = Math.max(60, boxH - vIns * 2);
          const vLx = pd.side + vIns + vW * 0.215;
          const vLy = pd.top + vIns + vH * 0.432;
          const vRx = pd.side + vIns + vW * 0.782;
          const vRy = pd.top + vIns + vH * 0.388;

          if (gPhase === 'liquid') {
            const lp = Math.min(1, el / 1500);
            const eAl = lp < 0.8 ? Math.min(1, lp * 4.5) : Math.max(0, (1 - lp) / 0.2);
            drawIrisFlare(fxCtx, vLx, vLy, eAl, 1, gTick);
            drawIrisFlare(fxCtx, vRx, vRy, eAl, -1, gTick);
            drawLiquid(fxCtx, vLx, vLy, tx, ty, lp, 0, gTick);
            drawLiquid(fxCtx, vRx, vRy, tx, ty, lp, 0.35, gTick);
            const pR = 26 + Math.sin(lp * Math.PI) * 10;
            fxCtx.save();
            fxCtx.globalCompositeOperation = 'lighter';
            const pg = fxCtx.createRadialGradient(tx, ty, 2, tx, ty, pR);
            pg.addColorStop(0, `rgba(255,252,228,${0.78 * eAl})`);
            pg.addColorStop(0.45, `rgba(125,211,252,${0.52 * eAl})`);
            pg.addColorStop(1, 'rgba(56,189,248,0)');
            fxCtx.fillStyle = pg;
            fxCtx.beginPath();
            fxCtx.arc(tx, ty, pR, 0, Math.PI * 2);
            fxCtx.fill();
            fxCtx.restore();
            if (now - lastIceRingRef.current > 320 && lp > 0.16 && lp < 0.92) {
              lastIceRingRef.current = now;
              puffs.push({ x: tx, y: ty, vx: 0, vy: 0, r: 6, l: 0, m: 22, k: 11 });
            }
            if (Math.random() < 0.38 * eAl && lp > 0.2) {
              const ag = Math.random() * Math.PI * 2;
              const sp = 1.3 + Math.random() * 2;
              puffs.push({
                x: tx + Math.cos(ag) * 3,
                y: ty + Math.sin(ag) * 3,
                vx: Math.cos(ag) * sp,
                vy: Math.sin(ag) * sp,
                r: 1.5 + Math.random() * 1.2,
                l: 0,
                m: 16 + Math.random() * 10,
                k: 12,
              });
            }
          }

          [dLx, dRx].forEach((ex) => {
            if (Math.random() < (sEye > 0.5 ? 0.16 : 0.035)) {
              const a = -Math.PI * 0.5 + (Math.random() - 0.5) * 0.8;
              const sp = 0.22 + Math.random() * 0.4;
              puffs.push({
                x: ex + (Math.random() - 0.5) * 1.8,
                y: dEy,
                vx: Math.cos(a) * sp,
                vy: Math.sin(a) * sp - 0.1,
                r: 1.1 + Math.random(),
                l: 0,
                m: 16 + Math.random() * 10,
                k: 5,
              });
            }
          });

          fxCtx.save();
          fxCtx.globalCompositeOperation = 'lighter';
          const eR = 4.8 + sEye * 5.6;
          [dLx, dRx].forEach((ex) => {
            const eg = fxCtx.createRadialGradient(ex, dEy, 0.3, ex, dEy, eR);
            eg.addColorStop(0, `rgba(255,246,204,${0.3 + sEye * 0.42})`);
            eg.addColorStop(0.45, `rgba(255,134,24,${0.14 + sEye * 0.34})`);
            eg.addColorStop(1, 'rgba(180,12,12,0)');
            fxCtx.fillStyle = eg;
            fxCtx.beginPath();
            fxCtx.arc(ex, dEy, eR, 0, Math.PI * 2);
            fxCtx.fill();
          });

          const mh = Math.max(chg * 0.92, fir);
          if (mh > 0.05) {
            const mg = fxCtx.createRadialGradient(mx, my, 1.5, mx, my, 12 + mh * 19);
            mg.addColorStop(0, `rgba(255,255,246,${mh * 0.96})`);
            mg.addColorStop(0.32, `rgba(255,208,76,${mh * 0.86})`);
            mg.addColorStop(0.68, `rgba(232,36,16,${mh * 0.52})`);
            mg.addColorStop(1, 'rgba(120,0,8,0)');
            fxCtx.fillStyle = mg;
            fxCtx.beginPath();
            fxCtx.arc(mx, my, 12 + mh * 19, 0, Math.PI * 2);
            fxCtx.fill();
          }
          fxCtx.restore();

          const fAl =
            mh > 0.05
              ? Math.min(1, 0.45 + mh * 0.55)
              : Math.max(0, Math.sin(gTick * 2.1) - 0.65) * 1.4;
          if (fAl > 0.05) {
            const fSz = 3.5 + mh * 4.6 + Math.sin(gTick * 28) * mh;
            drawGlint(fxCtx, fLx, fY, fSz, fAl, mh > 0.2 ? '#fff4bd' : '#e6f4ff');
            drawGlint(fxCtx, fRx, fY, fSz * 0.94, fAl, mh > 0.2 ? '#ffd978' : '#e6f4ff');
          }

          if (mh > 0.15) {
            [
              [fLx, fY],
              [fRx, fY],
            ].forEach(([fx, fy]) => {
              if (Math.random() <= mh * 0.48) {
                puffs.push({
                  x: fx + (Math.random() - 0.5) * 3,
                  y: fy + (Math.random() - 0.5) * 1.8,
                  vx: Math.random() - 0.5,
                  vy: 0.4 + Math.random() * 1.3,
                  r: 1 + Math.random() * 1.4,
                  l: 0,
                  m: 14 + Math.random() * 10,
                  k: 10,
                });
              }
            });
          }

          if (gPhase === 'fire') {
            drawFireBeam(fxCtx, mx, my, tx, ty, Math.max(0.2, fir), gTick);
            spawnBreath(mx, my, tx, ty, now, fir);
          }

          for (let i = puffs.length - 1; i >= 0; i--) {
            const p = puffs[i];
            p.l += 1;
            p.x += p.vx;
            p.y += p.vy;
            const pc = p.l / p.m;
            if (pc >= 1) {
              puffs.splice(i, 1);
              continue;
            }
            const a = 1 - pc;
            if (p.k === 9 || p.k === 11) {
              p.r += p.k === 11 ? 1.9 : 2.1;
              fxCtx.save();
              fxCtx.globalCompositeOperation = 'lighter';
              fxCtx.strokeStyle =
                p.k === 11 ? `rgba(186,230,253,${a * 0.8})` : `rgba(255,224,132,${a * 0.7})`;
              fxCtx.lineWidth = Math.max(0.8, 2.6 * a);
              fxCtx.beginPath();
              fxCtx.ellipse(p.x, p.y, p.r, p.r * 0.62, 0, 0, Math.PI * 2);
              fxCtx.stroke();
              fxCtx.restore();
              continue;
            }
            if (p.k === 12) {
              p.vx *= 0.93;
              p.vy *= 0.93;
              fxCtx.save();
              fxCtx.globalCompositeOperation = 'lighter';
              fxCtx.globalAlpha = a * 0.94;
              fxCtx.fillStyle = p.r > 2.2 ? '#ffe9a8' : '#e0f7ff';
              fxCtx.translate(p.x, p.y);
              fxCtx.rotate(Math.atan2(p.vy, p.vx));
              fxCtx.beginPath();
              fxCtx.moveTo(p.r * 2.1, 0);
              fxCtx.lineTo(0, p.r * 0.65);
              fxCtx.lineTo(-p.r * 1.3, 0);
              fxCtx.lineTo(0, -p.r * 0.65);
              fxCtx.closePath();
              fxCtx.fill();
              fxCtx.restore();
              continue;
            }
            if (p.k === 3) {
              p.vx *= 0.96;
              p.vy = p.vy * 0.96 - 0.04;
              p.r *= 1.028;
            } else if (p.k === 4 || p.k === 10) {
              p.vx *= 0.955;
              p.vy = p.vy * 0.955 + (p.k === 10 ? 0.055 : 0.035);
            } else if (p.k === 6 || p.k === 7) {
              p.vx *= 0.96;
              p.vy = p.vy * 0.97 + (p.k === 6 ? 0.03 : -0.02);
              p.r *= p.k === 7 ? 1.03 : 0.97;
            } else if (p.k === 5) {
              p.vx *= 0.95;
              p.vy = p.vy * 0.95 - 0.03;
              p.r *= 0.96;
            } else {
              p.vx *= 0.955;
              p.vy *= 0.955;
              p.r *= 1.02;
            }

            fxCtx.save();
            if (p.k === 3) {
              fxCtx.fillStyle = `rgba(24,7,10,${a * 0.34})`;
              fxCtx.beginPath();
              fxCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
              fxCtx.fill();
            } else if (p.k === 4 || p.k === 10) {
              fxCtx.globalCompositeOperation = 'lighter';
              fxCtx.fillStyle =
                p.k === 10 ? `rgba(255,248,200,${a})` : `rgba(255,224,130,${a})`;
              fxCtx.beginPath();
              fxCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
              fxCtx.fill();
            } else if (p.k === 6) {
              fxCtx.globalCompositeOperation = 'lighter';
              fxCtx.fillStyle = `rgba(255,228,132,${a * 0.94})`;
              fxCtx.beginPath();
              fxCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
              fxCtx.fill();
            } else if (p.k === 7) {
              fxCtx.globalCompositeOperation = 'lighter';
              const mg = fxCtx.createRadialGradient(p.x, p.y, 0.3, p.x, p.y, p.r * 2.1);
              mg.addColorStop(0, `rgba(224,247,255,${a * 0.56})`);
              mg.addColorStop(1, 'rgba(56,189,248,0)');
              fxCtx.fillStyle = mg;
              fxCtx.beginPath();
              fxCtx.arc(p.x, p.y, p.r * 2.1, 0, Math.PI * 2);
              fxCtx.fill();
            } else if (p.k === 5) {
              fxCtx.globalCompositeOperation = 'lighter';
              const eg = fxCtx.createRadialGradient(p.x, p.y, 0.2, p.x, p.y, p.r * 1.9);
              eg.addColorStop(0, `rgba(255,242,196,${a * 0.72})`);
              eg.addColorStop(0.5, `rgba(255,118,24,${a * 0.48})`);
              eg.addColorStop(1, 'rgba(180,12,12,0)');
              fxCtx.fillStyle = eg;
              fxCtx.beginPath();
              fxCtx.arc(p.x, p.y, p.r * 1.9, 0, Math.PI * 2);
              fxCtx.fill();
            } else if (p.k === 8) {
              fxCtx.globalCompositeOperation = 'lighter';
              const pg = fxCtx.createRadialGradient(p.x, p.y, 0.8, p.x, p.y, p.r);
              pg.addColorStop(0, `rgba(250,254,255,${a * 0.98})`);
              pg.addColorStop(0.45, `rgba(255,226,130,${a * 0.88})`);
              pg.addColorStop(1, 'rgba(255,102,18,0)');
              fxCtx.fillStyle = pg;
              fxCtx.beginPath();
              fxCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
              fxCtx.fill();
            } else {
              fxCtx.globalCompositeOperation = 'lighter';
              const g = fxCtx.createRadialGradient(p.x, p.y, 1, p.x, p.y, p.r);
              if (p.k === 0) {
                g.addColorStop(0, `rgba(255,253,226,${a * 0.95})`);
                g.addColorStop(0.45, `rgba(255,202,64,${a * 0.86})`);
                g.addColorStop(1, 'rgba(255,76,10,0)');
              } else if (p.k === 1) {
                g.addColorStop(0, `rgba(255,148,22,${a * 0.92})`);
                g.addColorStop(0.55, `rgba(232,32,16,${a * 0.72})`);
                g.addColorStop(1, 'rgba(130,0,8,0)');
              } else {
                g.addColorStop(0, `rgba(245,38,22,${a * 0.84})`);
                g.addColorStop(0.6, `rgba(150,8,12,${a * 0.5})`);
                g.addColorStop(1, 'rgba(40,0,4,0)');
              }
              fxCtx.fillStyle = g;
              fxCtx.beginPath();
              fxCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
              fxCtx.fill();
            }
            fxCtx.restore();
          }
        }
      }

      const fdCanvas = fireCanvasRef.current;
      const maskC = maskCanvasRef.current;
      const bufC = bufCanvasRef.current;
      const activeChar = activeCharRef.current;
      if (fdCanvas && maskC && bufC && activeChar) {
        const fdCtx = fdCanvas.getContext('2d');
        const bctx = bufC.getContext('2d');
        if (fdCtx && bctx) {
          fdTickRef.current += 0.088;
          const fdTick = fdTickRef.current;
          if (dIgnitedRef.current && !wasIgnRef.current) {
            flashBRef.current = 1;
            for (let i = 0; i < 34; i++) {
              const a = Math.random() * Math.PI * 2;
              const sp = 2 + Math.random() * 4.8;
              fPartsRef.current.push({
                x: FW / 2 + (Math.random() - 0.5) * 32,
                y: 104 + (Math.random() - 0.5) * 30,
                vx: Math.cos(a) * sp,
                vy: Math.sin(a) * sp - 1.4,
                r: 1.4 + Math.random() * 2.5,
                a: 1,
                d: 0.019 + Math.random() * 0.016,
                k: i % 4 === 0 ? 'i' : i % 3 === 0 ? 'a' : i % 2 === 0 ? 'g' : 'r',
              });
            }
          }
          wasIgnRef.current = dIgnitedRef.current;
          const tgt = dIgnitedRef.current ? 1 : 0;
          igniteAmtRef.current += (tgt - igniteAmtRef.current) * (dIgnitedRef.current ? 0.14 : 0.4);
          if (Math.abs(tgt - igniteAmtRef.current) < 0.008) igniteAmtRef.current = tgt;
          const igniteAmt = igniteAmtRef.current;
          flashBRef.current = Math.max(0, flashBRef.current - 0.048);

          fdCtx.clearRect(0, 0, FW, FH);

          if (igniteAmt > 0.12) {
            for (let k = 0; k < 2; k++) {
              if (Math.random() < 0.78 * igniteAmt) {
                const r = Math.random();
                oTongRef.current.push({
                  x: 56 + Math.random() * 88,
                  y: 66 + Math.random() * 68,
                  vx: (Math.random() - 0.5) * 1.2,
                  vy: -(2.2 + Math.random() * 2.8),
                  r: 9 + Math.random() * 12,
                  l: 0,
                  m: 24 + Math.random() * 18,
                  h: r < 0.25 ? 0 : r < 0.65 ? 1 : 2,
                });
              }
            }
          }

          for (let i = oTongRef.current.length - 1; i >= 0; i--) {
            const f = oTongRef.current[i];
            f.l += 1;
            f.x += f.vx + Math.sin(fdTick * 3 + i) * 0.5;
            f.y += f.vy;
            f.r *= 0.962;
            const lp = f.l / f.m;
            if (lp >= 1 || f.r < 2) {
              oTongRef.current.splice(i, 1);
              continue;
            }
            paintFlame(fdCtx, f, Math.sin(lp * Math.PI) * 0.75 * igniteAmt);
          }

          fdCtx.save();
          if (igniteAmt > 0.05) {
            fdCtx.shadowColor = `rgba(255,58,16,${0.95 * igniteAmt})`;
            fdCtx.shadowBlur = 26;
            fdCtx.fillStyle = `rgba(255,36,16,${0.52 * igniteAmt})`;
            drawGlyph(fdCtx, activeChar, 'f');
          }
          if (igniteAmt < 0.95) {
            const ia = 1 - igniteAmt;
            fdCtx.shadowColor = `rgba(125,211,252,${0.88 * ia})`;
            fdCtx.shadowBlur = 20;
            fdCtx.fillStyle = `rgba(186,230,253,${0.38 * ia})`;
            drawGlyph(fdCtx, activeChar, 'f');
          }
          fdCtx.restore();

          fdCtx.save();
          fdCtx.lineJoin = 'round';
          fdCtx.lineWidth = 9;
          fdCtx.strokeStyle = igniteAmt > 0.5 ? 'rgba(10,2,3,0.92)' : 'rgba(6,16,36,0.9)';
          drawGlyph(fdCtx, activeChar, 's');
          fdCtx.restore();

          if (igniteAmt < 0.99) {
            const ia = 1 - igniteAmt * 0.94;
            bctx.globalCompositeOperation = 'source-over';
            bctx.clearRect(0, 0, FW, FH);
            const ig = bctx.createLinearGradient(0, 32, 0, 168);
            ig.addColorStop(0, '#fff');
            ig.addColorStop(0.24, '#e0f7ff');
            ig.addColorStop(0.55, '#7dd3fc');
            ig.addColorStop(0.84, '#38bdf8');
            ig.addColorStop(1, '#fff3c4');
            bctx.fillStyle = ig;
            bctx.fillRect(0, 0, FW, FH);
            bctx.strokeStyle = 'rgba(255,255,255,0.52)';
            bctx.lineWidth = 2.8;
            bctx.beginPath();
            bctx.moveTo(52, 158);
            bctx.lineTo(116, 48);
            bctx.moveTo(82, 162);
            bctx.lineTo(148, 54);
            bctx.moveTo(54, 108);
            bctx.lineTo(132, 138);
            bctx.stroke();
            const gx = ((fdTick * 16) % 260) - 40;
            const gg = bctx.createLinearGradient(gx - 22, 0, gx + 22, 0);
            gg.addColorStop(0, 'rgba(255,255,255,0)');
            gg.addColorStop(0.5, 'rgba(255,255,255,0.78)');
            gg.addColorStop(1, 'rgba(255,255,255,0)');
            bctx.fillStyle = gg;
            bctx.fillRect(0, 0, FW, FH);
            bctx.globalCompositeOperation = 'destination-in';
            bctx.drawImage(maskC, 0, 0);
            fdCtx.save();
            fdCtx.globalAlpha = ia;
            fdCtx.drawImage(bufC, 0, 0);
            fdCtx.lineJoin = 'round';
            fdCtx.lineWidth = 2.5;
            const ri = fdCtx.createLinearGradient(0, 32, 0, 166);
            ri.addColorStop(0, '#fff');
            ri.addColorStop(0.45, '#bae6fd');
            ri.addColorStop(0.82, '#38bdf8');
            ri.addColorStop(1, '#fff3c4');
            fdCtx.strokeStyle = ri;
            drawGlyph(fdCtx, activeChar, 's');
            fdCtx.restore();
            if (Math.random() < 0.25 * ia) {
              fPartsRef.current.push({
                x: 52 + Math.random() * 96,
                y: 44 + Math.random() * 84,
                vx: (Math.random() - 0.5) * 0.55,
                vy: 0.4 + Math.random() * 0.85,
                r: 1.2 + Math.random() * 1.9,
                a: 0.9,
                d: 0.016 + Math.random() * 0.014,
                k: Math.random() < 0.72 ? 'i' : 'g',
              });
            }
          }

          if (igniteAmt > 0.01) {
            bctx.globalCompositeOperation = 'source-over';
            const bg = bctx.createLinearGradient(0, 174, 0, 28);
            bg.addColorStop(0, '#fff');
            bg.addColorStop(0.22, '#ffcf38');
            bg.addColorStop(0.54, '#ff3414');
            bg.addColorStop(0.84, '#9b050d');
            bg.addColorStop(1, '#3b0205');
            bctx.fillStyle = bg;
            bctx.fillRect(0, 0, FW, FH);
            for (let i = 0; i < 5; i++) spawnFlameParticle();
            const flames = fFlamesRef.current;
            for (let i = flames.length - 1; i >= 0; i--) {
              const f = flames[i];
              f.l += 1;
              f.x += f.vx + Math.sin(fdTick * 2.5 + i * 0.7) * 0.78;
              f.y += f.vy;
              f.r *= 0.984;
              const lp = f.l / f.m;
              if (lp >= 1 || f.r < 3.2) {
                flames.splice(i, 1);
                continue;
              }
              paintFlame(bctx, f, Math.sin(lp * Math.PI) * 0.95);
            }
            const by = 166 - ((fdTick * 22) % 138);
            const hg = bctx.createLinearGradient(0, by + 18, 0, by - 18);
            hg.addColorStop(0, 'rgba(255,224,96,0)');
            hg.addColorStop(0.5, 'rgba(255,246,185,0.44)');
            hg.addColorStop(1, 'rgba(255,80,16,0)');
            bctx.fillStyle = hg;
            bctx.fillRect(0, by - 18, FW, 36);
            bctx.globalCompositeOperation = 'destination-in';
            bctx.drawImage(maskC, 0, 0);
            fdCtx.save();
            fdCtx.globalAlpha = igniteAmt;
            fdCtx.drawImage(bufC, 0, 0);
            fdCtx.lineJoin = 'round';
            fdCtx.lineWidth = 2.6;
            const rg = fdCtx.createLinearGradient(0, 32, 0, 166);
            rg.addColorStop(0, '#fff2c2');
            rg.addColorStop(0.32, '#f5b038');
            rg.addColorStop(0.68, '#ff341a');
            rg.addColorStop(1, '#fff9d3');
            fdCtx.strokeStyle = rg;
            drawGlyph(fdCtx, activeChar, 's');
            fdCtx.restore();
            if (flashBRef.current > 0.02) {
              fdCtx.save();
              fdCtx.globalCompositeOperation = 'lighter';
              fdCtx.globalAlpha = flashBRef.current * 0.9;
              fdCtx.fillStyle = '#fff9e0';
              drawGlyph(fdCtx, activeChar, 'f');
              fdCtx.restore();
            }
            if (Math.random() < 0.42 * igniteAmt) {
              fPartsRef.current.push({
                x: 56 + Math.random() * 88,
                y: 38 + Math.random() * 90,
                vx: (Math.random() - 0.5) * 1.15,
                vy: -(1.2 + Math.random() * 2.4),
                r: 1 + Math.random() * 1.9,
                a: 0.95,
                d: 0.02 + Math.random() * 0.02,
                k: Math.random() < 0.58 ? 'g' : 'r',
              });
            }
          }

          fdCtx.save();
          fdCtx.globalCompositeOperation = 'lighter';
          for (let i = fPartsRef.current.length - 1; i >= 0; i--) {
            const s = fPartsRef.current[i];
            s.x += s.vx;
            s.y += s.vy;
            s.a -= s.d;
            if (s.a <= 0.03) {
              fPartsRef.current.splice(i, 1);
              continue;
            }
            fdCtx.globalAlpha = s.a;
            fdCtx.fillStyle =
              s.k === 'i'
                ? '#e0f7ff'
                : s.k === 'a'
                ? '#7dd3fc'
                : s.k === 'g'
                ? '#ffe49e'
                : '#ff3b22';
            fdCtx.beginPath();
            fdCtx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
            fdCtx.fill();
          }
          fdCtx.restore();
        }
      }
    };

    rafId = window.requestAnimationFrame(loop);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resizeFx);
    };
  }, [hideOverlayChrome, igniteDigit, minimized]);

  const makeDragHandlers = (isOrb: boolean) => {
    let start: { id: number; sx: number; sy: number; ox: number; oy: number } | null = null;
    let moved = false;
    return {
      onPointerDown: (e: React.PointerEvent<HTMLDivElement>) => {
        if ((e.target as HTMLElement).closest('button')) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        moved = false;
        const cur = isOrb ? orbPosRef.current : posRef.current;
        start = { id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: cur.x, oy: cur.y };
      },
      onPointerMove: (e: React.PointerEvent<HTMLDivElement>) => {
        if (!start || start.id !== e.pointerId) return;
        const dx = e.clientX - start.sx;
        const dy = e.clientY - start.sy;
        if (Math.hypot(dx, dy) > 5) moved = true;
        const next = clampBox(start.ox + dx, start.oy + dy, isOrb);
        if (isOrb) {
          orbPosRef.current = next;
          if (orbRef.current) {
            orbRef.current.style.transform = `translate3d(${next.x}px, ${next.y}px, 0)`;
          }
        } else {
          posRef.current = next;
          if (floatRef.current) {
            floatRef.current.style.transform = `translate3d(${next.x}px, ${next.y}px, 0)`;
          }
        }
      },
      onPointerUp: (e: React.PointerEvent<HTMLDivElement>) => {
        if (!start || start.id !== e.pointerId) return;
        start = null;
        if (isOrb && !moved) {
          if (!isAuthenticated) {
            onGoRegister('Please Register a New Account First, Then Login.');
            return;
          }
          setMinimized(false);
        }
      },
    };
  };

  const handleUnlockSignal = () => {
    if (!isAuthenticated) {
      setLocalBoxNotice('Register a New Account');
      setMinimized(false);
      setPanelTab('signal');
      setPanelOpen(true);
      onToast(
        isBn
          ? 'সিগন্যাল রুলস দেখে আগে রেজিস্ট্রেশন করুন।'
          : 'Check signal rules & register a new account first.'
      );
      return;
    }

    if (!Number.isFinite(balance) || balance < 1) {
      setPanelOpen(false);
      setLocalBoxNotice(isBn ? 'ব্যালেন্স নেই — সিগন্যাল বন্ধ' : 'Low Balance — Stopped');
      setMinimized(false);
      onToast(
        isBn
          ? 'অ্যাকাউন্টে ন্যূনতম ব্যালেন্স নেই! সিগন্যাল বন্ধ হয়েছে, আগে ডিপোজিট করুন।'
          : 'Balance below ৳1! Signal auto-stopped. Please deposit first.'
      );
      onGoDeposit('100');
      return;
    }

    if (wingoBlockedByAviatorLock) {
      setLocalBoxNotice(isBn ? '৳৭০০ ডিপোজিটে উভয় গেম আনলক' : '৳700 for Both Games');
      setMinimized(false);
      setPanelTab('signal');
      setPanelOpen(true);
      onToast(
        isBn
          ? '৳৫০০ ডিপোজিটে আপনি এভিয়েটরে সিগন্যাল নিয়েছেন! দুটি একসাথে নিতে ৳৭০০ ডিপোজিট করুন।'
          : 'Locked to Aviator on ৳500 deposit! Deposit ৳700 to unlock both games.'
      );
      return;
    }

    const quota = entitlement.nextAvailableQuota;
    if (entitlement.dailyLimitReached || !quota) {
      setPanelOpen(false);
      setLocalBoxNotice('Deposit Required');
      setMinimized(false);
      onToast(
        isBn
          ? 'সিগন্যালের লিমিট শেষ হয়ে গেছে! নতুন সিগন্যাল নিতে ডিপোজিট করুন।'
          : 'Signal limit reached! Please deposit again to get more signals.'
      );
      onGoDeposit('100');
      return;
    }

    const targetPeriod = apiState.currentPeriod;
    if (targetPeriod === '----' || apiState.history.length === 0) {
      void pollApi(true);
      setLocalBoxNotice('Syncing Live API...');
      setMinimized(false);
      onToast(
        isBn
          ? 'আসল API হিস্টোরি লোড হচ্ছে, একটু অপেক্ষা করুন...'
          : 'Waiting for real live API history...'
      );
      return;
    }

    const existing = signalLog.find((e) => e.period === targetPeriod);
    if (existing) {
      const isExistingNum = existing.mode === 'number';
      const replayGlyph = isExistingNum
        ? existing.signalValue
        : existing.signalValue === 'BIG' || existing.signalValue === 'B'
        ? 'B'
        : 'S';
      setActiveSignal(existing);
      setMinimized(false);
      setPanelOpen(false);
      triggerDragonAnimation(replayGlyph);
      return;
    }

    const now = Date.now();
    const isNumMode = quota.mode === 'number';
    const entry: SignalLogEntry = isNumMode
      ? {
          id: `sig-${now}-${Math.floor(Math.random() * 9999)}`,
          period: targetPeriod,
          mode: 'number',
          signalValue: String(combinedAnalysis.digit),
          runnerUps: combinedAnalysis.runnerUps,
          confidencePct: combinedAnalysis.confidencePct,
          depositOrderId: quota.depositId,
          depositOrderNumber: quota.orderNumber,
          depositAmount: quota.amount,
          dateKey: getTodayKey(),
          createdAt: formatSignalTimestamp(now),
          createdAtMs: now,
          status: 'pending',
          source: apiState.source,
        }
      : {
          id: `sig-${now}-${Math.floor(Math.random() * 9999)}`,
          period: targetPeriod,
          mode: 'big_small',
          signalValue: combinedAnalysis.direction,
          confidencePct: combinedAnalysis.directionConfidencePct,
          depositOrderId: quota.depositId,
          depositOrderNumber: quota.orderNumber,
          depositAmount: quota.amount,
          dateKey: getTodayKey(),
          createdAt: formatSignalTimestamp(now),
          createdAtMs: now,
          status: 'pending',
          source: apiState.source,
        };

    if (!dualGameUnlocked) {
      persistGameLock('wingo');
    }
    const nextUsage = recordSignalUsage(uid, quota.depositId, quota.mode, entry.dateKey);
    setUsageMap(nextUsage);
    setSignalLog((prev) => [entry, ...prev].slice(0, 20));
    setActiveSignal(entry);
    setMinimized(false);
    setPanelOpen(false);
    triggerDragonAnimation(
      isNumMode ? String(combinedAnalysis.digit) : combinedAnalysis.direction === 'BIG' ? 'B' : 'S'
    );
  };

  const handleClearSignalHistory = () => {
    setSignalLog([]);
    setActiveSignal(null);
    activeCharRef.current = null;
    clearSignalLog(uid);
  };

  const handleReloadSync = async () => {
    await Promise.all([
      pollApi(true),
      historyMode !== activeMarketMode ? pollAltHistory(historyMode, true) : Promise.resolve(),
    ]);
    tryPlayVideo();
    onToast(
      isBn
        ? `${WINGO_MODE_META[activeMarketMode].label} লাইভ হিস্টোরি সিঙ্ক হয়েছে`
        : `Synced live ${WINGO_MODE_META[activeMarketMode].label} history`
    );
  };

  if (hideDock) return null;

  const activeDuration = apiState.durationSec || WINGO_MODE_META[activeMarketMode].duration;
  const activeModeShort = WINGO_MODE_META[activeMarketMode].shortLabel;
  const pct = Math.max(0, Math.min(1, secondsLeft / activeDuration));
  const urgent = secondsLeft <= 6 && secondsLeft > 0;
  const periodShort = apiState.currentPeriod === '----' ? '----' : apiState.currentPeriod.slice(-4);
  const timerText =
    secondsLeft >= 60
      ? `${Math.floor(secondsLeft / 60)}:${String(secondsLeft % 60).padStart(2, '0')}`
      : String(secondsLeft).padStart(2, '0');

  const orbDrag = makeDragHandlers(true);
  const boxDrag = makeDragHandlers(false);
  const activeHistoryList = historyMode === activeMarketMode ? apiState.history : altHistory;

  const sourceBadge =
    apiState.source === 'api-live'
      ? {
          label: isBn ? 'লাইভ API' : 'API LIVE',
          cls: 'text-[#34D399] border-[#34D399]/40 bg-[#064E3B]/40',
        }
      : apiState.source === 'api-offline'
      ? {
          label: isBn ? 'API অফলাইন' : 'API OFFLINE',
          cls: 'text-[#F87171] border-[#F87171]/40 bg-[#7F1D1D]/40',
        }
      : apiState.source === 'api-partial'
      ? {
          label: isBn ? 'আংশিক API' : 'PARTIAL',
          cls: 'text-[#FBBF24] border-[#FBBF24]/40 bg-[#78350F]/40',
        }
      : {
          label: isBn ? 'UTC সিঙ্ক' : 'UTC SYNC',
          cls: 'text-[#93C5FD] border-[#93C5FD]/40 bg-[#1E3A8A]/40',
        };

  const dockBar = (
    <div
      className="relative w-full h-[48px] border-t border-[#f0b44c]/35 px-2 flex items-center justify-between gap-1.5 shadow-[0_-4px_18px_rgba(0,0,0,0.45)]"
      style={{
        backgroundColor: 'rgba(9,3,4,0.97)',
        backgroundImage:
          'radial-gradient(circle at 50% 0%, rgba(240,180,76,0.08) 0%, transparent 65%), radial-gradient(circle at 10px 10px, rgba(255,255,255,0.025) 1.5px, transparent 1.6px)',
        backgroundSize: '100% 100%, 16px 16px',
      }}
    >
      <div
        aria-hidden="true"
        className="dx-dock-line absolute left-0 right-0 top-0 h-[1.5px] overflow-hidden bg-white/5 pointer-events-none"
      />
      <button
        type="button"
        onClick={() => {
          setPanelTab('signal');
          setPanelOpen(true);
        }}
        className="flex items-center gap-1.5 min-w-0 shrink cursor-pointer active:opacity-80"
      >
        <div className="w-[22px] h-[22px] rounded-[4px] overflow-hidden bg-[#070203] border border-[#f0b44c]/55 grid place-items-center shrink-0 shadow-[0_0_12px_rgba(240,180,76,0.28)]">
          <img
            src={CREST_IMG}
            alt=""
            className="w-[118%] h-[118%] object-contain mix-blend-screen scale-110"
          />
        </div>
        <span
          className="dx-font-dragon text-[10.5px] font-extrabold tracking-[0.09em] whitespace-nowrap text-transparent bg-clip-text truncate"
          style={{ backgroundImage: 'linear-gradient(180deg, #fff1c9, #f0b44c 58%, #b9771d)' }}
        >
          NeoXclub
        </span>
      </button>

      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={() => {
            if (isAviatorMode) {
              if (aviatorEntitlement.lowBalance) {
                setAviatorAutoSignal(false);
                setAviatorSignalRevealed(false);
                onToast(
                  isBn
                    ? 'ব্যালেন্স ৳১০-এর নিচে! সিগন্যাল বন্ধ হয়েছে, আগে ডিপোজিট করুন।'
                    : 'Balance below ৳10! Signal auto-stopped. Please deposit.'
                );
                setMinimized(false);
                setPanelTab('signal');
                setPanelOpen(true);
                return;
              }
              if (!aviatorEntitlement.unlockedBy500) {
                onToast(
                  isBn
                    ? 'এভিয়েটর সিগন্যাল আনলক করতে সর্বনিম্ন ৳৫০০ ডিপোজিট করুন!'
                    : 'Minimum ৳500 deposit is required to unlock Aviator Signal!'
                );
                setMinimized(false);
                setPanelTab('signal');
                setPanelOpen(true);
                return;
              }
              if (aviatorEntitlement.blockedByWingoLock) {
                onToast(
                  isBn
                    ? '৳৫০০ ডিপোজিটে উইনগোতে সিগন্যাল নেওয়া হয়েছে! দুটি একসাথে নিতে ৳৭০০ ডিপোজিট করুন।'
                    : 'Locked to WinGo on ৳500 deposit! Deposit ৳700 for both.'
                );
                setMinimized(false);
                setPanelTab('signal');
                setPanelOpen(true);
                return;
              }
              if (!aviatorSignalRevealed) {
                tryRevealAviatorSignal(
                  aviatorSnap.forecast.roundId,
                  aviatorSnap.forecast.tier
                );
                return;
              }
              setMinimized(false);
              setPanelTab('signal');
              setPanelOpen(true);
              return;
            }
            handleUnlockSignal();
          }}
          className="min-h-[30px] px-2 rounded-[4px] text-[10px] font-bold text-white cursor-pointer inline-flex items-center justify-center gap-1 whitespace-nowrap border border-[#ffd985]/65 shadow-[0_4px_12px_rgba(184,11,22,0.4),inset_0_1px_0_rgba(255,232,178,0.32)] active:scale-95 touch-manipulation"
          style={{
            background: isAviatorMode
              ? 'linear-gradient(180deg, #b80539, #6e0322)'
              : 'linear-gradient(180deg, #b80b16, #7d050c)',
          }}
        >
          {isAviatorMode &&
          (!aviatorEntitlement.unlockedBy500 ||
            aviatorEntitlement.blockedByWingoLock ||
            aviatorEntitlement.lowBalance) ? (
            <Lock className="w-2.5 h-2.5 shrink-0" />
          ) : (
            <Sparkles className="w-2.5 h-2.5 shrink-0" />
          )}
          <span>
            {isAviatorMode
              ? aviatorEntitlement.lowBalance
                ? isBn
                  ? 'ব্যালেন্স কম'
                  : 'Low Bal'
                : !aviatorEntitlement.unlockedBy500
                ? isBn
                  ? 'লক (৳৫০০)'
                  : 'Lock (৳500)'
                : aviatorEntitlement.blockedByWingoLock
                ? isBn
                  ? 'লক (৳৭০০)'
                  : 'Lock (৳700)'
                : !aviatorSignalRevealed
                ? isBn
                  ? `সিগন্যাল (${aviatorEntitlement.remainingCredits})`
                  : `Signal (${aviatorEntitlement.remainingCredits})`
                : isBn
                ? `এভিয়েটর ${aviatorSnap.forecast.tier === 'skip' ? 'স্কিপ' : `${aviatorSnap.forecast.safeCashout.toFixed(2)}x`}`
                : `Aviator ${aviatorSnap.forecast.tier === 'skip' ? 'SKIP' : `${aviatorSnap.forecast.safeCashout.toFixed(2)}x`}`
              : wingoBlockedByAviatorLock
              ? isBn
                ? 'লক (৳৭০০)'
                : 'Lock (৳700)'
              : entitlement.remainingTotal > 0
              ? isBn
                ? `সিগন্যাল (${entitlement.remainingTotal})`
                : `Signal (${entitlement.remainingTotal})`
              : isBn
              ? 'সিগন্যাল'
              : 'Signal'}
          </span>
        </button>

        {isAviatorMode && (
          <button
            type="button"
            onClick={() => {
              if (
                aviatorEntitlement.lowBalance ||
                !aviatorEntitlement.unlockedBy500 ||
                aviatorEntitlement.blockedByWingoLock
              ) {
                setAviatorAutoSignal(false);
                onToast(
                  aviatorEntitlement.lowBalance
                    ? isBn
                      ? 'ব্যালেন্স ৳১০-এর নিচে থাকায় অটো সিগন্যাল বন্ধ হয়েছে!'
                      : 'Balance below ৳10 — Auto Signal disabled.'
                    : aviatorEntitlement.blockedByWingoLock
                    ? isBn
                      ? 'দুটি গেমে একসাথে সিগন্যাল নিতে ৳৭০০ ডিপোজিট করুন!'
                      : 'Deposit ৳700 to unlock both WinGo & Aviator!'
                    : isBn
                    ? 'অটো সিগন্যাল চালু করতে সর্বনিম্ন ৳৫০০ ডিপোজিট করুন!'
                    : 'Deposit ৳500 to unlock Auto Signal!'
                );
                setPanelTab('signal');
                setPanelOpen(true);
                return;
              }
              setAviatorAutoSignal((prev) => {
                const next = !prev;
                if (next) {
                  const ok = tryRevealAviatorSignal(
                    aviatorSnap.forecast.roundId,
                    aviatorSnap.forecast.tier
                  );
                  if (!ok) return false;
                }
                return next;
              });
            }}
            className={`min-h-[30px] px-2 rounded-[4px] text-[9.5px] font-bold cursor-pointer inline-flex items-center justify-center gap-1 whitespace-nowrap border active:scale-95 touch-manipulation transition-colors ${
              aviatorAutoSignal && aviatorEntitlement.canRevealNow
                ? 'bg-[#174A12] border-[#52E028] text-[#B7FFA3] shadow-[0_0_10px_rgba(82,224,40,0.35)]'
                : 'bg-[#1A0D0E] border-[#f0b44c]/35 text-white/80'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                aviatorAutoSignal && aviatorEntitlement.unlockedBy500
                  ? 'bg-[#52E028] animate-pulse'
                  : 'bg-white/40'
              }`}
            />
            <span>{isBn ? 'অটো' : 'AUTO'}</span>
          </button>
        )}

        {!hideOverlayChrome && (
          <button
            type="button"
            onClick={() => setMinimized((m) => !m)}
            className="min-h-[30px] px-2 rounded-[4px] text-[10px] font-semibold text-white cursor-pointer inline-flex items-center justify-center whitespace-nowrap border border-[#f0b44c]/38 shadow-[inset_0_1px_0_rgba(255,225,156,0.16)] active:scale-95"
            style={{
              background: 'linear-gradient(180deg, rgba(28,12,13,0.94), rgba(12,4,5,0.96))',
            }}
          >
            {minimized ? (isBn ? 'দেখান' : 'Show') : isBn ? 'লুকান' : 'Hide'}
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            if (!isAuthenticated) {
              setLocalBoxNotice('Register a New Account');
              setMinimized(false);
              setPanelTab('signal');
              setPanelOpen(true);
              onToast(
                isBn
                  ? 'সিগন্যাল নিয়মাবলি দেখে আগে রেজিস্ট্রেশন করুন।'
                  : 'Check signal rules & register a new account first.'
              );
              return;
            }
            setPanelTab('log');
            setPanelOpen(true);
          }}
          className="min-h-[30px] px-2 rounded-[4px] text-[10px] font-semibold text-[#ffe19c] cursor-pointer inline-flex items-center justify-center gap-1 whitespace-nowrap border border-[#f0b44c]/48 shadow-[inset_0_1px_0_rgba(255,225,156,0.16)] active:scale-95"
          style={{
            background: 'linear-gradient(180deg, rgba(42,16,14,0.96), rgba(16,6,6,0.98))',
          }}
        >
          <History className="w-2.5 h-2.5 shrink-0" />
          <span>{isBn ? 'হিস্টোরি' : 'History'}</span>
        </button>

        <button
          type="button"
          onClick={() => void handleReloadSync()}
          className="min-h-[30px] px-2 rounded-[4px] text-[10px] font-bold text-white cursor-pointer inline-flex items-center justify-center gap-1 whitespace-nowrap border border-[#ffd985]/65 shadow-[0_4px_12px_rgba(184,11,22,0.4),inset_0_1px_0_rgba(255,232,178,0.32)] active:scale-95"
          style={{ background: 'linear-gradient(180deg, #b80b16, #7d050c)' }}
        >
          <RefreshCw className={`w-2.5 h-2.5 shrink-0 ${syncing ? 'animate-spin' : ''}`} />
          <span>{isBn ? 'রিলোড' : 'Reload'}</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {!hideOverlayChrome && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 z-[55] opacity-0 ${
            flashActive ? 'dx-flash-run' : ''
          }`}
          style={{
            background:
              'radial-gradient(circle at 50% 34%, rgba(255,232,178,0.38), rgba(217,10,22,0.3) 36%, transparent 70%)',
          }}
        />
      )}

      {!hideOverlayChrome && (
        <div
          ref={orbRef}
          role="button"
          tabIndex={0}
          aria-label="Open NeoXclub DRAGON X signal box"
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              if (!isAuthenticated) {
                onGoRegister('Please Register a New Account First, Then Login.');
              } else {
                setMinimized(false);
              }
            }
          }}
          {...orbDrag}
          className={`absolute left-0 top-0 z-[48] w-[68px] h-[68px] touch-none cursor-grab active:cursor-grabbing select-none items-center justify-center ${
            minimized ? 'flex' : 'hidden'
          }`}
        >
          <span className="dx-orb-pulse absolute inset-0 rounded-full border-[1.8px] border-[#f0b44c]/80 shadow-[0_0_16px_rgba(255,34,42,0.55)] pointer-events-none" />
          <span className="dx-orb-pulse-delay absolute inset-0 rounded-full border-[1.8px] border-[#ff2a2e]/75 pointer-events-none" />
          <span className="dx-orb-orbit absolute -inset-[7px] rounded-full pointer-events-none">
            <span className="absolute left-1/2 top-0 w-[6px] h-[6px] -ml-[3px] -mt-[3px] rounded-full bg-[#ffe19c] shadow-[0_0_10px_#f0b44c,0_0_16px_#ff262e]" />
            <span className="absolute left-1/2 bottom-0 w-[5px] h-[5px] -ml-[2.5px] -mb-[2.5px] rounded-full bg-[#ff2d36] shadow-[0_0_10px_#ff262e]" />
          </span>
          <div className="dx-orb-shell relative w-[64px] h-[64px] rounded-full p-[2.5px] overflow-hidden bg-[#140506] flex items-center justify-center shadow-[0_12px_32px_rgba(0,0,0,0.85),0_0_24px_rgba(217,10,22,0.52),0_0_10px_rgba(240,180,76,0.45)]">
            <div className="relative w-[58px] h-[58px] rounded-full bg-[#070203] overflow-hidden flex items-center justify-center">
              <img
                src={CREST_IMG}
                alt="NeoXclub Dragon X"
                draggable={false}
                className="w-[106%] h-[106%] object-contain mix-blend-screen pointer-events-none"
              />
            </div>
            <svg
              viewBox="0 0 68 68"
              className="absolute -inset-[2px] w-[68px] h-[68px] -rotate-90 pointer-events-none"
              aria-hidden="true"
            >
              <circle
                cx="34"
                cy="34"
                r="31"
                fill="none"
                stroke={urgent ? '#ffe19c' : '#ff2d36'}
                strokeWidth="2"
                strokeLinecap="round"
                strokeDasharray={ORB_CIRC}
                strokeDashoffset={ORB_CIRC * (1 - pct)}
              />
            </svg>
          </div>
        </div>
      )}

      {!hideOverlayChrome && (
        <div
          ref={floatRef}
          {...boxDrag}
          className={`absolute left-0 top-0 z-[48] w-[228px] touch-none cursor-grab active:cursor-grabbing select-none ${
            minimized ? 'hidden' : 'block'
          }`}
        >
          <img
            ref={handLRef}
            src={HAND_IMG}
            alt=""
            draggable={false}
            aria-hidden="true"
            className="absolute left-1/2 -top-[5px] w-[35px] h-auto z-30 pointer-events-none origin-top drop-shadow-[0_6px_10px_rgba(0,0,0,0.92)]"
            style={{ transform: 'translate3d(calc(-50% - 50px), 0, 0)' }}
          />
          <img
            ref={handRRef}
            src={HAND_IMG}
            alt=""
            draggable={false}
            aria-hidden="true"
            className="absolute left-1/2 -top-[5px] w-[35px] h-auto z-30 pointer-events-none origin-top drop-shadow-[0_6px_10px_rgba(0,0,0,0.92)]"
            style={{ transform: 'translate3d(calc(-50% + 50px), 0, 0) scaleX(-1)' }}
          />
          <div
            ref={headRef}
            aria-hidden="true"
            className="absolute left-1/2 -top-[80px] w-[86px] z-30 pointer-events-none origin-bottom"
            style={{ transform: 'translate3d(-50%, 0, 0)' }}
          >
            <img
              src={HEAD_IMG}
              alt=""
              draggable={false}
              className="w-full h-auto block drop-shadow-[0_14px_22px_rgba(0,0,0,0.92)]"
            />
          </div>

          <div
            className={`dx-box-shell relative w-full h-[154px] rounded-[12px] p-[2.5px] overflow-hidden bg-[#0b0a12] shadow-[0_24px_62px_rgba(0,0,0,0.94),0_0_24px_rgba(240,180,76,0.28),0_0_32px_rgba(56,189,248,0.16)] ${
              urgent ? 'dx-urgent' : ''
            } ${impactActive ? 'dx-impact' : ''}`}
          >
            <div className="relative z-10 w-full h-full rounded-[9.5px] overflow-hidden bg-[#05060e] flex flex-col justify-between border border-[#f5cc78]/20">
              <div className="absolute inset-[5px] rounded-[6px] overflow-hidden border border-[#f0b44c]/38 bg-[#04060d] pointer-events-none">
                {isAviatorMode ? (
                  <AviatorMiniRadar
                    snap={aviatorSnap}
                    isBn={isBn}
                    showTarget={
                      aviatorSignalRevealed &&
                      aviatorEntitlement.unlockedBy500 &&
                      !aviatorEntitlement.blockedByWingoLock &&
                      !aviatorEntitlement.lowBalance
                    }
                    autoActive={aviatorAutoSignal && aviatorEntitlement.canRevealNow}
                    locked={
                      aviatorEntitlement.lowBalance ||
                      !aviatorEntitlement.unlockedBy500 ||
                      aviatorEntitlement.blockedByWingoLock ||
                      (!aviatorSignalRevealed && aviatorEntitlement.remainingCredits <= 0)
                    }
                    lockedHint={
                      aviatorEntitlement.lowBalance
                        ? isBn
                          ? 'ব্যালেন্স কম — সিগন্যাল বন্ধ'
                          : 'Low Balance — Stopped'
                        : !aviatorEntitlement.unlockedBy500
                        ? isBn
                          ? '৳৫০০ ডিপোজিটে আনলক'
                          : '৳500 Deposit to Unlock'
                        : aviatorEntitlement.blockedByWingoLock
                        ? isBn
                          ? '৳৭০০ ডিপোজিটে উভয় গেম আনলক'
                          : '৳700 for WinGo + Aviator'
                        : isBn
                        ? 'নতুন সিগন্যালে ৳৫০০ ডিপোজিট'
                        : 'Deposit ৳500 for Signal'
                    }
                  />
                ) : (
                  <>
                    <video
                      ref={videoRef}
                      poster={POSTER_IMG}
                      src={BG_VIDEO}
                      autoPlay
                      loop
                      muted
                      playsInline
                      preload="auto"
                      disablePictureInPicture
                      className="w-full h-full object-cover object-center brightness-105 contrast-110 saturate-115"
                    />
                    <div
                      className="absolute inset-0"
                      style={{
                        background:
                          'radial-gradient(ellipse 80% 76% at 50% 42%, rgba(4,6,14,0) 0%, rgba(4,6,14,0.18) 68%, rgba(3,4,10,0.78) 100%), linear-gradient(180deg, rgba(4,6,14,0.52) 0%, rgba(4,6,14,0) 28%, rgba(4,6,14,0.14) 70%, rgba(4,5,10,0.78) 100%)',
                      }}
                    />
                    <div className="dx-scan-line absolute inset-0" />
                  </>
                )}
              </div>

              {urgent && (
                <div className="dx-urgent-edge absolute inset-0 pointer-events-none border-2 border-[#f0b44c]/75 shadow-[inset_0_0_24px_rgba(255,34,42,0.52)]" />
              )}

              {[
                'left-0 top-0',
                'right-0 top-0 -scale-x-100',
                'left-0 bottom-0 -scale-y-100',
                'right-0 bottom-0 -scale-x-100 -scale-y-100',
              ].map((pos, idx) => (
                <svg
                  key={idx}
                  viewBox="0 0 48 48"
                  fill="none"
                  aria-hidden="true"
                  className={`absolute z-20 pointer-events-none w-[30px] h-[30px] ${pos}`}
                >
                  <path
                    d="M1 38V6L6 1H38L32 5H8L5 8V32L1 38Z"
                    fill="#0f0b0e"
                    fillOpacity=".92"
                    stroke="#f0b44c"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M8.5 28V10.5L10.5 8.5H28"
                    stroke="#f5cc78"
                    strokeOpacity=".68"
                    strokeWidth=".95"
                  />
                  <polygon points="4.8,4.8 11.4,6.4 8.8,8.8 6.4,11.4" fill="#ffe8a8" />
                  <circle cx="16.5" cy="3.2" r="1" fill="#ffe19c" />
                  <circle cx="3.2" cy="16.5" r="1" fill="#ffe19c" />
                </svg>
              ))}

              <div className="relative z-20 flex items-start justify-between px-[9px] pt-[9px] gap-1 pointer-events-none">
                <div className="flex items-center gap-[4px] rounded-[5px] px-[6px] py-[2.5px] bg-[#08070d]/92 border border-[#f5cc78]/50">
                  <div className="w-[14px] h-[14px] rounded-[3px] overflow-hidden bg-[#070203] border border-[#f0b44c]/55 grid place-items-center shrink-0">
                    <img
                      src={CREST_IMG}
                      alt=""
                      className="w-[118%] h-[118%] object-contain mix-blend-screen scale-110"
                    />
                  </div>
                  <div className="flex items-baseline gap-[2px] tabular-nums">
                    {isAviatorMode ? (
                      <>
                        <span className="inline-block w-[6px] h-[6px] rounded-full bg-[#35C419] mr-0.5 animate-pulse" />
                        <span className="text-[10.5px] font-black text-[#FFE19C] leading-none">
                          {aviatorSnap.forecast.roundId}
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="text-[10px] font-bold text-[#f0b44c]/90">#</span>
                        <span className="text-[11px] font-black text-white leading-none">
                          {periodShort}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="relative w-[28px] h-[28px] grid place-items-center shrink-0">
                  <svg viewBox="0 0 28 28" className="w-[28px] h-[28px] -rotate-90">
                    <circle
                      cx="14"
                      cy="14"
                      r="11.5"
                      fill="rgba(5,6,12,0.84)"
                      stroke="rgba(240,180,76,0.28)"
                      strokeWidth="2.1"
                    />
                    <circle
                      cx="14"
                      cy="14"
                      r="11.5"
                      fill="none"
                      stroke={
                        isAviatorMode
                          ? aviatorSnap.phase === 'flying'
                            ? '#35C419'
                            : aviatorSnap.phase === 'crashed'
                            ? '#E50539'
                            : '#f0b44c'
                          : urgent
                          ? '#ffe19c'
                          : '#38bdf8'
                      }
                      strokeWidth="2.1"
                      strokeLinecap="round"
                      strokeDasharray={CIRC}
                      strokeDashoffset={
                        isAviatorMode
                          ? CIRC * (1 - (aviatorSnap.phase === 'waiting' ? 1 - aviatorSnap.waitProgress : 1))
                          : CIRC * (1 - pct)
                      }
                    />
                  </svg>
                  <span
                    className={`absolute inset-0 grid place-items-center font-extrabold tabular-nums leading-none ${
                      isAviatorMode
                        ? 'text-[7px] text-[#ffe19c]'
                        : secondsLeft >= 60
                        ? 'text-[7.5px]'
                        : 'text-[9.5px]'
                    } ${!isAviatorMode && (urgent ? 'text-[#ffe39f]' : 'text-white')}`}
                  >
                    {isAviatorMode
                      ? aviatorSnap.phase === 'flying'
                        ? 'FLY'
                        : aviatorSnap.phase === 'crashed'
                        ? 'END'
                        : 'WAIT'
                      : timerText}
                  </span>
                </div>
              </div>

              {isAviatorMode ? null : activeSignal ? (
                <div className="absolute inset-0 top-[14%] z-20 flex items-center justify-center pointer-events-none">
                  <div key={digitPopKey} className="dx-digit-pop relative grid place-items-center">
                    <span
                      aria-hidden="true"
                      className="dx-aura absolute left-1/2 top-[52%] w-[134px] h-[134px] rounded-full mix-blend-screen"
                      style={{
                        background:
                          'radial-gradient(circle, rgba(255,178,42,0.46), rgba(255,32,18,0.34) 38%, transparent 72%)',
                      }}
                    />
                    <canvas
                      ref={fireCanvasRef}
                      width={200}
                      height={200}
                      className="relative z-10 w-[86px] h-[86px] block pointer-events-none"
                    />
                  </div>
                </div>
              ) : !isAuthenticated ? (
                <div className="absolute inset-x-[14px] top-[58%] -translate-y-1/2 z-20 flex items-center justify-center pointer-events-none">
                  <div className="px-3 py-1.5 rounded-[6px] bg-black/78 border border-[#f5cc78]/50 text-center">
                    <p className="text-[10.5px] font-bold tracking-[0.03em] leading-[1.3] text-[#ffe19c]">
                      Register a New Account
                    </p>
                  </div>
                </div>
              ) : balance <= 0 || entitlement.remainingTotal <= 0 ? (
                <div className="absolute inset-x-[14px] top-[58%] -translate-y-1/2 z-20 flex items-center justify-center pointer-events-none">
                  <div className="px-3 py-1.5 rounded-[6px] bg-black/78 border border-[#f5cc78]/50 text-center">
                    <p className="text-[10.5px] font-bold tracking-[0.03em] leading-[1.3] text-[#ffe19c]">
                      {localBoxNotice && localBoxNotice !== 'Deposit Required' && balance > 0
                        ? localBoxNotice
                        : 'Deposit Required'}
                    </p>
                  </div>
                </div>
              ) : null}

              <div className="relative z-20 h-[6px] pointer-events-none" />
              <div className="relative z-20 h-[3px] w-full bg-black/60 overflow-hidden">
                <div
                  className="h-full w-full origin-left transition-transform duration-700 linear"
                  style={{
                    transform: `scaleX(${pct})`,
                    background: 'linear-gradient(90deg, #7a040c, #ff212a, #ffe5a3)',
                    boxShadow: '0 0 12px rgba(240,180,76,0.7)',
                  }}
                />
              </div>
            </div>
          </div>

          <canvas
            ref={fxCanvasRef}
            aria-hidden="true"
            className="absolute pointer-events-none z-40"
          />
        </div>
      )}

      {dockElement ? createPortal(dockBar, dockElement) : dockBar}

      {panelOpen && (
        <div
          className="absolute inset-0 z-[52] bg-black/72 flex items-end justify-center"
          onClick={() => setPanelOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-sheet-up w-full max-h-[82%] rounded-t-[18px] border-t-2 border-[#f0b44c]/65 bg-[#090305] text-[#f7f4f4] flex flex-col overflow-hidden shadow-[0_-16px_48px_rgba(0,0,0,0.85)]"
          >
            <div className="shrink-0 px-4 py-3 border-b border-[#f0b44c]/25 bg-gradient-to-r from-[#180508] via-[#0d0406] to-[#180508] flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-md overflow-hidden border border-[#f0b44c]/60 bg-black shrink-0 shadow-[0_0_12px_rgba(240,180,76,0.28)]">
                  <img
                    src={CREST_IMG}
                    alt=""
                    className="w-full h-full object-contain mix-blend-screen"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="dx-font-dragon text-[13px] font-extrabold tracking-[0.12em] text-[#ffe19c]">
                      NeoXclub
                    </span>
                    <span
                      className={`px-1.5 py-[1px] rounded border text-[9px] font-bold ${
                        isAviatorMode
                          ? 'border-[#35C419]/60 bg-[#0d3312] text-[#86EFAC]'
                          : sourceBadge.cls
                      }`}
                    >
                      {isAviatorMode ? 'AVIATOR LIVE' : `${sourceBadge.label} · ${activeModeShort}`}
                    </span>
                  </div>
                  <p className="text-[10.5px] text-white/65 tabular-nums truncate">
                    {isAviatorMode
                      ? `Aviator Market · #${aviatorSnap.forecast.roundId} · ${
                          aviatorSnap.phase === 'flying'
                            ? `${aviatorSnap.multiplier.toFixed(2)}x`
                            : aviatorSnap.phase.toUpperCase()
                        }`
                      : `${WINGO_MODE_META[activeMarketMode].label} · #${apiState.currentPeriod} · ${timerText}`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  aria-label="Refresh API"
                  onClick={() => void handleReloadSync()}
                  className="w-8 h-8 rounded-md bg-[#1d0a0d] border border-[#f0b44c]/35 grid place-items-center text-[#ffe19c] cursor-pointer active:scale-95"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  aria-label="Close panel"
                  onClick={() => setPanelOpen(false)}
                  className="w-8 h-8 rounded-md bg-[#1d0a0d] border border-[#f0b44c]/35 grid place-items-center text-white/90 cursor-pointer active:scale-95"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="shrink-0 grid grid-cols-3 border-b border-white/10 bg-[#0f0507]">
              {(
                [
                  { id: 'signal', icon: Activity, label: isBn ? 'সিগন্যাল' : 'Signal' },
                  { id: 'history', icon: History, label: isBn ? 'আসল হিস্টোরি' : 'Live History' },
                  { id: 'log', icon: ShieldCheck, label: isBn ? 'আমার লগ' : 'My Log' },
                ] as const
              ).map((t) => {
                const Icon = t.icon;
                const active = panelTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setPanelTab(t.id)}
                    className={`py-2.5 text-[11.5px] font-bold flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                      active
                        ? 'border-[#f0b44c] text-[#ffe19c] bg-[#1e080c]'
                        : 'border-transparent text-white/60 hover:text-white/90'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-3">
              {panelTab === 'signal' && isAviatorMode && (
                <div className="space-y-3">
                  {aviatorEntitlement.lowBalance ? (
                    <div className="rounded-xl border border-[#F59E0B]/65 bg-gradient-to-b from-[#2A1B06] via-[#120B04] to-[#0A0603] p-4 text-center space-y-2.5">
                      <div className="mx-auto w-11 h-11 rounded-full bg-[#3A2408] border border-[#FBBF24]/60 grid place-items-center text-[#FCD34D]">
                        <Wallet className="w-5 h-5" />
                      </div>
                      <div className="text-[14px] font-extrabold text-[#FFE19C]">
                        {isBn
                          ? 'ব্যালেন্স কম থাকায় সিগন্যাল বন্ধ'
                          : 'Signal Auto-Stopped (Low Balance)'}
                      </div>
                      <p className="text-[11.5px] text-white/75 leading-relaxed">
                        {isBn
                          ? 'ব্যালেন্স ন্যূনতম বেটের (৳১০) নিচে থাকায় অ্যাভিয়েটর সিগন্যাল অটোমেটিক বন্ধ হয়ে গেছে। আবার চালু করতে ডিপোজিট করুন।'
                          : 'Aviator signal stops automatically when your balance is below ৳10. Deposit to resume signals.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setPanelOpen(false);
                          onGoDeposit('500');
                        }}
                        className="w-full py-2.5 rounded-full bg-gradient-to-r from-[#28A909] to-[#1D7D07] border border-[#52E028]/70 text-white font-bold text-[13px] inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                      >
                        <Wallet className="w-4 h-4" />
                        <span>{isBn ? 'এখনই ডিপোজিট করুন' : 'Deposit Now'}</span>
                      </button>
                    </div>
                  ) : aviatorEntitlement.blockedByWingoLock ? (
                    <div className="rounded-xl border border-[#F0B44C]/65 bg-gradient-to-b from-[#2A1A06] via-[#140B04] to-[#0A0503] p-4 text-center space-y-2.5">
                      <div className="mx-auto w-11 h-11 rounded-full bg-[#3A2409] border border-[#F0B44C]/60 grid place-items-center text-[#FFE19C]">
                        <Lock className="w-5 h-5" />
                      </div>
                      <div className="text-[14px] font-extrabold text-[#FFE19C]">
                        {isBn
                          ? 'উইনগোতে সিগন্যাল লক করা আছে'
                          : 'Locked to WinGo (৳500 Tier)'}
                      </div>
                      <p className="text-[11.5px] text-white/75 leading-relaxed">
                        {isBn
                          ? '৳৫০০ ডিপোজিট করে আপনি আগে উইনগোতে সিগন্যাল নিয়েছেন। অ্যাভিয়েটর ও উইনগো দুইটিতে একসাথে সিগন্যাল নিতে কমপক্ষে ৳৭০০ ডিপোজিট করুন।'
                          : 'On a ৳500 deposit, signals lock to your first chosen game (WinGo). Deposit at least ৳700 total to unlock BOTH games together.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setPanelOpen(false);
                          onGoDeposit('700');
                        }}
                        className="w-full py-2.5 rounded-full bg-gradient-to-r from-[#28A909] to-[#1D7D07] border border-[#52E028]/70 text-white font-bold text-[13px] inline-flex items-center justify-center gap-1.5 shadow-[0_6px_18px_rgba(40,169,9,0.4)] cursor-pointer active:scale-95"
                      >
                        <Wallet className="w-4 h-4" />
                        <span>
                          {isBn ? '৳৭০০ ডিপোজিট করে উভয় আনলক' : 'Deposit ৳700 for Both Games'}
                        </span>
                      </button>
                    </div>
                  ) : !aviatorEntitlement.unlockedBy500 ? (
                    <div className="rounded-xl border border-[#E50539]/65 bg-gradient-to-b from-[#2A0612] via-[#120408] to-[#0A0306] p-4 text-center space-y-2.5">
                      <div className="mx-auto w-11 h-11 rounded-full bg-[#3A0918] border border-[#FF2E5B]/60 grid place-items-center text-[#FF547D]">
                        <Lock className="w-5 h-5" />
                      </div>
                      <div className="text-[14px] font-extrabold text-[#FFE19C]">
                        {isBn
                          ? 'এভিয়েটর সিগন্যাল লক করা আছে'
                          : 'Aviator Signal Locked'}
                      </div>
                      <p className="text-[11.5px] text-white/75 leading-relaxed">
                        {isBn
                          ? '৫০০ টাকার নিচে ডিপোজিট করলে অ্যাভিয়েটর সিগন্যাল পাওয়া যাবে না। অ্যাভিয়েটর আনলক করতে ৳৫০০, আর উইনগো+অ্যাভিয়েটর দুইটি একসাথে নিতে ৳৭০০ ডিপোজিট করুন।'
                          : 'Aviator signal is locked below ৳500. Deposit ৳500 for Aviator only, or ৳700 to unlock WinGo + Aviator together.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setPanelOpen(false);
                          onGoDeposit('500');
                        }}
                        className="w-full py-2.5 rounded-full bg-gradient-to-r from-[#28A909] to-[#1D7D07] border border-[#52E028]/70 text-white font-bold text-[13px] inline-flex items-center justify-center gap-1.5 shadow-[0_6px_18px_rgba(40,169,9,0.4)] cursor-pointer active:scale-95"
                      >
                        <Wallet className="w-4 h-4" />
                        <span>
                          {isBn ? '৳৫০০ ডিপোজিট করে আনলক করুন' : 'Deposit ৳500 to Unlock'}
                        </span>
                      </button>
                    </div>
                  ) : (
                  <>
                  {/* Credits summary pill */}
                  <div className="rounded-xl border border-[#34D399]/35 bg-[#062119]/60 px-3.5 py-2 flex items-center justify-between gap-2 text-[11.5px]">
                    <span className="text-[#86EFAC] font-semibold">
                      {isBn ? 'এভিয়েটর উইন সিগন্যাল বাকি' : 'Aviator Win Signals Left'}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#103824] border border-[#34D399]/50 text-white font-black tabular-nums">
                      {aviatorEntitlement.remainingCredits} / {aviatorEntitlement.totalCredits}
                    </span>
                  </div>

                  {/* Auto-Active Toggle Card */}
                  <div className="rounded-xl border border-[#f0b44c]/35 bg-[#16070a] px-3.5 py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[12px] font-bold text-[#FFE19C]">
                        {isBn ? 'অটো অ্যাক্টিভ সিগন্যাল মোড' : 'Auto-Active Signal Mode'}
                      </div>
                      <div className="text-[10.5px] text-white/60">
                        {aviatorAutoSignal
                          ? isBn
                            ? 'ক্র্যাশ হলে অটোমেটিক পরের সিগন্যাল আসবে'
                            : 'Auto-reveals next signal after every crash'
                          : isBn
                          ? 'ম্যানুয়াল: প্রতি রাউন্ডে ক্লিক করে দেখুন'
                          : 'Manual: tap Signal button each round'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAviatorAutoSignal((prev) => {
                          const next = !prev;
                          if (next) {
                            const ok = tryRevealAviatorSignal(
                              aviatorSnap.forecast.roundId,
                              aviatorSnap.forecast.tier
                            );
                            if (!ok) return false;
                          }
                          return next;
                        });
                      }}
                      className={`relative w-[44px] h-[24px] rounded-full border transition-colors cursor-pointer shrink-0 ${
                        aviatorAutoSignal
                          ? 'bg-[#28A909] border-[#52E028]'
                          : 'bg-[#1D1E22] border-[#45474D]'
                      }`}
                    >
                      <span
                        className={`absolute top-[2px] w-[18px] h-[18px] rounded-full bg-white transition-transform ${
                          aviatorAutoSignal ? 'left-[22px]' : 'left-[2px]'
                        }`}
                      />
                    </button>
                  </div>

                  <div className="rounded-xl border border-[#E50539]/55 bg-gradient-to-b from-[#2A0612] via-[#120408] to-[#0A0306] p-4 text-center shadow-[0_0_24px_rgba(229,5,57,0.2)]">
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-[#3A0918] border border-[#FF2E5B]/60 px-3 py-0.5 text-[10px] font-bold tracking-[0.14em] text-[#FF85A1] uppercase">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#35C419] animate-pulse" />
                      {aviatorAutoSignal
                        ? isBn
                          ? 'অটো-ডিটেক্ট চালু আছে'
                          : 'Auto-Detect Active'
                        : isBn
                        ? 'ম্যানুয়াল সিগন্যাল মোড'
                        : 'Manual Signal Mode'}
                    </div>
                    <div className="mt-2 text-[11px] text-white/65 tabular-nums">
                      {isBn ? 'পরবর্তী / চলমান রাউন্ড:' : 'Target Round:'}{' '}
                      <span className="text-[#FFE19C] font-bold">#{aviatorSnap.forecast.roundId}</span>
                    </div>
                    {!aviatorSignalRevealed ? (
                      <div className="py-4 space-y-2.5">
                        {aviatorEntitlement.remainingCredits > 0 ? (
                          <button
                            type="button"
                            onClick={() =>
                              tryRevealAviatorSignal(
                                aviatorSnap.forecast.roundId,
                                aviatorSnap.forecast.tier
                              )
                            }
                            className="px-5 py-2.5 rounded-full bg-gradient-to-r from-[#E50539] to-[#B80539] border border-[#FF85A1]/60 text-white font-bold text-[13px] shadow-[0_6px_18px_rgba(229,5,57,0.45)] cursor-pointer active:scale-95"
                          >
                            {isBn ? 'এই রাউন্ডের সিগন্যাল দেখুন' : 'Reveal Round Signal'}
                          </button>
                        ) : (
                          <>
                            <p className="text-[11.5px] text-white/75">
                              {isBn
                                ? 'আপনার সিগন্যাল লিমিট শেষ! আরেকটি এভিয়েটর উইন সিগন্যাল পেতে ৳৫০০ ডিপোজিট করুন।'
                                : 'No Aviator signals remaining. Deposit ৳500 to unlock another win signal.'}
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                setPanelOpen(false);
                                onGoDeposit();
                              }}
                              className="px-5 py-2 rounded-full bg-[#28A909] border border-[#52E028]/70 text-white font-bold text-[12.5px] cursor-pointer active:scale-95"
                            >
                              {isBn ? '৳৫০০ ডিপোজিট করুন' : 'Deposit ৳500'}
                            </button>
                          </>
                        )}
                      </div>
                    ) : (
                    <>
                    <div
                      className="mt-1 font-black tabular-nums leading-none"
                      style={{
                        fontSize: '42px',
                        color:
                          aviatorSnap.forecast.tier === 'skip'
                            ? '#E50539'
                            : aviatorSnap.forecast.tier === 'pink'
                            ? '#E63DD3'
                            : aviatorSnap.forecast.tier === 'purple'
                            ? '#A86DFF'
                            : '#34B4FF',
                      }}
                    >
                      {aviatorSnap.forecast.tier === 'skip'
                        ? isBn
                          ? 'স্কিপ (1.00x)'
                          : 'SKIP (1.00x)'
                        : `${aviatorSnap.forecast.targetCrash.toFixed(2)}x`}
                    </div>
                    <div className="mt-2.5 grid grid-cols-3 gap-2">
                      <div className="rounded-lg bg-black/50 border border-white/10 p-2">
                        <div className="text-[9.5px] text-white/55">
                          {isBn ? 'সেফ ক্যাশ আউট' : 'Safe Exit'}
                        </div>
                        <div className="text-[14px] font-black text-[#35C419] tabular-nums">
                          {aviatorSnap.forecast.tier === 'skip'
                            ? '—'
                            : `${aviatorSnap.forecast.safeCashout.toFixed(2)}x`}
                        </div>
                      </div>
                      <div className="rounded-lg bg-black/50 border border-white/10 p-2">
                        <div className="text-[9.5px] text-white/55">
                          {isBn ? 'নিশ্চয়তা' : 'Confidence'}
                        </div>
                        <div className="text-[14px] font-black text-[#FFE19C] tabular-nums">
                          {aviatorSnap.forecast.confidence}%
                        </div>
                      </div>
                      <div className="rounded-lg bg-black/50 border border-white/10 p-2">
                        <div className="text-[9.5px] text-white/55">
                          {isBn ? 'প্যাটার্ন' : 'Regime'}
                        </div>
                        <div className="text-[10.5px] font-bold text-[#93C5FD] truncate mt-0.5">
                          {aviatorSnap.forecast.regime}
                        </div>
                      </div>
                    </div>
                    </>
                    )}
                  </div>

                  <div className="rounded-xl border border-white/10 bg-[#14070a] p-3">
                    <div className="text-[10.5px] font-bold text-[#FFE19C] uppercase tracking-wider mb-2">
                      {isBn ? 'সর্বশেষ ১০টি এভিয়েটর ফলাফল' : 'Last 10 Aviator Rounds'}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {aviatorSnap.history.slice(0, 10).map((val, idx) => (
                        <span
                          key={`sig-av-${val}-${idx}`}
                          className="px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums bg-black/55 border border-white/10"
                          style={{
                            color: val >= 10 ? '#E63DD3' : val >= 2 ? '#A86DFF' : '#34B4FF',
                          }}
                        >
                          {val.toFixed(2)}x
                        </span>
                      ))}
                    </div>
                  </div>
                  </>
                  )}
                </div>
              )}

              {panelTab === 'signal' && !isAviatorMode && (
                <>
                  <div className="rounded-lg border border-[#34D399]/35 bg-[#062119]/60 p-3 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[10px] font-bold tracking-wider text-[#34D399] uppercase">
                        {isBn ? 'সর্বশেষ মার্কেট ফলাফল' : 'Latest Market Result'}
                      </div>
                      <div className="mt-0.5 text-[12px] text-white/90 font-semibold tabular-nums">
                        {apiState.latestRound
                          ? `#${apiState.latestRound.period}`
                          : isBn
                          ? 'সিঙ্ক হচ্ছে...'
                          : 'Syncing...'}
                      </div>
                    </div>
                    {apiState.latestRound ? (
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-9 h-9 rounded-full text-[16px] font-black grid place-items-center shadow ${getBallBgClass(
                            apiState.latestRound.color
                          )}`}
                        >
                          {apiState.latestRound.digit}
                        </span>
                        <span
                          className={`px-2 py-1 rounded text-[11px] font-extrabold ${
                            apiState.latestRound.size === 'BIG'
                              ? 'bg-[#FFA63F]/20 text-[#FCD34D] border border-[#FFA63F]/40'
                              : 'bg-[#6EA7F4]/20 text-[#93C5FD] border border-[#6EA7F4]/40'
                          }`}
                        >
                          {apiState.latestRound.size}
                        </span>
                      </div>
                    ) : (
                      <span className="text-[11px] text-white/50">--</span>
                    )}
                  </div>

                  {!isAuthenticated ? (
                    <div className="rounded-xl border border-[#f0b44c]/45 bg-[#18070a] p-4 space-y-3">
                      <div className="text-center space-y-1">
                        <Lock className="w-6 h-6 mx-auto text-[#f0b44c]" />
                        <p className="text-[13.5px] font-extrabold text-[#ffe19c]">
                          {isBn
                            ? 'ডিপোজিট অনুযায়ী সিগন্যাল নিয়মাবলি'
                            : 'Signal Rules & Deposit Notice'}
                        </p>
                        <p className="text-[11px] text-white/70">
                          {isBn
                            ? 'সিগন্যাল চালু করতে আগে নতুন অ্যাকাউন্ট রেজিস্ট্রেশন করুন।'
                            : 'Register a new account first to activate live signals.'}
                        </p>
                      </div>
                      <ul className="space-y-1.5 text-left text-[11px] text-white/85 leading-relaxed rounded-lg bg-black/45 border border-white/10 p-3">
                        <li>
                          •{' '}
                          <span className="font-bold text-[#7DD3FC]">৳১০০–৳৪৯৯:</span>{' '}
                          {isBn
                            ? 'প্রতি ৳১০০-এ ১টি WinGo Big/Small উইনিং (অ্যাভিয়েটর লক)।'
                            : '1 WinGo Big/Small win per ৳100 (Aviator locked).'}
                        </li>
                        <li>
                          •{' '}
                          <span className="font-bold text-[#FFE19C]">৳৫০০:</span>{' '}
                          {isBn
                            ? 'প্রতি ৳৫০০-এ ১টি WinGo নাম্বার অথবা ১টি Aviator সিগন্যাল (যেকোনো ১টি গেম)।'
                            : '1 WinGo Number OR 1 Aviator signal per ৳500 (first game chosen only).'}
                        </li>
                        <li>
                          •{' '}
                          <span className="font-bold text-[#86EFAC]">৳৭০০+:</span>{' '}
                          {isBn
                            ? 'WinGo ও Aviator উভয় গেমে একসাথে সিগন্যাল আনলক!'
                            : 'Both WinGo & Aviator signals unlocked together!'}
                        </li>
                        <li>
                          •{' '}
                          <span className="font-bold text-[#FCA5A5]">
                            {isBn ? 'ব্যালেন্স শর্ত:' : 'Balance Rule:'}
                          </span>{' '}
                          {isBn
                            ? 'ব্যালেন্স ন্যূনতম বেটের নিচে নেমে গেলে সিগন্যাল অটোমেটিক বন্ধ হয়ে যাবে।'
                            : 'Signals auto-stop whenever balance drops below minimum bet.'}
                        </li>
                      </ul>
                      <button
                        type="button"
                        onClick={() => {
                          setPanelOpen(false);
                          setLocalBoxNotice('আগে রেজিস্ট্রেশন করুন, তারপর লগইন করুন।');
                          setMinimized(false);
                          onGoRegister('আগে রেজিস্ট্রেশন করুন, তারপর লগইন করুন।');
                        }}
                        className="w-full h-10 rounded-lg bg-gradient-to-b from-[#d9121e] to-[#8a060e] border border-[#ffd985]/70 text-white text-[13px] font-bold cursor-pointer active:scale-[0.98]"
                      >
                        {isBn ? 'এখন রেজিস্টার করুন' : 'Go to Registration'}
                      </button>
                    </div>
                  ) : wingoBlockedByAviatorLock ? (
                    <div className="rounded-xl border border-[#f0b44c]/60 bg-[#180a04] p-4 text-center space-y-2.5">
                      <Lock className="w-7 h-7 mx-auto text-[#f0b44c]" />
                      <p className="text-[13.5px] font-extrabold text-[#ffe19c]">
                        {isBn
                          ? 'অ্যাভিয়েটরে সিগন্যাল লক করা আছে'
                          : 'Locked to Aviator (৳500 Tier)'}
                      </p>
                      <p className="text-[11.5px] text-white/75 leading-relaxed">
                        {isBn
                          ? '৳৫০০ ডিপোজিট করে আপনি আগে অ্যাভিয়েটরে সিগন্যাল নিয়েছেন। উইনগো ও অ্যাভিয়েটর দুইটিতে একসাথে সিগন্যাল নিতে কমপক্ষে ৳৭০০ ডিপোজিট করুন।'
                          : 'On a ৳500 deposit, signals lock to your first game (Aviator). Deposit at least ৳700 total to unlock both games.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setPanelOpen(false);
                          onGoDeposit('700');
                        }}
                        className="w-full h-10 rounded-lg bg-gradient-to-r from-[#28A909] to-[#1D7D07] border border-[#52E028]/70 text-white text-[13px] font-bold cursor-pointer active:scale-[0.98]"
                      >
                        {isBn ? '৳৭০০ ডিপোজিট করে উভয় আনলক' : 'Deposit ৳700 for Both Games'}
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-3 gap-2">
                        <div className="rounded-lg border border-white/10 bg-[#14070a] p-2.5 text-center">
                          <div className="text-[9.5px] text-white/60 uppercase">
                            {isBn ? 'নাম্বার ক্রেডিট' : 'Number Mode'}
                          </div>
                          <div className="mt-0.5 text-[18px] font-black text-[#ffe19c] tabular-nums">
                            {entitlement.remainingNumberSignals}
                          </div>
                        </div>
                        <div className="rounded-lg border border-white/10 bg-[#14070a] p-2.5 text-center">
                          <div className="text-[9.5px] text-white/60 uppercase">
                            {isBn ? 'BIG/SMALL' : 'Big/Small'}
                          </div>
                          <div className="mt-0.5 text-[18px] font-black text-[#7dd3fc] tabular-nums">
                            {entitlement.remainingBigSmallSignals}
                          </div>
                        </div>
                        <div className="rounded-lg border border-white/10 bg-[#14070a] p-2.5 text-center">
                          <div className="text-[9.5px] text-white/60 uppercase">
                            {isBn ? 'আজকের লিমিট' : 'Daily Limit'}
                          </div>
                          <div className="mt-0.5 text-[16px] font-black text-white tabular-nums">
                            {entitlement.todayUsedSignals}/{entitlement.dailyLimit}
                          </div>
                        </div>
                      </div>

                      <div className="rounded-lg border border-white/10 bg-[#120609] p-3 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-[#7dd3fc] truncate">
                              {showNumberMode
                                ? isBn
                                  ? 'ডিরেকশন + কালার + নাম্বার'
                                  : 'Direction + Color + Number'
                                : isBn
                                ? 'BIG / SMALL বিশ্লেষণ'
                                : 'BIG / SMALL Analysis'}
                            </span>
                            <span className="px-1.5 py-[1px] rounded bg-[#f0b44c]/15 border border-[#f0b44c]/35 text-[9.5px] font-bold text-[#ffe19c] shrink-0">
                              {isBn
                                ? combinedAnalysis.regimeLabelBn || 'মার্কেট ট্রেন্ড'
                                : combinedAnalysis.regimeLabelEn || 'Trend'}
                              {combinedAnalysis.consensusTotal
                                ? ` · ${combinedAnalysis.consensusAgreed}/${combinedAnalysis.consensusTotal}`
                                : ''}
                            </span>
                          </div>

                          <div className="flex items-center justify-between text-[9.5px] text-white/55">
                            <span>
                              {isBn
                                ? `${combinedAnalysis.sampleSize}টি লাইভ রাউন্ড বিশ্লেষিত`
                                : `${combinedAnalysis.sampleSize} live rounds analyzed`}
                            </span>
                            <span>
                              {isBn ? 'ঐকমত্য' : 'Consensus'}:{' '}
                              {combinedAnalysis.bigSmall.agreementPct ?? 55}%
                            </span>
                          </div>

                          <div
                            className={`grid gap-1.5 text-center text-[10.5px] ${
                              showNumberMode ? 'grid-cols-3' : 'grid-cols-2'
                            }`}
                          >
                            <div className="rounded bg-white/5 px-1.5 py-1.5 border border-white/10">
                              <div className="text-[9px] text-white/55">
                                {isBn ? '১. ডিরেকশন' : '1. Direction'}
                              </div>
                              <div className="font-bold text-[#FCD34D]">
                                {combinedAnalysis.direction} ({combinedAnalysis.directionConfidencePct}
                                %)
                              </div>
                            </div>
                            <div className="rounded bg-white/5 px-1.5 py-1.5 border border-white/10">
                              <div className="text-[9px] text-white/55">
                                {isBn ? '২. কালার' : '2. Color'}
                              </div>
                              <div
                                className={`font-bold ${
                                  combinedAnalysis.color === 'GREEN'
                                    ? 'text-[#34D399]'
                                    : 'text-[#F87171]'
                                }`}
                              >
                                {combinedAnalysis.color} ({combinedAnalysis.colorConfidencePct}%)
                              </div>
                            </div>
                            {showNumberMode && (
                              <div className="rounded bg-white/5 px-1.5 py-1.5 border border-white/10">
                                <div className="text-[9px] text-white/55">
                                  {isBn ? '৩. নাম্বার' : '3. Number'}
                                </div>
                                <div className="font-bold text-[#ffe19c]">
                                  {combinedAnalysis.digit} ({combinedAnalysis.confidencePct}%)
                                </div>
                              </div>
                            )}
                          </div>

                          <p className="text-[10.5px] text-white/70 leading-relaxed">
                            {showNumberMode
                              ? isBn
                                ? combinedAnalysis.summaryBn
                                : combinedAnalysis.summaryEn
                              : isBn
                              ? `ডিরেকশন: ${combinedAnalysis.direction} (${combinedAnalysis.directionConfidencePct}%) · কালার: ${combinedAnalysis.color} (${combinedAnalysis.colorConfidencePct}%)। এটি শুধুমাত্র পরিসংখ্যানগত অনুমান, নিশ্চিত নয়।`
                              : `Direction: ${combinedAnalysis.direction} (${combinedAnalysis.directionConfidencePct}%) · Color: ${combinedAnalysis.color} (${combinedAnalysis.colorConfidencePct}%). Statistical estimate only.`}
                          </p>
                        </div>

                        <div className="rounded-lg border border-[#f0b44c]/25 bg-[#160609]/80 px-2.5 py-2 text-[10px] text-[#ffe19c]/85 text-center leading-snug">
                          {isBn
                            ? 'ডিপোজিট নিয়ম: ৳৫০০-এর নিচে ৫টি BIG/SMALL · ৳৫০০ = ১টি Number · ৳১০০০ = ২টি Number'
                            : 'Tier Rules: <৳500 = 5 BIG/SMALL · ৳500 = 1 Number · ৳1000 = 2 Number'}
                        </div>

                        {activeSignal && (
                          <div className="rounded-xl border border-[#f0b44c]/60 bg-gradient-to-br from-[#23070b] to-[#110406] p-3.5 space-y-2 shadow-[0_0_24px_rgba(200,11,22,0.25)]">
                            <div className="flex items-center justify-between">
                              <span className="text-[10.5px] font-extrabold tracking-wider text-[#ffe19c] uppercase">
                                {activeSignal.mode === 'number'
                                  ? isBn
                                    ? 'নাম্বার সিগন্যাল (৳৫০০+ টায়ার)'
                                    : 'Number Signal (৳500+ Tier)'
                                  : isBn
                                  ? 'BIG/SMALL সিগন্যাল'
                                  : 'BIG/SMALL Trend Signal'}
                              </span>
                              <span className="text-[10px] font-bold tabular-nums text-white/70">
                                #{activeSignal.period.slice(-4)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5">
                                {activeSignal.mode === 'number' && (
                                  <span
                                    className={`w-10 h-10 rounded-full text-[19px] font-black grid place-items-center shadow-[0_0_14px_rgba(240,180,76,0.45)] border border-[#ffe19c]/70 ${getBallBgClass(
                                      getDigitColor(Number(activeSignal.signalValue))
                                    )}`}
                                  >
                                    {activeSignal.signalValue}
                                  </span>
                                )}
                                <div>
                                  <div className="text-[20px] font-black text-white leading-none">
                                    {activeSignal.mode === 'number'
                                      ? Number(activeSignal.signalValue) >= 5
                                        ? 'BIG'
                                        : 'SMALL'
                                      : activeSignal.signalValue}
                                  </div>
                                  {activeSignal.mode === 'number' && activeSignal.runnerUps && (
                                    <div className="mt-1 text-[10.5px] text-white/75">
                                      {isBn ? 'বিকল্প নাম্বার' : 'Alt'}:{' '}
                                      <span className="font-bold text-[#ffe19c]">
                                        {activeSignal.runnerUps.join(', ')}
                                      </span>
                                    </div>
                                  )}
                                </div>
                              </div>
                              <div className="text-right">
                                <span className="px-2 py-0.5 rounded text-[10px] font-extrabold uppercase bg-[#F59E0B]/25 text-[#FCD34D]">
                                  {isBn ? 'ফলাফলের অপেক্ষায়' : 'Pending Result'}
                                </span>
                                <div className="mt-1 text-[10px] font-bold text-[#7dd3fc] tabular-nums">
                                  {activeSignal.confidencePct}%
                                </div>
                              </div>
                            </div>
                          </div>
                        )}

                      {entitlement.remainingTotal > 0 && balance > 0 ? (
                        <button
                          type="button"
                          onClick={handleUnlockSignal}
                          className="w-full h-11 rounded-lg bg-gradient-to-b from-[#d9121e] to-[#8a060e] border border-[#ffd985]/70 text-white text-[13px] font-extrabold flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
                        >
                          <Sparkles className="w-4 h-4" />
                          <span>
                            {entitlement.dailyLimitReached
                              ? isBn
                                ? 'লিমিট শেষ · ডিপোজিট করুন'
                                : 'Limit Reached · Deposit Now'
                              : showNumberMode
                              ? isBn
                                ? `পিরিয়ড #${periodShort} Number Signal আনলক করুন`
                                : `Unlock Period #${periodShort} Number Signal`
                              : isBn
                              ? `পিরিয়ড #${periodShort} BIG/SMALL Signal আনলক করুন`
                              : `Unlock Period #${periodShort} BIG/SMALL Signal`}
                          </span>
                        </button>
                      ) : (
                        <div className="rounded-xl border border-[#f0b44c]/40 bg-[#1a0709] p-3.5 space-y-2.5">
                          <div className="flex items-start gap-2.5">
                            <Wallet className="w-5 h-5 text-[#f0b44c] shrink-0 mt-0.5" />
                            <div className="text-[11.5px] leading-relaxed text-white/85">
                              <div className="font-bold text-[#ffe19c]">
                                {balance <= 0
                                  ? isBn
                                    ? 'অ্যাকাউন্টে ব্যালেন্স নেই — ডিপোজিট প্রয়োজন'
                                    : 'Zero Balance — Deposit Required'
                                  : isBn
                                  ? 'সিগন্যাল লিমিট শেষ — ডিপোজিট করুন'
                                  : 'Signal Limit Reached — Deposit Required'}
                              </div>
                              <ul className="mt-1 space-y-0.5 text-white/75 text-[11px]">
                                <li>
                                  •{' '}
                                  {isBn
                                    ? '৳৫০০ এর নিচে: ৫টি শুধু BIG/SMALL Signal'
                                    : 'Below ৳500: 5 BIG/SMALL Signals Only'}
                                </li>
                                <li>
                                  •{' '}
                                  {isBn
                                    ? '৳৫০০ ডিপোজিট = ১টি শুধু Number Signal'
                                    : '৳500 Deposit = 1 Number Signal Only'}
                                </li>
                                <li>
                                  •{' '}
                                  {isBn
                                    ? '৳১০০০ ডিপোজিট = ২টি শুধু Number Signal'
                                    : '৳1000 Deposit = 2 Number Signals Only'}
                                </li>
                              </ul>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setPanelOpen(false);
                              setMinimized(true);
                              onGoDeposit();
                            }}
                            className="w-full h-10 rounded-lg bg-gradient-to-b from-[#d9121e] to-[#8a060e] border border-[#ffd985]/70 text-white text-[12.5px] font-bold cursor-pointer active:scale-[0.98]"
                          >
                            {isBn ? 'ডিপোজিট ভেরিফাই করুন' : 'Verify Deposit Now'}
                          </button>
                        </div>
                      )}

                      <p className="text-[10px] leading-relaxed text-white/50 text-center px-1">
                        {isBn
                          ? 'বিঃদ্রঃ আমাদের নিজস্ব WinGo মার্কেটের পিরিয়ড ও পূর্বের হিস্টোরি বিশ্লেষণ করে সিগন্যাল দেখানো হয়। কোনো অনুমান নিশ্চিত ভবিষ্যৎ ফলাফল নয়।'
                          : 'Note: Signals are statistical estimates based on past history from our local WinGo market. No estimate is a guaranteed future result.'}
                      </p>
                    </>
                  )}
                </>
              )}

              {panelTab === 'history' && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex rounded-md border border-[#f0b44c]/35 bg-[#120609] p-0.5">
                      {(
                        [
                          { id: '30s', label: '30S' },
                          { id: '1m', label: '1M' },
                          { id: '3m', label: '3M' },
                          { id: '5m', label: '5M' },
                        ] as const
                      ).map((m) => {
                        const active = historyMode === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setHistoryMode(m.id)}
                            className={`px-2.5 py-1 rounded text-[10.5px] font-bold transition-colors cursor-pointer ${
                              active ? 'bg-[#b80b16] text-white shadow' : 'text-white/65 hover:text-white'
                            }`}
                          >
                            {m.label}
                          </button>
                        );
                      })}
                    </div>
                    <span className="text-[10.5px] text-white/65 tabular-nums">
                      {activeHistoryList.length} rounds
                    </span>
                  </div>

                  <div className="rounded-lg border border-white/10 overflow-hidden bg-[#100508]">
                    <div className="grid grid-cols-[1.5fr_0.6fr_0.9fr_0.8fr] px-3 py-2 text-[10px] font-bold text-[#ffe19c] bg-[#1e080c] border-b border-white/10">
                      <span>{isBn ? 'পিরিয়ড' : 'Period'}</span>
                      <span className="text-center">{isBn ? 'সংখ্যা' : 'Num'}</span>
                      <span className="text-center">{isBn ? 'বড়/ছোট' : 'Size'}</span>
                      <span className="text-right">{isBn ? 'রঙ' : 'Color'}</span>
                    </div>
                    {activeHistoryList.length === 0 ? (
                      <div className="py-8 text-center text-[11.5px] text-white/55">
                        {loadingAltHistory
                          ? isBn
                            ? `WinGo ${historyMode.toUpperCase()} মার্কেট হিস্টোরি লোড হচ্ছে...`
                            : `Loading WinGo ${historyMode.toUpperCase()} market history...`
                          : isBn
                          ? 'মার্কেট হিস্টোরি লোড হচ্ছে...'
                          : 'Loading market history...'}
                      </div>
                    ) : (
                      activeHistoryList.slice(0, 30).map((row) => (
                        <div
                          key={row.period}
                          className="grid grid-cols-[1.5fr_0.6fr_0.9fr_0.8fr] items-center px-3 py-2 text-[11px] border-b border-white/5 last:border-b-0 tabular-nums"
                        >
                          <span className="text-white/90 font-medium">{row.period}</span>
                          <span className="flex justify-center">
                            <span
                              className={`w-6 h-6 rounded-full text-[11px] font-black grid place-items-center ${getBallBgClass(
                                row.color
                              )}`}
                            >
                              {row.digit}
                            </span>
                          </span>
                          <span
                            className={`text-center font-bold text-[10.5px] ${
                              row.size === 'BIG' ? 'text-[#FCD34D]' : 'text-[#93C5FD]'
                            }`}
                          >
                            {row.size}
                          </span>
                          <span className="text-right text-[10px] text-white/65 capitalize">
                            {row.color}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {panelTab === 'log' && (
                <div className="space-y-3">
                  {settledStats.totalVerifiedDeposits === 0 && signalLog.length === 0 ? (
                    <div className="rounded-xl border border-[#f0b44c]/20 bg-gradient-to-b from-[#160609] to-[#0b0305] py-14 flex flex-col items-center justify-center gap-2">
                      <div className="w-11 h-11 rounded-full border border-[#f0b44c]/30 bg-[#1f090d] grid place-items-center">
                        <History className="w-5 h-5 text-[#f0b44c]/70" />
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="rounded-xl border border-[#f0b44c]/35 bg-gradient-to-br from-[#20080c] to-[#110406] p-3.5 grid grid-cols-2 gap-3 shadow-[inset_0_1px_0_rgba(255,225,156,0.08)]">
                        <div>
                          <div className="text-[9.5px] text-white/55 uppercase tracking-wide">
                            {isBn ? 'ভেরিফায়েড ডিপোজিট' : 'Verified Deposits'}
                          </div>
                          <div className="mt-1 text-[17px] font-black text-[#ffe19c] tabular-nums leading-none">
                            {settledStats.totalVerifiedDeposits}{' '}
                            <span className="text-[11px] font-semibold text-white/70">
                              · ৳{settledStats.totalDepositedAmount.toFixed(0)}
                            </span>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-[9.5px] text-white/55 uppercase tracking-wide">
                            {isBn ? 'সিগন্যাল ব্যবহৃত / বাকি' : 'Issued / Left'}
                          </div>
                          <div className="mt-1 text-[17px] font-black text-white tabular-nums leading-none">
                            {entitlement.totalUsedSignals}{' '}
                            <span className="text-[11px] font-semibold text-[#7dd3fc]">
                              / {entitlement.remainingTotal}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-4 gap-1.5">
                        <div className="rounded-lg border border-white/10 bg-[#120609] py-2 px-1 text-center">
                          <div className="text-[9px] text-[#34D399] uppercase font-bold">
                            {isBn ? 'প্রফিট' : 'Matched'}
                          </div>
                          <div className="mt-0.5 text-[15px] font-black text-white tabular-nums">
                            {settledStats.matched}
                          </div>
                        </div>
                        <div className="rounded-lg border border-white/10 bg-[#120609] py-2 px-1 text-center">
                          <div className="text-[9px] text-[#FCA5A5] uppercase font-bold">
                            {isBn ? 'লস' : 'Missed'}
                          </div>
                          <div className="mt-0.5 text-[15px] font-black text-white tabular-nums">
                            {settledStats.missed}
                          </div>
                        </div>
                        <div className="rounded-lg border border-white/10 bg-[#120609] py-2 px-1 text-center">
                          <div className="text-[9px] text-[#FCD34D] uppercase font-bold">
                            {isBn ? 'পেন্ডিং' : 'Pending'}
                          </div>
                          <div className="mt-0.5 text-[15px] font-black text-white tabular-nums">
                            {settledStats.pending}
                          </div>
                        </div>
                        <div className="rounded-lg border border-white/10 bg-[#120609] py-2 px-1 text-center">
                          <div className="text-[9px] text-[#7dd3fc] uppercase font-bold">
                            {isBn ? 'উইন রেট' : 'Win Rate'}
                          </div>
                          <div className="mt-0.5 text-[15px] font-black text-white tabular-nums">
                            {settledStats.settled > 0 ? `${settledStats.winRatePct}%` : '--'}
                          </div>
                        </div>
                      </div>

                      {entitlement.quotas.length > 0 && (
                        <div className="space-y-1.5">
                          <div className="text-[10.5px] font-bold text-[#ffe19c] px-0.5">
                            {isBn ? 'ভেরিফায়েড ডিপোজিট কোটা' : 'Verified Deposit Quotas'}
                          </div>
                          {entitlement.quotas.slice(0, 10).map((q) => (
                            <div
                              key={`${q.depositId}-${q.mode}`}
                              className="rounded-lg border border-white/10 bg-[#120609] px-3 py-2.5 flex items-center justify-between text-[11px]"
                            >
                              <div>
                                <div className="font-bold text-white tabular-nums">
                                  ৳{q.amount.toFixed(0)}
                                </div>
                                <div className="text-[9.5px] text-white/55">
                                  {q.mode === 'number' ? 'Number Mode' : 'BIG/SMALL Mode'} ·{' '}
                                  {q.orderNumber.slice(-8)}
                                </div>
                              </div>
                              <div className="text-right tabular-nums">
                                <span className="font-bold text-[#ffe19c]">
                                  {q.remainingCredits}/{q.totalCredits}
                                </span>
                                <div className="text-[9.5px] text-white/55">
                                  {isBn ? 'বাকি' : 'left'}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {signalLog.length > 0 && (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between px-0.5">
                            <div className="text-[10.5px] font-bold text-white/80">
                              {isBn
                                ? 'বর্তমান সেশন সিগন্যাল (জমা থাকে না)'
                                : 'Current Session Signals (not saved)'}
                            </div>
                            <button
                              type="button"
                              onClick={handleClearSignalHistory}
                              className="px-2 py-0.5 rounded border border-[#F87171]/40 bg-[#7F1D1D]/30 text-[#FCA5A5] text-[10px] font-bold cursor-pointer active:scale-95"
                            >
                              {isBn ? 'হিস্ট্রি মুছুন' : 'Clear'}
                            </button>
                          </div>
                          {signalLog.slice(0, 20).map((entry) => (
                            <div
                              key={entry.id}
                              className="rounded-lg border border-white/10 bg-[#120609] px-3 py-2.5 flex items-center justify-between gap-2 text-[11px]"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-bold text-white tabular-nums">
                                    #{entry.period.slice(-4)}
                                  </span>
                                  <span className="px-1.5 py-[1px] rounded bg-white/10 text-[9px] font-bold text-[#ffe19c]">
                                    {entry.mode === 'number'
                                      ? `NUM ${entry.signalValue}`
                                      : entry.signalValue}
                                  </span>
                                </div>
                                <div className="text-[9.5px] text-white/50 truncate">
                                  {entry.createdAt} · ৳{entry.depositAmount}
                                </div>
                              </div>
                              <div className="text-right shrink-0">
                                {entry.status === 'pending' ? (
                                  <span className="text-[10px] font-bold text-[#FCD34D]">
                                    Pending
                                  </span>
                                ) : (
                                  <span
                                    className={`text-[10px] font-bold ${
                                      entry.status === 'matched'
                                        ? 'text-[#34D399]'
                                        : 'text-[#FCA5A5]'
                                    }`}
                                  >
                                    Real: {entry.actualDigit} ({entry.actualSize})
                                  </span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
