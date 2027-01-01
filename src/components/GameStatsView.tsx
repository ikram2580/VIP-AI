import React, { useMemo, useState } from 'react';
import { ChevronLeft, Crown, Fish, Gamepad2, Ticket, Trophy, Video } from 'lucide-react';
import type { Lang } from './WinGoView';

interface GameStatsViewProps {
  lang: Lang;
  onBack: () => void;
}

type StatsRange = 'today' | 'yesterday' | 'week' | 'month';

interface StoredBet {
  id: string;
  totalAmount?: number;
  winAmount?: number;
  status?: 'pending' | 'win' | 'lose';
  createdAt?: string;
}

const BETS_KEY = 'hgnice_wingo_bets_v3';
const CATEGORIES = [
  { key: 'lottery', label: 'lottery', labelBn: 'লটারি', Icon: Ticket },
  { key: 'video', label: 'video', labelBn: 'ভিডিও', Icon: Video },
  { key: 'slot', label: 'Slot', labelBn: 'স্লট', Icon: Gamepad2 },
  { key: 'fish', label: 'Fish', labelBn: 'ফিশ', Icon: Fish },
  { key: 'sport', label: 'sport', labelBn: 'স্পোর্ট', Icon: Trophy },
  { key: 'chess', label: 'ChessCard', labelBn: 'চেসকার্ড', Icon: Crown },
] as const;

const TABS: { id: StatsRange; en: string; bn: string }[] = [
  { id: 'today', en: 'Today', bn: 'আজ' },
  { id: 'yesterday', en: 'Yesterday', bn: 'গতকাল' },
  { id: 'week', en: 'This week', bn: 'এই সপ্তাহে' },
  { id: 'month', en: 'This month', bn: 'এই মাসে' },
];

function parseBetDate(raw?: string): Date | null {
  if (!raw) return null;
  const m = raw.trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/);
  if (!m) {
    const fallback = new Date(raw);
    return Number.isNaN(fallback.getTime()) ? null : fallback;
  }
  return new Date(
    Number(m[1]),
    Number(m[2]) - 1,
    Number(m[3]),
    Number(m[4] || 0),
    Number(m[5] || 0),
    Number(m[6] || 0)
  );
}

function isInRange(d: Date, range: StatsRange, now: Date): boolean {
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const ts = d.getTime();
  const dayMs = 24 * 60 * 60 * 1000;

  if (range === 'today') {
    return ts >= startToday && ts < startToday + dayMs;
  }
  if (range === 'yesterday') {
    return ts >= startToday - dayMs && ts < startToday;
  }
  if (range === 'week') {
    const dow = now.getDay(); // 0 = Sun
    const diffToMon = dow === 0 ? 6 : dow - 1;
    const startWeek = startToday - diffToMon * dayMs;
    return ts >= startWeek && ts < startToday + dayMs;
  }
  // month
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
}

