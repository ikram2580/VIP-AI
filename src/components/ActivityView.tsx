import React from 'react';
import { HgniceBottomNav, type NavTabId } from './HgniceBottomNav';
import type { Lang } from './WinGoView';

const BASE = import.meta.env.BASE_URL;
const ICO_AWARD = `${BASE}assets/activity/act-award.jpg`;
const ICO_REBATE = `${BASE}assets/activity/act-rebate.jpg`;
const ICO_JACKPOT = `${BASE}assets/activity/act-jackpot.jpg`;
const ICO_FIRSTGIFT = `${BASE}assets/activity/act-firstgift.jpg`;
const CARD_GIFTS = `${BASE}assets/activity/card-gifts.jpg`;
const CARD_ATTENDANCE = `${BASE}assets/activity/card-attendance.jpg`;

const BANNERS = [
  {
    id: 'checkin',
    src: `${BASE}assets/activity/banner-checkin-act.jpg`,
    titleEn: '💰 Recharge and Get Daily Check-in Bonus 💰',
    titleBn: '💰 রিচার্জ করুন এবং ডেইলি চেক-ইন বোনাস পান 💰',
  },
  {
    id: 'streak',
    src: `${BASE}assets/activity/banner-streak.jpg`,
    titleEn: '⭐Member Activities Winning Streak⭐',
    titleBn: '⭐মেম্বার অ্যাক্টিভিটিজ উইনিং স্ট্রিক⭐',
  },
  {
    id: 'youtube',
    src: `${BASE}assets/activity/banner-youtube-act.jpg`,
    titleEn: '🔴 Youtube Creative Video 🔴',
    titleBn: '🔴 ইউটিউব ক্রিয়েটিভ ভিডিও 🔴',
  },
  {
    id: 'lucky10',
    src: `${BASE}assets/activity/banner-lucky10.jpg`,
    titleEn: 'Lucky "10" Days Of Interest',
    titleBn: 'লাকি "১০" দিন ইন্টারেস্ট বোনাস',
  },
  {
    id: 'mysterious',
    src: `${BASE}assets/activity/banner-mysterious.jpg`,
    titleEn: '❗ Mysterious Gift ❗',
    titleBn: '❗ মিস্টেরিয়াস গিফট ❗',
  },
  {
    id: 'aviator',
    src: `${BASE}assets/activity/banner-aviator-act.jpg`,
    titleEn: '⭐Aviator High Betting Award⭐',
    titleBn: '⭐এভিয়েটর হাই বেটিং অ্যাওয়ার্ড⭐',
  },
];

interface ActivityViewProps {
  lang: Lang;
  todayBonus: number;
  totalBonus: number;
  onOpenGifts: () => void;
  onOpenVip: () => void;
  onOpenDeposit: () => void;
  onBottomNav: (tab: NavTabId) => void;
  onToast: (msg: string) => void;
}

