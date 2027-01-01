import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, Headphones, Volume2, VolumeX, X } from 'lucide-react';
import type { Lang } from './WinGoView';

interface DragonBetRecord {
  id: string;
  gameLabel: string;
  period: string;
  pick: string;
  amount: number;
  status: 'pending' | 'win' | 'lose';
  winAmount: number;
  resultLabel?: string;
  createdAt: string;
  settleAt: number;
}

interface DragonPedestalViewProps {
  lang: Lang;
  balance: number;
  soundOn: boolean;
  onToggleSound: () => void;
  onBalanceChange: (next: number) => void;
  onBetPlaced?: (amount: number) => void;
  onWinRecorded?: (amount: number) => void;
  onBack: () => void;
  onSupport: () => void;
  onToast: (msg: string) => void;
}

const BASE = import.meta.env.BASE_URL;
const LOGO_IMG = `${BASE}assets/neox/neox-logo-header.png`;
const DRAGON_STORAGE_KEY = 'neox_dragon_bets_v1';

interface StreakCardDef {
  id: string;
  gameLabel: string;
  categoryBn: string;
  categoryEn: string;
  durationSec: number;
  code: string;
  leftLabelBn: string;
  leftLabelEn: string;
  rightLabelBn: string;
  rightLabelEn: string;
  leftColor: string;
  rightColor: string;
}

const DRAGON_CARDS: StreakCardDef[] = [
  {
    id: '5d-5m',
    gameLabel: '5D 5 Min',
    categoryBn: 'B_সমান,বিজোড়',
    categoryEn: 'B_Even,Odd',
    durationSec: 300,
    code: '20301',
    leftLabelBn: 'সমান',
    leftLabelEn: 'Even',
    rightLabelBn: 'বিজোড়',
    rightLabelEn: 'Odd',
    leftColor: '#10B981',
    rightColor: '#EF4444',
  },
  {
    id: 'k3-1m',
    gameLabel: 'K3 1 Min',
    categoryBn: 'মোট_সমান,বিজোড়',
    categoryEn: 'Total_Even,Odd',
    durationSec: 60,
    code: '10101',
    leftLabelBn: 'সমান',
    leftLabelEn: 'Even',
    rightLabelBn: 'বিজোড়',
    rightLabelEn: 'Odd',
    leftColor: '#10B981',
    rightColor: '#EF4444',
  },
  {
    id: 'wg-30s',
    gameLabel: 'WinGo 30sec',
    categoryBn: 'বড়,ছোট',
    categoryEn: 'Big,Small',
    durationSec: 30,
    code: '10005',
    leftLabelBn: 'বড়',
    leftLabelEn: 'Big',
    rightLabelBn: 'ছোট',
    rightLabelEn: 'Small',
    leftColor: '#EA7A36',
    rightColor: '#5B9DF9',
  },
  {
    id: 'wg-1m',
    gameLabel: 'WinGo 1 Min',
    categoryBn: 'সবুজ,লাল',
    categoryEn: 'Green,Red',
    durationSec: 60,
    code: '10001',
    leftLabelBn: 'সবুজ',
    leftLabelEn: 'Green',
    rightLabelBn: 'লাল',
    rightLabelEn: 'Red',
    leftColor: '#10B981',
    rightColor: '#EF4444',
  },
  {
    id: 'k3-3m',
    gameLabel: 'K3 3 Min',
    categoryBn: 'মোট_বড়,ছোট',
    categoryEn: 'Total_Big,Small',
    durationSec: 180,
    code: '10102',
    leftLabelBn: 'বড়',
    leftLabelEn: 'Big',
    rightLabelBn: 'ছোট',
    rightLabelEn: 'Small',
    leftColor: '#EA7A36',
    rightColor: '#5B9DF9',
  },
];