function formatMoney(n: number): string {
  return `৳${n.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function loadStoredBets(): StoredBet[] {
  try {
    const raw = localStorage.getItem(BETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const GameStatsView: React.FC<GameStatsViewProps> = ({ lang, onBack }) => {
  const isBn = lang === 'bn';
  const [range, setRange] = useState<StatsRange>('today');

  const lotteryStats = useMemo(() => {
    const bets = loadStoredBets();
    const now = new Date();
    let totalBet = 0;
    let count = 0;
    let winningAmount = 0;

    for (const b of bets) {
      const dt = parseBetDate(b.createdAt);
      if (!dt || !isInRange(dt, range, now)) continue;
      count += 1;
      totalBet += Number(b.totalAmount) || 0;
      if (b.status === 'win') {
        winningAmount += Number(b.winAmount) || 0;
      }
    }

    return {
      totalBet: Number(totalBet.toFixed(2)),
      count,
      winningAmount: Number(winningAmount.toFixed(2)),
    };
  }, [range]);

  return (
    <div className="relative w-full h-full flex flex-col bg-[#131313] select-none">
      {/* Dark NeoXclub Header */}
      <header className="relative h-[54px] shrink-0 bg-[#1F1F1F] flex items-center justify-between px-3">
        <button
          type="button"
          aria-label="Back"
          onClick={onBack}
          className="w-9 h-9 -ml-1 flex items-center justify-center text-white rounded-full active:bg-white/10 cursor-pointer z-10"
        >
          <ChevronLeft size={26} strokeWidth={2.2} />
        </button>
        <span className="absolute left-1/2 -translate-x-1/2 text-[18px] font-bold text-white whitespace-nowrap">
          {isBn ? 'গেম পরিসংখ্যান' : 'Game Statistics'}
        </span>
        <span className="w-9" />
      </header>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto px-3.5 pt-3.5 pb-6">
        {/* 4 pill tabs */}
        <div className="grid grid-cols-4 gap-2 mb-3.5">
          {TABS.map((t) => {
            const active = range === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setRange(t.id)}
                className={`h-[34px] rounded-full text-[12.5px] font-medium transition-colors cursor-pointer whitespace-nowrap px-1 ${
                  active
                    ? 'text-white shadow-[0_2px_10px_rgba(159,103,250,0.35)]'
                    : 'bg-[#1F1F1F] border border-[#2B2B2E] text-[#A0A0AA]'
                }`}
                style={
                  active
                    ? {
                        background:
                          'linear-gradient(90deg, #E879F9 0%, #9F67FA 52%, #6366F1 100%)',
                      }
                    : undefined
                }
              >
                {isBn ? t.bn : t.en}
              </button>
            );
          })}
        </div>

        {/* Summary total bet card */}
        <div className="bg-[#1F1F1F] border border-[#2B2B2E] rounded-[12px] py-[26px] px-4 text-center mb-3.5">
          <div className="text-[24px] font-bold text-[#EAC017] tabular-nums leading-tight">
            {formatMoney(lotteryStats.totalBet)}
          </div>
          <div className="text-[13.5px] text-[#A0A0AA] mt-1.5">
            {isBn ? 'মোট বেট' : 'Total bet'}
          </div>
        </div>

        {/* Category breakdown card */}
        <div className="bg-[#1F1F1F] border border-[#2B2B2E] rounded-[12px] px-4 py-4 space-y-[22px]">
          {CATEGORIES.map((cat) => {
            const isLottery = cat.key === 'lottery';
            const total = isLottery ? lotteryStats.totalBet : 0;
            const betsCount = isLottery ? lotteryStats.count : 0;
            const winAmt = isLottery ? lotteryStats.winningAmount : 0;

            return (
              <div key={cat.key}>
                {/* Category header */}
                <div className="flex items-center gap-2.5 mb-2.5">
                  <span className="w-[26px] h-[26px] rounded-[7px] bg-gradient-to-br from-[#E879F9] via-[#9F67FA] to-[#6366F1] flex items-center justify-center shrink-0">
                    <cat.Icon size={14} className="text-white" strokeWidth={2.2} />
                  </span>
                  <span className="text-[15.5px] font-semibold text-white leading-none">
                    {isBn ? cat.labelBn : cat.label}
                  </span>
                </div>

                {/* Vertical dotted timeline with purple dots */}
                <div className="relative pl-1 space-y-2.5">
                  <span
                    aria-hidden="true"
                    className="absolute left-[13px] top-[11px] bottom-[11px] border-l border-dashed border-[#9F67FA]/55"
                  />

                  <div className="relative flex items-center justify-between text-[14px] leading-[22px]">
                    <div className="flex items-center gap-3.5">
                      <span className="relative z-10 w-[18px] flex items-center justify-center shrink-0">
                        <span className="w-[11px] h-[11px] rounded-full border-[1.5px] border-[#A78BFA] bg-[#1F1F1F] flex items-center justify-center">
                          <span className="w-[5px] h-[5px] rounded-full bg-[#A78BFA]" />
                        </span>
                      </span>
                      <span className="text-[#A0A0AA]">{isBn ? 'মোট বেট' : 'Total bet'}</span>
                    </div>
                    <span className="text-white font-medium tabular-nums">
                      {formatMoney(total)}
                    </span>
                  </div>

                  <div className="relative flex items-center justify-between text-[14px] leading-[22px]">
                    <div className="flex items-center gap-3.5">
                      <span className="relative z-10 w-[18px] flex items-center justify-center shrink-0">
                        <span className="w-[11px] h-[11px] rounded-full border-[1.5px] border-[#A78BFA]/70 bg-[#1F1F1F] flex items-center justify-center">
                          <span className="w-[5px] h-[5px] rounded-full bg-[#A78BFA]/65" />
                        </span>
                      </span>
                      <span className="text-[#A0A0AA]">
                        {isBn ? 'বেটের সংখ্যা' : 'Number of bets'}
                      </span>
                    </div>
                    <span className="text-white font-medium tabular-nums">
                      {betsCount}
                    </span>
                  </div>

                  <div className="relative flex items-center justify-between text-[14px] leading-[22px]">
                    <div className="flex items-center gap-3.5">
                      <span className="relative z-10 w-[18px] flex items-center justify-center shrink-0">
                        <span className="w-[11px] h-[11px] rounded-full border-[1.5px] border-[#A78BFA]/45 bg-[#1F1F1F] flex items-center justify-center">
                          <span className="w-[5px] h-[5px] rounded-full bg-[#A78BFA]/40" />
                        </span>
                      </span>
                      <span className="text-[#A0A0AA]">
                        {isBn ? 'জেতার পরিমাণ' : 'Winning amount'}
                      </span>
                    </div>
                    <span className="text-[#22C55E] font-medium tabular-nums">
                      {formatMoney(winAmt)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