export const ActivityView: React.FC<ActivityViewProps> = ({
  lang,
  todayBonus,
  totalBonus,
  onOpenGifts,
  onOpenVip,
  onOpenDeposit,
  onBottomNav,
  onToast,
}) => {
  const isBn = lang === 'bn';

  const quickActions = [
    {
      id: 'award',
      icon: ICO_AWARD,
      label: isBn ? 'অ্যাক্টিভিটি অ্যাওয়ার্ড' : 'Activity Award',
      onClick: onOpenVip,
    },
    {
      id: 'rebate',
      icon: ICO_REBATE,
      label: isBn ? 'বেটিং রিবেট' : 'Betting rebate',
      onClick: onOpenVip,
    },
    {
      id: 'jackpot',
      icon: ICO_JACKPOT,
      label: isBn ? 'সুপার জ্যাকপট' : 'Super Jackpot',
      onClick: () =>
        onToast(
          isBn ? 'সুপার জ্যাকপট ইভেন্ট শীঘ্রই আসছে!' : 'Super Jackpot event coming soon!'
        ),
    },
    {
      id: 'firstgift',
      icon: ICO_FIRSTGIFT,
      label: isBn ? 'ফার্স্ট গিফট' : 'First gift',
      onClick: onOpenDeposit,
    },
  ];

  return (
    <div className="relative w-full h-full flex flex-col bg-[#F7F8FF] select-none overflow-hidden">
      {/* Top Coral Brand Header matching c1b3b468.jpg */}
      <header
        className="shrink-0 text-white px-4 pt-3 pb-4 text-center"
        style={{
          background:
            'linear-gradient(90deg, #F95959 0%, #FE8375 55%, #FF9688 100%)',
        }}
      >
        <div className="text-[22px] font-black italic tracking-[0.03em] leading-none">
          HGNICE
        </div>

        <div className="mt-4 grid grid-cols-2 items-center relative">
          <span
            aria-hidden="true"
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[1px] h-[34px] bg-white/45"
          />
          <div className="flex flex-col items-center">
            <span className="text-[12px] text-white/95">
              {isBn ? 'আজকের বোনাস' : "Today's bonus"}
            </span>
            <span className="mt-1 text-[17.5px] font-bold tabular-nums leading-none">
              ৳{todayBonus.toFixed(2)}
            </span>
          </div>
          <div className="flex flex-col items-center">
            <span className="text-[12px] text-white/95">
              {isBn ? 'মোট বোনাস' : 'Total bonus'}
            </span>
            <span className="mt-1 text-[17.5px] font-bold tabular-nums leading-none">
              ৳{totalBonus.toFixed(2)}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenVip}
          className="mt-4 px-8 h-[36px] rounded-full bg-white text-[#F95959] text-[14.5px] font-medium shadow-[0_2px_10px_rgba(0,0,0,0.08)] cursor-pointer active:opacity-90"
        >
          {isBn ? 'বোনাসের বিস্তারিত' : 'Bonus details'}
        </button>
      </header>

      {/* Scrollable Activity Content matching c1b3b468, 804aec6b, caebdc08, ca13864c */}
      <div className="flex-1 overflow-y-auto px-3 pt-3.5 pb-[96px] space-y-3">
        {/* 4 Quick Icon Tiles */}
        <div className="grid grid-cols-4 gap-2 text-center">
          {quickActions.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={item.onClick}
              className="flex flex-col items-center cursor-pointer active:opacity-80"
            >
              <img
                src={item.icon}
                alt={item.label}
                draggable={false}
                decoding="async"
                className="w-[48px] h-[48px] rounded-[12px] object-cover shadow-[0_2px_6px_rgba(30,38,55,0.06)]"
              />
              <span className="mt-1.5 text-[11.5px] leading-[1.2] text-[#6C7589]">
                {item.label}
              </span>
            </button>
          ))}
        </div>

        {/* 2 Side-by-Side Promo Cards: Gifts | Attendance bonus */}
        <div className="grid grid-cols-2 gap-2.5 pt-0.5">
          <button
            type="button"
            onClick={onOpenGifts}
            className="bg-white rounded-[10px] overflow-hidden text-left shadow-[0_2px_8px_rgba(30,38,55,0.04)] cursor-pointer active:scale-[0.99] transition-transform flex flex-col"
          >
            <img
              src={CARD_GIFTS}
              alt="Gifts"
              draggable={false}
              decoding="async"
              className="w-full aspect-[504/290] object-cover"
            />
            <div className="p-2.5">
              <div className="text-[14.5px] font-bold text-[#1E2637] leading-tight">
                {isBn ? 'গিফটস' : 'Gifts'}
              </div>
              <p className="mt-1 text-[11.5px] text-[#7A8499] leading-[1.35]">
                {isBn
                  ? 'গিফট পুরস্কার পেতে রিডিম কোড লিখুন'
                  : 'Enter the redemption code to receive gift rewards'}
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() =>
              onToast(
                isBn
                  ? 'ডেইলি চেক-ইন বোনাস পেতে নিয়মিত লগইন করুন!'
                  : 'Sign in consecutively to unlock higher attendance rewards!'
              )
            }
            className="bg-white rounded-[10px] overflow-hidden text-left shadow-[0_2px_8px_rgba(30,38,55,0.04)] cursor-pointer active:scale-[0.99] transition-transform flex flex-col"
          >
            <img
              src={CARD_ATTENDANCE}
              alt="Attendance bonus"
              draggable={false}
              decoding="async"
              className="w-full aspect-[504/290] object-cover"
            />
            <div className="p-2.5">
              <div className="text-[14.5px] font-bold text-[#1E2637] leading-tight">
                {isBn ? 'অ্যাটেন্ডেন্স বোনাস' : 'Attendance bonus'}
              </div>
              <p className="mt-1 text-[11.5px] text-[#7A8499] leading-[1.35]">
                {isBn
                  ? 'ধারাবাহিকভাবে বেশি দিন লগইন করলে বেশি পুরস্কার পাবেন।'
                  : 'The more consecutive days you sign in, the higher the reward will be.'}
              </p>
            </div>
          </button>
        </div>

        {/* All 6 Exact Activity Banners */}
        <div className="space-y-3 pt-0.5">
          {BANNERS.map((banner) => (
            <button
              key={banner.id}
              type="button"
              onClick={() => {
                if (banner.id === 'checkin') {
                  onOpenDeposit();
                } else if (banner.id === 'mysterious') {
                  onOpenGifts();
                } else {
                  onToast(
                    isBn
                      ? `${banner.titleBn} — বিস্তারিত শীঘ্রই আসছে!`
                      : `${banner.titleEn} — details coming soon!`
                  );
                }
              }}
              className="w-full bg-white rounded-[12px] overflow-hidden text-left shadow-[0_2px_8px_rgba(30,38,55,0.05)] cursor-pointer active:scale-[0.995] transition-transform"
            >
              <img
                src={banner.src}
                alt={banner.titleEn}
                draggable={false}
                decoding="async"
                className="block w-full aspect-[1012/376] object-cover"
              />
              <div className="px-3 py-2.5 text-[14px] font-semibold text-[#1E2637] leading-snug">
                {isBn ? banner.titleBn : banner.titleEn}
              </div>
            </button>
          ))}
        </div>

        <div className="py-3 text-center text-[13px] text-[#8A92A6]">
          {isBn ? 'আর কিছু নেই' : 'No more'}
        </div>
      </div>

      {/* Exact HGNICE Bottom Navigation Bar */}
      <HgniceBottomNav
        active="activity"
        lang={lang}
        positionClass="absolute inset-x-0 bottom-0"
        onSelect={onBottomNav}
      />
    </div>
  );
};
