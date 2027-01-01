import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronLeft, Check } from 'lucide-react';
import type { Lang } from './WinGoView';

export type TransactionCategory =
  | 'rebate'
  | 'game_in'
  | 'game_out'
  | 'deposit'
  | 'withdraw'
  | 'bonus'
  | 'gift'
  | 'vip';

export interface TransactionItem {
  id: string;
  category: TransactionCategory;
  titleEn: string;
  titleBn: string;
  detailEn: string;
  detailBn: string;
  /** Positive for credit (green), negative for debit (red) */
  amount: number;
  time: string;
}

export type TransactionFilter =
  | 'all'
  | 'deposit'
  | 'withdraw'
  | 'game'
  | 'rebate'
  | 'bonus'
  | 'gift'
  | 'vip';

interface TransactionHistoryViewProps {
  lang: Lang;
  transactions: TransactionItem[];
  initialFilter?: TransactionFilter;
  onBack: () => void;
}

const FILTER_OPTIONS: { id: TransactionFilter; en: string; bn: string }[] = [
  { id: 'all', en: 'All', bn: 'সব' },
  { id: 'rebate', en: 'One-Click rebate', bn: 'ওয়ান-ক্লিক রিবেট' },
  { id: 'bonus', en: 'Bonus', bn: 'বোনাস' },
  { id: 'deposit', en: 'Deposit', bn: 'ডিপোজিট' },
  { id: 'withdraw', en: 'Withdraw', bn: 'উত্তোলন' },
  { id: 'game', en: 'Game history', bn: 'গেম হিস্ট্রি' },
  { id: 'gift', en: 'Gift code', bn: 'গিফট কোড' },
  { id: 'vip', en: 'VIP reward', bn: 'VIP পুরস্কার' },
];

const EMPTY_IMG = `${import.meta.env.BASE_URL}assets/neox/neox-empty-records.png`;