const QUICK_AMOUNTS = [10, 50, 100, 500, 1000];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function getPeriodInfo(durationSec: number, code: string, nowMs: number) {
  const d = new Date(nowMs);
  const stamp = `${d.getUTCFullYear()}${pad2(d.getUTCMonth() + 1)}${pad2(d.getUTCDate())}`;
  const nowSec = Math.floor(nowMs / 1000);
  const elapsed = nowSec % 86400;
  const idx = Math.floor(elapsed / durationSec) + 1;
  const rem = durationSec - (elapsed % durationSec);
  const mm = pad2(Math.floor(rem / 60));
  const ss = pad2(rem % 60);
  const period = `${stamp}${code}${String(idx).padStart(4, '0')}`;
  return { period, rem, mm, ss, idx };
}

function deterministicHash(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function loadDragonBets(): DragonBetRecord[] {
  try {
    const raw = localStorage.getItem(DRAGON_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 60) : [];
  } catch {
    return [];
  }
}

function saveDragonBets(list: DragonBetRecord[]): void {
  try {
    localStorage.setItem(DRAGON_STORAGE_KEY, JSON.stringify(list.slice(0, 60)));
  } catch {
    // ignore storage quota errors
  }
}

function formatNow(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(
    d.getHours()
  )}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

export const DragonPedestalView: React.FC<DragonPedestalViewProps> = ({
  lang,
  balance,
  soundOn,
  onToggleSound,
  onBalanceChange,
  onBetPlaced,
  onWinRecorded,
  onBack,
  onSupport,
  onToast,
}) => {
  const isBn = lang === 'bn';
  const [tab, setTab] = useState<'latest' | 'my'>('latest');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [bets, setBets] = useState<DragonBetRecord[]>(loadDragonBets);
  const [pendingPick, setPendingPick] = useState<{
    card: StreakCardDef;
    side: 'left' | 'right';
    period: string;
    rem: number;
  } | null>(null);
  const [betAmount, setBetAmount] = useState<number>(10);

  // Live 1-second clock + settle completed dragon bets cleanly
  useEffect(() => {
    const id = window.setInterval(() => {
      const t = Date.now();
      setNowMs(t);
      setBets((prev) => {
        let changed = false;
        let totalCredit = 0;
        const next = prev.map((b) => {
          if (b.status !== 'pending' || b.settleAt > t) return b;
          changed = true;
          const h = deterministicHash(`${b.period}-${b.gameLabel}`);
          const win = h % 2 === 0;
          const payout = win ? Number((b.amount * 0.98 * 2).toFixed(2)) : 0;
          if (payout > 0) totalCredit += payout;
          return {
            ...b,
            status: (win ? 'win' : 'lose') as 'win' | 'lose',
            winAmount: payout,
            resultLabel: b.pick,
          };
        });
        if (changed) {
          saveDragonBets(next);
          if (totalCredit > 0) {
            onBalanceChange(Number((balance + totalCredit).toFixed(2)));
            onWinRecorded?.(totalCredit);
            onToast(
              isBn
                ? `জয়! +৳${totalCredit.toFixed(2)} ব্যালেন্সে যোগ হয়েছে`
                : `Won! +৳${totalCredit.toFixed(2)} credited`
            );
          }
          return next;
        }
        return prev;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [balance, isBn, onBalanceChange, onToast, onWinRecorded]);

  const cardRows = useMemo(() => {
    return DRAGON_CARDS.map((card) => {
      const info = getPeriodInfo(card.durationSec, card.code, nowMs);
      const h = deterministicHash(`${card.id}-${Math.floor(info.idx / 3)}`);
      const streak = 5 + (h % 4); // realistic 5..8 streak
      const trendSide: 'left' | 'right' = h % 2 === 0 ? 'left' : 'right';
      return { card, info, streak, trendSide };
    });
  }, [nowMs]);

  const handleOpenPick = (
    card: StreakCardDef,
    side: 'left' | 'right',
    period: string,
    rem: number
  ) => {
    if (rem <= 5) {
      onToast(
        isBn
          ? 'শেষ ৫ সেকেন্ডে বেট গ্রহণ বন্ধ থাকে'
          : 'Betting is locked during the last 5 seconds'
      );
      return;
    }
    setBetAmount(10); // Always reset bet amount cleanly on every tap
    setPendingPick({ card, side, period, rem });
  };

  const handleConfirm = () => {
    if (!pendingPick) return;
    if (betAmount <= 0 || betAmount > balance) {
      onToast(
        isBn
          ? 'পর্যাপ্ত ব্যালেন্স নেই! অনুগ্রহ করে ডিপোজিট করুন।'
          : 'Insufficient balance! Please deposit first.'
      );
      return;
    }
    const { card, side, period, rem } = pendingPick;
    const pickLabel =
      side === 'left'
        ? isBn
          ? card.leftLabelBn
          : card.leftLabelEn
        : isBn
        ? card.rightLabelBn
        : card.rightLabelEn;

    const record: DragonBetRecord = {
      id: `dr-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      gameLabel: card.gameLabel,
      period,
      pick: pickLabel,
      amount: betAmount,
      status: 'pending',
      winAmount: 0,
      createdAt: formatNow(),
      settleAt: Date.now() + Math.max(4, rem) * 1000,
    };

    onBalanceChange(Number(Math.max(0, balance - betAmount).toFixed(2)));
    onBetPlaced?.(betAmount);
    setBets((prev) => {
      const next = [record, ...prev].slice(0, 60);
      saveDragonBets(next);
      return next;
    });
    setPendingPick(null);
    onToast(
      isBn
        ? `অর্ডার সম্পন্ন: ${card.gameLabel} · ${pickLabel} (৳${betAmount})`
        : `Bet placed: ${card.gameLabel} · ${pickLabel} (৳${betAmount})`
    );
  };

  return (
    <div className="absolute inset-0 z-40 flex flex-col bg-[#131313] text-white select-none overflow-hidden">
      {/* Header matching bc738eeb */}
      <header className="relative h-[52px] shrink-0 bg-[#1F1F1F] px-3 flex items-center justify-between border-b border-[#2B2B2E]/70">
        <button
          type="button"
          aria-label={isBn ? 'ফিরে যান' : 'Back'}
          onClick={onBack}
          className="w-8 h-8 rounded-full border border-white/55 flex items-center justify-center text-white cursor-pointer active:opacity-75"
        >
          <ChevronLeft size={20} strokeWidth={2.2} />
        </button>

        <img
          src={LOGO_IMG}
          alt="neoXclub"
          draggable={false}
          className="absolute left-1/2 -translate-x-1/2 h-[32px] w-auto object-contain pointer-events-none select-none"
        />

        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Customer Service"
            onClick={onSupport}
            className="w-8 h-8 flex items-center justify-center text-white cursor-pointer active:opacity-75"
          >
            <Headphones size={20} strokeWidth={1.9} />
          </button>
          <button
            type="button"
            aria-label={soundOn ? 'Mute' : 'Unmute'}
            onClick={onToggleSound}
            className="w-8 h-8 flex items-center justify-center text-white cursor-pointer active:opacity-75"
          >
            {soundOn ? (
              <Volume2 size={20} strokeWidth={1.9} />
            ) : (
              <VolumeX size={20} strokeWidth={1.9} />
            )}
          </button>
        </div>
      </header>

      {/* 2 Underline Tabs */}
      <div className="grid grid-cols-2 h-[46px] shrink-0 bg-[#1A1A1D] border-b border-[#2B2B2E]">
        <button
          type="button"
          onClick={() => setTab('latest')}
          className={`relative h-full text-[14.5px] font-medium cursor-pointer transition-colors ${
            tab === 'latest' ? 'text-white font-semibold' : 'text-[#8E8E98]'
          }`}
        >
          {isBn ? 'সর্বশেষ পেডেস্টাল' : 'Latest Pedestal'}
          {tab === 'latest' && (
            <span className="absolute inset-x-0 bottom-0 h-[3px] bg-gradient-to-r from-[#E879F9] via-[#9F67FA] to-[#6366F1]" />
          )}
        </button>
        <button
          type="button"
          onClick={() => setTab('my')}
          className={`relative h-full text-[14.5px] font-medium cursor-pointer transition-colors ${
            tab === 'my' ? 'text-white font-semibold' : 'text-[#8E8E98]'
          }`}
        >
          {isBn ? 'আমার ইতিহাস' : 'My History'}
          {tab === 'my' && (
            <span className="absolute inset-x-0 bottom-0 h-[3px] bg-gradient-to-r from-[#E879F9] via-[#9F67FA] to-[#6366F1]" />
          )}
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-3.5 py-3.5 space-y-3.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {tab === 'latest' ? (
          cardRows.map(({ card, info, streak, trendSide }) => {
            const trendLabel =
              trendSide === 'left'
                ? isBn
                  ? card.leftLabelBn
                  : card.leftLabelEn
                : isBn
                ? card.rightLabelBn
                : card.rightLabelEn;
            const trendColor = trendSide === 'left' ? card.leftColor : card.rightColor;
            return (
              <div
                key={card.id}
                className="rounded-[12px] bg-[#1F1F1F] border border-[#2B2B2E] p-3.5"
              >
                <div className="text-[15.5px] font-semibold text-white">
                  {card.gameLabel}
                </div>

                <div className="mt-1.5 flex items-center gap-2 text-[13px] tabular-nums">
                  <span className="text-[#9E9EA8]">{info.period}</span>
                  <span
                    className={`font-semibold ${
                      info.rem <= 5 ? 'text-[#F59E0B]' : 'text-[#EF4444]'
                    }`}
                  >
                    {info.mm}:{info.ss}
                  </span>
                </div>

                <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                  <span className="h-[24px] px-2.5 rounded-[5px] bg-[#2D2D32] text-[#D1D5DB] text-[12px] inline-flex items-center">
                    {isBn ? card.categoryBn : card.categoryEn}
                  </span>
                  <span
                    className="h-[24px] px-2.5 rounded-[5px] text-white text-[12px] font-medium inline-flex items-center"
                    style={{ backgroundColor: trendColor }}
                  >
                    {trendLabel}
                  </span>
                  <span className="h-[24px] px-2.5 rounded-[5px] bg-[#A855F7] text-white text-[12px] font-medium inline-flex items-center tabular-nums">
                    {streak}
                    {isBn ? 'পর্ব' : ' rounds'}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      handleOpenPick(card, 'left', info.period, info.rem)
                    }
                    className="h-[38px] rounded-[7px] text-white text-[14px] font-semibold cursor-pointer active:opacity-85"
                    style={{ backgroundColor: card.leftColor }}
                  >
                    {isBn ? card.leftLabelBn : card.leftLabelEn}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleOpenPick(card, 'right', info.period, info.rem)
                    }
                    className="h-[38px] rounded-[7px] text-white text-[14px] font-semibold cursor-pointer active:opacity-85"
                    style={{ backgroundColor: card.rightColor }}
                  >
                    {isBn ? card.rightLabelBn : card.rightLabelEn}
                  </button>
                </div>
              </div>
            );
          })
        ) : bets.length === 0 ? (
          <div className="rounded-[12px] bg-[#1F1F1F] border border-[#2B2B2E] py-14 text-center text-[13px] text-[#8E8E98]">
            {isBn
              ? 'এখনো কোনো পেডেস্টাল বেট নেই'
              : 'No pedestal bets yet'}
          </div>
        ) : (
          bets.map((b) => (
            <div
              key={b.id}
              className="rounded-[12px] bg-[#1F1F1F] border border-[#2B2B2E] px-3.5 py-3 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-[14px] font-semibold text-white">
                  {b.gameLabel} · {b.pick}
                </div>
                <div className="mt-0.5 text-[12px] text-[#9E9EA8] tabular-nums">
                  {b.period}
                </div>
                <div className="text-[11px] text-[#73737C] tabular-nums">
                  {b.createdAt}
                </div>
              </div>
              <div className="text-right shrink-0 tabular-nums">
                <span
                  className={`inline-flex items-center justify-center min-w-[66px] h-[24px] px-2 rounded-[5px] border text-[11.5px] font-medium ${
                    b.status === 'win'
                      ? 'border-[#10B981] text-[#10B981]'
                      : b.status === 'lose'
                      ? 'border-[#EF4444] text-[#EF4444]'
                      : 'border-[#F59E0B] text-[#F59E0B]'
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
                <div
                  className={`mt-1 text-[13px] font-semibold ${
                    b.status === 'win'
                      ? 'text-[#10B981]'
                      : b.status === 'lose'
                      ? 'text-[#EF4444]'
                      : 'text-[#F2C94C]'
                  }`}
                >
                  {b.status === 'win'
                    ? `+৳${b.winAmount.toFixed(2)}`
                    : b.status === 'lose'
                    ? `-৳${b.amount.toFixed(2)}`
                    : `৳${b.amount.toFixed(2)}`}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Fast Dark Bet Sheet */}
      {pendingPick && (
        <div
          className="absolute inset-0 z-50 bg-black/65 flex items-end"
          onClick={() => setPendingPick(null)}
        >
          <div
            className="w-full rounded-t-[18px] bg-[#1F1F1F] border-t border-[#32323A] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="px-4 py-3 flex items-center justify-between text-white"
              style={{
                background:
                  pendingPick.side === 'left'
                    ? pendingPick.card.leftColor
                    : pendingPick.card.rightColor,
              }}
            >
              <div>
                <div className="text-[15px] font-bold">
                  {pendingPick.card.gameLabel}
                </div>
                <div className="text-[12px] opacity-90">
                  {isBn ? 'নির্বাচন: ' : 'Select: '}
                  {pendingPick.side === 'left'
                    ? isBn
                      ? pendingPick.card.leftLabelBn
                      : pendingPick.card.leftLabelEn
                    : isBn
                    ? pendingPick.card.rightLabelBn
                    : pendingPick.card.rightLabelEn}
                </div>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setPendingPick(null)}
                className="w-8 h-8 flex items-center justify-center cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-4 space-y-3.5">
              <div className="text-[12.5px] text-[#9E9EA8] flex justify-between tabular-nums">
                <span>{isBn ? 'উপলব্ধ ব্যালেন্স' : 'Available balance'}</span>
                <span className="text-[#F2C94C] font-semibold">
                  ৳{balance.toFixed(2)}
                </span>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {QUICK_AMOUNTS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setBetAmount(amt)}
                    className={`h-[36px] rounded-[7px] text-[13px] font-semibold tabular-nums cursor-pointer ${
                      betAmount === amt
                        ? 'bg-[#9F67FA] text-white'
                        : 'bg-[#2B2B30] text-[#D1D5DB]'
                    }`}
                  >
                    ৳{amt}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-[1fr_2fr] gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setPendingPick(null)}
                  className="h-[42px] rounded-full bg-[#2E2E35] text-[#C8C8D2] text-[14px] font-medium cursor-pointer"
                >
                  {isBn ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="button"
                  onClick={handleConfirm}
                  className="h-[42px] rounded-full text-white text-[14px] font-semibold cursor-pointer"
                  style={{
                    background:
                      'linear-gradient(90deg, #E879F9 0%, #9F67FA 52%, #6366F1 100%)',
                  }}
                >
                  {isBn
                    ? `বেট নিশ্চিত করুন ৳${betAmount.toFixed(2)}`
                    : `Confirm ৳${betAmount.toFixed(2)}`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
