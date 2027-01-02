import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AviatorCanvas } from './AviatorCanvas';
import {
  AviatorChatDrawer,
  AviatorInfoModal,
  AviatorMenuDropdown,
  AviatorSplashScreen,
  AviatorSwitch,
  type AviatorModalType,
} from './AviatorPanels';
import {
  AVIATOR_AVATAR_KEY,
  AVIATOR_HISTORY_KEY,
  AVIATOR_MAX_BET,
  AVIATOR_MAX_WIN,
  AVIATOR_MIN_BET,
  AVIATOR_PRESETS,
  aviatorAudio,
  formatMoney,
  formatMult,
  generateInitialChat,
  generateTopCards,
  generateTopRounds,
  getAviatorAvatars,
  getMultColor,
  type AviatorBetRecord,
  type AviatorChatMsg,
  type AviatorSettings,
  type AviatorTopMetric,
  type AviatorTopPeriod,
} from './aviatorData';
import {
  aviatorMarketEngine,
  type AviatorMarketSnapshot,
} from '../lib/aviatorMarketEngine';

const BASE = import.meta.env.BASE_URL || '/';
const AVIATOR_SETTINGS_V2_KEY = 'neox_aviator_settings_v2';

interface AviatorViewProps {
  balance: number;
  userUid: string;
  onBalanceChange: (next: number) => void;
  onBetPlaced: (amount: number) => void;
  onWinRecorded: (amount: number) => void;
  onBack: () => void;
  onOpenDeposit: () => void;
  onToast: (message: string) => void;
}

interface BetPanelState {
  tab: 'bet' | 'auto';
  amount: number;
  autoBet: boolean;
  autoCashout: boolean;
  autoCashoutTarget: string;
  queued: boolean;
  activeAmount: number | null;
  activeCashedOut: boolean;
}

const initialPanel = (): BetPanelState => ({
  tab: 'bet',
  amount: 10,
  autoBet: false,
  autoCashout: false,
  autoCashoutTarget: '1.10',
  queued: false,
  activeAmount: null,
  activeCashedOut: false,
});

