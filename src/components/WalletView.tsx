import React, { useMemo, useState } from 'react';
import { ArrowDownToLine, ArrowUpFromLine, ChevronLeft, History, ReceiptText } from 'lucide-react';
import type { Lang } from './WinGoView';
import type { DepositRecord } from './DepositView';
import type { WithdrawRecord, WithdrawSubView } from './WithdrawView';
import { HgniceBottomNav, type NavTabId } from './HgniceBottomNav';

interface WalletViewProps {
  lang: Lang;
  balance: number;
  deposits: DepositRecord[];
  withdrawals: WithdrawRecord[];
  onOpenDeposit: () => void;
  onOpenWithdraw: (view: WithdrawSubView) => void;
  onOpenLottery: () => void;
  onBack: () => void;
  onBottomNav: (tab: NavTabId) => void;
  onToast: (msg: string) => void;
}



function formatMoney(v: number): string {
  return v.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatSummaryNumber(v: number): string {
  if (Math.abs(v - Math.round(v)) < 0.005) {
    return String(Math.round(v));
  }
  return v.toFixed(2);
}

interface RingProps {
  percent: number;
}

const ProgressRing: React.FC<RingProps> = ({ percent }) => {
  const clamped = Math.max(0, Math.min(100, percent));
  const size = 96;
  const stroke = 8.5;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clamped / 100);

  return (
    <div className="relative w-[96px] h-[96px] flex items-center justify-center">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="-rotate-90"
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#F1F2F6"
          strokeWidth={stroke}
        />
        {clamped > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#FA5E5E"
            strokeWidth={stroke}
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            strokeLinecap="round"
            className="transition-[stroke-dashoffset] duration-300"
          />
        )}
      </svg>
      <span className="absolute text-[15.5px] font-semibold text-[#1E2637] tabular-nums">
        {clamped}%
      </span>
    </div>
  );
};

