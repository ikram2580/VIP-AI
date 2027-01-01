import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { HgniceBottomNav, type NavTabId } from './HgniceBottomNav';
import type { Lang } from './WinGoView';

const BASE = import.meta.env.BASE_URL;

interface PromoCardDef {
  id: string;
  src: string;
  titleBn: string;
  titleEn: string;
  unread?: boolean;
}

const MEMBERSHIP_CARDS: PromoCardDef[] = [
  {
    id: 'rebate',
    src: `${BASE}assets/neox/activity/mem-1-rebate.jpg`,
    titleBn: 'গেম রিবেট রিওয়ার্ড',
    titleEn: 'Game Rebate Reward',
    unread: true,
  },
  {
    id: 'nextdep',
    src: `${BASE}assets/neox/activity/mem-2-nextdep.jpg`,
    titleBn: 'পরের দিনের ডিপোজিট রিওয়ার্ড',
    titleEn: 'Next Day Deposit Reward',
  },
  {
    id: 'spin',
    src: `${BASE}assets/neox/activity/mem-3-spin.jpg`,
    titleBn: 'ডিপোজিট স্পিন হুইল',
    titleEn: 'Deposit Spin Wheel',
  },
  {
    id: 'tasks',
    src: `${BASE}assets/neox/activity/mem-4-tasks.jpg`,
    titleBn: 'দৈনিক ও সাপ্তাহিক টাস্ক',
    titleEn: 'Daily & Weekly Tasks',
  },
  {
    id: 'jackpot',
    src: `${BASE}assets/neox/activity/mem-5-jackpot.jpg`,
    titleBn: 'সুপার জ্যাকপট',
    titleEn: 'Super Jackpot',
  },
  {
    id: 'aviator',
    src: `${BASE}assets/neox/activity/mem-6-aviator.jpg`,
    titleBn: 'অ্যাভিয়েটর ও ক্রিকেট অতিরিক্ত পুরস্কার',
    titleEn: 'Aviator & Cricket Extra Rewards',
  },
  {
    id: 'streak',
    src: `${BASE}assets/neox/activity/mem-7-streak.jpg`,
    titleBn: 'WinGo টানা জয়ের বোনাস',
    titleEn: 'WinGo Winning Streak Bonus',
  },
  {
    id: 'pass7',
    src: `${BASE}assets/neox/activity/mem-8-pass7.jpg`,
    titleBn: '৭ দিনের রিওয়ার্ড পাস',
    titleEn: '7 Days Reward Pass',
  },
  {
    id: 'vip',
    src: `${BASE}assets/neox/activity/mem-9-vip.jpg`,
    titleBn: 'ভিআইপি ক্লাব রিওয়ার্ড',
    titleEn: 'VIP Club Rewards',
  },
];

const PARTNER_CARDS: PromoCardDef[] = [
  {
    id: 'comeback',
    src: `${BASE}assets/neox/activity/part-1-comeback.jpg`,
    titleBn: 'পুরনো সদস্যদের ফিরিয়ে আনুন',
    titleEn: 'Bring Back Old Members',
  },
  {
    id: 'referral',
    src: `${BASE}assets/neox/activity/part-2-referral.jpg`,
    titleBn: 'পার্টনার রেফারেল রিওয়ার্ড',
    titleEn: 'Partner Referral Reward',
  },
  {
    id: 'luckywheel',
    src: `${BASE}assets/neox/activity/part-3-luckywheel.jpg`,
    titleBn: 'লাকি ইনভাইট হুইল',
    titleEn: 'Lucky Invite Wheel',
  },
  {
    id: 'dailyinv',
    src: `${BASE}assets/neox/activity/part-4-dailyinv.jpg`,
    titleBn: 'ডেইলি ইনভাইটেশন বোনাস',
    titleEn: 'Daily Invitation Bonus',
  },
  {
    id: 'salary',
    src: `${BASE}assets/neox/activity/part-5-salary.jpg`,
    titleBn: 'এজেন্টদের দৈনিক বেতন',
    titleEn: 'Agent Daily Salary',
  },
  {
    id: 'invtask',
    src: `${BASE}assets/neox/activity/part-6-invtask.jpg`,
    titleBn: 'ইনভাইটেশন টাস্ক রিওয়ার্ডস',
    titleEn: 'Invitation Task Rewards',
  },
];

