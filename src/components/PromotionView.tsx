import React, { useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Copy, X } from 'lucide-react';
import type { Lang } from './WinGoView';
import { HgniceBottomNav, type NavTabId } from './HgniceBottomNav';

export interface ReferralStats {
  inviteCode: string;
  yesterdayCommission: number;
  thisWeekCommission: number;
  totalCommission: number;
  directRegister: number;
  directDepositCount: number;
  directDepositAmount: number;
  directFirstDepositCount: number;
  teamRegister: number;
  teamDepositCount: number;
  teamDepositAmount: number;
  teamFirstDepositCount: number;
  teamTotalSubordinates: number;
  subordinates: Array<{
    uid: string;
    nickname: string;
    phoneMasked: string;
    level: number;
    depositAmount: number;
    commission: number;
  }>;
}

interface PromotionViewProps {
  lang: Lang;
  stats: ReferralStats;
  avatarSrc?: string;
  onBack?: () => void;
  onOpenGifts?: () => void;
  onSupport: () => void;
  onBottomNav: (tab: NavTabId) => void;
  onToast: (msg: string) => void;
}

type InfoSheetId =
  | null
  | 'partner'
  | 'commission'
  | 'summary'
  | 'newInvites'
  | 'rules'
  | 'rebate';

const BASE = import.meta.env.BASE_URL;
const ICO_PARTNER = `${BASE}assets/neox/earn/ico-1.png`;
const ICO_CODE = `${BASE}assets/neox/earn/ico-2.png`;
const ICO_COMM = `${BASE}assets/neox/earn/ico-3.png`;
const ICO_SUMMARY = `${BASE}assets/neox/earn/ico-4.png`;
const ICO_NEW = `${BASE}assets/neox/earn/ico-5.png`;
const ICO_RULES = `${BASE}assets/neox/earn/ico-6.png`;
const ICO_REBATE = `${BASE}assets/neox/earn/ico-7.png`;
const ICO_GIFT = `${BASE}assets/neox/earn/ico-8.png`;