export const AviatorView: React.FC<AviatorViewProps> = ({
  balance,
  userUid,
  onBalanceChange,
  onBetPlaced,
  onWinRecorded,
  onBack,
  onOpenDeposit,
  onToast,
}) => {
  const avatars = useMemo(() => getAviatorAvatars(BASE), []);
  const uidDisplay = useMemo(() => {
    const clean = (userUid || '110300').replace(/\D/g, '') || '110300';
    return `60100000${clean}`;
  }, [userUid]);

  // Subscribe to our authoritative proprietary NeoXclub Aviator market engine
  const [market, setMarket] = useState<AviatorMarketSnapshot>(() =>
    aviatorMarketEngine.getSnapshot()
  );

  // Brief SPRIBE splash screen on entry
  const [showSplash, setShowSplash] = useState(true);

  // Audio/animation settings (default ON so cloned video music + crash swoosh play seamlessly!)
  const [settings, setSettings] = useState<AviatorSettings>(() => {
    try {
      const raw = localStorage.getItem(AVIATOR_SETTINGS_V2_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AviatorSettings>;
        return {
          sound: parsed.sound !== false,
          music: parsed.music !== false,
          animation: parsed.animation !== false,
        };
      }
    } catch {
      // ignore
    }
    return { sound: true, music: true, animation: true };
  });

  // Avatar (persisted)
  const [selectedAvatar, setSelectedAvatar] = useState<string>(() => {
    try {
      const raw = localStorage.getItem(AVIATOR_AVATAR_KEY);
      if (raw && avatars.includes(raw)) return raw;
    } catch {
      // ignore
    }
    return avatars[0];
  });

  // My bets history (persisted)
  const [myBets, setMyBets] = useState<AviatorBetRecord[]>(() => {
    try {
      const raw = localStorage.getItem(AVIATOR_HISTORY_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as AviatorBetRecord[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  // Header badge cycling emblem icon
  const [badgeIconIdx, setBadgeIconIdx] = useState(0);

  // Overlays & modals
  const [historyOpen, setHistoryOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [modal, setModal] = useState<AviatorModalType>(null);
  const [panel2Collapsed, setPanel2Collapsed] = useState(false);
  const [canvasErrorToast, setCanvasErrorToast] = useState<string | null>(null);
  const [showReconnectToast, setShowReconnectToast] = useState(false);

  // Bottom 3-tab state
  const [feedTab, setFeedTab] = useState<'all' | 'prev' | 'top'>('all');
  const [topMetric, setTopMetric] = useState<AviatorTopMetric>('x');
  const [topPeriod, setTopPeriod] = useState<AviatorTopPeriod>('day');
  const topCards = useMemo(() => generateTopCards(avatars), [avatars]);
  const topRounds = useMemo(() => generateTopRounds(), []);

  // Live Chat state
  const [chatMessages, setChatMessages] = useState<AviatorChatMsg[]>(() =>
    generateInitialChat(avatars)
  );
  const [onlineCount, setOnlineCount] = useState(49);

  // Dual Bet Panels
  const [panels, setPanels] = useState<[BetPanelState, BetPanelState]>([
    initialPanel(),
    initialPanel(),
  ]);

  // Cash-out green celebration banner
  const [cashoutBanner, setCashoutBanner] = useState<{
    mult: number;
    win: number;
    id: number;
  } | null>(null);

  const balanceRef = useRef(balance);
  balanceRef.current = balance;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const panelsRef = useRef(panels);
  panelsRef.current = panels;
  const marketRef = useRef(market);
  marketRef.current = market;
  const lastHandledPhaseRef = useRef<string>(market.phase);
  const errTimerRef = useRef<number | null>(null);

  const applyBalanceDelta = useCallback(
    (delta: number) => {
      const next = Number(Math.max(0, balanceRef.current + delta).toFixed(2));
      balanceRef.current = next;
      onBalanceChange(next);
      return next;
    },
    [onBalanceChange]
  );

  const showCanvasError = useCallback(
    (msg: string) => {
      setCanvasErrorToast(msg);
      if (errTimerRef.current) window.clearTimeout(errTimerRef.current);
      errTimerRef.current = window.setTimeout(() => setCanvasErrorToast(null), 3200);
      onToast(msg);
    },
    [onToast]
  );

  // Unlock cloned MP3 audio cleanly on any pointer/touch gesture inside Aviator
  const unlockAudio = useCallback(() => {
    aviatorAudio.unlock();
    if (settingsRef.current.music) {
      aviatorAudio.setMusic(true);
    }
  }, []);

  // Activate engine + subscribe + start continuous audio immediately on mount
  useEffect(() => {
    aviatorMarketEngine.setActive(true);
    aviatorAudio.unlock();
    aviatorAudio.setMusic(settingsRef.current.music);

    const unsub = aviatorMarketEngine.subscribe((snap) => {
      setMarket(snap);
    });
    const unsubEvents = aviatorMarketEngine.subscribeEvents((ev) => {
      if (ev.type === 'takeoff') {
        setShowReconnectToast(false);
        if (settingsRef.current.sound || settingsRef.current.music) {
          aviatorAudio.playTakeoff();
        }
      } else if (ev.type === 'crash') {
        // Play exact cloned swoosh ("ফুস") crash sound cleanly over continuous BG music!
        if (settingsRef.current.sound || settingsRef.current.music) {
          aviatorAudio.playCrash();
        }
        if (ev.crashPoint === 1.0) {
          setShowReconnectToast(true);
        }
      }
    });
    const tSplash = window.setTimeout(() => setShowSplash(false), 1650);

    return () => {
      unsub();
      unsubEvents();
      window.clearTimeout(tSplash);
      if (errTimerRef.current) window.clearTimeout(errTimerRef.current);
      aviatorAudio.stopAll();
      aviatorMarketEngine.setActive(false);
    };
  }, []);

  // Sync music toggle cleanly
  useEffect(() => {
    try {
      localStorage.setItem(AVIATOR_SETTINGS_V2_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
    aviatorAudio.setMusic(settings.music);
  }, [settings]);

  // Persist avatar
  useEffect(() => {
    try {
      localStorage.setItem(AVIATOR_AVATAR_KEY, selectedAvatar);
    } catch {
      // ignore
    }
  }, [selectedAvatar]);

  // Subtle emblem & chat online counter rotation
  useEffect(() => {
    const t = window.setInterval(() => {
      setBadgeIconIdx((i) => (i + 1) % 3);
      setOnlineCount((c) => {
        const delta = Math.random() > 0.5 ? 1 : -1;
        return Math.max(38, Math.min(72, c + delta));
      });
    }, 5500);
    return () => window.clearInterval(t);
  }, []);

  const appendMyBet = useCallback((record: AviatorBetRecord) => {
    setMyBets((prev) => {
      const next = [record, ...prev].slice(0, 50);
      try {
        localStorage.setItem(AVIATOR_HISTORY_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const cashOutPanel = useCallback(
    (idx: 0 | 1, atMult: number) => {
      const p = panelsRef.current[idx];
      if (!p.activeAmount || p.activeCashedOut) return;

      const betAmt = p.activeAmount;
      const winAmt = Math.min(
        AVIATOR_MAX_WIN,
        Number((betAmt * atMult).toFixed(2))
      );

      setPanels((prev) => {
        const copy: [BetPanelState, BetPanelState] = [
          { ...prev[0] },
          { ...prev[1] },
        ];
        copy[idx].activeCashedOut = true;
        copy[idx].activeAmount = null;
        return copy;
      });

      applyBalanceDelta(winAmt);
      onWinRecorded(winAmt);
      if (settingsRef.current.sound) aviatorAudio.playCashout();

      const now = new Date();
      appendMyBet({
        id: `my-${Date.now()}-${idx}`,
        time: now.toTimeString().slice(0, 8),
        date: `${String(now.getDate()).padStart(2, '0')}.${String(
          now.getMonth() + 1
        ).padStart(2, '0')}.${String(now.getFullYear()).slice(-2)}`,
        bet: betAmt,
        multiplier: atMult,
        win: winAmt,
        roundCrash: marketRef.current.crashPoint,
      });

      setCashoutBanner({ mult: atMult, win: winAmt, id: Date.now() });
      window.setTimeout(() => {
        setCashoutBanner((cur) => (cur && Date.now() - cur.id >= 2600 ? null : cur));
      }, 2800);

      aviatorMarketEngine.markMyLiveBetCashedOut(`me-panel-${idx}`, atMult, winAmt);
    },
    [appendMyBet, applyBalanceDelta, onWinRecorded]
  );

  // Sync queued/auto-bets, auto-cashout, and loss recording with market phase transitions
  useEffect(() => {
    const prevPhase = lastHandledPhaseRef.current;
    lastHandledPhaseRef.current = market.phase;

    if (prevPhase !== 'flying' && market.phase === 'flying') {
      // Activate queued or auto bets for this flight
      const cur = panelsRef.current;
      const copy: [BetPanelState, BetPanelState] = [{ ...cur[0] }, { ...cur[1] }];
      let bal = balanceRef.current;
      let changed = false;
      let balChanged = false;
      const autoToRecord: number[] = [];

      ([0, 1] as const).forEach((i) => {
        if (copy[i].queued) {
          copy[i].activeAmount = copy[i].amount;
          copy[i].activeCashedOut = false;
          copy[i].queued = false;
          changed = true;
          aviatorMarketEngine.upsertMyLiveBet({
            id: `me-panel-${i}`,
            name: `6***${uidDisplay.slice(-1)}`,
            avatar: selectedAvatar,
            bet: copy[i].amount,
            targetMult: 999,
            cashedOut: false,
            cashoutMult: null,
            win: 0,
            isMe: true,
          });
        } else if (copy[i].autoBet && !copy[i].activeAmount) {
          const amt = Math.min(AVIATOR_MAX_BET, Math.max(AVIATOR_MIN_BET, copy[i].amount));
          if (bal >= amt) {
            bal -= amt;
            balChanged = true;
            autoToRecord.push(amt);
            copy[i].activeAmount = amt;
            copy[i].activeCashedOut = false;
            changed = true;
            aviatorMarketEngine.upsertMyLiveBet({
              id: `me-panel-${i}`,
              name: `6***${uidDisplay.slice(-1)}`,
              avatar: selectedAvatar,
              bet: amt,
              targetMult: 999,
              cashedOut: false,
              cashoutMult: null,
              win: 0,
              isMe: true,
            });
          }
        }
      });

      if (changed) setPanels(copy);
      if (balChanged) {
        balanceRef.current = Number(Math.max(0, bal).toFixed(2));
        onBalanceChange(balanceRef.current);
        autoToRecord.forEach((a) => onBetPlaced(a));
      }
    }

    if (market.phase === 'flying') {
      // Auto-cashout watcher
      ([0, 1] as const).forEach((i) => {
        const p = panelsRef.current[i];
        if (p.autoCashout && p.activeAmount && !p.activeCashedOut) {
          const target = parseFloat(p.autoCashoutTarget);
          if (Number.isFinite(target) && target >= 1.01 && market.multiplier >= target) {
            cashOutPanel(i, target);
          }
        }
      });
    }

    if (prevPhase !== 'crashed' && market.phase === 'crashed') {
      // Record uncashed player bets as lost
      const curPanels = panelsRef.current;
      const nowDate = new Date();
      let hadActive = false;
      ([0, 1] as const).forEach((i) => {
        const p = curPanels[i];
        if (p.activeAmount && !p.activeCashedOut) {
          hadActive = true;
          appendMyBet({
            id: `my-loss-${Date.now()}-${i}`,
            time: nowDate.toTimeString().slice(0, 8),
            date: `${String(nowDate.getDate()).padStart(2, '0')}.${String(
              nowDate.getMonth() + 1
            ).padStart(2, '0')}.${String(nowDate.getFullYear()).slice(-2)}`,
            bet: p.activeAmount,
            multiplier: null,
            win: 0,
            roundCrash: market.prevCrashMult,
          });
        }
      });
      if (hadActive) {
        setPanels((prev) => [
          { ...prev[0], activeAmount: null, activeCashedOut: false },
          { ...prev[1], activeAmount: null, activeCashedOut: false },
        ]);
      }
    }
  }, [
    appendMyBet,
    cashOutPanel,
    market.multiplier,
    market.phase,
    market.prevCrashMult,
    onBalanceChange,
    onBetPlaced,
    selectedAvatar,
    uidDisplay,
  ]);

  const handlePanelAction = useCallback(
    (idx: 0 | 1) => {
      unlockAudio();
      const p = panelsRef.current[idx];
      const curPhase = marketRef.current.phase;

      if (curPhase === 'flying' && p.activeAmount && !p.activeCashedOut) {
        cashOutPanel(idx, marketRef.current.multiplier);
        return;
      }

      if (p.queued) {
        const refund = p.amount;
        setPanels((prev) => {
          const copy: [BetPanelState, BetPanelState] = [
            { ...prev[0] },
            { ...prev[1] },
          ];
          copy[idx].queued = false;
          return copy;
        });
        applyBalanceDelta(refund);
        return;
      }

      if (curPhase === 'waiting' && p.activeAmount && !p.activeCashedOut) {
        const refund = p.activeAmount;
        setPanels((prev) => {
          const copy: [BetPanelState, BetPanelState] = [
            { ...prev[0] },
            { ...prev[1] },
          ];
          copy[idx].activeAmount = null;
          return copy;
        });
        aviatorMarketEngine.removeMyLiveBet(`me-panel-${idx}`);
        applyBalanceDelta(refund);
        return;
      }

      const amt = Math.min(
        AVIATOR_MAX_BET,
        Math.max(AVIATOR_MIN_BET, Number(p.amount.toFixed(2)))
      );
      if (balanceRef.current < amt) {
        // Exact 63e6cf2a.jpg insufficient balance pill toast!
        showCanvasError('পর্যাপ্ত ব্যালেন্স নেই');
        return;
      }

      applyBalanceDelta(-amt);
      onBetPlaced(amt);
      if (settingsRef.current.sound) aviatorAudio.playBet();

      if (curPhase === 'waiting') {
        setPanels((prev) => {
          const copy: [BetPanelState, BetPanelState] = [
            { ...prev[0] },
            { ...prev[1] },
          ];
          copy[idx].amount = amt;
          copy[idx].activeAmount = amt;
          copy[idx].activeCashedOut = false;
          return copy;
        });
        aviatorMarketEngine.upsertMyLiveBet({
          id: `me-panel-${idx}`,
          name: `6***${uidDisplay.slice(-1)}`,
          avatar: selectedAvatar,
          bet: amt,
          targetMult: 999,
          cashedOut: false,
          cashoutMult: null,
          win: 0,
          isMe: true,
        });
      } else {
        setPanels((prev) => {
          const copy: [BetPanelState, BetPanelState] = [
            { ...prev[0] },
            { ...prev[1] },
          ];
          copy[idx].amount = amt;
          copy[idx].queued = true;
          return copy;
        });
      }
    },
    [
      applyBalanceDelta,
      cashOutPanel,
      onBetPlaced,
      selectedAvatar,
      showCanvasError,
      uidDisplay,
      unlockAudio,
    ]
  );

  const adjustAmount = (idx: 0 | 1, delta: number) => {
    unlockAudio();
    setPanels((prev) => {
      const copy: [BetPanelState, BetPanelState] = [
        { ...prev[0] },
        { ...prev[1] },
      ];
      copy[idx].amount = Math.min(
        AVIATOR_MAX_BET,
        Math.max(AVIATOR_MIN_BET, Number((copy[idx].amount + delta).toFixed(2)))
      );
      return copy;
    });
  };

  const setPanelField = <K extends keyof BetPanelState>(
    idx: 0 | 1,
    key: K,
    val: BetPanelState[K]
  ) => {
    unlockAudio();
    setPanels((prev) => {
      const copy: [BetPanelState, BetPanelState] = [
        { ...prev[0] },
        { ...prev[1] },
      ];
      copy[idx][key] = val;
      return copy;
    });
  };

  const handleToggleSetting = (key: keyof AviatorSettings) => {
    unlockAudio();
    setSettings((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSendChat = (text: string) => {
    const now = new Date();
    setChatMessages((prev) => [
      ...prev,
      {
        id: `u-${Date.now()}`,
        type: 'user',
        sender: `6***${uidDisplay.slice(-1)}`,
        time: now.toTimeString().slice(0, 8),
        game: 'Aviator',
        text,
        liked: false,
      },
    ]);
  };

  const handleToggleLike = (id: string) => {
    setChatMessages((prev) =>
      prev.map((m) => (m.id === id ? { ...m, liked: !m.liked } : m))
    );
  };

  const filteredTop = useMemo(
    () =>
      topCards.filter(
        (c) => c.metric === topMetric && c.period === topPeriod
      ),
    [topCards, topMetric, topPeriod]
  );

  const filteredTopRounds = useMemo(
    () => topRounds.filter((r) => r.period === topPeriod),
    [topRounds, topPeriod]
  );

  const renderBetPanel = (idx: 0 | 1) => {
    const p = panels[idx];
    const isActiveInFlight =
      market.phase === 'flying' && p.activeAmount !== null && !p.activeCashedOut;
    const isCancelable =
      p.queued ||
      (market.phase === 'waiting' && p.activeAmount !== null && !p.activeCashedOut);
    const liveWin = p.activeAmount ? p.activeAmount * market.multiplier : 0;

    let btnClass =
      'bg-[#28A909] border-[#52E028] hover:bg-[#2EC20B] shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_0_16px_rgba(40,169,9,0.25)]';
    let btnLine1 = 'বেট';
    let btnLine2 = `${formatMoney(p.amount)} BDT`;

    if (isActiveInFlight) {
      btnClass =
        'bg-[#D07206] border-[#F8A829] hover:bg-[#E07F0B] shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_0_18px_rgba(208,114,6,0.42)]';
      btnLine1 = 'ক্যাশ আউট';
      btnLine2 = `${formatMoney(Math.min(AVIATOR_MAX_WIN, liveWin))} BDT`;
    } else if (isCancelable) {
      btnClass =
        'bg-[#CB011A] border-[#F2465B] hover:bg-[#DC0822] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_0_16px_rgba(203,1,26,0.35)]';
      btnLine1 = 'বাতিল';
      btnLine2 = p.queued
        ? 'পরবর্তী রাউন্ড'
        : `${formatMoney(p.activeAmount || p.amount)} BDT`;
    }

    return (
      <div
        key={idx}
        className="relative rounded-[18px] bg-[#1B1C1E] border border-[#27282C] px-3 pt-2 pb-2.5"
      >
        {/* Exact single/dual panel toggle icon matching screenshots 88f8dda1.jpg & 0fdda640.jpg */}
        {idx === 0 && panel2Collapsed && (
          <button
            type="button"
            onClick={() => setPanel2Collapsed(false)}
            aria-label="Add second bet panel"
            className="absolute right-2.5 top-2 w-7 h-7 rounded-full bg-[#1C2C14] border border-[#3E8F15] flex items-center justify-center text-[#52E028] hover:bg-[#243B18] cursor-pointer"
          >
            <svg viewBox="0 0 18 18" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.6">
              <rect x="2.5" y="2.5" width="9" height="9" rx="1.5" />
              <rect x="6.5" y="6.5" width="9" height="9" rx="1.5" fill="#1C2C14" />
              <path d="M11 8.8v4.4M8.8 11h4.4" strokeLinecap="round" />
            </svg>
          </button>
        )}
        {idx === 1 && !panel2Collapsed && (
          <button
            type="button"
            onClick={() => setPanel2Collapsed(true)}
            aria-label="Hide second bet panel"
            className="absolute right-2.5 top-2 w-7 h-7 rounded-full bg-[#141518] border border-[#3B3D44] flex items-center justify-center text-[#9CA3AF] hover:text-white cursor-pointer"
          >
            <svg viewBox="0 0 18 18" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.6">
              <rect x="3" y="3" width="12" height="12" rx="2" />
              <path d="M6.2 9h5.6" strokeLinecap="round" />
            </svg>
          </button>
        )}

        {/* Segmented Bet / Auto Toggle */}
        <div className="flex justify-center mb-2.5">
          <div className="inline-flex rounded-full bg-[#101113] p-[3px] w-[198px]">
            <button
              type="button"
              onClick={() => setPanelField(idx, 'tab', 'bet')}
              className={`flex-1 py-1 rounded-full text-[12.5px] font-medium transition-colors cursor-pointer ${
                p.tab === 'bet'
                  ? 'bg-[#2C2D32] text-white'
                  : 'text-[#8B9099] hover:text-white/80'
              }`}
            >
              বেট
            </button>
            <button
              type="button"
              onClick={() => setPanelField(idx, 'tab', 'auto')}
              className={`flex-1 py-1 rounded-full text-[12.5px] font-medium transition-colors cursor-pointer ${
                p.tab === 'auto'
                  ? 'bg-[#2C2D32] text-white'
                  : 'text-[#8B9099] hover:text-white/80'
              }`}
            >
              অটো
            </button>
          </div>
        </div>

        {!(idx === 1 && panel2Collapsed) && (
          <>
            <div className="grid grid-cols-[1.08fr_1.18fr] gap-2.5 items-stretch">
              <div className="flex flex-col justify-between gap-1.5">
                <div className="flex items-center justify-between rounded-full bg-[#0C0C0E] border border-[#323439] px-1.5 py-1">
                  <button
                    type="button"
                    disabled={Boolean(isActiveInFlight || isCancelable)}
                    onClick={() =>
                      adjustAmount(idx, p.amount > 500 ? -100 : p.amount > 100 ? -50 : -10)
                    }
                    className="w-6 h-6 rounded-full bg-[#242529] text-[#A8ADB8] hover:text-white flex items-center justify-center text-[17px] leading-none disabled:opacity-45 cursor-pointer"
                  >
                    −
                  </button>
                  <input
                    type="number"
                    min={AVIATOR_MIN_BET}
                    max={AVIATOR_MAX_BET}
                    step={10}
                    disabled={Boolean(isActiveInFlight || isCancelable)}
                    value={p.amount}
                    onChange={(e) => {
                      const v = parseFloat(e.target.value);
                      if (!Number.isNaN(v)) {
                        setPanelField(idx, 'amount', Math.max(0, Math.min(AVIATOR_MAX_BET, v)));
                      }
                    }}
                    onBlur={() => {
                      if (p.amount < AVIATOR_MIN_BET) {
                        setPanelField(idx, 'amount', AVIATOR_MIN_BET);
                      }
                    }}
                    className="w-[74px] bg-transparent text-center text-white font-bold text-[15px] tabular-nums outline-none disabled:opacity-65"
                  />
                  <button
                    type="button"
                    disabled={Boolean(isActiveInFlight || isCancelable)}
                    onClick={() =>
                      adjustAmount(idx, p.amount >= 500 ? 100 : p.amount >= 100 ? 50 : 10)
                    }
                    className="w-6 h-6 rounded-full bg-[#242529] text-[#A8ADB8] hover:text-white flex items-center justify-center text-[16px] leading-none disabled:opacity-45 cursor-pointer"
                  >
                    +
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {AVIATOR_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      disabled={Boolean(isActiveInFlight || isCancelable)}
                      onClick={() => setPanelField(idx, 'amount', preset)}
                      className="py-1 rounded-full bg-[#131416] border border-[#242529] hover:border-[#3D3F47] text-[#9CA3AF] hover:text-white text-[12.5px] font-medium tabular-nums disabled:opacity-45 cursor-pointer"
                    >
                      {preset.toLocaleString('en-US')}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => handlePanelAction(idx)}
                className={`rounded-[16px] border-2 flex flex-col items-center justify-center px-2 py-2.5 text-white transition-all active:scale-[0.98] cursor-pointer ${btnClass}`}
              >
                <span className="text-[19px] font-medium leading-tight tracking-wide">
                  {btnLine1}
                </span>
                <span className="text-[18px] font-semibold leading-tight tabular-nums mt-0.5">
                  {btnLine2}
                </span>
              </button>
            </div>

            {p.tab === 'auto' && (
              <div className="mt-2.5 pt-2 border-t border-[#28292E] flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-[#9CA3AF] text-[12px] font-medium">
                    অটো বেট
                  </span>
                  <AviatorSwitch
                    checked={p.autoBet}
                    onToggle={() => setPanelField(idx, 'autoBet', !p.autoBet)}
                  />
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[#9CA3AF] text-[12px] font-medium">
                    অটো ক্যাশ আউট
                  </span>
                  <AviatorSwitch
                    checked={p.autoCashout}
                    onToggle={() =>
                      setPanelField(idx, 'autoCashout', !p.autoCashout)
                    }
                  />
                  <div className="flex items-center rounded-full bg-[#101113] border border-[#2D2F35] px-2.5 py-0.5">
                    <input
                      type="number"
                      step="0.1"
                      min="1.01"
                      max="1000"
                      value={p.autoCashoutTarget}
                      onChange={(e) =>
                        setPanelField(idx, 'autoCashoutTarget', e.target.value)
                      }
                      className="w-[38px] bg-transparent text-white text-[12.5px] font-semibold tabular-nums outline-none text-center"
                    />
                    <span className="text-[#8B9099] text-[12px] font-bold ml-0.5">
                      ×
                    </span>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    );
  };

  return (
    <div
      onPointerDown={unlockAudio}
      className="relative w-full h-full flex flex-col bg-[#0F1012] text-white overflow-hidden select-none"
    >
      {/* Persistent Top NeoXclub Header Bar */}
      <div className="shrink-0 h-[54px] px-3 flex items-center justify-between bg-[#1B1B1D] border-b border-[#252528] z-50">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              aviatorAudio.stopAll();
              onBack();
            }}
            aria-label="Back"
            className="w-8 h-8 flex items-center justify-center text-white hover:bg-white/10 rounded-full cursor-pointer"
          >
            <svg viewBox="0 0 24 24" className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.4">
              <path d="M15 5l-7 7 7 7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <img
            src={`${BASE}assets/neox/neox-logo-header.png`}
            alt="NeoXclub"
            className="h-[26px] w-auto object-contain select-none"
          />
        </div>

        <button
          type="button"
          onClick={onOpenDeposit}
          className="flex items-center gap-2 rounded-full bg-[#2A2A2D] border border-[#3B3B40] hover:bg-[#343439] px-3.5 py-1.5 cursor-pointer"
        >
          <span className="w-4 h-3.5 rounded-[3px] bg-gradient-to-br from-[#A855F7] to-[#6D28D9] inline-flex items-center justify-end pr-[2px]">
            <span className="w-1 h-1 rounded-full bg-white/80" />
          </span>
          <span className="text-[#9E78CA] font-bold text-[14px] leading-none">
            ডিপোজিট
          </span>
        </button>
      </div>

      {/* Main Content Area */}
      <div className="relative flex-1 flex flex-col overflow-hidden">
        {showSplash && <AviatorSplashScreen />}

        {/* Aviator Sub-Header */}
        <div className="shrink-0 h-[48px] px-3 flex items-center justify-between bg-[#141517] border-b border-[#222327]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#9D6DFF] to-[#6C3CE9] flex items-center justify-center shadow-[0_0_12px_rgba(145,62,248,0.45)]">
              {badgeIconIdx === 0 && (
                <div className="w-4 h-4 rounded-full bg-white/95 shadow-inner" />
              )}
              {badgeIconIdx === 1 && (
                <svg viewBox="0 0 24 24" className="w-4 h-4 text-white" fill="currentColor">
                  <circle cx="12" cy="12" r="9" opacity="0.28" />
                  <path d="M12 4a8 8 0 00-4 15l4-7V4z" />
                </svg>
              )}
              {badgeIconIdx === 2 && (
                <svg viewBox="0 0 24 24" className="w-4 h-4 text-white" fill="none" stroke="currentColor" strokeWidth="2.2">
                  <circle cx="12" cy="12" r="7" />
                  <path d="M12 5v14M5 12h14" />
                </svg>
              )}
            </div>

            <span
              className="font-black italic tracking-tight text-[#E50539] leading-none"
              style={{ fontSize: '23px', fontFamily: 'system-ui, -apple-system, sans-serif' }}
            >
              Aviator
            </span>
          </div>

          <div className="flex items-center gap-1.5 min-w-0 shrink-0">
            <span className="text-white font-bold text-[13px] tabular-nums whitespace-nowrap shrink-0 mr-0.5">
              {formatMoney(balance)} BDT
            </span>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setChatOpen((o) => !o);
              }}
              aria-label="Live Chat"
              className="w-8 h-8 rounded-full bg-[#242529] hover:bg-[#31333A] flex items-center justify-center text-[#D1D5DB] cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-[16px] h-[16px]" fill="currentColor">
                <path d="M12 3C6.5 3 2 6.8 2 11.4c0 2.5 1.3 4.8 3.5 6.4-.2 1.2-.8 2.4-1.6 3.3 1.8-.1 3.7-.7 5.2-1.8.9.2 1.9.3 2.9.3 5.5 0 10-3.8 10-8.4S17.5 3 12 3z" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => {
                setChatOpen(false);
                setMenuOpen((o) => !o);
              }}
              aria-label="Menu"
              className="w-8 h-8 rounded-full bg-[#242529] hover:bg-[#31333A] flex items-center justify-center text-[#D1D5DB] cursor-pointer"
            >
              <svg viewBox="0 0 24 24" className="w-[16px] h-[16px]" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
              </svg>
            </button>
          </div>
        </div>

        {/* Scrollable Game Body */}
        <div className="flex-1 overflow-y-auto px-2 pt-2 pb-4 space-y-2.5 bg-[#0E0F11]">
          {/* Multiplier History Strip + Dropdown Toggle */}
          <div className="relative">
            <div className="flex items-center gap-1.5 px-1">
              <div className="flex-1 flex items-center gap-3 overflow-x-auto no-scrollbar py-0.5">
                {market.history.slice(0, 14).map((val, idx) => (
                  <span
                    key={`${val}-${idx}`}
                    className="text-[13px] font-bold tabular-nums shrink-0"
                    style={{ color: getMultColor(val) }}
                  >
                    {formatMult(val)}
                  </span>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setHistoryOpen((o) => !o)}
                aria-label="Round History"
                className="shrink-0 w-9 h-6 rounded-full bg-[#1F2024] border border-[#34363C] flex items-center justify-center text-[#A8ADB8] hover:text-white cursor-pointer"
              >
                <span className="text-[13px] font-bold leading-none -mt-1">•••</span>
              </button>
            </div>

            {historyOpen && (
              <div className="absolute inset-x-0 top-0 z-30 rounded-[16px] bg-[#1B1C20]/98 border border-[#31333A] shadow-[0_18px_40px_rgba(0,0,0,0.75)] overflow-hidden">
                <div className="flex items-center justify-between px-3.5 py-2 border-b border-[#2C2E34] bg-[#212227]">
                  <span className="text-[#C8CCD4] text-[13.5px] font-semibold">
                    রাউন্ডের ইতিহাস
                  </span>
                  <button
                    type="button"
                    onClick={() => setHistoryOpen(false)}
                    aria-label="Close History"
                    className="text-[#9CA3AF] hover:text-white text-[19px] leading-none px-1 cursor-pointer"
                  >
                    ×
                  </button>
                </div>
                <div className="grid grid-cols-7 gap-y-2 gap-x-1 px-3 py-3 max-h-[168px] overflow-y-auto">
                  {market.history.slice(0, 35).map((val, idx) => (
                    <span
                      key={`exp-${val}-${idx}`}
                      className="text-[12px] font-bold tabular-nums text-center"
                      style={{ color: getMultColor(val) }}
                    >
                      {formatMult(val)}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Live Cash-Out Green Celebration Banner */}
          {cashoutBanner && (
            <div className="rounded-full bg-[#154512] border border-[#35C419] px-4 py-1.5 flex items-center justify-between shadow-[0_6px_22px_rgba(40,169,9,0.35)]">
              <div className="text-[12.5px] text-white font-semibold">
                আপনি ক্যাশ আউট করেছেন!{' '}
                <span className="text-[#8BF272] tabular-nums">
                  {formatMult(cashoutBanner.mult)}
                </span>
              </div>
              <div className="rounded-full bg-[#28A909] px-2.5 py-0.5 text-white font-bold text-[12px] tabular-nums">
                +{formatMoney(cashoutBanner.win)} BDT
              </div>
            </div>
          )}

          {/* Real SPRIBE Flight Canvas with 60fps monotonic physics */}
          <AviatorCanvas
            phase={market.phase}
            multiplier={market.multiplier}
            takeoffAtMs={market.takeoffAtMs}
            crashAtMs={market.crashAtMs}
            waitProgress={market.waitProgress}
            animationEnabled={settings.animation}
            livePlayers={market.livePlayers}
            avatars={avatars}
            showReconnectToast={showReconnectToast}
            errorToast={canvasErrorToast}
            onDismissErrorToast={() => setCanvasErrorToast(null)}
          />

          {/* Dual Bet Panels (hide panel 2 cleanly when collapsed matching screenshot 0fdda640.jpg) */}
          <div className="space-y-2.5">
            {renderBetPanel(0)}
            {!panel2Collapsed && renderBetPanel(1)}
          </div>

          {/* 3-Tab Live Bets / Previous / Top Section */}
          <div className="rounded-[18px] bg-[#16171A] border border-[#242529] overflow-hidden mt-1">
            <div className="p-2 bg-[#141518]">
              <div className="grid grid-cols-3 rounded-full bg-[#0C0D0F] p-[3px]">
                {[
                  { key: 'all' as const, label: 'সকল বাজি' },
                  { key: 'prev' as const, label: 'পূর্ববর্তী' },
                  { key: 'top' as const, label: 'শীর্ষ' },
                ].map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setFeedTab(t.key)}
                    className={`py-1.5 rounded-full text-[13px] font-medium transition-colors cursor-pointer ${
                      feedTab === t.key
                        ? 'bg-[#2B2C32] text-white'
                        : 'text-[#8B9099] hover:text-white/80'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {feedTab === 'all' && (
              <div>
                <div className="px-3 pt-1 pb-2.5 border-b border-[#242529]">
                  <div className="flex items-end justify-between">
                    <div>
                      <div className="flex items-center -space-x-2 mb-1">
                        {avatars.slice(0, 3).map((src, i) => (
                          <img
                            key={`sum-${src}-${i}`}
                            src={src}
                            alt=""
                            className="w-6 h-6 rounded-full object-cover border-[1.5px] border-[#28A909]"
                          />
                        ))}
                      </div>
                      <div className="text-[13px] tabular-nums">
                        <span className="text-white font-semibold">
                          {market.cashedCount}/{market.totalRoundBets}
                        </span>{' '}
                        <span className="text-[#8B9099]">বেটস</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-white font-bold text-[19px] tabular-nums leading-tight">
                        {formatMoney(market.totalWinDisplay)}
                      </div>
                      <div className="text-[#8B9099] text-[12px]">মোট জয় BDT</div>
                    </div>
                  </div>
                  <div className="w-full h-[5px] rounded-full bg-[#292B30] overflow-hidden mt-2">
                    <div
                      className="h-full bg-[#28A909] rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.max(
                            4,
                            (market.cashedCount / Math.max(1, market.totalRoundBets)) * 100
                          )
                        )}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-[1.25fr_1fr_0.75fr_1fr] px-3 py-2 text-[11.5px] text-[#7F848F]">
                  <span>প্লেয়ার</span>
                  <span className="text-right">বেট BDT</span>
                  <span className="text-center">X</span>
                  <span className="text-right">জয় BDT</span>
                </div>

                <div className="px-1.5 pb-2 space-y-1 max-h-[380px] overflow-y-auto">
                  {market.liveBets.map((row) => (
                    <div
                      key={row.id}
                      className={`grid grid-cols-[1.25fr_1fr_0.75fr_1fr] items-center px-2 py-1.5 rounded-[10px] text-[13px] tabular-nums transition-colors ${
                        row.cashedOut
                          ? 'bg-[#123813] border border-[#225C20]'
                          : row.isMe
                            ? 'bg-[#262313] border border-[#D07206]'
                            : 'bg-[#1A1B1F] border border-transparent'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <img
                          src={row.avatar}
                          alt=""
                          className="w-7 h-7 rounded-full object-cover shrink-0 border border-white/10"
                        />
                        <span className="text-[#D1D5DB] truncate text-[12.5px]">
                          {row.isMe ? 'আপনি' : row.name}
                        </span>
                      </div>
                      <span
                        className={`text-right font-medium ${
                          row.cashedOut ? 'text-[#C8E6C9]' : 'text-[#E5E7EB]'
                        }`}
                      >
                        {formatMoney(row.bet)}
                      </span>
                      <span
                        className="text-center font-bold text-[12.5px]"
                        style={{
                          color:
                            row.cashedOut && row.cashoutMult
                              ? getMultColor(row.cashoutMult)
                              : 'transparent',
                        }}
                      >
                        {row.cashedOut && row.cashoutMult
                          ? formatMult(row.cashoutMult)
                          : '—'}
                      </span>
                      <span
                        className={`text-right font-semibold ${
                          row.cashedOut ? 'text-[#C8E6C9]' : 'text-transparent'
                        }`}
                      >
                        {row.cashedOut ? formatMoney(row.win) : '—'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {feedTab === 'prev' && (
              <div className="px-2 pb-2">
                <div className="rounded-[14px] bg-[#1D1E23] border border-[#2B2D34] py-3 text-center mb-2">
                  <div className="text-[#9CA3AF] text-[12.5px] font-medium">
                    রাউন্ড ফলাফল
                  </div>
                  <div
                    className="font-black tabular-nums leading-tight mt-0.5"
                    style={{
                      fontSize: '28px',
                      color: getMultColor(market.prevCrashMult),
                    }}
                  >
                    {formatMult(market.prevCrashMult)}
                  </div>
                </div>

                <div className="grid grid-cols-[1.25fr_1fr_0.75fr_1fr] px-2 py-1.5 text-[11.5px] text-[#7F848F]">
                  <span>প্লেয়ার</span>
                  <span className="text-right">বেট BDT</span>
                  <span className="text-center">X</span>
                  <span className="text-right">জয় BDT</span>
                </div>

                <div className="space-y-1 max-h-[340px] overflow-y-auto">
                  {market.prevBets.map((row) => (
                    <div
                      key={`prev-${row.id}`}
                      className={`grid grid-cols-[1.25fr_1fr_0.75fr_1fr] items-center px-2 py-1.5 rounded-[10px] text-[13px] tabular-nums ${
                        row.cashedOut
                          ? 'bg-[#123813] border border-[#225C20]'
                          : 'bg-[#1A1B1F]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <img
                          src={row.avatar}
                          alt=""
                          className="w-7 h-7 rounded-full object-cover shrink-0 border border-white/10"
                        />
                        <span className="text-[#D1D5DB] truncate text-[12.5px]">
                          {row.isMe ? 'আপনি' : row.name}
                        </span>
                      </div>
                      <span className="text-right text-[#E5E7EB]">
                        {formatMoney(row.bet)}
                      </span>
                      <span
                        className="text-center font-bold text-[12.5px]"
                        style={{
                          color:
                            row.cashedOut && row.cashoutMult
                              ? getMultColor(row.cashoutMult)
                              : '#6B7280',
                        }}
                      >
                        {row.cashedOut && row.cashoutMult
                          ? formatMult(row.cashoutMult)
                          : '—'}
                      </span>
                      <span
                        className={`text-right font-semibold ${
                          row.cashedOut ? 'text-[#C8E6C9]' : 'text-[#6B7280]'
                        }`}
                      >
                        {row.cashedOut ? formatMoney(row.win) : '—'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {feedTab === 'top' && (
              <div className="px-2 pb-2.5 space-y-2">
                <div className="grid grid-cols-3 rounded-full bg-[#101114] p-[3px]">
                  {[
                    { key: 'x' as const, label: 'এক্স' },
                    { key: 'win' as const, label: 'জয়' },
                    { key: 'rounds' as const, label: 'রাউন্ডস' },
                  ].map((m) => (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => setTopMetric(m.key)}
                      className={`py-1.5 rounded-full text-[12.5px] font-medium cursor-pointer ${
                        topMetric === m.key
                          ? 'bg-[#2C2E34] text-white'
                          : 'text-[#8B9099]'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-3 rounded-full bg-[#101114] p-[3px]">
                  {[
                    { key: 'day' as const, label: 'দিন' },
                    { key: 'month' as const, label: 'মাস' },
                    { key: 'year' as const, label: 'বছর' },
                  ].map((pr) => (
                    <button
                      key={pr.key}
                      type="button"
                      onClick={() => setTopPeriod(pr.key)}
                      className={`py-1.5 rounded-full text-[12.5px] font-medium cursor-pointer ${
                        topPeriod === pr.key
                          ? 'bg-[#2C2E34] text-white'
                          : 'text-[#8B9099]'
                      }`}
                    >
                      {pr.label}
                    </button>
                  ))}
                </div>

                {topMetric === 'rounds' ? (
                  /* EXACT Top Rounds table matching screenshot b47d3bc5.jpg */
                  <div className="space-y-1.5 pt-0.5">
                    <div className="grid grid-cols-[1.2fr_1fr_36px] items-center px-2.5 py-1 text-[11.5px] text-[#8B9099] font-medium">
                      <span>তারিখ ও সময়</span>
                      <span className="text-center">X</span>
                      <span />
                    </div>
                    {filteredTopRounds.map((rd) => (
                      <div
                        key={rd.id}
                        className="grid grid-cols-[1.2fr_1fr_36px] items-center px-3 py-2.5 rounded-[12px] bg-[#1D1E22] border border-[#2A2C32] tabular-nums"
                      >
                        <span className="text-[#B8BCC6] text-[13px] font-medium">
                          {rd.dateTime}
                        </span>
                        <span
                          className="text-center font-bold text-[15px]"
                          style={{ color: rd.multiplier >= 10 ? '#C017B4' : '#913EF8' }}
                        >
                          {rd.multiplier.toLocaleString('en-US', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                          x
                        </span>
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={() => setModal('provablyFair')}
                            aria-label="Provably Fair"
                            className="w-7 h-7 rounded-full bg-[#27292F] border border-[#383A42] flex items-center justify-center text-[#9CA3AF] hover:text-[#35C419] cursor-pointer"
                          >
                            <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="1.9">
                              <path d="M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3z" />
                              <path d="M9 12l2 2 4-4" />
                            </svg>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                <div className="space-y-2">
                  {filteredTop.map((card) => (
                    <div
                      key={card.id}
                      className="rounded-[14px] bg-[#1B1C20] border border-[#2B2D34] p-3"
                    >
                      <div className="flex items-center justify-between mb-2.5">
                        <div className="flex items-center gap-2.5">
                          <img
                            src={card.avatar}
                            alt=""
                            className="w-10 h-10 rounded-full object-cover border border-white/15"
                          />
                          <div>
                            <div className="text-white font-semibold text-[14px] leading-tight">
                              {card.name}
                            </div>
                            <div className="text-[#8B9099] text-[12px] tabular-nums">
                              {card.date}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setChatOpen(true)}
                            aria-label="Chat"
                            className="w-8 h-8 rounded-full bg-[#26282E] border border-[#35373F] flex items-center justify-center text-[#9CA3AF] hover:text-white cursor-pointer"
                          >
                            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                              <path d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z" />
                            </svg>
                          </button>
                          <button
                            type="button"
                            onClick={() => setModal('provablyFair')}
                            aria-label="Provably Fair"
                            className="w-8 h-8 rounded-full bg-[#26282E] border border-[#35373F] flex items-center justify-center text-[#9CA3AF] hover:text-[#35C419] cursor-pointer"
                          >
                            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                              <path d="M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3z" />
                              <path d="M9 12l2 2 4-4" />
                            </svg>
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-[12.5px] tabular-nums">
                        <div className="flex items-center justify-between">
                          <span className="text-[#8B9099]">বেট BDT</span>
                          <span className="text-white font-semibold">
                            {formatMoney(card.bet)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-[#8B9099]">ফলাফল</span>
                          <span className="text-[#D938B8] font-bold">
                            {card.result.toLocaleString('en-US', {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                            x
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-[#8B9099]">জয় BDT</span>
                          <span className="text-white font-semibold">
                            {formatMoney(card.win)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-[#8B9099]">সর্বাধিক রাউন্ড।</span>
                          <span className="text-[#C017B4] font-bold">
                            {card.maxRound.toLocaleString('en-US', {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                            x
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                )}
              </div>
            )}

            <div className="px-3 py-2.5 bg-[#111214] border-t border-[#232428] flex items-center justify-between">
              <button
                type="button"
                onClick={() => setModal('provablyFair')}
                className="flex items-center gap-1.5 text-[#8B9099] hover:text-white text-[12px] cursor-pointer"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#9CA3AF]" fill="currentColor">
                  <path d="M12 2L4 5v6c0 5.5 3.8 10.7 8 12 4.2-1.3 8-6.5 8-12V5l-8-3zm-1.1 14L7 12.1l1.4-1.4 2.5 2.5 4.7-4.7 1.4 1.4-6.1 6.1z" />
                </svg>
                <span>Provably Fair Game</span>
              </button>
              <div className="text-[11.5px] text-[#6B7280]">
                Powered by <span className="text-[#C8CCD4] font-black tracking-wide">SPRIBE</span>
              </div>
            </div>
          </div>
        </div>

        {chatOpen && (
          <AviatorChatDrawer
            messages={chatMessages}
            onlineCount={onlineCount}
            onToggleLike={handleToggleLike}
            onSendMessage={handleSendChat}
            onClose={() => setChatOpen(false)}
          />
        )}
      </div>

      {menuOpen && (
        <AviatorMenuDropdown
          uidDisplay={uidDisplay}
          avatarSrc={selectedAvatar}
          settings={settings}
          onToggleSetting={handleToggleSetting}
          onOpenModal={(m) => {
            setMenuOpen(false);
            setModal(m);
          }}
          onGoHome={() => {
            setMenuOpen(false);
            aviatorAudio.stopAll();
            onBack();
          }}
          onClose={() => setMenuOpen(false)}
        />
      )}

      <AviatorInfoModal
        modal={modal}
        avatars={avatars}
        selectedAvatar={selectedAvatar}
        onSelectAvatar={setSelectedAvatar}
        myBets={myBets}
        serverSeed={market.serverSeed}
        clientSeed={market.clientSeed}
        nonce={market.nonce}
        onRegenerateSeed={() => aviatorMarketEngine.regenerateClientSeed()}
        onOpenModal={(m) => setModal(m)}
        onOpenChat={() => setChatOpen(true)}
        onClose={() => setModal(null)}
      />
    </div>
  );
};
