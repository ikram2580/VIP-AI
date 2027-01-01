import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, FileClock, HelpCircle, X } from 'lucide-react';
import type { Lang } from './WinGoView';
import { HgniceBottomNav, type NavTabId } from './HgniceBottomNav';

interface SpinRecord {
  id: string;
  nickname: string;
  avatar: string;
  amount: number;
  timestamp: string;
}

interface SpinState {
  spinsLeft: number;
  poolAmount: number;
  poolExpiresAt: number;
  nextFreeSpinAt: number;
  records: SpinRecord[];
}

interface SpinWheelViewProps {
  lang: Lang;
  uid: string;
  nickname: string;
  avatarSrc?: string;
  inviteCode: string;
  onCreditBalance: (amount: number, label: string) => void;
  onOpenEarn: () => void;
  onBack: () => void;
  onBottomNav: (tab: NavTabId) => void;
  onToast: (msg: string) => void;
}

const BASE = import.meta.env.BASE_URL;
const WHEEL_SLICES_IMG = `${BASE}assets/neox/neox-spin-slices.png`;
const WHEEL_RIM_IMG = `${BASE}assets/neox/neox-spin-rim.png`;
const DEFAULT_AVATAR = `${BASE}assets/neox/neox-avatar.jpg`;

const POOL_DURATION_MS = 24 * 60 * 60 * 1000;
const NEXT_FREE_SPIN_MS = 6 * 60 * 60 * 1000 + 15 * 60 * 1000;
const MIN_CASH_OUT = 1000;

// Exact slice order matching neox-spin-slices.png clockwise from 12 o'clock (0 deg)
const WHEEL_SLICES: Array<{ label: string; min: number; max: number; weight: number }> = [
  { label: '৳44', min: 44, max: 44, weight: 2 },
  { label: '৳58', min: 58, max: 58, weight: 1 },
  { label: '৳14', min: 14, max: 14, weight: 5 },
  { label: '৳22', min: 22, max: 22, weight: 3 },
  { label: '৳54', min: 54, max: 54, weight: 1 },
  { label: '৳0-10', min: 0.32, max: 9.8, weight: 76 },
  { label: '৳8', min: 8, max: 8, weight: 7 },
  { label: '৳12', min: 12, max: 12, weight: 5 },
];

const SPARKLES: Array<{ left: string; top: string; size: number; delay: string }> = [
  { left: '8%', top: '16%', size: 22, delay: '0s' },
  { left: '89%', top: '14%', size: 20, delay: '0.6s' },
  { left: '16%', top: '24%', size: 13, delay: '1.2s' },
  { left: '81%', top: '10%', size: 12, delay: '0.3s' },
  { left: '91%', top: '38%', size: 20, delay: '0.9s' },
  { left: '6%', top: '35%', size: 14, delay: '1.5s' },
  { left: '11%', top: '92%', size: 24, delay: '0.4s' },
  { left: '84%', top: '90%', size: 17, delay: '1.1s' },
];

const FLY_COINS: Array<{ tx: string; ty: string; rot: string; delay: string }> = [
  { tx: '-38px', ty: '-108px', rot: '220deg', delay: '0s' },
  { tx: '34px', ty: '-116px', rot: '-260deg', delay: '0.05s' },
  { tx: '-14px', ty: '-134px', rot: '310deg', delay: '0.08s' },
  { tx: '18px', ty: '-94px', rot: '-180deg', delay: '0.12s' },
  { tx: '-48px', ty: '-72px', rot: '160deg', delay: '0.15s' },
  { tx: '50px', ty: '-78px', rot: '-210deg', delay: '0.18s' },
  { tx: '0px', ty: '-146px', rot: '360deg', delay: '0.04s' },
  { tx: '-26px', ty: '-54px', rot: '120deg', delay: '0.1s' },
];

function storageKey(uid: string): string {
  return `neox_spin_state_v1_${uid || 'guest'}`;
}

