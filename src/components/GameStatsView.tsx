import React, { useMemo, useState } from 'react';
import { ChevronLeft } from 'lucide-react';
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
const BASE = import.meta.env.BASE_URL;

const CATEGORIES = [
  { key: 'lottery', label: 'lottery', labelBn: 'লটারি', icon: `${BASE}assets/stat-lottery.jpg` },
  { key: 'video', label: 'video', labelBn: 'ভিডিও', icon: `${BASE}assets/stat-video.jpg` },
  { key: 'slot', label: 'Slot', labelBn: 'স্লট', icon: `${BASE}assets/stat-slot.jpg` },
  { key: 'fish', label: 'Fish', labelBn: 'ফিশ', icon: `${BASE}assets/stat-fish.jpg` },
  { key: 'sport', label: 'sport', labelBn: 'স্পোর্ট', icon: `${BASE}assets/stat-sport.jpg` },
  { key: 'chess', label: 'ChessCard', labelBn: 'চেসকার্ড', icon: `${BASE}assets/stat-chess.jpg` },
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
    <div className="relative w-full h-full flex flex-col bg-[#F7F8FF]">
      {/* Mathematically centered header */}
      <div className="relative h-[48px] shrink-0 bg-white flex items-center justify-between px-3">
        <button
          type="button"
          aria-label="Back"
          onClick={onBack}
          className="w-8 h-8 flex items-center justify-center text-[#1E2637] cursor-pointer z-10"
        >
          <ChevronLeft size={22} strokeWidth={1.9} />
        </button>
        <span className="absolute left-1/2 -translate-x-1/2 text-[17px] font-medium text-[#1E2637] whitespace-nowrap">
          {isBn ? 'গেম স্ট্যাটিসটিক্স' : 'Game statistics'}
        </span>
        <span className="w-8" />
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto px-3.5 pt-3 pb-6">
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
                    ? 'text-white shadow-[0_2px_8px_rgba(250,97,96,0.28)]'
                    : 'bg-white text-[#6C7589]'
                }`}
                style={
                  active
                    ? { background: 'linear-gradient(90deg, #FA6160 0%, #FF8F7F 100%)' }
                    : undefined
                }
              >
                {isBn ? t.bn : t.en}
              </button>
            );
          })}
        </div>

        {/* Summary total bet card */}
        <div className="bg-white rounded-[10px] py-[28px] px-4 text-center mb-3.5 shadow-[0_2px_10px_rgba(30,38,55,0.03)]">
          <div className="text-[24px] font-semibold text-[#F5A84E] tabular-nums leading-tight">
            {formatMoney(lotteryStats.totalBet)}
          </div>
          <div className="text-[14px] text-[#6C7589] mt-1.5">
            {isBn ? 'মোট বেট' : 'Total bet'}
          </div>
        </div>

        {/* Category breakdown card */}
        <div className="bg-white rounded-[10px] px-4 py-4 space-y-[22px] shadow-[0_2px_10px_rgba(30,38,55,0.03)]">
          {CATEGORIES.map((cat) => {
            const isLottery = cat.key === 'lottery';
            const total = isLottery ? lotteryStats.totalBet : 0;
            const betsCount = isLottery ? lotteryStats.count : 0;
            const winAmt = isLottery ? lotteryStats.winningAmount : 0;

            return (
              <div key={cat.key}>
                {/* Category header */}
                <div className="flex items-center gap-2.5 mb-2.5">
                  <img
                    src={cat.icon}
                    alt={cat.label}
                    draggable={false}
                    className="w-[26px] h-[26px] object-contain shrink-0 mix-blend-multiply select-none pointer-events-none"
                  />
                  <span className="text-[15.5px] font-semibold text-[#1E2637] leading-none">
                    {isBn ? cat.labelBn : cat.label}
                  </span>
                </div>

                {/* Vertical dotted timeline with 3 concentric coral dots */}
                <div className="relative pl-1 space-y-2.5">
                  {/* Dashed connector line between center of dot 1 and dot 3 */}
                  <span
                    aria-hidden="true"
                    className="absolute left-[13px] top-[11px] bottom-[11px] border-l border-dashed border-[#FCA8A6]"
                  />

                  {/* Row 1: Total bet */}
                  <div className="relative flex items-center justify-between text-[14px] leading-[22px]">
                    <div className="flex items-center gap-3.5">
                      <span className="relative z-10 w-[18px] flex items-center justify-center shrink-0">
                        <span className="w-[11px] h-[11px] rounded-full border-[1.5px] border-[#FA6160] bg-white flex items-center justify-center">
                          <span className="w-[5px] h-[5px] rounded-full bg-[#FA6160]" />
                        </span>
                      </span>
                      <span className="text-[#6C7589]">{isBn ? 'মোট বেট' : 'Total bet'}</span>
                    </div>
                    <span className="text-[#1E2637] font-medium tabular-nums">
                      {formatMoney(total)}
                    </span>
                  </div>

                  {/* Row 2: Number of bets */}
                  <div className="relative flex items-center justify-between text-[14px] leading-[22px]">
                    <div className="flex items-center gap-3.5">
                      <span className="relative z-10 w-[18px] flex items-center justify-center shrink-0">
                        <span className="w-[11px] h-[11px] rounded-full border-[1.5px] border-[#FA6160]/60 bg-white flex items-center justify-center">
                          <span className="w-[5px] h-[5px] rounded-full bg-[#FA6160]/55" />
                        </span>
                      </span>
                      <span className="text-[#6C7589]">
                        {isBn ? 'বেটের সংখ্যা' : 'Number of bets'}
                      </span>
                    </div>
                    <span className="text-[#1E2637] font-medium tabular-nums">
                      {betsCount}
                    </span>
                  </div>

                  {/* Row 3: Winning amount */}
                  <div className="relative flex items-center justify-between text-[14px] leading-[22px]">
                    <div className="flex items-center gap-3.5">
                      <span className="relative z-10 w-[18px] flex items-center justify-center shrink-0">
                        <span className="w-[11px] h-[11px] rounded-full border-[1.5px] border-[#FA6160]/40 bg-white flex items-center justify-center">
                          <span className="w-[5px] h-[5px] rounded-full bg-[#FA6160]/35" />
                        </span>
                      </span>
                      <span className="text-[#6C7589]">
                        {isBn ? 'জেতার পরিমাণ' : 'Winning amount'}
                      </span>
                    </div>
                    <span className="text-[#FA5D5D] font-medium tabular-nums">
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
