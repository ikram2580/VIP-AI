import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Dices,
  Flame,
  HelpCircle,
  Repeat2,
  Snowflake,
  X,
} from 'lucide-react';
import type { Lang } from './WinGoView';

const BASE = import.meta.env.BASE_URL;
const BALL_SRCS = Array.from({ length: 10 }, (_, n) => `${BASE}assets/wingo-ball-${n}.png`);

export interface EnergyBoostRoundData {
  period: string;
  energyAvailable: number;
  energyEarned: number;
  energySpent: number;
  unlocked: boolean;
  userBoosts: number[]; // length 10
  top3Numbers: [number, number, number]; // [gold, silver, bronze]
}

interface WinGoEnergyBoostProps {
  lang: Lang;
  modeLabel: string;
  period: string;
  remaining: number;
  energyAvailable: number;
  energyEarned: number;
  energySpent: number;
  unlocked: boolean;
  userBoosts: number[];
  lastRoundBoosts: number[];
  onSpendEnergy: (deltas: number[]) => void;
  onTop3Change?: (top3: [number, number, number]) => void;
  onToast: (msg: string) => void;
}

const JACKPOT_WINNERS = [
  { name: 'OI2A****QYN', amount: '1,465,874.00' },
  { name: 'NCMD****861', amount: '783,103.00' },
  { name: 'YY0S****BAF', amount: '1,150,753.00' },
  { name: 'KPLR****392', amount: '942,510.00' },
];

const TOUR_STORAGE_KEY = 'hgnice_energy_tour_seen_v1';
const STEP_OPTIONS = [1, 3, 5, 10];