function loadSpinState(uid: string): SpinState {
  const now = Date.now();
  const fallback: SpinState = {
    spinsLeft: 1,
    poolAmount: 0,
    poolExpiresAt: now + POOL_DURATION_MS,
    nextFreeSpinAt: now + NEXT_FREE_SPIN_MS,
    records: [],
  };
  try {
    const raw = localStorage.getItem(storageKey(uid));
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SpinState>;
    let spinsLeft = typeof parsed.spinsLeft === 'number' ? Math.max(0, parsed.spinsLeft) : 1;
    let poolAmount = typeof parsed.poolAmount === 'number' && Number.isFinite(parsed.poolAmount)
      ? Math.max(0, parsed.poolAmount)
      : 0;
    let poolExpiresAt =
      typeof parsed.poolExpiresAt === 'number' && parsed.poolExpiresAt > now
        ? parsed.poolExpiresAt
        : now + POOL_DURATION_MS;
    if (typeof parsed.poolExpiresAt === 'number' && parsed.poolExpiresAt <= now) {
      poolAmount = 0;
      poolExpiresAt = now + POOL_DURATION_MS;
    }
    let nextFreeSpinAt =
      typeof parsed.nextFreeSpinAt === 'number' ? parsed.nextFreeSpinAt : now + NEXT_FREE_SPIN_MS;
    if (spinsLeft === 0 && nextFreeSpinAt <= now) {
      spinsLeft = 1;
      nextFreeSpinAt = now + NEXT_FREE_SPIN_MS;
    }
    const records = Array.isArray(parsed.records) ? parsed.records.slice(0, 30) : [];
    return { spinsLeft, poolAmount, poolExpiresAt, nextFreeSpinAt, records };
  } catch {
    return fallback;
  }
}