function fmtMoney(v: number): string {
  return `৳${Number(v || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

const INVITE_RULES = [
  { level: 'L1', betRebate: '0.6%', depositBonus: '5%', minTeam: 0 },
  { level: 'L2', betRebate: '0.7%', depositBonus: '5%', minTeam: 5 },
  { level: 'L3', betRebate: '0.8%', depositBonus: '6%', minTeam: 15 },
  { level: 'L4', betRebate: '1.0%', depositBonus: '7%', minTeam: 30 },
  { level: 'L5', betRebate: '1.2%', depositBonus: '8%', minTeam: 60 },
];

export const PromotionView: React.FC<PromotionViewProps> = ({
  lang,
  stats,
  avatarSrc,
  onBack,
  onOpenGifts,
  onSupport,
  onBottomNav,
  onToast,
}) => {
  const isBn = lang === 'bn';
  const [slide, setSlide] = useState<0 | 1>(0);
  const [sheet, setSheet] = useState<InfoSheetId>(null);
  const touchStartX = useRef<number | null>(null);

  const inviteUrl = useMemo(() => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://neoxclub1.com';
    return `${origin}/?invite=${stats.inviteCode}`;
  }, [stats.inviteCode]);

  const copyText = async (val: string, okMsg: string) => {
    try {
      await navigator.clipboard.writeText(val);
    } catch {
      // clipboard fallback ignored
    }
    onToast(okMsg);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const dx = endX - touchStartX.current;
    touchStartX.current = null;
    if (dx < -35) setSlide(1);
    else if (dx > 35) setSlide(0);
  };

  const menuRows: Array<{
    id: string;
    icon: string;
    label: string;
    onClick: () => void;
    right?: React.ReactNode;
  }> = [
    {
      id: 'partner',
      icon: ICO_PARTNER,
      label: isBn ? 'এজেন্ট পার্টনার' : 'Agent Partner',
      onClick: () => setSheet('partner'),
    },
    {
      id: 'code',
      icon: ICO_CODE,
      label: isBn ? 'আমন্ত্রণ কোড' : 'Invitation Code',
      onClick: () =>
        copyText(
          stats.inviteCode,
          isBn
            ? `আমন্ত্রণ কোড কপি হয়েছে: ${stats.inviteCode}`
            : `Invitation code copied: ${stats.inviteCode}`
        ),
      right: (
        <span className="flex items-center gap-2 text-[14.5px] font-medium text-[#E5E7EB] tabular-nums">
          <span>{stats.inviteCode}</span>
          <Copy size={17} strokeWidth={1.9} className="text-[#9E77ED]" />
        </span>
      ),
    },
    {
      id: 'comm',
      icon: ICO_COMM,
      label: isBn ? 'কমিশনের বিবরণ' : 'Commission Details',
      onClick: () => setSheet('commission'),
    },
    {
      id: 'summary',
      icon: ICO_SUMMARY,
      label: isBn ? 'আমন্ত্রিতদের সংক্ষিপ্ত বিবরণ' : 'Subordinates Summary',
      onClick: () => setSheet('summary'),
    },
    {
      id: 'new',
      icon: ICO_NEW,
      label: isBn ? 'নতুন আমন্ত্রিতরা' : 'New Invitees',
      onClick: () => setSheet('newInvites'),
    },
    {
      id: 'rules',
      icon: ICO_RULES,
      label: isBn ? 'আমন্ত্রণের নিয়মাবলি' : 'Invitation Rules',
      onClick: () => setSheet('rules'),
    },
    {
      id: 'rebate',
      icon: ICO_REBATE,
      label: isBn ? 'রিবেট অনুপাত' : 'Rebate Ratio',
      onClick: () => setSheet('rebate'),
    },
    {
      id: 'gift',
      icon: ICO_GIFT,
      label: isBn ? 'গিফট কোড' : 'Gift Code',
      onClick: () => {
        if (onOpenGifts) onOpenGifts();
        else onSupport();
      },
    },
  ];

  return (
    <div className="relative w-full h-full flex flex-col bg-[#131313] text-white overflow-hidden select-none">
      {/* Top Sticky Dark NeoXclub Header */}
      <header className="relative h-[50px] shrink-0 bg-[#1F1F1F] flex items-center justify-between px-3 border-b border-[#2B2B2E]/60 z-20">
        <button
          type="button"
          aria-label={isBn ? 'ফিরে যান' : 'Back'}
          onClick={() => (onBack ? onBack() : onBottomNav('home'))}
          className="w-9 h-9 flex items-center justify-center text-white cursor-pointer active:opacity-75"
        >
          <ChevronLeft size={26} strokeWidth={2.2} />
        </button>
        <h1 className="absolute left-1/2 -translate-x-1/2 text-[17.5px] font-semibold text-white whitespace-nowrap">
          {isBn ? 'আয় করুন' : 'Earn'}
        </h1>
        <span className="w-9" />
      </header>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto bg-[#131313] px-3.5 pt-3.5 pb-[106px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {/* Yesterday's Commission Card */}
        <div className="rounded-[14px] bg-[#1F1F1F] py-6 px-4 text-center">
          <div className="text-[14.5px] font-medium text-[#E5E5EC]">
            {isBn ? 'গতকালের কমিশন' : "Yesterday's Commission"}
          </div>
          <div className="mt-2 text-[32px] font-bold leading-none text-[#F2C94C] tabular-nums">
            {fmtMoney(stats.yesterdayCommission)}
          </div>
        </div>

        {/* 2-Slide Swipeable Stats Carousel */}
        <div
          className="mt-3.5 rounded-[14px] bg-[#1F1F1F] overflow-hidden"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          <div
            className="flex transition-transform duration-300 ease-out"
            style={{ transform: `translateX(-${slide * 100}%)` }}
          >
            {/* Slide 1: Direct vs Team Detailed Metrics */}
            <div className="w-full shrink-0">
              <div className="grid grid-cols-2 h-[44px] bg-[#262629] text-[13.5px] font-medium text-[#E5E5EC]">
                <div className="flex items-center justify-center border-r border-[#333338]">
                  {isBn ? 'সরাসরি আমন্ত্রিতরা' : 'Direct Invitees'}
                </div>
                <div className="flex items-center justify-center">
                  {isBn ? 'টিম আমন্ত্রিতরা' : 'Team Invitees'}
                </div>
              </div>

              <div className="grid grid-cols-2 divide-x divide-[#2E2E32] py-4 text-center">
                {/* Left: Direct */}
                <div className="px-3 space-y-3">
                  <div>
                    <div className="text-[15.5px] font-bold text-white tabular-nums">
                      {stats.directRegister}
                    </div>
                    <div className="mt-0.5 text-[12px] text-[#B8B8C2] leading-snug">
                      {isBn ? 'নিবন্ধিত ব্যবহারকারী' : 'Registered users'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[15.5px] font-bold text-[#22C55E] tabular-nums">
                      {stats.directDepositCount}
                    </div>
                    <div className="mt-0.5 text-[12px] text-[#B8B8C2] leading-snug">
                      {isBn ? 'আমানতকারী ব্যবহারকারী' : 'Depositing users'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[15.5px] font-bold text-[#F2C94C] tabular-nums">
                      {fmtMoney(stats.directDepositAmount)}
                    </div>
                    <div className="mt-0.5 text-[12px] text-[#B8B8C2] leading-snug">
                      {isBn ? 'জমার পরিমাণ' : 'Deposit amount'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[15.5px] font-bold text-white tabular-nums">
                      {stats.directFirstDepositCount}
                    </div>
                    <div className="mt-0.5 text-[12px] text-[#B8B8C2] leading-snug">
                      {isBn
                        ? 'প্রথম জমাদানকারী ব্যবহারকারীরা'
                        : 'First-time depositors'}
                    </div>
                  </div>
                </div>

                {/* Right: Team */}
                <div className="px-3 space-y-3">
                  <div>
                    <div className="text-[15.5px] font-bold text-white tabular-nums">
                      {stats.teamRegister}
                    </div>
                    <div className="mt-0.5 text-[12px] text-[#B8B8C2] leading-snug">
                      {isBn ? 'নিবন্ধিত ব্যবহারকারী' : 'Registered users'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[15.5px] font-bold text-[#22C55E] tabular-nums">
                      {stats.teamDepositCount}
                    </div>
                    <div className="mt-0.5 text-[12px] text-[#B8B8C2] leading-snug">
                      {isBn ? 'আমানতকারী ব্যবহারকারী' : 'Depositing users'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[15.5px] font-bold text-[#F2C94C] tabular-nums">
                      {fmtMoney(stats.teamDepositAmount)}
                    </div>
                    <div className="mt-0.5 text-[12px] text-[#B8B8C2] leading-snug">
                      {isBn ? 'জমার পরিমাণ' : 'Deposit amount'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[15.5px] font-bold text-white tabular-nums">
                      {stats.teamFirstDepositCount}
                    </div>
                    <div className="mt-0.5 text-[12px] text-[#B8B8C2] leading-snug">
                      {isBn
                        ? 'প্রথম জমাদানকারী ব্যবহারকারীরা'
                        : 'First-time depositors'}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Slide 2: Weekly / Total Commission & Counts */}
            <div className="w-full shrink-0 flex flex-col justify-center px-4 py-6">
              <div className="grid grid-cols-2 gap-4 text-center pb-6 border-b border-[#2E2E32]">
                <div>
                  <div className="mx-auto inline-flex items-center justify-center min-w-[118px] h-[34px] px-4 rounded-full bg-[#2B2B2F] text-[15.5px] font-bold text-[#A875F8] tabular-nums">
                    {fmtMoney(stats.thisWeekCommission)}
                  </div>
                  <div className="mt-2.5 text-[13.5px] text-[#B8B8C2]">
                    {isBn ? 'এই সপ্তাহে' : 'This week'}
                  </div>
                </div>
                <div>
                  <div className="mx-auto inline-flex items-center justify-center min-w-[118px] h-[34px] px-4 rounded-full bg-[#2B2B2F] text-[15.5px] font-bold text-[#A875F8] tabular-nums">
                    {fmtMoney(stats.totalCommission)}
                  </div>
                  <div className="mt-2.5 text-[13.5px] text-[#B8B8C2]">
                    {isBn ? 'মোট কমিশন' : 'Total commission'}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 text-center pt-6">
                <div>
                  <div className="text-[18px] font-bold text-white tabular-nums">
                    {stats.directRegister}
                  </div>
                  <div className="mt-1 text-[13px] text-[#B8B8C2]">
                    {isBn ? 'সরাসরি আমন্ত্রিতরা' : 'Direct invitees'}
                  </div>
                </div>
                <div>
                  <div className="text-[18px] font-bold text-white tabular-nums">
                    {stats.teamTotalSubordinates}
                  </div>
                  <div className="mt-1 text-[13px] text-[#B8B8C2]">
                    {isBn ? 'দলের আমন্ত্রিতরা' : 'Team invitees'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Pagination Dots */}
        <div className="mt-3 flex items-center justify-center gap-2">
          <button
            type="button"
            aria-label="Slide 1"
            onClick={() => setSlide(0)}
            className={`h-[7px] rounded-full transition-all cursor-pointer ${
              slide === 0 ? 'w-[24px] bg-[#9F67FA]' : 'w-[7px] bg-[#5B5B66]'
            }`}
          />
          <button
            type="button"
            aria-label="Slide 2"
            onClick={() => setSlide(1)}
            className={`h-[7px] rounded-full transition-all cursor-pointer ${
              slide === 1 ? 'w-[24px] bg-[#9F67FA]' : 'w-[7px] bg-[#5B5B66]'
            }`}
          />
        </div>

        {/* Gradient Invite Friends Button */}
        <button
          type="button"
          onClick={() =>
            copyText(
              inviteUrl,
              isBn ? 'আমন্ত্রণ লিংক কপি হয়েছে!' : 'Invitation link copied!'
            )
          }
          className="mt-4 w-full h-[46px] rounded-full text-white text-[15.5px] font-semibold cursor-pointer active:opacity-90 shadow-[0_6px_18px_rgba(159,103,250,0.34)]"
          style={{
            background:
              'linear-gradient(90deg, #E879F9 0%, #9F67FA 52%, #6366F1 100%)',
          }}
        >
          {isBn
            ? 'টাকা পেতে বন্ধুদের আমন্ত্রণ করুন'
            : 'Invite friends to earn money'}
        </button>

        {/* Unified 8-Row Dark Card with Extracted Purple Icons */}
        <div className="mt-4 rounded-[14px] bg-[#1F1F1F] px-3.5 divide-y divide-[#2C2C30]">
          {menuRows.map((row) => (
            <button
              key={row.id}
              type="button"
              onClick={row.onClick}
              className="w-full h-[54px] flex items-center justify-between gap-3 cursor-pointer active:opacity-75"
            >
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={row.icon}
                  alt=""
                  draggable={false}
                  className="w-[26px] h-[26px] object-contain shrink-0 pointer-events-none select-none"
                />
                <span className="text-[14.5px] font-medium text-[#ECECF2] truncate">
                  {row.label}
                </span>
              </div>
              {row.right ?? (
                <ChevronRight
                  size={19}
                  strokeWidth={1.8}
                  className="text-[#9CA3AF] shrink-0"
                />
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Dark NeoXclub Interactive Detail Sheet */}
      {sheet && (
        <div
          className="absolute inset-0 z-50 bg-black/65 flex items-end"
          onClick={() => setSheet(null)}
        >
          <div
            className="w-full max-h-[72%] bg-[#1F1F1F] rounded-t-[18px] border-t border-[#2E2E32] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-[48px] px-4 flex items-center justify-between border-b border-[#2C2C30] shrink-0">
              <span className="text-[15.5px] font-semibold text-white">
                {sheet === 'partner' && (isBn ? 'এজেন্ট পার্টনার' : 'Agent Partner')}
                {sheet === 'commission' &&
                  (isBn ? 'কমিশনের বিবরণ' : 'Commission Details')}
                {sheet === 'summary' &&
                  (isBn ? 'আমন্ত্রিতদের সংক্ষিপ্ত বিবরণ' : 'Subordinates Summary')}
                {sheet === 'newInvites' && (isBn ? 'নতুন আমন্ত্রিতরা' : 'New Invitees')}
                {sheet === 'rules' && (isBn ? 'আমন্ত্রণের নিয়মাবলি' : 'Invitation Rules')}
                {sheet === 'rebate' && (isBn ? 'রিবেট অনুপাত' : 'Rebate Ratio')}
              </span>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setSheet(null)}
                className="w-8 h-8 flex items-center justify-center text-[#9CA3AF] cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 text-[13px] text-[#D1D5DB] space-y-3">
              {(sheet === 'summary' || sheet === 'newInvites') && (
                <>
                  {stats.subordinates.length === 0 ? (
                    <div className="py-10 text-center text-[#8E8E98]">
                      {isBn
                        ? 'এখনো কোনো রেফার করা সদস্য নেই'
                        : 'No referred subordinates yet'}
                    </div>
                  ) : (
                    stats.subordinates.map((sub) => (
                      <div
                        key={sub.uid}
                        className="rounded-[12px] bg-[#262629] border border-[#323238] p-3 flex items-center justify-between"
                      >
                        <div>
                          <div className="font-semibold text-white">
                            {sub.nickname} (L{sub.level})
                          </div>
                          <div className="text-[11.5px] text-[#9CA3AF] tabular-nums">
                            UID: {sub.uid} · {sub.phoneMasked}
                          </div>
                        </div>
                        <div className="text-right tabular-nums">
                          <div className="font-semibold text-[#F2C94C]">
                            ৳{sub.depositAmount.toFixed(2)}
                          </div>
                          <div className="text-[11.5px] text-[#22C55E]">
                            +৳{sub.commission.toFixed(2)}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </>
              )}

              {(sheet === 'partner' || sheet === 'commission') && (
                <div className="space-y-2.5">
                  <div className="rounded-[12px] bg-[#262629] border border-[#323238] p-3 flex justify-between">
                    <span>{isBn ? 'এই সপ্তাহের কমিশন' : 'This Week'}</span>
                    <span className="font-semibold text-[#A875F8] tabular-nums">
                      {fmtMoney(stats.thisWeekCommission)}
                    </span>
                  </div>
                  <div className="rounded-[12px] bg-[#262629] border border-[#323238] p-3 flex justify-between">
                    <span>{isBn ? 'মোট কমিশন' : 'Total commission'}</span>
                    <span className="font-semibold text-[#F2C94C] tabular-nums">
                      {fmtMoney(stats.totalCommission)}
                    </span>
                  </div>
                  <div className="rounded-[12px] bg-[#262629] border border-[#323238] p-3 flex justify-between">
                    <span>{isBn ? 'মোট টিম জমা' : 'Team deposit amount'}</span>
                    <span className="font-semibold text-[#22C55E] tabular-nums">
                      {fmtMoney(stats.teamDepositAmount)}
                    </span>
                  </div>
                  <p className="pt-1 text-[12px] text-[#9CA3AF] leading-relaxed">
                    {isBn
                      ? 'আপনার আমন্ত্রণ লিংক বা কোড দিয়ে কেউ নিবন্ধন ও জমা করলে কমিশন স্বয়ংক্রিয়ভাবে এখানে যোগ হবে।'
                      : 'When friends register and deposit using your invitation link or code, commissions are automatically calculated here.'}
                  </p>
                </div>
              )}

              {(sheet === 'rules' || sheet === 'rebate') && (
                <div className="space-y-2">
                  <div className="grid grid-cols-4 text-[12px] font-semibold text-[#E5E5EC] bg-[#262629] rounded-[8px] px-3 py-2">
                    <span>{isBn ? 'লেভেল' : 'Level'}</span>
                    <span className="text-center">{isBn ? 'রিবেট' : 'Rebate'}</span>
                    <span className="text-center">{isBn ? 'বোনাস' : 'Bonus'}</span>
                    <span className="text-right">{isBn ? 'টিম' : 'Min Team'}</span>
                  </div>
                  {INVITE_RULES.map((r) => (
                    <div
                      key={r.level}
                      className="grid grid-cols-4 text-[12.5px] px-3 py-2 border-b border-[#2C2C30] tabular-nums"
                    >
                      <span className="font-semibold text-[#A875F8]">{r.level}</span>
                      <span className="text-center text-[#22C55E] font-medium">
                        {r.betRebate}
                      </span>
                      <span className="text-center text-[#F2C94C] font-medium">
                        {r.depositBonus}
                      </span>
                      <span className="text-right text-[#D1D5DB]">{r.minTeam}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Curved Bottom Navigation Bar with Earn highlighted */}
      <HgniceBottomNav
        active="wallet"
        lang={lang}
        avatarSrc={avatarSrc}
        onSelect={onBottomNav}
      />
    </div>
  );
};