export const TransactionHistoryView: React.FC<TransactionHistoryViewProps> = ({
  lang,
  transactions,
  initialFilter = 'all',
  onBack,
}) => {
  const isBn = lang === 'bn';
  const [filter, setFilter] = useState<TransactionFilter>(initialFilter);
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [filterOpen, setFilterOpen] = useState(false);

  const filtered = useMemo(() => {
    return transactions.filter((item) => {
      if (selectedDate && !(item.time || '').startsWith(selectedDate)) {
        return false;
      }
      if (filter === 'all') return true;
      if (filter === 'game') {
        return item.category === 'game_in' || item.category === 'game_out';
      }
      if (filter === 'bonus') {
        return (
          item.category === 'bonus' ||
          item.category === 'rebate' ||
          item.category === 'gift' ||
          item.category === 'vip'
        );
      }
      return item.category === filter;
    });
  }, [transactions, filter, selectedDate]);

  const activeFilterLabel = useMemo(() => {
    const found = FILTER_OPTIONS.find((f) => f.id === filter);
    return found ? (isBn ? found.bn : found.en) : isBn ? 'সব' : 'All';
  }, [filter, isBn]);

  return (
    <div className="relative w-full h-full flex flex-col bg-[#131313] select-none overflow-hidden">
      {/* Dark NeoXclub header */}
      <header className="relative shrink-0 h-[54px] bg-[#1F1F1F] flex items-center justify-center px-3">
        <button
          type="button"
          aria-label="Back"
          onClick={onBack}
          className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-full text-white active:bg-white/10 cursor-pointer"
        >
          <ChevronLeft size={26} strokeWidth={2.2} />
        </button>
        <h1 className="text-[18px] font-bold text-white">
          {isBn ? 'ব্যালেন্স রেকর্ড' : 'Balance Record'}
        </h1>
      </header>

      {/* Two rounded filter dropdowns */}
      <div className="shrink-0 grid grid-cols-2 gap-2.5 px-3 pt-3 pb-2 bg-[#131313]">
        <button
          type="button"
          onClick={() => setFilterOpen(true)}
          className="h-[42px] bg-[#1F1F1F] border border-[#2B2B2E] rounded-[10px] px-3 flex items-center justify-between text-[13.5px] text-[#E5E5EC] cursor-pointer active:bg-[#26262A]"
        >
          <span className="truncate">{activeFilterLabel}</span>
          <ChevronDown size={17} className="text-[#9A9AA4] shrink-0" />
        </button>

        <label className="relative h-[42px] bg-[#1F1F1F] border border-[#2B2B2E] rounded-[10px] px-3 flex items-center justify-between text-[13.5px] text-[#E5E5EC] cursor-pointer">
          <span className="truncate">
            {selectedDate || (isBn ? 'তারিখ নির্বাচন করুন' : 'Choose a date')}
          </span>
          <ChevronDown size={17} className="text-[#9A9AA4] shrink-0" />
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            aria-label={isBn ? 'তারিখ নির্বাচন করুন' : 'Choose a date'}
            className="absolute inset-0 opacity-0 cursor-pointer"
          />
        </label>
      </div>

      {/* Selected date reset chip when active */}
      {selectedDate && (
        <div className="px-3 pb-1.5 flex justify-end">
          <button
            type="button"
            onClick={() => setSelectedDate('')}
            className="text-[11.5px] font-medium text-[#A78BFA] cursor-pointer"
          >
            {isBn ? 'তারিখ রিসেট করুন' : 'Clear date'}
          </button>
        </div>
      )}

      {/* Transaction cards list — real records only */}
      <div className="flex-1 overflow-y-auto px-3 pt-1.5 pb-20 space-y-3">
        {filtered.length === 0 ? (
          <div className="bg-[#1F1F1F] border border-[#2B2B2E] rounded-[12px] py-12 px-4 flex flex-col items-center justify-center">
            <img
              src={EMPTY_IMG}
              alt="No transactions"
              draggable={false}
              className="w-[165px] h-auto object-contain opacity-90"
            />
            <p className="mt-2.5 text-[13.5px] text-[#9A9AA4] text-center">
              {isBn
                ? 'এখনো কোনো ট্রানজ্যাকশন রেকর্ড নেই'
                : 'No transaction records yet'}
            </p>
          </div>
        ) : (
          filtered.map((item) => {
            const isCredit = item.amount >= 0;
            const displayAmt = Math.abs(item.amount).toFixed(2);
            return (
              <div
                key={item.id}
                className="bg-[#1F1F1F] border border-[#2B2B2E] rounded-[12px] overflow-hidden"
              >
                <div
                  className="px-3.5 py-2.5 text-white font-semibold text-[15px] leading-tight"
                  style={{
                    background:
                      'linear-gradient(90deg, #E879F9 0%, #9F67FA 52%, #6366F1 100%)',
                  }}
                >
                  {isBn ? item.titleBn : item.titleEn}
                </div>

                <div className="p-3 space-y-2">
                  <div className="rounded-[8px] bg-[#161619] px-3 py-2 flex items-center justify-between text-[13px]">
                    <span className="text-[#9A9AA4]">{isBn ? 'বিবরণ' : 'Detail'}</span>
                    <span className="text-[#E5E5EC] font-medium truncate max-w-[65%] text-right">
                      {isBn ? item.detailBn : item.detailEn}
                    </span>
                  </div>
                  <div className="rounded-[8px] bg-[#161619] px-3 py-2 flex items-center justify-between text-[13px]">
                    <span className="text-[#9A9AA4]">{isBn ? 'সময়' : 'Time'}</span>
                    <span className="text-[#E5E5EC] font-medium tabular-nums">
                      {item.time}
                    </span>
                  </div>
                  <div className="rounded-[8px] bg-[#161619] px-3 py-2 flex items-center justify-between text-[13px]">
                    <span className="text-[#9A9AA4]">{isBn ? 'ব্যালেন্স' : 'Balance'}</span>
                    <span
                      className={`text-[16px] font-bold tabular-nums ${
                        isCredit ? 'text-[#22C55E]' : 'text-[#F87171]'
                      }`}
                    >
                      ৳{displayAmt}
                    </span>
                  </div>
                </div>
              </div>
            );
          })
        )}

        {filtered.length > 0 && (
          <div className="py-2 text-center text-[12.5px] text-[#7D7D87]">
            {isBn ? 'আর কিছু নেই' : 'No more'}
          </div>
        )}
      </div>

      {/* Category Filter Bottom Sheet */}
      {filterOpen && (
        <div
          className="absolute inset-0 z-50 bg-black/65 flex items-end"
          onClick={() => setFilterOpen(false)}
        >
          <div
            className="w-full bg-[#1F1F1F] border-t border-[#2B2B2E] rounded-t-[16px] pt-3 pb-6 px-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 px-1 border-b border-[#2B2B2E]">
              <button
                type="button"
                onClick={() => setFilterOpen(false)}
                className="text-[13.5px] text-[#9A9AA4] cursor-pointer"
              >
                {isBn ? 'বাতিল' : 'Cancel'}
              </button>
              <span className="text-[15px] font-semibold text-white">
                {isBn ? 'ধরন নির্বাচন করুন' : 'Select type'}
              </span>
              <button
                type="button"
                onClick={() => setFilterOpen(false)}
                className="text-[13.5px] font-semibold text-[#A78BFA] cursor-pointer"
              >
                {isBn ? 'ঠিক আছে' : 'Done'}
              </button>
            </div>

            <div className="mt-2 max-h-[55vh] overflow-y-auto divide-y divide-[#2B2B2E]">
              {FILTER_OPTIONS.map((opt) => {
                const selected = filter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setFilter(opt.id);
                      setFilterOpen(false);
                    }}
                    className={`w-full py-3 px-2 flex items-center justify-between text-[14.5px] cursor-pointer ${
                      selected
                        ? 'text-[#E879F9] font-semibold bg-[#A78BFA]/10'
                        : 'text-[#E5E5EC]'
                    }`}
                  >
                    <span>{isBn ? opt.bn : opt.en}</span>
                    {selected && <Check size={17} className="text-[#E879F9]" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