function saveSpinState(uid: string, state: SpinState): void {
  try {
    localStorage.setItem(storageKey(uid), JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

function formatHms(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatTimestamp(ts: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${ts.getFullYear()}-${pad(ts.getMonth() + 1)}-${pad(ts.getDate())} ${pad(
    ts.getHours()
  )}:${pad(ts.getMinutes())}:${pad(ts.getSeconds())}`;
}

function pickWeightedSliceIndex(): number {
  const total = WHEEL_SLICES.reduce((acc, s) => acc + s.weight, 0);
  let r = Math.random() * total;
  for (let i = 0; i < WHEEL_SLICES.length; i++) {
    r -= WHEEL_SLICES[i].weight;
    if (r <= 0) return i;
  }
  return 5;
}

export const SpinWheelView: React.FC<SpinWheelViewProps> = ({
  lang,
  uid,
  nickname,
  avatarSrc,
  inviteCode,
  onCreditBalance,
  onOpenEarn,
  onBack,
  onBottomNav,
  onToast,
}) => {
  const isBn = lang === 'bn';
  const resolvedAvatar = avatarSrc || DEFAULT_AVATAR;
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const recordsRef = useRef<HTMLDivElement | null>(null);

  const [spinState, setSpinState] = useState<SpinState>(() => loadSpinState(uid));
  const [now, setNow] = useState<number>(() => Date.now());
  const [rotation, setRotation] = useState<number>(0);
  const [isSpinning, setIsSpinning] = useState<boolean>(false);
  const [lastWin, setLastWin] = useState<number | null>(null);
  const [showCoins, setShowCoins] = useState<boolean>(false);
  const [showRules, setShowRules] = useState<boolean>(false);

  // Sync when active user switches
  useEffect(() => {
    setSpinState(loadSpinState(uid));
    setRotation(0);
    setLastWin(null);
    setIsSpinning(false);
    setShowCoins(false);
  }, [uid]);

  // Live 1-second timer tick + auto free-spin refill
  useEffect(() => {
    const id = window.setInterval(() => {
      const current = Date.now();
      setNow(current);
      setSpinState((prev) => {
        if (prev.spinsLeft === 0 && prev.nextFreeSpinAt <= current) {
          const updated: SpinState = {
            ...prev,
            spinsLeft: 1,
            nextFreeSpinAt: current + NEXT_FREE_SPIN_MS,
          };
          saveSpinState(uid, updated);
          return updated;
        }
        return prev;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [uid]);

  const starburstBg = useMemo(() => {
    return (
      'repeating-conic-gradient(from -7.5deg at 50% 63%, ' +
      '#3F236E 0deg 14deg, #21133E 14deg 30deg)'
    );
  }, []);

  const handleSpin = () => {
    if (isSpinning) return;
    if (spinState.spinsLeft <= 0) {
      onToast(
        isBn
          ? 'ফ্রি স্পিন শেষ! বন্ধুদের আমন্ত্রণ করুন বা পরবর্তী টাইমার পর্যন্ত অপেক্ষা করুন।'
          : 'No free spins left! Invite friends or wait for the next free spin.'
      );
      return;
    }

    const sliceIdx = pickWeightedSliceIndex();
    const slice = WHEEL_SLICES[sliceIdx];
    const wonAmount =
      slice.min === slice.max
        ? slice.min
        : Number((slice.min + Math.random() * (slice.max - slice.min)).toFixed(2));

    // Target wheel angle so chosen slice aligns cleanly under 12 o'clock gold frame
    const desiredMod = (360 - sliceIdx * 45) % 360;
    const currentMod = ((rotation % 360) + 360) % 360;
    const delta = (desiredMod - currentMod + 360) % 360;
    const targetRotation = rotation + 360 * 6 + delta;

    setLastWin(null);
    setShowCoins(false);
    setIsSpinning(true);
    setRotation(targetRotation);

    window.setTimeout(() => {
      setIsSpinning(false);
      setLastWin(wonAmount);
      setShowCoins(true);

      const newRecord: SpinRecord = {
        id: `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        nickname: nickname || (isBn ? 'সদস্য' : 'Member'),
        avatar: resolvedAvatar,
        amount: wonAmount,
        timestamp: formatTimestamp(new Date()),
      };

      setSpinState((prev) => {
        const nextSpins = Math.max(0, prev.spinsLeft - 1);
        const updated: SpinState = {
          spinsLeft: nextSpins,
          poolAmount: Number((prev.poolAmount + wonAmount).toFixed(2)),
          poolExpiresAt:
            prev.poolExpiresAt > Date.now()
              ? prev.poolExpiresAt
              : Date.now() + POOL_DURATION_MS,
          nextFreeSpinAt:
            nextSpins === 0 ? Date.now() + NEXT_FREE_SPIN_MS : prev.nextFreeSpinAt,
          records: [newRecord, ...prev.records].slice(0, 30),
        };
        saveSpinState(uid, updated);
        return updated;
      });

      onToast(
        isBn
          ? `অভিনন্দন! আপনি ৳${wonAmount.toFixed(2)} জিতেছেন`
          : `Congrats! You won ৳${wonAmount.toFixed(2)}`
      );

      window.setTimeout(() => {
        setShowCoins(false);
      }, 2200);
    }, 4200);
  };

  const handleCashOut = () => {
    if (spinState.poolAmount <= 0) {
      onToast(
        isBn
          ? 'ক্যাশ আউট করার জন্য প্রথমে চাকা ঘোরান! (ন্যূনতম ৳১,০০০ প্রয়োজন)'
          : 'Spin the wheel first! Minimum ৳1,000 required to cash out.'
      );
      return;
    }
    if (spinState.poolAmount < MIN_CASH_OUT) {
      const remaining = Number((MIN_CASH_OUT - spinState.poolAmount).toFixed(2));
      onToast(
        isBn
          ? `ক্যাশ আউট করতে ন্যূনতম ৳১,০০০.০০ প্রয়োজন! আর ৳${remaining.toFixed(2)} বাকি আছে।`
          : `Minimum ৳1,000.00 required to cash out! ৳${remaining.toFixed(2)} more needed.`
      );
      return;
    }
    const amt = Number(spinState.poolAmount.toFixed(2));
    onCreditBalance(amt, isBn ? 'আমন্ত্রণ চাকা ক্যাশ আউট' : 'Invitation Wheel Cash Out');
    setSpinState((prev) => {
      const updated: SpinState = {
        ...prev,
        poolAmount: 0,
        poolExpiresAt: Date.now() + POOL_DURATION_MS,
      };
      saveSpinState(uid, updated);
      return updated;
    });
    onToast(
      isBn
        ? `৳${amt.toFixed(2)} আপনার মেইন ব্যালেন্সে যোগ হয়েছে!`
        : `৳${amt.toFixed(2)} credited to your balance!`
    );
  };

  const handleInviteShare = async () => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://neoxclub1.com';
    const url = `${origin}/?invite=${inviteCode}`;
    try {
      await navigator.clipboard.writeText(url);
      onToast(isBn ? 'আমন্ত্রণ লিংক কপি হয়েছে!' : 'Invitation link copied!');
    } catch {
      onToast(isBn ? `আমন্ত্রণ কোড: ${inviteCode}` : `Invite code: ${inviteCode}`);
    }
    onOpenEarn();
  };

  const scrollToRecords = () => {
    recordsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const poolRemain = formatHms(spinState.poolExpiresAt - now);
  const nextSpinRemain = formatHms(spinState.nextFreeSpinAt - now);
  const canCashOut = spinState.poolAmount >= MIN_CASH_OUT;
  const cashOutPct = Math.min(100, (spinState.poolAmount / MIN_CASH_OUT) * 100);
  const cashOutRemaining = Math.max(0, MIN_CASH_OUT - spinState.poolAmount);

  return (
    <div className="relative w-full h-full flex flex-col bg-[#131313] text-white overflow-hidden select-none">
      {/* Local lightweight keyframe for flying win coins */}
      <style>{`
        @keyframes neoxCoinBurst {
          0% { transform: translate(0, 0) scale(0.5) rotate(0deg); opacity: 0; }
          18% { opacity: 1; }
          100% { transform: translate(var(--tx), var(--ty)) scale(1.05) rotate(var(--rot)); opacity: 0; }
        }
        @keyframes neoxSparkle {
          0%, 100% { transform: scale(0.85); opacity: 0.6; }
          50% { transform: scale(1.18); opacity: 1; }
        }
      `}</style>

      {/* Top Sticky NeoXclub Header */}
      <header className="relative h-[50px] shrink-0 bg-[#1F1F1F] flex items-center justify-between px-3 z-20 border-b border-[#2B2B2E]/60">
        <button
          type="button"
          aria-label={isBn ? 'ফিরে যান' : 'Back'}
          onClick={onBack}
          className="w-9 h-9 flex items-center justify-center text-white cursor-pointer active:opacity-75"
        >
          <ChevronLeft size={26} strokeWidth={2.2} />
        </button>

        <h1 className="absolute left-1/2 -translate-x-1/2 text-[17.5px] font-semibold text-white whitespace-nowrap">
          {isBn ? 'আমন্ত্রণ চাকা' : 'Invitation Wheel'}
        </h1>

        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label={isBn ? 'নিয়মাবলি' : 'Rules'}
            onClick={() => setShowRules(true)}
            className="w-8 h-8 flex items-center justify-center text-[#A875F8] cursor-pointer active:opacity-75"
          >
            <HelpCircle size={20} strokeWidth={1.9} />
          </button>
          <button
            type="button"
            aria-label={isBn ? 'রেকর্ড' : 'Records'}
            onClick={scrollToRecords}
            className="w-8 h-8 flex items-center justify-center text-[#A875F8] cursor-pointer active:opacity-75"
          >
            <FileClock size={20} strokeWidth={1.9} />
          </button>
        </div>
      </header>

      {/* Scrollable Body */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto bg-[#131313] pb-[102px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {/* Starburst Purple Hero + Interactive Wheel */}
        <div
          className="relative w-full pt-5 pb-7 overflow-hidden"
          style={{ background: starburstBg }}
        >
          {/* Radial glow + top/bottom dark vignette */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 63%, rgba(124,77,255,0.42) 0%, rgba(45,22,86,0.22) 48%, rgba(20,12,38,0.88) 100%)',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-14"
            style={{
              background: 'linear-gradient(180deg, rgba(19,19,19,0) 0%, #131313 100%)',
            }}
          />

          {/* 4-point purple diamond sparkles */}
          {SPARKLES.map((sp, idx) => (
            <svg
              key={idx}
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="pointer-events-none absolute"
              style={{
                left: sp.left,
                top: sp.top,
                width: sp.size,
                height: sp.size,
                animation: `neoxSparkle 2.4s ease-in-out ${sp.delay} infinite`,
                filter: 'drop-shadow(0 0 6px rgba(192,132,252,0.85))',
              }}
            >
              <path
                d="M12 1 L14.4 9.6 L23 12 L14.4 14.4 L12 23 L9.6 14.4 L1 12 L9.6 9.6 Z"
                fill="#E9D5FF"
              />
            </svg>
          ))}

          {/* Top Pool Amount & Cash Out Button */}
          <div className="relative z-10 flex flex-col items-center text-center px-4">
            <div className="text-[14.5px] font-medium text-white tracking-[0.01em] tabular-nums">
              {isBn ? `আমার পরিমাণ(${poolRemain})` : `My Amount (${poolRemain})`}
            </div>
            <div className="mt-2 text-[36px] leading-none font-bold text-[#F2C94C] tabular-nums drop-shadow-[0_2px_10px_rgba(242,201,76,0.35)]">
              ৳{spinState.poolAmount.toFixed(2)}
            </div>
            <div className="mt-3 w-[230px] max-w-[82vw]">
              <div className="h-[6px] w-full rounded-full bg-white/12 overflow-hidden">
                <div
                  className="h-full rounded-full transition-[width] duration-300"
                  style={{
                    width: `${cashOutPct}%`,
                    background: canCashOut
                      ? 'linear-gradient(90deg, #34D399 0%, #10B981 100%)'
                      : 'linear-gradient(90deg, #F2C94C 0%, #E879F9 55%, #9F67FA 100%)',
                  }}
                />
              </div>
              <div className="mt-1.5 text-[11px] font-medium text-[#D8CCF2] tabular-nums">
                {canCashOut
                  ? isBn
                    ? '৳১,০০০ পূর্ণ হয়েছে — এখন ক্যাশ আউট করতে পারবেন'
                    : '৳1,000 reached — ready to cash out'
                  : isBn
                  ? `৳${spinState.poolAmount.toFixed(2)} / ৳১,০০০.০০ (আর ৳${cashOutRemaining.toFixed(2)} বাকি)`
                  : `৳${spinState.poolAmount.toFixed(2)} / ৳1,000.00 (৳${cashOutRemaining.toFixed(2)} more)`}
              </div>
            </div>
            <button
              type="button"
              onClick={handleCashOut}
              aria-disabled={!canCashOut}
              className={`mt-3 h-[40px] px-10 rounded-full text-[15.5px] font-semibold text-white cursor-pointer transition-all ${
                canCashOut
                  ? 'active:scale-[0.97] shadow-[0_6px_20px_rgba(159,103,250,0.42)]'
                  : 'opacity-55 border border-white/15 bg-[#2B2240]'
              }`}
              style={
                canCashOut
                  ? {
                      background:
                        'linear-gradient(90deg, #E879F9 0%, #9F67FA 52%, #6366F1 100%)',
                    }
                  : undefined
              }
            >
              {isBn ? 'ক্যাশ আউট' : 'Cash Out'}
            </button>
          </div>

          {/* Exact Layered NeoXclub Spin Wheel */}
          <div className="relative z-10 mx-auto mt-5 w-[332px] h-[332px] max-w-[92vw] aspect-square flex items-center justify-center">
            {/* Soft outer halo */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-[2%] rounded-full"
              style={{
                boxShadow: '0 0 38px rgba(168,117,248,0.45)',
              }}
            />

            {/* Layer 1: Rotating 8-slice disk (exact extracted artwork) */}
            <img
              src={WHEEL_SLICES_IMG}
              alt=""
              draggable={false}
              className="absolute w-[81.8%] h-[81.8%] object-contain pointer-events-none select-none will-change-transform"
              style={{
                transform: `rotate(${rotation}deg)`,
                transition: isSpinning
                  ? 'transform 4.2s cubic-bezier(0.16, 0.85, 0.14, 1)'
                  : 'none',
              }}
            />

            {/* Layer 2: Stationary outer gold rim with glowing bulbs */}
            <img
              src={WHEEL_RIM_IMG}
              alt=""
              draggable={false}
              className="absolute inset-0 w-full h-full object-contain pointer-events-none select-none"
            />

            {/* Layer 3: Stationary crisp top gold wedge frame (12 o'clock highlight) */}
            <svg
              aria-hidden="true"
              viewBox="0 0 400 400"
              className="pointer-events-none absolute inset-0 w-full h-full"
            >
              <path
                d="M142 36 L186 154 L214 154 L258 36"
                fill="none"
                stroke="#FCE8A6"
                strokeWidth="7"
                strokeLinejoin="round"
                strokeLinecap="round"
              />
              <path
                d="M142 36 L186 154 L214 154 L258 36"
                fill="none"
                stroke="#E5B039"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
            </svg>

            {/* Layer 4: Dynamic golden coin burst on win */}
            {showCoins && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-1/2 z-20"
              >
                {FLY_COINS.map((c, idx) => (
                  <span
                    key={idx}
                    className="absolute -left-3 -top-3 w-6 h-6 rounded-full border-2 border-[#FFF1B8]"
                    style={{
                      background:
                        'radial-gradient(circle at 35% 30%, #FFF7CE 0%, #F5B82E 58%, #C27B0E 100%)',
                      boxShadow: '0 2px 6px rgba(0,0,0,0.35)',
                      animation: `neoxCoinBurst 1.15s ease-out ${c.delay} forwards`,
                      // CSS variables for burst vector
                      ['--tx' as string]: c.tx,
                      ['--ty' as string]: c.ty,
                      ['--rot' as string]: c.rot,
                    }}
                  />
                ))}
              </div>
            )}

            {/* Layer 5: Interactive Stationary Center Button (X1 / X0 / ৳Win) */}
            <button
              type="button"
              onClick={handleSpin}
              disabled={isSpinning}
              aria-label={isBn ? 'ফ্রি স্পিন' : 'Free spin'}
              className="relative z-30 w-[30.5%] h-[30.5%] rounded-full flex flex-col items-center justify-center cursor-pointer active:scale-[0.95] transition-transform disabled:cursor-default shadow-[0_0_24px_rgba(255,214,102,0.55)]"
              style={{
                background:
                  'linear-gradient(145deg, #FFF7DB 0%, #FFD66B 55%, #F5B041 100%)',
                padding: '5px',
              }}
            >
              <span
                className="w-full h-full rounded-full flex flex-col items-center justify-center border-[4.5px] border-[#9B51E0]"
                style={{
                  background:
                    'radial-gradient(circle at 50% 35%, #FFFFFF 0%, #FFF4D6 62%, #FBD674 100%)',
                }}
              >
                {lastWin !== null ? (
                  <span className="text-[19px] font-extrabold text-[#9F67FA] tabular-nums leading-none">
                    ৳{lastWin.toFixed(2)}
                  </span>
                ) : (
                  <>
                    <span className="text-[28px] font-extrabold text-[#8B5CF6] leading-none tracking-tight tabular-nums">
                      X{spinState.spinsLeft}
                    </span>
                    <span className="mt-0.5 text-[10.5px] font-bold text-[#7C3AED] leading-none whitespace-nowrap">
                      {isBn ? 'ফ্রি স্পিন' : 'Free Spin'}
                    </span>
                  </>
                )}
              </span>
            </button>
          </div>
        </div>

        {/* Invite CTA & Next Free Spin Countdown */}
        <div className="px-6 pt-3 pb-4 text-center">
          <button
            type="button"
            onClick={handleInviteShare}
            className="w-full h-[46px] rounded-full text-[15.5px] font-semibold text-white cursor-pointer active:opacity-90 shadow-[0_6px_18px_rgba(159,103,250,0.34)]"
            style={{
              background:
                'linear-gradient(90deg, #E879F9 0%, #9F67FA 52%, #6366F1 100%)',
            }}
          >
            {isBn ? 'রিওয়ার্ড পেতে বন্ধুদের আমন্ত্রণ করুন' : 'Invite friends to get rewards'}
          </button>

          <div className="mt-4 text-[13.5px] text-[#C8C8D0] tabular-nums">
            {isBn ? `পরবর্তী ফ্রি স্পিন: ${nextSpinRemain}` : `Next free spin: ${nextSpinRemain}`}
          </div>
        </div>

        {/* Spin Records List (100% Real User Records — Zero Fake History) */}
        <div ref={recordsRef} className="px-4 pt-2 pb-4">
          <h2 className="text-[17px] font-bold text-white mb-2">
            {isBn ? 'রেকর্ড' : 'Records'}
          </h2>

          {spinState.records.length === 0 ? (
            <div className="rounded-[12px] bg-[#1F1F1F] border border-[#2B2B2E] py-8 text-center text-[13px] text-[#8E8E98]">
              {isBn
                ? 'এখনো কোনো স্পিন রেকর্ড নেই — ফ্রি স্পিন করে পুরস্কার জিতুন!'
                : 'No spin records yet — spin to win rewards!'}
            </div>
          ) : (
            <div className="divide-y divide-[#2B2B2E]">
              {spinState.records.map((rec) => (
                <div
                  key={rec.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={rec.avatar || DEFAULT_AVATAR}
                      alt=""
                      draggable={false}
                      className="w-[38px] h-[38px] rounded-full object-cover shrink-0 border border-[#32323A]"
                    />
                    <span className="text-[14.5px] font-medium text-[#E5E5EC] truncate">
                      {rec.nickname}
                    </span>
                  </div>
                  <div className="text-right shrink-0 tabular-nums">
                    <div className="text-[14.5px] font-semibold text-[#A875F8]">
                      ৳{rec.amount.toFixed(2)}
                    </div>
                    <div className="text-[12px] text-[#8A8A94]">{rec.timestamp}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Rules Help Modal */}
      {showRules && (
        <div
          className="absolute inset-0 z-50 bg-black/65 flex items-center justify-center p-5"
          onClick={() => setShowRules(false)}
        >
          <div
            className="w-full max-w-[340px] rounded-[16px] bg-[#1F1F1F] border border-[#2B2B2E] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-[46px] px-4 flex items-center justify-between border-b border-[#2B2B2E]">
              <span className="text-[15.5px] font-semibold text-white">
                {isBn ? 'আমন্ত্রণ চাকার নিয়মাবলি' : 'Wheel Rules'}
              </span>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setShowRules(false)}
                className="w-8 h-8 flex items-center justify-center text-[#9CA3AF] cursor-pointer"
              >
                <X size={19} />
              </button>
            </div>
            <div className="p-4 space-y-2.5 text-[13px] leading-relaxed text-[#D1D5DB]">
              <p>
                {isBn
                  ? '১. প্রতিদিন বিনামূল্যে স্পিন করে ৳0 থেকে ৳58 পর্যন্ত রিওয়ার্ড জিতুন।'
                  : '1. Spin daily for free to win rewards from ৳0 to ৳58.'}
              </p>
              <p>
                {isBn
                  ? '২. স্পিন থেকে জমানো পরিমাণ ন্যূনতম ৳১,০০০.০০ না হওয়া পর্যন্ত ক্যাশ আউট করা যাবে না। ৳১,০০০.০০ পূর্ণ হলে টাইমার শেষ হওয়ার আগে "ক্যাশ আউট" বাটনে ক্লিক করে সরাসরি মেইন ব্যালেন্সে নিতে পারবেন।'
                  : '2. Rewards must reach at least ৳1,000.00 before you can cash out. Once ৳1,000.00 is reached, tap "Cash Out" before the timer ends to transfer straight to your balance.'}
              </p>
              <p>
                {isBn
                  ? '৩. ফ্রি স্পিন শেষ হলে পরবর্তী টাইমার শেষ না হওয়া পর্যন্ত অপেক্ষা করুন অথবা বন্ধুদের আমন্ত্রণ জানান।'
                  : '3. When free spins run out, wait for the countdown or invite friends.'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Curved Bottom Navigation Bar with Spin Wheel centered */}
      <HgniceBottomNav
        active="promotion"
        lang={lang}
        avatarSrc={resolvedAvatar}
        onSelect={onBottomNav}
      />
    </div>
  );
};