function seededRand(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function getBaseWeights(period: string): number[] {
  let hash = 0;
  for (let i = 0; i < period.length; i++) {
    hash = (hash * 31 + period.charCodeAt(i)) >>> 0;
  }
  return Array.from({ length: 10 }, (_, n) => {
    const r = seededRand(hash + n * 17 + 3);
    return Math.round(5 + r * 14);
  });
}

const LightningSvg: React.FC<{ size?: number; className?: string }> = ({
  size = 24,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 32 32"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="hgBoltFill" x1="6" y1="3" x2="26" y2="29" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#FFF07C" />
        <stop offset="50%" stopColor="#FFD000" />
        <stop offset="100%" stopColor="#F59E0B" />
      </linearGradient>
    </defs>
    <path
      d="M19.8 2.5L6.2 17.6H15.3L12.2 29.5L25.8 14.4H16.7L19.8 2.5Z"
      fill="url(#hgBoltFill)"
      stroke="#D97706"
      strokeWidth="0.9"
      strokeLinejoin="round"
    />
  </svg>
);

const MedalIcon: React.FC<{ rank: 1 | 2 | 3; size?: number; className?: string }> = ({
  rank,
  size = 22,
  className = '',
}) => {
  const palette =
    rank === 1
      ? {
          rim: '#E29E1B',
          top: '#FFE680',
          mid: '#F5B727',
          ribbon: '#E03E36',
          txt: '#7C4200',
        }
      : rank === 2
      ? {
          rim: '#6B7280',
          top: '#F3F4F6',
          mid: '#B6C0CC',
          ribbon: '#3B5998',
          txt: '#334155',
        }
      : {
          rim: '#8C5324',
          top: '#F0BC8E',
          mid: '#C77F45',
          ribbon: '#8B4513',
          txt: '#4A2508',
        };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 30"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path d="M9 17L5.5 28L11.5 25L14 29L14 17H9Z" fill={palette.ribbon} />
      <path d="M19 17L22.5 28L16.5 25L14 29L14 17H19Z" fill={palette.ribbon} opacity="0.88" />
      <circle cx="14" cy="11.5" r="9.5" fill={palette.rim} />
      <circle cx="14" cy="11.5" r="7.8" fill={palette.mid} />
      <circle cx="14" cy="11.5" r="6.2" fill={palette.top} opacity="0.55" />
      <text
        x="14"
        y="15"
        textAnchor="middle"
        fontSize="10"
        fontWeight="900"
        fill={palette.txt}
        fontFamily="system-ui, -apple-system, sans-serif"
      >
        {rank}
      </text>
    </svg>
  );
};

export const WinGoEnergyBoost: React.FC<WinGoEnergyBoostProps> = ({
  lang,
  modeLabel,
  period,
  remaining,
  energyAvailable,
  energyEarned,
  energySpent,
  unlocked,
  userBoosts,
  lastRoundBoosts,
  onSpendEnergy,
  onTop3Change,
  onToast,
}) => {
  const isBn = lang === 'bn';
  const [open, setOpen] = useState(false);
  const [tourStep, setTourStep] = useState<number | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [jackpotIdx, setJackpotIdx] = useState(0);
  const [pulseBoosts, setPulseBoosts] = useState<number[]>(() =>
    Array.from({ length: 10 }, () => 0)
  );
  const [rankDeltas, setRankDeltas] = useState<number[]>(() =>
    Array.from({ length: 10 }, () => 0)
  );
  const btnRef = React.useRef<HTMLButtonElement | null>(null);
  const dragStateRef = React.useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origRight: number;
    origBottom: number;
    moved: boolean;
  } | null>(null);
  const [btnPos, setBtnPos] = useState<{ right: number; bottom: number }>({
    right: 9,
    bottom: 162,
  });

  const handleBtnPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origRight: btnPos.right,
      origBottom: btnPos.bottom,
      moved: false,
    };
  };

  const handleBtnPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const st = dragStateRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    if (Math.hypot(dx, dy) > 5) st.moved = true;
    if (!st.moved) return;
    const parent = btnRef.current?.offsetParent as HTMLElement | null;
    const maxW = parent ? parent.clientWidth - 60 : 340;
    const maxH = parent ? parent.clientHeight - 108 : 620;
    const nextRight = Math.max(4, Math.min(maxW, st.origRight - dx));
    const nextBottom = Math.max(12, Math.min(maxH, st.origBottom - dy));
    setBtnPos({ right: nextRight, bottom: nextBottom });
  };

  const handleBtnPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    const st = dragStateRef.current;
    if (!st || st.pointerId !== e.pointerId) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore release errors
    }
    const wasDrag = st.moved;
    dragStateRef.current = null;
    if (!wasDrag) {
      handleOpen();
    }
  };

  const stepAmount = STEP_OPTIONS[stepIdx];

  // Rotate jackpot headline cleanly every 5s while sheet is open
  useEffect(() => {
    if (!open) return;
    const t = window.setInterval(() => {
      setJackpotIdx((i) => (i + 1) % JACKPOT_WINNERS.length);
    }, 5000);
    return () => window.clearInterval(t);
  }, [open]);

  // Reset pulse drift when round period changes
  useEffect(() => {
    setPulseBoosts(Array.from({ length: 10 }, () => 0));
    setRankDeltas(Array.from({ length: 10 }, () => 0));
  }, [period]);

  // Gentle organic ranking motion during round so the pool feels alive
  useEffect(() => {
    if (remaining <= 0) return;
    const id = window.setInterval(() => {
      setPulseBoosts((prev) => {
        const next = [...prev];
        const idx = Math.floor(Math.random() * 10);
        next[idx] = Math.min(28, next[idx] + Math.floor(1 + Math.random() * 4));
        return next;
      });
    }, 3500);
    return () => window.clearInterval(id);
  }, [remaining > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  const baseWeights = useMemo(() => getBaseWeights(period), [period]);

  const rankingData = useMemo(() => {
    const scores = baseWeights.map((w, n) => w + pulseBoosts[n] + (userBoosts[n] || 0) * 3);
    const total = Math.max(1, scores.reduce((a, b) => a + b, 0));
    const percentages = scores.map((s) => Math.max(4, Math.round((s / total) * 100)));
    const sorted = scores
      .map((s, n) => ({ n, s }))
      .sort((a, b) => b.s - a.s || a.n - b.n);
    const rankMap: Record<number, 1 | 2 | 3> = {};
    if (sorted[0]) rankMap[sorted[0].n] = 1;
    if (sorted[1]) rankMap[sorted[1].n] = 2;
    if (sorted[2]) rankMap[sorted[2].n] = 3;
    const top3: [number, number, number] = [
      sorted[0]?.n ?? 0,
      sorted[1]?.n ?? 1,
      sorted[2]?.n ?? 2,
    ];
    return { scores, percentages, rankMap, top3 };
  }, [baseWeights, pulseBoosts, userBoosts]);

  // Keep WinGoView informed of live top-3 numbers for bonus payout settlement
  const top3Key = rankingData.top3.join('-');
  useEffect(() => {
    onTop3Change?.(rankingData.top3);
  }, [top3Key]); // eslint-disable-line react-hooks/exhaustive-deps

  // Track subtle rank up/down deltas for display arrows
  const prevTopKeyRef = React.useRef<string>('');
  useEffect(() => {
    if (prevTopKeyRef.current && prevTopKeyRef.current !== top3Key) {
      const oldOrder = prevTopKeyRef.current.split('-').map(Number);
      setRankDeltas((prev) => {
        const next = [...prev];
        rankingData.top3.forEach((n, idx) => {
          const oldIdx = oldOrder.indexOf(n);
          if (oldIdx === -1) next[n] = Math.max(1, 3 - idx);
          else if (oldIdx > idx) next[n] = oldIdx - idx;
          else if (oldIdx < idx) next[n] = oldIdx - idx;
        });
        return next;
      });
    }
    prevTopKeyRef.current = top3Key;
  }, [top3Key, rankingData.top3]);

  const handleOpen = () => {
    setOpen(true);
    try {
      if (localStorage.getItem(TOUR_STORAGE_KEY) !== '1') {
        setTourStep(1);
      }
    } catch {
      // ignore storage error
    }
  };

  const closeTour = () => {
    setTourStep(null);
    try {
      localStorage.setItem(TOUR_STORAGE_KEY, '1');
    } catch {
      // ignore storage error
    }
  };

  const canBoostNow = unlocked && energyAvailable > 0 && remaining > 0;
  const isFinalBoost = remaining <= 10;

  const ensureCanBoost = (): boolean => {
    if (!unlocked) {
      onToast(
        isBn
          ? 'বুস্ট আনলক করতে একটি নাম্বারে বেট করুন'
          : 'Bet on a number to unlock boosting'
      );
      return false;
    }
    if (energyAvailable <= 0) {
      onToast(
        isBn
          ? 'পর্যাপ্ত এনার্জি নেই, আরও বেট করে এনার্জি অর্জন করুন'
          : 'Not enough energy. Place bets on numbers to earn energy.'
      );
      return false;
    }
    if (remaining <= 0) {
      onToast(isBn ? 'রাউন্ড শেষ হচ্ছে' : 'Round closing');
      return false;
    }
    return true;
  };

  const handleBoostSingle = (num: number) => {
    if (!ensureCanBoost()) return;
    const spend = Math.min(energyAvailable, stepAmount);
    const deltas = Array.from({ length: 10 }, () => 0);
    deltas[num] = spend;
    onSpendEnergy(deltas);
    onToast(
      isBn
        ? `নাম্বার ${num}-এ +${spend} এনার্জি বুস্ট করা হয়েছে`
        : `Boosted #${num} with +${spend} energy`
    );
  };

  const handleRandom5 = () => {
    if (!ensureCanBoost()) return;
    const pool = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const chosen = pool.slice(0, 5);
    let left = Math.min(energyAvailable, stepAmount * 5);
    const deltas = Array.from({ length: 10 }, () => 0);
    let idx = 0;
    while (left > 0) {
      deltas[chosen[idx % chosen.length]] += 1;
      left -= 1;
      idx += 1;
    }
    onSpendEnergy(deltas);
    onToast(
      isBn
        ? `র‍্যান্ডম ৫টি নাম্বারে এনার্জি বুস্ট করা হয়েছে`
        : `Boosted 5 random numbers`
    );
  };

  const handleRepeat = () => {
    if (!ensureCanBoost()) return;
    const totalPrev = lastRoundBoosts.reduce((a, b) => a + b, 0);
    if (totalPrev <= 0) return;
    let left = energyAvailable;
    const deltas = Array.from({ length: 10 }, () => 0);
    for (let n = 0; n < 10 && left > 0; n++) {
      if (lastRoundBoosts[n] > 0) {
        const take = Math.min(left, lastRoundBoosts[n]);
        deltas[n] = take;
        left -= take;
      }
    }
    onSpendEnergy(deltas);
    onToast(
      isBn ? 'আগের রাউন্ডের বুস্ট পুনরায় প্রয়োগ করা হয়েছে' : 'Repeated previous round boost'
    );
  };

  const handleHot3 = () => {
    if (!ensureCanBoost()) return;
    const hot = [...rankingData.top3];
    let left = Math.min(energyAvailable, stepAmount * 3);
    const deltas = Array.from({ length: 10 }, () => 0);
    let idx = 0;
    while (left > 0) {
      deltas[hot[idx % hot.length]] += 1;
      left -= 1;
      idx += 1;
    }
    onSpendEnergy(deltas);
    onToast(
      isBn
        ? `টপ ৩ হট নাম্বারে এনার্জি বুস্ট করা হয়েছে`
        : `Boosted Hot 3 numbers (${hot.join(', ')})`
    );
  };

  const handleCold3 = () => {
    if (!ensureCanBoost()) return;
    const cold = rankingData.scores
      .map((s, n) => ({ n, s }))
      .sort((a, b) => a.s - b.s || a.n - b.n)
      .slice(0, 3)
      .map((x) => x.n);
    let left = Math.min(energyAvailable, stepAmount * 3);
    const deltas = Array.from({ length: 10 }, () => 0);
    let idx = 0;
    while (left > 0) {
      deltas[cold[idx % cold.length]] += 1;
      left -= 1;
      idx += 1;
    }
    onSpendEnergy(deltas);
    onToast(
      isBn
        ? `কোল্ড ৩টি নাম্বারে এনার্জি বুস্ট করা হয়েছে`
        : `Boosted Cold 3 numbers (${cold.join(', ')})`
    );
  };

  const hasLastBoosts = lastRoundBoosts.reduce((a, b) => a + b, 0) > 0;
  const jackpot = JACKPOT_WINNERS[jackpotIdx];

  const renderBall = (n: number, pctPosition: 'above' | 'below') => {
    const rank = rankingData.rankMap[n];
    const pct = rankingData.percentages[n];
    const delta = rankDeltas[n];
    const isTop = Boolean(rank);
    const ringClass =
      rank === 1
        ? 'ring-[2.5px] ring-[#F5C542] shadow-[0_0_10px_rgba(245,197,66,0.5)]'
        : rank === 2
        ? 'ring-[2.5px] ring-[#B6C0CC] shadow-[0_0_8px_rgba(148,163,184,0.45)]'
        : rank === 3
        ? 'ring-[2.5px] ring-[#C77F45] shadow-[0_0_8px_rgba(199,127,69,0.4)]'
        : '';

    const pctColor =
      rank === 1
        ? 'text-[#D69E14] font-extrabold text-[15px]'
        : isTop
        ? 'text-[#1E2430] font-extrabold text-[14.5px]'
        : 'text-[#6B7280] font-semibold text-[12px]';

    const pctRow = (
      <div className="flex items-center justify-center gap-[3px] min-h-[19px]">
        {!isTop && delta > 0 && (
          <span className="inline-flex items-center gap-[1px] px-[4px] py-[1px] rounded-full bg-[#DCFCE7] text-[#16A34A] text-[9.5px] font-bold leading-none">
            <ArrowUp size={8} strokeWidth={3} />
            {delta}
          </span>
        )}
        {!isTop && delta < 0 && (
          <span className="inline-flex items-center gap-[1px] px-[4px] py-[1px] rounded-full bg-[#FEE2E2] text-[#DC2626] text-[9.5px] font-bold leading-none">
            <ArrowDown size={8} strokeWidth={3} />
            {Math.abs(delta)}
          </span>
        )}
        <span className={`tabular-nums leading-none ${pctColor}`}>{pct}%</span>
      </div>
    );

    return (
      <button
        key={n}
        type="button"
        onClick={() => handleBoostSingle(n)}
        className="flex flex-col items-center gap-1 cursor-pointer active:scale-95 transition-transform outline-none"
      >
        {pctPosition === 'above' && pctRow}
        <div
          className={`relative w-[50px] h-[50px] rounded-full flex items-center justify-center ${ringClass}`}
        >
          <img
            src={BALL_SRCS[n]}
            alt={`${n}`}
            draggable={false}
            className="w-[46px] h-[46px] object-contain pointer-events-none select-none"
          />
          {rank && (
            <div className="absolute -top-1.5 -right-2 drop-shadow-[0_2px_4px_rgba(0,0,0,0.28)] pointer-events-none">
              <MedalIcon rank={rank} size={23} />
            </div>
          )}
          {userBoosts[n] > 0 && (
            <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-[5px] py-[1px] rounded-full bg-[#F95959] text-white text-[9px] font-bold leading-none shadow-sm">
              +{userBoosts[n]}
            </span>
          )}
        </div>
        {pctPosition === 'below' && pctRow}
      </button>
    );
  };

  return (
    <>
      {/* Floating circular glowing golden Energy Boost button (smoothly draggable X/Y inside Win Go) */}
      <button
        ref={btnRef}
        type="button"
        aria-label="Energy Boost"
        onPointerDown={handleBtnPointerDown}
        onPointerMove={handleBtnPointerMove}
        onPointerUp={handleBtnPointerUp}
        onPointerCancel={handleBtnPointerUp}
        style={{
          right: `${btnPos.right}px`,
          bottom: `${btnPos.bottom}px`,
          touchAction: 'none',
        }}
        className="absolute z-30 w-[56px] h-[56px] rounded-full p-0 flex items-center justify-center active:scale-95 transition-transform cursor-grab active:cursor-grabbing outline-none select-none"
      >
        <div className="relative w-full h-full rounded-full bg-white/95 p-[3px] shadow-[0_4px_14px_rgba(249,89,89,0.34)]">
          <div className="relative w-full h-full rounded-full bg-gradient-to-b from-[#F9A4A2] to-[#F38180] flex items-center justify-center overflow-hidden">
            {/* 4 warm yellow dashed rim segments matching dc9ff063.jpg */}
            <svg
              viewBox="0 0 64 64"
              className="absolute inset-0 w-full h-full pointer-events-none"
              aria-hidden="true"
            >
              <circle
                cx="32"
                cy="32"
                r="26"
                fill="none"
                stroke="#FDD485"
                strokeWidth="3.2"
                strokeDasharray="24 16.8"
                strokeDashoffset="12"
                strokeLinecap="butt"
              />
            </svg>
            <div className="relative z-10 drop-shadow-[2px_3px_2px_rgba(120,32,32,0.38)] -rotate-12">
              <LightningSvg size={32} />
            </div>
          </div>
        </div>
        {/* Top-right red circular energy count pill */}
        <span className="absolute -top-0.5 -right-0.5 min-w-[20px] h-[20px] px-1 rounded-full bg-[#F95252] text-white text-[11px] font-bold leading-none flex items-center justify-center shadow-[0_2px_6px_rgba(249,82,82,0.4)] border border-white/70 tabular-nums">
          {energyAvailable}
        </span>
      </button>

      {/* Bottom Sheet Modal (matching af1165d7.jpg + 4-step tour screenshots) */}
      {open && (
        <div
          className="absolute inset-0 z-50 flex flex-col justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Energy Boost"
        >
          {/* Backdrop */}
          <div
            onClick={() => {
              if (tourStep === null) setOpen(false);
            }}
            className={`absolute inset-0 transition-colors ${
              tourStep !== null ? 'bg-black/62' : 'bg-black/48'
            }`}
          />

          {/* Floating coral Tour Navigation Bar (matching 7e733a63 / 1d5c70d1 / 13317106 / b24b8b08) */}
          {tourStep !== null && (
            <div className="relative z-50 mx-3 mb-4 rounded-[18px] bg-[#FA6D6D] p-[6px] shadow-[0_10px_28px_rgba(0,0,0,0.3)] flex items-center gap-2">
              <button
                type="button"
                disabled={tourStep === 1}
                onClick={() => setTourStep((s) => (s && s > 1 ? s - 1 : 1))}
                className={`flex-1 h-[38px] rounded-[13px] font-semibold text-[14px] transition-colors cursor-pointer ${
                  tourStep === 1
                    ? 'bg-white/60 text-[#FA6D6D]/70 cursor-default'
                    : 'bg-white text-[#1E2430] active:scale-[0.98]'
                }`}
              >
                {isBn ? 'আগে' : 'Prev'}
              </button>
              <span className="min-w-[44px] h-[34px] px-2 rounded-full border border-white/55 text-white text-[12.5px] font-semibold flex items-center justify-center tabular-nums">
                {tourStep} / 4
              </span>
              <button
                type="button"
                onClick={() => {
                  if (tourStep < 4) setTourStep(tourStep + 1);
                  else closeTour();
                }}
                className="flex-1 h-[38px] rounded-[13px] bg-white text-[#F24B4B] font-bold text-[14px] active:scale-[0.98] cursor-pointer"
              >
                {tourStep === 4 ? (isBn ? 'সম্পন্ন' : 'Done') : isBn ? 'পরবর্তী' : 'Next'}
              </button>
              <button
                type="button"
                onClick={closeTour}
                className="px-2 text-white font-semibold text-[13px] active:opacity-80 cursor-pointer shrink-0"
              >
                {isBn ? 'স্কিপ' : 'Skip'}
              </button>
            </div>
          )}

          {/* Bottom Sheet Panel */}
          <div className="relative z-40 w-full max-h-[84%] rounded-t-[18px] bg-[#F7F8FC] overflow-hidden shadow-[0_-8px_28px_rgba(0,0,0,0.22)] flex flex-col">
            {/* Coral-red header */}
            <div className="shrink-0 h-[50px] bg-gradient-to-r from-[#FF7673] to-[#FF8E8A] px-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                <LightningSvg size={22} className="shrink-0 -rotate-12" />
                <span className="text-white font-bold text-[17.5px] leading-none tracking-[0.01em] truncate">
                  {isBn ? 'এনার্জি বুস্ট' : 'Energy Boost'}
                </span>
                <span className="text-white/85 text-[12.5px] font-medium truncate">
                  {modeLabel}
                </span>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  aria-label="How Energy Boost works"
                  onClick={() => setTourStep(1)}
                  className="w-[29px] h-[29px] rounded-full bg-white/22 text-white flex items-center justify-center active:bg-white/35 cursor-pointer"
                >
                  <HelpCircle size={18} strokeWidth={2.2} />
                </button>
                <button
                  type="button"
                  aria-label="Close"
                  onClick={() => {
                    setTourStep(null);
                    setOpen(false);
                  }}
                  className="w-[29px] h-[29px] rounded-full bg-white/22 text-white flex items-center justify-center active:bg-white/35 cursor-pointer"
                >
                  <X size={18} strokeWidth={2.4} />
                </button>
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="relative flex-1 overflow-y-auto px-3 py-3 flex flex-col gap-2.5">
              {/* Tour Step Dimmer Layer inside sheet */}
              {tourStep !== null && (
                <div className="absolute inset-0 bg-black/52 z-20 pointer-events-none" />
              )}

              {/* CARD 1: Energy Summary */}
              <div
                className={`relative rounded-[12px] bg-white px-3.5 py-2.5 shadow-[0_1px_6px_rgba(15,23,42,0.05)] ${
                  tourStep === 1
                    ? 'z-30 ring-[2px] ring-[#F9B916] shadow-[0_0_0_3px_rgba(255,255,255,0.9)]'
                    : ''
                }`}
              >
                <div className="flex items-baseline flex-wrap gap-x-2 gap-y-0.5">
                  <span className="text-[#EE7828] font-bold text-[14.5px] tabular-nums">
                    {isBn ? `এনার্জি: ${energyAvailable}` : `Energy: ${energyAvailable}`}
                  </span>
                  <span className="text-[#DF9358] text-[11.5px] font-medium">
                    {isBn
                      ? 'প্রতি নাম্বারে ১ম বেট +১০ · প্রতি ৳৫০ বাজিতে +১'
                      : '1st bet per number +10 · Every ৳50 wagered +1'}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between text-[12px]">
                  <span className="text-[#6B7280] font-medium">
                    {energySpent > 0
                      ? isBn
                        ? `ব্যবহৃত: ${energySpent} (বোনাসের জন্য যোগ্য)`
                        : `Used: ${energySpent} (Qualified)`
                      : ''}
                  </span>
                  <span className="text-[#1F2937] font-medium tabular-nums">
                    {isBn
                      ? `এই রাউন্ড ${Math.min(100, energyEarned)}/100`
                      : `This round ${Math.min(100, energyEarned)}/100`}
                  </span>
                </div>

                {tourStep === 1 && (
                  <div className="absolute left-0 right-0 top-[calc(100%+10px)] z-40 rounded-[14px] bg-white px-4 py-3 shadow-[0_10px_28px_rgba(0,0,0,0.28)]">
                    <div className="flex items-center gap-1.5 text-[#EE7828] font-bold text-[14px]">
                      <span className="w-[6px] h-[6px] rounded-full bg-[#EE7828]" />
                      <span>{isBn ? 'এনার্জি অর্জন করুন' : 'Earn energy'}</span>
                    </div>
                    <p className="mt-1 text-[#1E2430] text-[13px] leading-snug">
                      {isBn
                        ? 'প্রতি নাম্বারে ১ম বেট +১০ · প্রতি ৳৫০ বাজিতে +১ · প্রতি রাউন্ডে সর্বোচ্চ ১০০।'
                        : '1st bet per number +10 · Every ৳50 wagered +1 · max 100 per round.'}
                    </p>
                  </div>
                )}
              </div>

              {/* CARD 2: Unlock / Final Boost Status Bar */}
              <div
                className={`relative rounded-[12px] px-3 py-2.5 border flex items-center justify-between gap-2 ${
                  isFinalBoost
                    ? 'bg-gradient-to-r from-[#FFF6E6] to-[#FFECD3] border-[#F6B26B]'
                    : 'bg-[#FFF9F0] border-[#EED3AE]'
                } ${
                  tourStep === 2
                    ? 'z-30 ring-[2px] ring-[#F9B916] shadow-[0_0_0_3px_rgba(255,255,255,0.9)]'
                    : ''
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-[30px] h-[30px] rounded-full flex items-center justify-center shrink-0 ${
                      isFinalBoost
                        ? 'bg-gradient-to-b from-[#FFBA38] to-[#F97316]'
                        : 'bg-gradient-to-b from-[#FFE266] to-[#F5B014]'
                    }`}
                  >
                    <LightningSvg size={17} />
                  </div>
                  <div className="min-w-0">
                    {isFinalBoost && (
                      <p className="text-[12.5px] font-bold text-[#1E2430] leading-tight">
                        {isBn ? 'ফাইনাল বুস্ট' : 'Final boost'}
                      </p>
                    )}
                    <p
                      className={`leading-tight truncate ${
                        isFinalBoost
                          ? 'text-[11.5px] text-[#6B7280] font-medium'
                          : 'text-[13px] text-[#1E2430] font-bold'
                      }`}
                    >
                      {unlocked
                        ? isBn
                          ? 'যেকোনো নাম্বারে ট্যাপ করে এনার্জি বুস্ট করুন'
                          : 'Tap a number or quick action to boost'
                        : isBn
                        ? 'বুস্টিং আনলক করতে একটি নাম্বারে বেট করুন'
                        : 'Bet on a number to unlock boosting'}
                    </p>
                  </div>
                </div>
                <span
                  className={`shrink-0 min-w-[44px] h-[26px] px-2 rounded-[7px] text-white text-[13px] font-bold flex items-center justify-center tabular-nums shadow-sm ${
                    isFinalBoost ? 'bg-[#F97316]' : 'bg-[#F97B76]'
                  }`}
                >
                  {remaining}s
                </span>

                {tourStep === 2 && (
                  <div className="absolute left-0 right-0 top-[calc(100%+10px)] z-40 rounded-[14px] bg-white px-4 py-3 shadow-[0_10px_28px_rgba(0,0,0,0.28)]">
                    <div className="flex items-center gap-1.5 text-[#EE7828] font-bold text-[14px]">
                      <span className="w-[6px] h-[6px] rounded-full bg-[#EE7828]" />
                      <span>{isBn ? 'বেট এবং বুস্ট' : 'Bet and boost'}</span>
                    </div>
                    <p className="mt-1 text-[#1E2430] text-[13px] leading-snug">
                      {isBn
                        ? 'একটি নাম্বারে বেট করে আনলক করুন, তারপর আপনার পছন্দের নাম্বারে এনার্জি ব্যবহার করুন।'
                        : 'Bet on a number to unlock it, then spend energy on the numbers you back.'}
                    </p>
                  </div>
                )}
              </div>

              {/* CARD 3: Energy Ranking + Quick Buttons + Top 3 Bonus + Today's Jackpot */}
              <div
                className={`relative rounded-[14px] bg-white px-3 pt-3 pb-3.5 shadow-[0_1px_8px_rgba(15,23,42,0.06)] ${
                  tourStep === 3 ? 'z-30 shadow-[0_0_0_2px_rgba(255,255,255,0.92)]' : ''
                }`}
              >
                {tourStep === 3 && (
                  <div className="absolute left-0 right-0 bottom-[calc(100%+10px)] z-40 rounded-[14px] bg-white px-4 py-3 shadow-[0_10px_28px_rgba(0,0,0,0.28)]">
                    <div className="flex items-center gap-1.5 text-[#EE7828] font-bold text-[14px]">
                      <span className="w-[6px] h-[6px] rounded-full bg-[#EE7828]" />
                      <span>{isBn ? 'টপ ৩ + জয় = বোনাস' : 'Top 3 + win = bonus'}</span>
                    </div>
                    <p className="mt-1 text-[#1E2430] text-[13px] leading-snug">
                      {isBn
                        ? 'গোল্ড, সিলভার ও ব্রোঞ্জ নির্ধারিত হারে বোনাস দেয়। র‍্যাংকিং কখনো ড্র-কে প্রভাবিত করে না।'
                        : 'Gold, silver and bronze pay the bonus at the set rates. Ranking never affects the draw.'}
                    </p>
                  </div>
                )}

                <div className="leading-snug mb-3">
                  <span className="text-[15px] font-bold text-[#181D27] mr-1.5">
                    {isBn ? 'এনার্জি র‍্যাংকিং' : 'Energy Ranking'}
                  </span>
                  <span className="text-[11.5px] text-[#6B7280] font-medium">
                    {isBn
                      ? 'টপ ৩ + জয় = বোনাস · র‍্যাংকিং ড্র প্রভাবিত করে না'
                      : 'Top 3 + win = bonus · Ranking never affects the draw'}
                  </span>
                </div>

                {/* Top row: Numbers 0–4 */}
                <div className="grid grid-cols-5 gap-1">
                  {[0, 1, 2, 3, 4].map((n) => renderBall(n, 'below'))}
                </div>

                {/* Center Quick-Action Row */}
                <div className="my-3.5 grid grid-cols-[1fr_1fr_auto_1fr_1fr] items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleRandom5}
                    className={`h-[30px] rounded-[7px] border text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer active:scale-95 transition-transform ${
                      canBoostNow
                        ? 'bg-white border-[#F56C6C] text-[#F24B4B]'
                        : 'bg-[#FFF5F5] border-[#F8A8A8] text-[#E66060]'
                    }`}
                  >
                    <Dices size={13} strokeWidth={2.2} />
                    <span className="truncate">{isBn ? 'র‍্যান্ডম ৫' : 'Random 5'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={!hasLastBoosts}
                    onClick={handleRepeat}
                    className={`h-[30px] rounded-[7px] border text-[11px] font-semibold flex items-center justify-center gap-1 transition-transform ${
                      hasLastBoosts && canBoostNow
                        ? 'bg-white border-[#F56C6C] text-[#F24B4B] cursor-pointer active:scale-95'
                        : 'bg-[#F3F4F6] border-[#E5E7EB] text-[#9CA3AF] cursor-default'
                    }`}
                  >
                    <Repeat2 size={13} strokeWidth={2.2} />
                    <span className="truncate">{isBn ? 'রিপিট' : 'Repeat'}</span>
                  </button>

                  <button
                    type="button"
                    title="Tap to change boost step"
                    onClick={() => setStepIdx((i) => (i + 1) % STEP_OPTIONS.length)}
                    className="min-w-[26px] h-[30px] px-1 rounded-[6px] text-[#F24B4B] font-extrabold text-[15px] flex items-center justify-center tabular-nums cursor-pointer active:bg-red-50"
                  >
                    {stepAmount}
                  </button>

                  <button
                    type="button"
                    onClick={handleHot3}
                    className={`h-[30px] rounded-[7px] border text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer active:scale-95 transition-transform ${
                      canBoostNow
                        ? 'bg-white border-[#F56C6C] text-[#F24B4B]'
                        : 'bg-[#FFF5F5] border-[#F8A8A8] text-[#E66060]'
                    }`}
                  >
                    <Flame size={13} strokeWidth={2.2} />
                    <span className="truncate">{isBn ? 'হট ৩' : 'Hot 3'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCold3}
                    className={`h-[30px] rounded-[7px] border text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer active:scale-95 transition-transform ${
                      canBoostNow
                        ? 'bg-white border-[#F56C6C] text-[#F24B4B]'
                        : 'bg-[#FFF5F5] border-[#F8A8A8] text-[#E66060]'
                    }`}
                  >
                    <Snowflake size={13} strokeWidth={2.2} />
                    <span className="truncate">{isBn ? 'কোল্ড ৩' : 'Cold 3'}</span>
                  </button>
                </div>

                {/* Bottom row: Numbers 5–9 */}
                <div className="grid grid-cols-5 gap-1">
                  {[5, 6, 7, 8, 9].map((n) => renderBall(n, 'above'))}
                </div>

                {/* Gold / Silver / Bronze bonus tier strip */}
                <div
                  className={`relative mt-4 grid grid-cols-3 gap-2 rounded-[10px] ${
                    tourStep === 4
                      ? 'z-40 bg-white p-1.5 -mx-1.5 shadow-[0_0_0_2px_rgba(255,255,255,0.95)]'
                      : ''
                  }`}
                >
                  <div className="h-[34px] rounded-[7px] bg-[#FCE8A8] flex items-center justify-center gap-1.5">
                    <MedalIcon rank={1} size={20} />
                    <span className="text-[#D49711] font-extrabold text-[14px] tabular-nums">
                      +100%
                    </span>
                  </div>
                  <div className="h-[34px] rounded-[7px] bg-[#E1E5EB] flex items-center justify-center gap-1.5">
                    <MedalIcon rank={2} size={20} />
                    <span className="text-[#64748B] font-extrabold text-[14px] tabular-nums">
                      +80%
                    </span>
                  </div>
                  <div className="h-[34px] rounded-[7px] bg-[#DFC3A6] flex items-center justify-center gap-1.5">
                    <MedalIcon rank={3} size={20} />
                    <span className="text-[#8B5323] font-extrabold text-[14px] tabular-nums">
                      +50%
                    </span>
                  </div>

                  {tourStep === 4 && (
                    <div className="absolute left-0 right-0 bottom-[calc(100%+12px)] z-50 rounded-[14px] bg-white px-4 py-3 shadow-[0_10px_28px_rgba(0,0,0,0.28)]">
                      <div className="flex items-center gap-1.5 text-[#EE7828] font-bold text-[14px]">
                        <span className="w-[6px] h-[6px] rounded-full bg-[#EE7828]" />
                        <span>
                          {isBn
                            ? 'যোগ্য হতে একবার এনার্জি ব্যবহার করুন'
                            : 'Use energy once to qualify'}
                        </span>
                      </div>
                      <p className="mt-1 text-[#1E2430] text-[13px] leading-snug">
                        {isBn
                          ? 'এই রাউন্ডে কমপক্ষে ১ এনার্জি ব্যবহার করুন। বিজয়ী নাম্বার টপ ৩-এ থাকলে বোনাস পাবেন।'
                          : 'Use at least 1 energy this round. If the winning number is top 3, you get the bonus. Boosting other numbers still counts.'}
                      </p>
                    </div>
                  )}
                </div>

                {/* Today's Jackpot Footer */}
                <div className="mt-4 pt-3 border-t border-[#F1F5F9] relative">
                  <span className="inline-block -ml-3 px-2.5 py-[3px] rounded-r-[6px] bg-[#FA6666] text-white text-[11px] font-semibold leading-none">
                    {isBn ? 'আজকের জ্যাকপট' : "Today's Jackpot"}
                  </span>
                  <p className="mt-2 text-center text-[13.5px] font-medium text-[#181D27] tabular-nums">
                    {isBn ? 'অভিনন্দন ' : 'Congrats '}
                    <span className="font-semibold">{jackpot.name}</span>
                    {isBn ? ' জিতেছেন ' : ' won '}
                    <span className="font-bold text-[#E14A42]">৳{jackpot.amount}</span>
                  </p>
                  <p className="mt-1.5 text-center text-[11.5px] text-[#6B7280] leading-snug px-2">
                    {isBn
                      ? 'বিজয়ী নাম্বারে আপনার বেটের ভিত্তিতে বোনাস দেওয়া হয় (ফি বাদে)'
                      : 'Bonus is based on your bet on the winning number (fee deducted)'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