export const WalletView: React.FC<WalletViewProps> = ({
  lang,
  balance,
  deposits,
  withdrawals,
  onOpenDeposit,
  onOpenWithdraw,
  onOpenLottery,
  onBack,
  onBottomNav,
  onToast,
}) => {
  const isBn = lang === 'bn';
  const [transferring, setTransferring] = useState(false);

  const totalDeposit = useMemo(
    () =>
      deposits
        .filter((d) => d.status === 'complete')
        .reduce((sum, d) => sum + (Number(d.amount) || 0), 0),
    [deposits]
  );

  const totalWithdrawal = useMemo(
    () =>
      withdrawals
        .filter((w) => w.status !== 'rejected')
        .reduce((sum, w) => sum + (Number(w.amount) || 0), 0),
    [withdrawals]
  );

  const mainPct = balance > 0 ? 100 : 0;

  const handleTransfer = () => {
    if (transferring) return;
    setTransferring(true);
    window.setTimeout(() => {
      setTransferring(false);
      onToast(
        isBn
          ? 'প্রধান ওয়ালেটে ট্রান্সফার সম্পন্ন হয়েছে'
          : 'Main wallet transfer completed'
      );
    }, 380);
  };

  return (
    <div className="relative w-full h-full flex flex-col bg-[#F7F8FF] overflow-hidden">
      {/* Sticky Coral Header Bar matching 8b0b4e38.jpg & 59d6f449.jpg */}
      <div
        className="relative h-[48px] shrink-0 flex items-center justify-between px-3 text-white z-20"
        style={{
          background: 'linear-gradient(90deg, #FA5F5E 0%, #FB7973 50%, #FF9689 100%)',
        }}
      >
        <button
          type="button"
          aria-label="Back"
          onClick={onBack}
          className="w-8 h-8 flex items-center justify-center text-white cursor-pointer active:opacity-75 z-10"
        >
          <ChevronLeft size={22} strokeWidth={1.9} />
        </button>
        <span className="absolute left-1/2 -translate-x-1/2 text-[18px] font-normal tracking-[0.01em] text-white whitespace-nowrap">
          {isBn ? 'ওয়ালেট' : 'Wallet'}
        </span>
        <span className="w-8" />
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto bg-[#F7F8FF] pb-[92px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {/* Coral Summary Hero */}
        <div
          className="px-4 pt-2 pb-6 text-center text-white"
          style={{
            background: 'linear-gradient(90deg, #FA5F5E 0%, #FB7973 50%, #FF9689 100%)',
          }}
        >
          {/* Crisp vector wallet icon matching 8b0b4e38.jpg */}
          <div className="flex justify-center">
            <svg
              width="48"
              height="44"
              viewBox="0 0 48 44"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M10 14.5C10 11.7 11.8 9.2 14.4 8.2L29.7 2.8C32.2 1.9 34.8 3.8 34.8 6.4V15H10V14.5Z"
                fill="#FFFFFF"
              />
              <rect x="6" y="13" width="35" height="27" rx="6.5" fill="#FFC5BE" />
              <rect x="13" y="21" width="14" height="3.2" rx="1.6" fill="#FFFFFF" />
              <path
                d="M36 22.5H41.5C43.1 22.5 44.5 23.9 44.5 25.5V27.5C44.5 29.1 43.1 30.5 41.5 30.5H36C34.1 30.5 32.5 28.9 32.5 27V26C32.5 24.1 34.1 22.5 36 22.5Z"
                fill="#FFFFFF"
              />
            </svg>
          </div>

          <div className="mt-1.5 text-[24px] font-normal leading-tight text-white tabular-nums">
            ৳{formatMoney(balance)}
          </div>
          <div className="mt-0.5 text-[12.5px] text-white/95 font-normal">
            {isBn ? 'মোট ব্যালেন্স' : 'Total balance'}
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2 px-1">
            <div>
              <div className="text-[17px] font-semibold leading-tight text-white tabular-nums">
                {formatSummaryNumber(totalWithdrawal)}
              </div>
              <div className="mt-1 text-[12px] text-white/95 font-normal">
                {isBn ? 'মোট উইথড্র পরিমাণ' : 'Total Withdrawal Amount'}
              </div>
            </div>
            <div>
              <div className="text-[17px] font-semibold leading-tight text-white tabular-nums">
                {formatSummaryNumber(totalDeposit)}
              </div>
              <div className="mt-1 text-[12px] text-white/95 font-normal">
                {isBn ? 'মোট ডিপোজিট পরিমাণ' : 'Total deposit amount'}
              </div>
            </div>
          </div>
        </div>

        {/* Main Wallet White Card */}
        <div className="mx-3 mt-3 rounded-[10px] bg-white px-4 pt-5 pb-5 shadow-[0_1px_6px_rgba(30,38,55,0.03)]">
          {/* Two Donut Progress Rings */}
          <div className="grid grid-cols-2 gap-2">
            <div className="flex flex-col items-center">
              <ProgressRing percent={mainPct} />
              <div className="mt-2.5 text-[15px] font-normal text-[#1E2637] tabular-nums leading-tight">
                ৳{formatMoney(balance)}
              </div>
              <div className="mt-0.5 text-[12.5px] font-normal text-[#1E2637]">
                {isBn ? 'মেইন ওয়ালেট' : 'Main wallet'}
              </div>
            </div>

            <div className="flex flex-col items-center">
              <ProgressRing percent={0} />
              <div className="mt-2.5 text-[15px] font-normal text-[#1E2637] tabular-nums leading-tight">
                ৳0.00
              </div>
              <div className="mt-0.5 text-[12.5px] font-normal text-[#1E2637]">
                {isBn ? 'থার্ড পার্টি ওয়ালেট' : '3rd party wallet'}
              </div>
            </div>
          </div>

          {/* Main wallet transfer pill button */}
          <button
            type="button"
            onClick={handleTransfer}
            disabled={transferring}
            className="mt-5 h-[40px] w-full rounded-full text-white text-[15px] font-semibold cursor-pointer transition-opacity active:opacity-85 disabled:opacity-75"
            style={{
              background: 'linear-gradient(90deg, #FA5E5E 0%, #FF8E7C 100%)',
            }}
          >
            {transferring
              ? isBn
                ? 'ট্রান্সফার হচ্ছে...'
                : 'Transferring...'
              : isBn
              ? 'মেইন ওয়ালেট ট্রান্সফার'
              : 'Main wallet transfer'}
          </button>

          {/* 4 Quick Action Icons */}
          <div className="mt-6 grid grid-cols-4 gap-1.5">
            <button
              type="button"
              onClick={onOpenDeposit}
              className="flex flex-col items-center cursor-pointer active:opacity-75"
            >
              <span className="w-[52px] h-[52px] rounded-[14px] bg-gradient-to-br from-[#F17AEF] via-[#9F67FA] to-[#4A7CFF] flex items-center justify-center shadow-[0_4px_12px_rgba(159,103,250,0.28)]">
                <ArrowDownToLine size={24} className="text-white" strokeWidth={2.2} />
              </span>
              <span className="mt-2 text-[12px] text-[#6E778B] leading-[1.25] text-center">
                {isBn ? 'ডিপোজিট' : 'Deposit'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onOpenWithdraw('main')}
              className="flex flex-col items-center cursor-pointer active:opacity-75"
            >
              <span className="w-[52px] h-[52px] rounded-[14px] bg-gradient-to-br from-[#38BDF8] to-[#3B82F6] flex items-center justify-center shadow-[0_4px_12px_rgba(59,130,246,0.28)]">
                <ArrowUpFromLine size={24} className="text-white" strokeWidth={2.2} />
              </span>
              <span className="mt-2 text-[12px] text-[#6E778B] leading-[1.25] text-center">
                {isBn ? 'উইথড্র' : 'Withdraw'}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenDeposit}
              className="flex flex-col items-center cursor-pointer active:opacity-75"
            >
              <span className="w-[52px] h-[52px] rounded-[14px] bg-gradient-to-br from-[#FBBF24] to-[#F59E0B] flex items-center justify-center shadow-[0_4px_12px_rgba(245,158,11,0.28)]">
                <ReceiptText size={24} className="text-white" strokeWidth={2.2} />
              </span>
              <span className="mt-2 text-[12px] text-[#6E778B] leading-[1.25] text-center">
                {isBn ? (
                  <>
                    ডিপোজিট
                    <br />
                    হিস্ট্রি
                  </>
                ) : (
                  <>
                    Deposit
                    <br />
                    history
                  </>
                )}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onOpenWithdraw('history')}
              className="flex flex-col items-center cursor-pointer active:opacity-75"
            >
              <span className="w-[52px] h-[52px] rounded-[14px] bg-gradient-to-br from-[#34D399] to-[#10B981] flex items-center justify-center shadow-[0_4px_12px_rgba(16,185,129,0.28)]">
                <History size={24} className="text-white" strokeWidth={2.2} />
              </span>
              <span className="mt-2 text-[12px] text-[#6E778B] leading-[1.25] text-center">
                {isBn ? (
                  <>
                    উইথড্র
                    <br />
                    হিস্ট্রি
                  </>
                ) : (
                  <>
                    Withdrawal
                    <br />
                    history
                  </>
                )}
              </span>
            </button>
          </div>
        </div>

        {/* Provider Wallet Grid: ARGame | Lottery (matching 59d6f449.jpg) */}
        <div className="mx-3 mt-3 grid grid-cols-3 gap-2.5">
          <div className="h-[94px] rounded-[8px] bg-white flex flex-col items-center justify-center gap-2 shadow-[0_1px_4px_rgba(30,38,55,0.03)]">
            <span className="text-[14.5px] font-normal text-[#1E2637] tabular-nums">
              0.00
            </span>
            <span className="text-[13px] font-normal text-[#7E869A]">ARGame</span>
          </div>

          <button
            type="button"
            onClick={onOpenLottery}
            className="relative h-[94px] rounded-[8px] overflow-hidden flex flex-col items-center justify-center gap-2 text-white shadow-[0_3px_10px_rgba(249,89,89,0.18)] cursor-pointer active:opacity-90"
            style={{
              background: 'linear-gradient(135deg, #FA5B5C 0%, #FF8F7F 100%)',
            }}
          >
            {/* Subtle translucent lottery-ball watermark */}
            <svg
              viewBox="0 0 80 80"
              className="pointer-events-none absolute w-[68px] h-[68px] opacity-[0.16]"
              aria-hidden="true"
            >
              <circle cx="40" cy="40" r="34" fill="none" stroke="#FFFFFF" strokeWidth="4" />
              <circle cx="40" cy="40" r="24" fill="none" stroke="#FFFFFF" strokeWidth="1.5" />
              <text
                x="40"
                y="49"
                textAnchor="middle"
                fill="#FFFFFF"
                fontSize="28"
                fontWeight="700"
              >
                8
              </text>
            </svg>
            <span className="relative z-10 text-[14.5px] font-normal text-white tabular-nums">
              {balance.toFixed(2)}
            </span>
            <span className="relative z-10 text-[13px] font-normal text-white">
              {isBn ? 'লটারি' : 'Lottery'}
            </span>
          </button>
        </div>
      </div>

      {/* Shared Bottom Navigation Bar with Wallet highlighted */}
      <HgniceBottomNav active="wallet" lang={lang} onSelect={onBottomNav} />
    </div>
  );
};