interface ActivityViewProps {
  lang: Lang;
  todayBonus: number;
  totalBonus: number;
  claimableRebate?: number;
  onClaimRebate?: () => void;
  onOpenAward: () => void;
  onOpenRebate: () => void;
  onOpenJackpot: () => void;
  onOpenFirstGift: () => void;
  onOpenAttendance: () => void;
  onOpenBonusDetails: () => void;
  onOpenGifts: () => void;
  onOpenDeposit: () => void;
  onBottomNav: (tab: NavTabId) => void;
  onToast: (msg: string) => void;
}

export const ActivityView: React.FC<ActivityViewProps> = ({
  lang,
  claimableRebate = 0,
  onClaimRebate,
  onOpenAward,
  onOpenRebate,
  onOpenJackpot,
  onOpenFirstGift,
  onOpenAttendance,
  onOpenBonusDetails,
  onOpenGifts,
  onOpenDeposit,
  onBottomNav,
  onToast,
}) => {
  const isBn = lang === 'bn';
  const [tab, setTab] = useState<'member' | 'partner'>('member');
  const [washSheetOpen, setWashSheetOpen] = useState(false);

  const cards = tab === 'member' ? MEMBERSHIP_CARDS : PARTNER_CARDS;

  const handleCardClick = (card: PromoCardDef) => {
    switch (card.id) {
      case 'rebate':
        setWashSheetOpen(true);
        return;
      case 'nextdep':
      case 'spin':
        onOpenDeposit();
        return;
      case 'tasks':
        onOpenAward();
        return;
      case 'jackpot':
        onOpenJackpot();
        return;
      case 'aviator':
        onOpenBonusDetails();
        return;
      case 'streak':
        onOpenFirstGift();
        return;
      case 'pass7':
        onOpenAttendance();
        return;
      case 'vip':
        onOpenGifts();
        return;
      case 'comeback':
      case 'referral':
      case 'luckywheel':
      case 'dailyinv':
      case 'salary':
      case 'invtask':
        onBottomNav('promotion');
        return;
      default:
        onToast(
          isBn
            ? `${card.titleBn} — বিস্তারিত শীঘ্রই আসছে!`
            : `${card.titleEn} — details coming soon!`
        );
    }
  };

  return (
    <div className="relative w-full h-full flex flex-col bg-[#131313] select-none overflow-hidden">
      {/* Exact Dark NeoXclub Header */}
      <header className="relative shrink-0 h-[56px] bg-[#1F1F1F] px-3 flex items-center justify-between z-20">
        <button
          type="button"
          aria-label={isBn ? 'ফিরে যান' : 'Back'}
          onClick={() => onBottomNav('home')}
          className="w-9 h-9 -ml-1 flex items-center justify-center rounded-full text-white active:bg-white/10 cursor-pointer z-10"
        >
          <ChevronLeft size={26} strokeWidth={2.2} />
        </button>
        <h1 className="absolute left-1/2 -translate-x-1/2 text-[19px] font-bold text-white whitespace-nowrap tracking-[0.01em]">
          {isBn ? 'প্রচারসমূহ' : 'Promotions'}
        </h1>
        <span className="w-9" />
      </header>

      {/* Scrollable Exact NeoXclub Tabs + Reward Cards */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden bg-[#131313] px-[16px] pt-[16px]">
        {/* Exact 2 Rounded Pill Tabs */}
        <div className="flex items-center gap-[10px] pb-[18px]">
          <button
            type="button"
            onClick={() => setTab('member')}
            className={`relative h-[42px] px-[18px] rounded-full text-[13.5px] font-semibold whitespace-nowrap cursor-pointer transition-all ${
              tab === 'member'
                ? 'text-white shadow-[0_4px_16px_rgba(168,85,247,0.35)]'
                : 'bg-[#262626] text-[#D1D5DB]'
            }`}
            style={
              tab === 'member'
                ? {
                    background:
                      'linear-gradient(90deg, #E879F9 0%, #9F67FA 52%, #6366F1 100%)',
                  }
                : undefined
            }
          >
            {isBn ? 'মেম্বারশিপ রিওয়ার্ড' : 'Membership Reward'}
            <span
              aria-hidden="true"
              className="absolute -top-[1px] right-[8px] w-[10px] h-[10px] rounded-full bg-[#EF4444]"
            />
          </button>

          <button
            type="button"
            onClick={() => setTab('partner')}
            className={`h-[42px] px-[18px] rounded-full text-[13.5px] font-semibold whitespace-nowrap cursor-pointer transition-all ${
              tab === 'partner'
                ? 'text-white shadow-[0_4px_16px_rgba(168,85,247,0.35)]'
                : 'bg-[#262626] text-[#D1D5DB]'
            }`}
            style={
              tab === 'partner'
                ? {
                    background:
                      'linear-gradient(90deg, #E879F9 0%, #9F67FA 52%, #6366F1 100%)',
                  }
                : undefined
            }
          >
            {isBn ? 'পার্টনার ও এজেন্ট রিওয়ার্ড' : 'Partner & Agent'}
          </button>
        </div>

        {/* Exact Stacked Reward Cards */}
        <div className="space-y-[16px]">
          {cards.map((card) => (
            <button
              key={card.id}
              type="button"
              onClick={() => handleCardClick(card)}
              className="relative block w-full rounded-[14px] overflow-hidden bg-[#1F1F1F] cursor-pointer active:scale-[0.99] transition-transform"
            >
              <img
                src={card.src}
                alt={isBn ? card.titleBn : card.titleEn}
                draggable={false}
                decoding="async"
                className="block w-full aspect-[992/405] object-cover select-none pointer-events-none"
              />
            </button>
          ))}
        </div>

        {/* Exact spacer so bottom card sits cleanly above curved dock */}
        <div aria-hidden="true" className="w-full aspect-[1080/248] bg-[#131313]" />
      </div>

      {/* Exact NeoXclub Promo Active Bottom Dock */}
      <HgniceBottomNav
        active="activity"
        lang={lang}
        positionClass="absolute inset-x-0 bottom-0"
        onSelect={onBottomNav}
      />

      {/* EXACT DARK WASH CODE BOTTOM-SHEET POPUP (3e12f854.jpg) */}
      {washSheetOpen && (
        <div
          className="absolute inset-0 z-50 bg-black/65 flex items-end justify-center"
          onClick={() => setWashSheetOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={isBn ? 'ওয়াশ কোড' : 'Wash code'}
            onClick={(e) => e.stopPropagation()}
            className="w-full rounded-t-[20px] bg-[#1F1F22] border-t border-white/10 shadow-[0_-14px_40px_rgba(0,0,0,0.65)] overflow-visible pb-6"
          >
            {/* Header Row */}
            <div className="relative px-4 h-[56px] flex items-center justify-center border-b border-white/10">
              <h2 className="text-[18px] font-bold text-white tracking-tight">
                {isBn ? 'ওয়াশ কোড' : 'Wash code'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  setWashSheetOpen(false);
                  onOpenRebate();
                }}
                className="absolute right-4 h-[28px] px-3 rounded-full text-[12px] font-semibold text-white inline-flex items-center gap-0.5 cursor-pointer active:opacity-85"
                style={{
                  background:
                    'linear-gradient(90deg, #A855F7 0%, #8B5CF6 100%)',
                }}
              >
                <span>{isBn ? 'বিস্তারিত' : 'Details'}</span>
                <ChevronRight size={14} strokeWidth={2.5} />
              </button>
            </div>

            <div className="px-4 pt-5 space-y-4">
              {/* Inner Dark Card with Gold Rebate Amount & Treasure Chest SVG */}
              <div className="relative rounded-[14px] bg-[#27272B] px-4 py-5 flex items-center justify-between overflow-visible">
                <div className="space-y-1">
                  <div className="text-[16px] font-bold text-white">
                    {isBn ? 'রিবেট পরিমাণ' : 'Rebate Amount'}
                  </div>
                  <div className="text-[22px] font-bold text-[#EAC017] tabular-nums leading-tight">
                    ৳{Number(claimableRebate || 0).toFixed(2)}
                  </div>
                </div>

                {/* Treasure Chest Illustration SVG matching screenshot vibe */}
                <div className="relative -mt-12 -mb-2 shrink-0 w-[112px] h-[96px] pointer-events-none select-none">
                  <svg viewBox="0 0 120 100" className="w-full h-full drop-shadow-[0_6px_14px_rgba(234,192,23,0.35)]">
                    {/* Floating coins */}
                    <circle cx="24" cy="24" r="6" fill="#FACC15" stroke="#B45309" strokeWidth="1.5" />
                    <circle cx="14" cy="40" r="6.5" fill="#FDE047" stroke="#B45309" strokeWidth="1.5" />
                    <circle cx="40" cy="14" r="5" fill="#FACC15" stroke="#B45309" strokeWidth="1.5" />
                    {/* Purple platform base */}
                    <ellipse cx="66" cy="86" rx="44" ry="9" fill="#6D28D9" opacity="0.85" />
                    <ellipse cx="66" cy="83" rx="40" ry="7" fill="#A855F7" />
                    {/* Chest back lid open */}
                    <path d="M36 42 Q66 10 96 42 L92 50 L40 50 Z" fill="#6B21A8" stroke="#EAB308" strokeWidth="3.5" />
                    {/* Pile of gold coins */}
                    <ellipse cx="66" cy="49" rx="25" ry="11" fill="#FACC15" stroke="#CA8A04" strokeWidth="1.5" />
                    <circle cx="56" cy="45" r="5" fill="#FEF08A" />
                    <circle cx="67" cy="42" r="5.5" fill="#FDE047" />
                    <circle cx="77" cy="46" r="5" fill="#FACC15" />
                    {/* Chest body */}
                    <rect x="38" y="48" width="56" height="34" rx="5" fill="#7E22CE" stroke="#EAB308" strokeWidth="3.5" />
                    <rect x="61" y="54" width="10" height="12" rx="2" fill="#FACC15" stroke="#A16207" strokeWidth="1.5" />
                    <rect x="38" y="66" width="56" height="4" fill="#EAB308" opacity="0.8" />
                    {/* Ground shine */}
                    <circle cx="46" cy="84" r="4" fill="#FACC15" />
                    <circle cx="88" cy="83" r="3.5" fill="#FDE047" />
                  </svg>
                </div>
              </div>

              {/* Claim Gradient Pill CTA */}
              <button
                type="button"
                onClick={() => {
                  if (Number(claimableRebate || 0) < 0.01) {
                    onToast(
                      isBn
                        ? 'বর্তমানে দাবি করার মতো কোনো রিবেট নেই'
                        : 'No rebate available to claim right now'
                    );
                    return;
                  }
                  onClaimRebate?.();
                  setWashSheetOpen(false);
                }}
                className="w-full h-[46px] rounded-full text-[16px] font-bold text-white shadow-[0_6px_18px_rgba(196,61,236,0.38)] cursor-pointer active:opacity-90"
                style={{
                  background:
                    'linear-gradient(180deg, #EA9EFA 0%, #D761F2 36%, #9E4CED 72%, #5F5FE8 100%)',
                }}
              >
                {isBn ? 'দাবি করুন' : 'Claim'}
              </button>

              {/* Footer Schedule Text */}
              <p className="text-center text-[12.5px] text-[#B8B8C4]">
                {isBn ? (
                  <>
                    স্বয়ংক্রিয় বিতরণ প্রতিদিন রাত <span className="text-[#EF4444] font-semibold">1 AM</span>-এ
                  </>
                ) : (
                  <>
                    Automatic distribution at <span className="text-[#EF4444] font-semibold">1 AM</span>
                  </>
                )}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
