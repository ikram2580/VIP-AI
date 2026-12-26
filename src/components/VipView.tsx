import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronLeft, Crown, Gem, Lock, Star, Wallet } from 'lucide-react';
import type { Lang } from './WinGoView';
import {
  VIP_TIERS,
  getCurrentMonthKey,
  getDaysUntilMonthlySettlement,
  getVipTier,
  type VipHistoryItem,
  type VipTierConfig,
} from '../data/vipConfig';

const BASE = import.meta.env.BASE_URL;
const VIP0_BADGE_IMG = `${BASE}assets/vip0-badge-exact.png`;
const VIP2_BADGE_IMG = `${BASE}assets/vip2-badge-exact.png`;
const ICO_LEVELUP = `${BASE}assets/vip/ico-levelup.png`;
const ICO_MONTHLY = `${BASE}assets/vip/ico-monthly.png`;
const ICO_DEPOSIT = `${BASE}assets/vip/ico-deposit.png`;
const ICO_SAFE = `${BASE}assets/vip/ico-safe.png`;
const ICO_REBATE = `${BASE}assets/vip/ico-rebate.png`;
const BEN_LEVELUP = `${BASE}assets/vip/ben-levelup.jpg`;
const BEN_DEPOSIT = `${BASE}assets/vip/ben-deposit.jpg`;
const BEN_SAFE = `${BASE}assets/vip/ben-safe.jpg`;
const BEN_REBATE = `${BASE}assets/vip/ben-rebate.jpg`;
const EMPTY_IMG = `${BASE}assets/withdraw-empty.jpg`;

interface VipBadgeProps {
  level: number;
  className?: string;
}

export const VipBadge: React.FC<VipBadgeProps> = ({ level, className = '' }) => {
  const safeLevel = Math.max(0, Math.min(10, Math.floor(level || 0)));
  if (safeLevel === 0) {
    return (
      <img
        src={VIP0_BADGE_IMG}
        alt="VIP0"
        draggable={false}
        className={`h-[clamp(20px,5.7vw,24px)] w-auto shrink-0 object-contain pointer-events-none select-none ${className}`}
      />
    );
  }
  if (safeLevel === 2) {
    return (
      <img
        src={VIP2_BADGE_IMG}
        alt="VIP2"
        draggable={false}
        className={`h-[clamp(20px,5.7vw,24px)] w-auto shrink-0 object-contain pointer-events-none select-none ${className}`}
      />
    );
  }
  const tier = getVipTier(safeLevel);
  return (
    <span
      className={`shrink-0 inline-flex items-center gap-[3px] h-[clamp(20px,5.7vw,24px)] pl-[2px] pr-[7px] rounded-full shadow-[0_1px_4px_rgba(0,0,0,0.16)] border border-white/45 select-none ${className}`}
      style={{ background: tier.badgeGradient }}
    >
      <img
        src={tier.emblemSrc}
        alt=""
        draggable={false}
        className="h-[88%] w-auto object-contain pointer-events-none select-none drop-shadow-[0_1px_1px_rgba(0,0,0,0.2)]"
      />
      <span className="text-white text-[clamp(9.5px,2.55vw,11px)] font-bold italic leading-none tracking-[0.01em] drop-shadow-[0_1px_1px_rgba(0,0,0,0.22)]">
        VIP{safeLevel}
      </span>
    </span>
  );
};

interface VipViewProps {
  lang: Lang;
  nickname: string;
  avatarSrc: string;
  vipLevel: number;
  exp: number;
  claimedLevelUps: number[];
  claimedMonthly: Record<string, number[]>;
  history: VipHistoryItem[];
  onClaimLevelUp: (tier: VipTierConfig) => void;
  onClaimMonthly: (tier: VipTierConfig) => void;
  onBack: () => void;
  onToast: (msg: string) => void;
}

export const VipView: React.FC<VipViewProps> = ({
  lang,
  nickname,
  avatarSrc,
  vipLevel,
  exp,
  claimedLevelUps,
  claimedMonthly,
  history,
  onClaimLevelUp,
  onClaimMonthly,
  onBack,
  onToast,
}) => {
  const isBn = lang === 'bn';
  const currentMonthKey = getCurrentMonthKey();
  const claimedThisMonth = claimedMonthly[currentMonthKey] || [];
  const daysLeft = getDaysUntilMonthlySettlement();

  const initialIdx = Math.max(0, Math.min(9, (vipLevel > 0 ? vipLevel : 1) - 1));
  const [selectedIdx, setSelectedIdx] = useState(initialIdx);
  const [bottomTab, setBottomTab] = useState<'history' | 'rules'>('history');

  const carouselRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Array<HTMLDivElement | null>>([]);
  const bottomSectionRef = useRef<HTMLDivElement>(null);

  const selectedTier = VIP_TIERS[selectedIdx];
  const myActiveTier = vipLevel > 0 ? getVipTier(vipLevel) : null;

  useEffect(() => {
    const el = cardRefs.current[initialIdx];
    const scroller = carouselRef.current;
    if (el && scroller) {
      const targetLeft = el.offsetLeft - (scroller.clientWidth - el.clientWidth) / 2;
      scroller.scrollLeft = Math.max(0, targetLeft);
    }
  }, [initialIdx]);

  const scrollToTier = (idx: number) => {
    const clamped = Math.max(0, Math.min(VIP_TIERS.length - 1, idx));
    setSelectedIdx(clamped);
    const el = cardRefs.current[clamped];
    const scroller = carouselRef.current;
    if (el && scroller) {
      const targetLeft = el.offsetLeft - (scroller.clientWidth - el.clientWidth) / 2;
      scroller.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
    }
  };

  const handleCarouselScroll = () => {
    const scroller = carouselRef.current;
    if (!scroller) return;
    const center = scroller.scrollLeft + scroller.clientWidth / 2;
    let bestIdx = selectedIdx;
    let bestDist = Number.POSITIVE_INFINITY;
    cardRefs.current.forEach((card, i) => {
      if (!card) return;
      const cardCenter = card.offsetLeft + card.clientWidth / 2;
      const d = Math.abs(cardCenter - center);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    });
    if (bestIdx !== selectedIdx) {
      setSelectedIdx(bestIdx);
    }
  };

  const isSelectedUnlocked = vipLevel >= selectedTier.level;
  const isMyLevelUpClaimed =
    myActiveTier !== null && claimedLevelUps.includes(myActiveTier.level);
  const isMyMonthlyClaimed =
    myActiveTier !== null && claimedThisMonth.includes(myActiveTier.level);

  const openRulesTab = () => {
    setBottomTab('rules');
    bottomSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="relative w-full h-full flex flex-col bg-[#F7F8FF] overflow-hidden">
      {/* Sticky Coral Top Bar */}
      <div
        className="relative h-[48px] shrink-0 flex items-center justify-between px-3 text-white"
        style={{
          background: 'linear-gradient(90deg, #F95959 0%, #FF8A7A 100%)',
        }}
      >
        <button
          type="button"
          aria-label="Back"
          onClick={onBack}
          className="w-8 h-8 flex items-center justify-center text-white cursor-pointer z-10 active:opacity-75"
        >
          <ChevronLeft size={23} strokeWidth={2.1} />
        </button>
        <span className="absolute left-1/2 -translate-x-1/2 text-[18px] font-medium tracking-[0.02em] whitespace-nowrap">
          VIP
        </span>
        <span className="w-8" />
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto pb-8">
        {/* Profile Hero Band */}
        <div
          className="relative px-4 pt-3 pb-12 text-white"
          style={{
            background: 'linear-gradient(90deg, #F95959 0%, #FF8A7A 100%)',
          }}
        >
          <div className="flex items-center gap-3.5">
            <div className="w-[62px] h-[62px] rounded-full overflow-hidden border-2 border-white/75 bg-white shrink-0 shadow-sm">
              <img
                src={avatarSrc}
                alt={nickname}
                draggable={false}
                className="w-full h-full object-cover select-none pointer-events-none"
              />
            </div>
            <div className="min-w-0 flex flex-col items-start gap-1.5">
              <VipBadge level={vipLevel} />
              <span className="text-[15.5px] font-normal text-white/95 truncate max-w-[220px]">
                {nickname}
              </span>
            </div>
          </div>
        </div>

        {/* Two overlapping white summary cards: My experience | Payout time */}
        <div className="relative -mt-8 px-3 grid grid-cols-2 gap-2.5 z-10">
          <div className="bg-white rounded-[8px] py-3 px-2 text-center shadow-[0_3px_12px_rgba(30,38,55,0.06)]">
            <div className="text-[15px] font-semibold text-[#F95959] tabular-nums leading-tight">
              {exp.toLocaleString('en-US')} EXP
            </div>
            <div className="mt-1 text-[12px] text-[#7A8499]">
              {isBn ? 'আমার অভিজ্ঞতা (EXP)' : 'My experience'}
            </div>
          </div>
          <div className="bg-white rounded-[8px] py-3 px-2 text-center shadow-[0_3px_12px_rgba(30,38,55,0.06)]">
            <div className="text-[15px] text-[#1E2637] leading-tight">
              <span className="font-bold tabular-nums">{daysLeft}</span>{' '}
              <span className="font-normal text-[#6C7589]">
                {isBn ? 'দিন' : 'Days'}
              </span>
            </div>
            <div className="mt-1 text-[12px] text-[#7A8499]">
              {isBn ? 'বেতন প্রদানের সময়' : 'Payout time'}
            </div>
          </div>
        </div>

        {/* Settlement Notice */}
        <div className="mx-3 mt-2.5 py-2 px-3 rounded-[6px] bg-white border border-[#EFEFF6] text-center text-[11.5px] text-[#7A8499]">
          {isBn
            ? 'প্রতি মাসের ১ তারিখ রাত ২:০০ টায় VIP লেভেল পুরস্কার প্রদান করা হয়'
            : 'VIP level rewards are settled at 2:00 am on the 1st of every month'}
        </div>

        {/* Horizontal VIP1–VIP10 Carousel */}
        <div
          ref={carouselRef}
          onScroll={handleCarouselScroll}
          className="mt-3 flex gap-2.5 overflow-x-auto snap-x snap-mandatory px-[8.5%] pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {VIP_TIERS.map((tier, idx) => {
            const achieved = vipLevel >= tier.level;
            const remainingExp = Math.max(0, tier.expRequired - exp);
            const progressPct = achieved
              ? 100
              : Math.min(100, Math.max(0, (exp / tier.expRequired) * 100));
            const maintPct = achieved
              ? Math.min(100, Math.max(0, Math.round((exp / tier.maintenanceExp) * 100)))
              : 0;
            const isSelected = idx === selectedIdx;

            return (
              <div
                key={tier.level}
                ref={(el) => {
                  cardRefs.current[idx] = el;
                }}
                onClick={() => scrollToTier(idx)}
                className={`relative w-[86%] shrink-0 snap-center rounded-[10px] overflow-hidden px-3.5 pt-3 pb-3 text-white cursor-pointer transition-transform duration-200 select-none ${
                  isSelected ? 'scale-100 shadow-[0_6px_16px_rgba(30,38,55,0.16)]' : 'scale-[0.97] opacity-90'
                }`}
                style={{
                  background: tier.cardGradient,
                  minHeight: '154px',
                }}
              >
                {/* Diagonal sheen */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-10 -right-4 w-[140px] h-[220px] rotate-[24deg] bg-white/10"
                />

                {/* Top row: Crown + VIPn + Status + Right Emblem */}
                <div className="relative z-10 flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="w-[20px] h-[20px] rounded-[4px] bg-white/25 flex items-center justify-center">
                        <Crown size={13} className="text-white fill-white/80" />
                      </span>
                      <span className="text-[22px] font-bold italic leading-none tracking-[0.01em] drop-shadow-[0_1px_2px_rgba(0,0,0,0.16)]">
                        VIP{tier.level}
                      </span>
                      {achieved ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-white/95 ml-1">
                          <span className="w-[14px] h-[14px] rounded-full bg-[#24C16B] flex items-center justify-center">
                            <Check size={9} strokeWidth={3} className="text-white" />
                          </span>
                          {isBn ? 'অর্জিত' : 'Achieved'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-white/90 ml-1">
                          <Lock size={11} strokeWidth={2.4} />
                          {isBn ? 'এখনও খোলেনি' : 'Not open yet'}
                        </span>
                      )}
                    </div>

                    {achieved ? (
                      <div className="mt-1.5 text-[11.5px] leading-[1.3] text-white/95">
                        {isBn
                          ? `প্রিয় VIP${tier.level} সদস্য`
                          : `Dear VIP${tier.level} customer`}
                      </div>
                    ) : (
                      <div className="mt-1.5 text-[11px] leading-[1.35] text-white/95 max-w-[175px]">
                        {isBn
                          ? `VIP${tier.level} আপগ্রেড করতে আরও ${remainingExp.toLocaleString('en-US')} EXP প্রয়োজন`
                          : `Upgrading VIP${tier.level} requires ${remainingExp.toLocaleString('en-US')}EXP`}
                      </div>
                    )}

                    {!achieved && (
                      <span className="mt-2 inline-block px-2 py-[2px] rounded-[3px] border border-white/55 bg-white/10 text-[10.5px] font-medium">
                        {isBn ? 'বেট ৳1=1EXP' : 'Bet ৳1=1EXP'}
                      </span>
                    )}
                  </div>

                  {/* Cropped Real 3D VIP Emblem */}
                  <img
                    src={tier.emblemSrc}
                    alt={`VIP${tier.level} emblem`}
                    draggable={false}
                    className="w-[74px] h-[74px] object-contain shrink-0 pointer-events-none select-none drop-shadow-[0_4px_8px_rgba(0,0,0,0.22)] -mt-1 -mr-1"
                  />
                </div>

                {/* Bottom Progress / Maintenance section */}
                <div className="relative z-10 mt-2.5">
                  {achieved ? (
                    tier.level === 1 && vipLevel >= 1 ? (
                      <div className="pt-2 text-[11.5px] font-medium text-white/95">
                        {claimedLevelUps.includes(tier.level)
                          ? isBn
                            ? `VIP${tier.level} লেভেল আপ বোনাস নেওয়া হয়েছে`
                            : `Received VIP level up bonus${tier.level}`
                          : isBn
                          ? `VIP${tier.level} লেভেল আপ বোনাস সংগ্রহ করুন!`
                          : `VIP${tier.level} level up bonus ready to claim!`}
                      </div>
                    ) : (
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[10.5px] text-white/95 tabular-nums">
                          <span>
                            {isBn ? 'লেভেল রক্ষণাবেক্ষণ' : 'Level maintenance'}{' '}
                            {Math.min(exp, tier.maintenanceExp).toLocaleString('en-US')}/
                            {tier.maintenanceExp.toLocaleString('en-US')}
                          </span>
                          <span>
                            {maintPct}% {isBn ? 'সম্পন্ন' : 'Completed'}
                          </span>
                        </div>
                        <div
                          className="h-[6px] w-full rounded-full overflow-hidden"
                          style={{ background: tier.progressTrack }}
                        >
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${maintPct}%`,
                              background: tier.progressFill,
                            }}
                          />
                        </div>
                        <div className="text-[10px] text-white/90 leading-tight">
                          {isBn
                            ? `অসম্পূর্ণ থাকলে সিস্টেম কর্তৃক [${tier.deductExp.toLocaleString('en-US')}EXP] কাটা হবে`
                            : `Incomplete will be deducted by the system [${tier.deductExp.toLocaleString('en-US')}EXP]`}
                        </div>
                      </div>
                    )
                  ) : (
                    <div className="space-y-1">
                      <div className="flex justify-end text-[10.5px] text-white/90 font-medium">
                        VIP{tier.level}
                      </div>
                      <div
                        className="h-[7px] w-full rounded-full overflow-hidden"
                        style={{ background: tier.progressTrack }}
                      >
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${progressPct}%`,
                            background: tier.progressFill,
                          }}
                        />
                      </div>
                      <div className="flex items-center justify-between gap-2 text-[10px] text-white/95 tabular-nums">
                        <span className="px-1.5 py-[1px] rounded-full bg-black/20 font-medium shrink-0">
                          {exp.toLocaleString('en-US')}/{tier.expRequired.toLocaleString('en-US')}
                        </span>
                        <span className="text-right leading-tight">
                          {tier.expRequired.toLocaleString('en-US')}{' '}
                          {isBn ? 'EXP হলে আপগ্রেড' : 'EXP can be leveled up'}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Tier quick-dot indicator */}
        <div className="mt-2 px-4 flex items-center justify-center gap-1.5">
          {VIP_TIERS.map((tier, idx) => (
            <button
              key={tier.level}
              type="button"
              aria-label={`VIP${tier.level}`}
              onClick={() => scrollToTier(idx)}
              className={`h-[5px] rounded-full transition-all cursor-pointer ${
                idx === selectedIdx
                  ? 'w-4 bg-[#F95959]'
                  : vipLevel >= tier.level
                  ? 'w-[5px] bg-[#F5A84E]'
                  : 'w-[5px] bg-[#D0D5DF]'
              }`}
            />
          ))}
        </div>

        {/* Selected Tier Benefits Level Card */}
        <div className="mx-3 mt-3 bg-white rounded-[10px] px-3.5 py-3 shadow-[0_1px_8px_rgba(30,38,55,0.04)]">
          <div className="flex items-center justify-between pb-2.5 border-b border-[#F2F3F8]">
            <div className="flex items-center gap-2">
              <Gem size={18} className="text-[#F95959] fill-[#FFE4E4]" />
              <span className="text-[15px] font-semibold text-[#1E2637]">
                {isBn
                  ? `VIP${selectedTier.level} সুবিধা লেভেল`
                  : `VIP${selectedTier.level} Benefits level`}
              </span>
            </div>
            <span
              className="px-2 py-[2px] rounded-full text-[10.5px] font-semibold text-white"
              style={{ background: selectedTier.badgeGradient }}
            >
              {isSelectedUnlocked
                ? isBn
                  ? 'আনলকড'
                  : 'Unlocked'
                : `${selectedTier.expRequired.toLocaleString('en-US')} EXP`}
            </span>
          </div>

          <div className="divide-y divide-[#F5F6FA]">
            {/* 1. Level up rewards */}
            <div className="py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={ICO_LEVELUP}
                  alt=""
                  draggable={false}
                  className="w-[42px] h-[42px] rounded-[10px] object-contain shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-[13.5px] font-medium text-[#1E2637] truncate">
                    {isBn ? 'লেভেল আপ পুরস্কার' : 'Level up rewards'}
                  </div>
                  <div className="text-[11px] text-[#8A92A6] leading-tight">
                    {isBn
                      ? 'প্রতিটি অ্যাকাউন্ট ১ বার নিতে পারবে'
                      : 'Each account can only receive 1 time'}
                  </div>
                </div>
              </div>
              <div className="flex flex-col gap-1 shrink-0 min-w-[74px]">
                <div className="h-[20px] px-2 rounded-[4px] border border-[#F5C67E] bg-[#FFFDF7] flex items-center justify-center gap-1 text-[11px] font-medium text-[#E08A22] tabular-nums">
                  <Wallet size={11} className="text-[#F5A84E]" />
                  <span>{selectedTier.levelUpBonus.toLocaleString('en-US')}</span>
                </div>
                <div className="h-[20px] px-2 rounded-[4px] border border-[#F9B4B4] bg-[#FFF8F8] flex items-center justify-center gap-1 text-[11px] font-medium text-[#F26060] tabular-nums">
                  <span className="w-[10px] h-[10px] rounded-full border-[2px] border-[#F26060] inline-block" />
                  <span>{selectedTier.levelUpCoin.toLocaleString('en-US')}</span>
                </div>
              </div>
            </div>

            {/* 2. Monthly reward */}
            <div className="py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={ICO_MONTHLY}
                  alt=""
                  draggable={false}
                  className="w-[42px] h-[42px] rounded-[10px] object-contain shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-[13.5px] font-medium text-[#1E2637] truncate">
                    {isBn ? 'মাসিক পুরস্কার (স্যালারি)' : 'Monthly reward'}
                  </div>
                  <div className="text-[11px] text-[#8A92A6] leading-tight">
                    {isBn
                      ? 'প্রতি মাসে ১ বার সংগ্রহ করা যাবে'
                      : 'Each account can only receive 1 time per month'}
                  </div>
                </div>
              </div>
              <div className="flex flex-col gap-1 shrink-0 min-w-[74px]">
                <div className="h-[20px] px-2 rounded-[4px] border border-[#F5C67E] bg-[#FFFDF7] flex items-center justify-center gap-1 text-[11px] font-medium text-[#E08A22] tabular-nums">
                  <Wallet size={11} className="text-[#F5A84E]" />
                  <span>{selectedTier.monthlyBonus.toLocaleString('en-US')}</span>
                </div>
                <div className="h-[20px] px-2 rounded-[4px] border border-[#F9B4B4] bg-[#FFF8F8] flex items-center justify-center gap-1 text-[11px] font-medium text-[#F26060] tabular-nums">
                  <span className="w-[10px] h-[10px] rounded-full border-[2px] border-[#F26060] inline-block" />
                  <span>{selectedTier.monthlyCoin.toLocaleString('en-US')}</span>
                </div>
              </div>
            </div>

            {/* 3. Deposit Reward (shown for VIP2–VIP10 matching screenshots) */}
            {selectedTier.depositRewardPct > 0 && (
              <div className="py-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={ICO_DEPOSIT}
                    alt=""
                    draggable={false}
                    className="w-[42px] h-[42px] rounded-[10px] object-contain shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-[13.5px] font-medium text-[#1E2637] truncate">
                      {isBn ? 'ডিপোজিট বোনাস' : 'Deposit Reward'}
                    </div>
                    <div className="text-[11px] text-[#8A92A6] leading-tight">
                      {isBn ? 'প্রতিটি ডিপোজিটে পুরস্কার পান' : 'Get rewards every deposit'}
                    </div>
                  </div>
                </div>
                <div className="h-[24px] min-w-[68px] px-2.5 rounded-[4px] border border-[#F5C67E] bg-[#FFFDF7] flex items-center justify-center gap-1 text-[11.5px] font-medium text-[#E08A22] tabular-nums shrink-0">
                  <Wallet size={11} className="text-[#F5A84E]" />
                  <span>{selectedTier.depositRewardPct}%</span>
                </div>
              </div>
            )}

            {/* 4. Safe */}
            <div className="py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={ICO_SAFE}
                  alt=""
                  draggable={false}
                  className="w-[42px] h-[42px] rounded-[10px] object-contain shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-[13.5px] font-medium text-[#1E2637] truncate">
                    {isBn ? 'সেফ (Safe)' : 'Safe'}
                  </div>
                  <div className="text-[11px] text-[#8A92A6] leading-tight">
                    {isBn
                      ? 'সেফ-এর অতিরিক্ত আয় বাড়ান'
                      : 'Increase the extra income of the safe'}
                  </div>
                </div>
              </div>
              <div className="h-[24px] min-w-[68px] px-2.5 rounded-[4px] border border-[#F9B4B4] bg-[#FFF8F8] flex items-center justify-center gap-1 text-[11.5px] font-medium text-[#F26060] tabular-nums shrink-0">
                <span className="w-[10px] h-[10px] rounded-[2px] border border-[#F26060] flex items-center justify-center text-[7px] font-bold">
                  •
                </span>
                <span>{selectedTier.safeRatePct}%</span>
              </div>
            </div>

            {/* 5. Rebate rate */}
            <div className="py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={ICO_REBATE}
                  alt=""
                  draggable={false}
                  className="w-[42px] h-[42px] rounded-[10px] object-contain shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-[13.5px] font-medium text-[#1E2637] truncate">
                    {isBn ? 'রিবেট রেট' : 'Rebate rate'}
                  </div>
                  <div className="text-[11px] text-[#8A92A6] leading-tight">
                    {isBn ? 'রিবেট থেকে আয় বাড়ান' : 'Increase income of rebate'}
                  </div>
                </div>
              </div>
              <div className="h-[24px] min-w-[68px] px-2.5 rounded-[4px] border border-[#F9B4B4] bg-[#FFF8F8] flex items-center justify-center gap-1 text-[11.5px] font-medium text-[#F26060] tabular-nums shrink-0">
                <Star size={11} className="text-[#F26060]" />
                <span>{selectedTier.rebateRatePct}%</span>
              </div>
            </div>
          </div>
        </div>

        {/* My Benefits 2x2 Grid (Real cropped artwork + live dynamic badges + real Claim buttons) */}
        <div className="mx-3 mt-3 bg-white rounded-[10px] px-3 py-3 shadow-[0_1px_8px_rgba(30,38,55,0.04)]">
          <div className="flex items-center justify-between pb-2.5">
            <div className="flex items-center gap-2">
              <Crown size={18} className="text-[#F95959] fill-[#F95959]" />
              <span className="text-[15px] font-semibold text-[#1E2637]">
                {isBn ? 'আমার সুবিধা' : 'My benefits'}
              </span>
            </div>
            <span className="text-[11.5px] text-[#8A92A6] font-medium">
              {vipLevel > 0 ? `VIP${vipLevel}` : isBn ? 'VIP0 (লকড)' : 'VIP0 (Locked)'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {/* Card 1: Level up rewards */}
            <div className="flex flex-col">
              <div className="rounded-[8px] overflow-hidden bg-[#F7F8FC] flex-1 flex flex-col">
                <div className="relative aspect-[197/108] w-full overflow-hidden">
                  <img
                    src={BEN_LEVELUP}
                    alt=""
                    draggable={false}
                    className="w-full h-full object-cover pointer-events-none select-none"
                  />
                  {/* Live dynamic value bar replacing baked-in numbers */}
                  <div className="absolute inset-x-0 bottom-0 h-[24px] px-1.5 bg-gradient-to-r from-[#87503C]/90 via-[#9E6146]/80 to-[#87503C]/90 flex items-center justify-between text-white text-[10.5px] font-semibold tabular-nums">
                    <span className="flex items-center gap-1">
                      <Wallet size={10} className="text-[#FFD966]" />
                      {(myActiveTier ?? VIP_TIERS[0]).levelUpBonus.toLocaleString('en-US')}
                    </span>
                    <span className="flex items-center gap-0.5 text-[#FFE066]">
                      ● {(myActiveTier ?? VIP_TIERS[0]).levelUpCoin}
                    </span>
                  </div>
                </div>
                <div className="p-2">
                  <div className="text-[12.5px] font-medium text-[#1E2637] leading-tight">
                    {isBn ? 'লেভেল আপ পুরস্কার' : 'Level up rewards'}
                  </div>
                  <div className="mt-0.5 text-[10.5px] text-[#8A92A6] leading-tight">
                    {isBn
                      ? 'প্রতিটি অ্যাকাউন্ট ১ বার নিতে পারবে'
                      : 'Each account can only receive 1 time'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={!myActiveTier || isMyLevelUpClaimed}
                onClick={() => myActiveTier && onClaimLevelUp(myActiveTier)}
                className={`mt-2 h-[30px] w-full rounded-full text-[12px] font-semibold transition-all ${
                  !myActiveTier
                    ? 'bg-[#D6DAE4] text-white cursor-not-allowed'
                    : isMyLevelUpClaimed
                    ? 'bg-[#BCC2CF] text-white cursor-default'
                    : 'bg-gradient-to-r from-[#F95959] to-[#FF8A7A] text-white shadow-[0_2px_8px_rgba(249,89,89,0.28)] cursor-pointer active:opacity-85'
                }`}
              >
                {!myActiveTier
                  ? isBn
                    ? 'VIP1 লকড'
                    : 'Locked'
                  : isMyLevelUpClaimed
                  ? isBn
                    ? 'নেওয়া হয়েছে'
                    : 'Received'
                  : isBn
                  ? 'সংগ্রহ করুন'
                  : 'Receive'}
              </button>
            </div>

            {/* Card 2: Monthly reward (Instant Salary Claim) */}
            <div className="flex flex-col">
              <div className="rounded-[8px] overflow-hidden bg-[#F7F8FC] flex-1 flex flex-col">
                <div className="relative aspect-[197/108] w-full overflow-hidden">
                  <img
                    src={BEN_DEPOSIT}
                    alt=""
                    draggable={false}
                    className="w-full h-full object-cover pointer-events-none select-none"
                  />
                  <div className="absolute inset-x-0 bottom-0 h-[24px] px-1.5 bg-gradient-to-r from-[#87503C]/90 via-[#9E6146]/80 to-[#87503C]/90 flex items-center justify-between text-white text-[10.5px] font-semibold tabular-nums">
                    <span className="flex items-center gap-1">
                      <Wallet size={10} className="text-[#FFD966]" />
                      {(myActiveTier ?? VIP_TIERS[0]).monthlyBonus.toLocaleString('en-US')}
                    </span>
                    <span className="flex items-center gap-0.5 text-[#FFE066]">
                      ● {(myActiveTier ?? VIP_TIERS[0]).monthlyCoin.toLocaleString('en-US')}
                    </span>
                  </div>
                </div>
                <div className="p-2">
                  <div className="text-[12.5px] font-medium text-[#1E2637] leading-tight">
                    {isBn ? 'মাসিক স্যালারি' : 'Monthly reward'}
                  </div>
                  <div className="mt-0.5 text-[10.5px] text-[#8A92A6] leading-tight">
                    {isBn ? 'প্রতি মাসে ১ বার সংগ্রহযোগ্য' : 'Claim once per month'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={!myActiveTier || isMyMonthlyClaimed}
                onClick={() => myActiveTier && onClaimMonthly(myActiveTier)}
                className={`mt-2 h-[30px] w-full rounded-full text-[12px] font-semibold transition-all ${
                  !myActiveTier
                    ? 'bg-[#D6DAE4] text-white cursor-not-allowed'
                    : isMyMonthlyClaimed
                    ? 'bg-[#BCC2CF] text-white cursor-default'
                    : 'bg-gradient-to-r from-[#F9A825] to-[#FFCA28] text-white shadow-[0_2px_8px_rgba(249,168,37,0.3)] cursor-pointer active:opacity-85'
                }`}
              >
                {!myActiveTier
                  ? isBn
                    ? 'VIP1 লকড'
                    : 'Locked'
                  : isMyMonthlyClaimed
                  ? isBn
                    ? 'নেওয়া হয়েছে'
                    : 'Received'
                  : isBn
                  ? 'সংগ্রহ করুন'
                  : 'Receive'}
              </button>
            </div>

            {/* Card 3: Safe */}
            <div className="flex flex-col">
              <div className="rounded-[8px] overflow-hidden bg-[#F7F8FC] flex-1 flex flex-col">
                <div className="relative aspect-[197/108] w-full overflow-hidden">
                  <img
                    src={BEN_SAFE}
                    alt=""
                    draggable={false}
                    className="w-full h-full object-cover pointer-events-none select-none"
                  />
                  <div className="absolute inset-x-0 bottom-0 h-[24px] px-2 bg-gradient-to-r from-[#87503C]/90 via-[#9E6146]/80 to-[#87503C]/90 flex items-center gap-1 text-white text-[11px] font-semibold tabular-nums">
                    <Wallet size={10} className="text-[#FFD966]" />
                    <span>{myActiveTier ? `${myActiveTier.safeRatePct}%` : '0%'}</span>
                  </div>
                </div>
                <div className="p-2">
                  <div className="text-[12.5px] font-medium text-[#1E2637] leading-tight">
                    {isBn ? 'সেফ (Safe)' : 'Safe'}
                  </div>
                  <div className="mt-0.5 text-[10.5px] text-[#8A92A6] leading-tight">
                    {isBn
                      ? 'সেফ-এর অতিরিক্ত আয় বাড়ান'
                      : 'Increase the extra income of the safe'}
                  </div>
                </div>
              </div>
              {myActiveTier && myActiveTier.depositRewardPct > 0 && (
                <div className="mt-1.5 text-center text-[10.5px] text-[#F95959] font-medium">
                  {isBn
                    ? `ডিপোজিট বোনাস: ${myActiveTier.depositRewardPct}% চালু`
                    : `Deposit Reward: ${myActiveTier.depositRewardPct}% Active`}
                </div>
              )}
            </div>

            {/* Card 4: Rebate rate */}
            <div className="flex flex-col">
              <div className="rounded-[8px] overflow-hidden bg-[#F7F8FC] flex-1 flex flex-col">
                <div className="relative aspect-[197/108] w-full overflow-hidden">
                  <img
                    src={BEN_REBATE}
                    alt=""
                    draggable={false}
                    className="w-full h-full object-cover pointer-events-none select-none"
                  />
                  <div className="absolute inset-x-0 bottom-0 h-[24px] px-2 bg-gradient-to-r from-[#87503C]/90 via-[#9E6146]/80 to-[#87503C]/90 flex items-center gap-1 text-white text-[11px] font-semibold tabular-nums">
                    <Wallet size={10} className="text-[#FFD966]" />
                    <span>{myActiveTier ? `${myActiveTier.rebateRatePct}%` : '0%'}</span>
                  </div>
                </div>
                <div className="p-2">
                  <div className="text-[12.5px] font-medium text-[#1E2637] leading-tight">
                    {isBn ? 'রিবেট রেট' : 'Rebate rate'}
                  </div>
                  <div className="mt-0.5 text-[10.5px] text-[#8A92A6] leading-tight">
                    {isBn ? 'রিবেট থেকে আয় বাড়ান' : 'Increase income of rebate'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={openRulesTab}
                className="mt-2 h-[30px] w-full rounded-full border border-[#F95959] bg-white text-[#F95959] text-[11.5px] font-medium cursor-pointer active:bg-[#FFF5F5]"
              >
                {isBn ? 'বিস্তারিত দেখুন' : 'Check the details'}
              </button>
            </div>
          </div>
        </div>

        {/* History | Rules Tabbed Card */}
        <div
          ref={bottomSectionRef}
          className="mx-3 mt-3 bg-white rounded-[10px] overflow-hidden shadow-[0_1px_8px_rgba(30,38,55,0.04)]"
        >
          <div className="grid grid-cols-2 border-b border-[#EFEFF6]">
            {(
              [
                { id: 'history', label: isBn ? 'হিস্ট্রি' : 'History' },
                { id: 'rules', label: isBn ? 'নিয়মাবলী' : 'Rules' },
              ] as const
            ).map((t) => {
              const active = bottomTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setBottomTab(t.id)}
                  className={`relative h-[44px] text-[14.5px] font-medium cursor-pointer transition-colors ${
                    active ? 'text-[#F95959]' : 'text-[#6C7589]'
                  }`}
                >
                  {t.label}
                  {active && (
                    <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[54px] h-[2.5px] rounded-full bg-[#F95959]" />
                  )}
                </button>
              );
            })}
          </div>

          {bottomTab === 'history' ? (
            history.length === 0 ? (
              <div className="py-8 flex flex-col items-center justify-center text-center">
                <img
                  src={EMPTY_IMG}
                  alt=""
                  draggable={false}
                  className="w-[120px] h-auto object-contain"
                />
                <span className="mt-1.5 text-[12.5px] text-[#9BA3B4]">
                  {isBn ? 'এখনও কোনো অভিজ্ঞতা (EXP) হিস্ট্রি নেই' : 'No EXP history yet'}
                </span>
              </div>
            ) : (
              <div className="divide-y divide-[#F2F3F8] px-3.5">
                {history.map((item) => (
                  <div
                    key={item.id}
                    className="py-3 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-medium text-[#4D78D6] leading-tight">
                        {item.title}
                      </div>
                      <div className="mt-0.5 text-[11.5px] text-[#7A8499]">
                        {item.subtitle}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[#9BA3B4] tabular-nums">
                        {item.time}
                      </div>
                    </div>
                    <div className="text-[13px] font-semibold text-[#18B660] tabular-nums shrink-0">
                      {item.amountText}
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : (
            <div className="px-3.5 py-3 space-y-3 text-[12px] leading-[1.5] text-[#6C7589]">
              <div className="rounded-[8px] bg-[#F7F8FC] p-3 space-y-1.5">
                <div className="font-semibold text-[#1E2637]">
                  {isBn ? '১. VIP লেভেল আপ ও EXP হিসাব' : '1. Promotion & EXP Standard'}
                </div>
                <p>
                  {isBn
                    ? 'গেমে প্রতিটি ৳১ বেট (ট্রেড) করলে ১ EXP যুক্ত হবে। নির্ধারিত EXP পূরণ হলে আপনার অ্যাকাউন্ট স্বয়ংক্রিয়ভাবে পরবর্তী VIP লেভেলে উন্নীত হবে।'
                    : 'Every ৳1 wagered earns 1 EXP. Once your EXP reaches a tier requirement, your account automatically upgrades to that VIP level.'}
                </p>
              </div>
              <div className="rounded-[8px] bg-[#F7F8FC] p-3 space-y-1.5">
                <div className="font-semibold text-[#1E2637]">
                  {isBn ? '২. লেভেল আপ ও মাসিক স্যালারি' : '2. Level-Up & Monthly Rewards'}
                </div>
                <p>
                  {isBn
                    ? 'প্রতিটি লেভেলে পৌঁছানোর পর লেভেল আপ বোনাস একবার নেওয়া যাবে। মাসিক স্যালারি প্রতি মাসের ১ তারিখ রাত ২:০০ টায় হিসাব ও প্রদান করা হয়।'
                    : 'Level-up rewards can be claimed once per tier. Monthly rewards are settled at 2:00 AM on the 1st of every month and claimed once per month.'}
                </p>
              </div>

              {/* Compact VIP1–VIP10 Reference Table */}
              <div className="overflow-x-auto rounded-[8px] border border-[#EFEFF6]">
                <table className="w-full text-[11px] text-center border-collapse tabular-nums">
                  <thead>
                    <tr className="bg-[#FFF2F2] text-[#F95959] font-semibold">
                      <th className="py-2 px-1.5">VIP</th>
                      <th className="py-2 px-1.5">{isBn ? 'প্রয়োজন EXP' : 'EXP'}</th>
                      <th className="py-2 px-1.5">{isBn ? 'লেভেল আপ' : 'Level Up'}</th>
                      <th className="py-2 px-1.5">{isBn ? 'মাসিক' : 'Monthly'}</th>
                      <th className="py-2 px-1.5">{isBn ? 'রিবেট' : 'Rebate'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2F3F8]">
                    {VIP_TIERS.map((t) => (
                      <tr
                        key={t.level}
                        onClick={() => {
                          scrollToTier(t.level - 1);
                          onToast(
                            isBn
                              ? `VIP${t.level} নির্বাচিত হয়েছে`
                              : `Selected VIP${t.level}`
                          );
                        }}
                        className={`cursor-pointer ${
                          vipLevel === t.level ? 'bg-[#FFF8EC] font-semibold' : 'bg-white'
                        }`}
                      >
                        <td className="py-1.5 px-1.5 text-[#1E2637] font-semibold">
                          VIP{t.level}
                        </td>
                        <td className="py-1.5 px-1.5 text-[#6C7589]">
                          {t.expRequired.toLocaleString('en-US')}
                        </td>
                        <td className="py-1.5 px-1.5 text-[#E08A22]">
                          {t.levelUpBonus.toLocaleString('en-US')} + {t.levelUpCoin}
                        </td>
                        <td className="py-1.5 px-1.5 text-[#F26060]">
                          {t.monthlyBonus.toLocaleString('en-US')} + {t.monthlyCoin}
                        </td>
                        <td className="py-1.5 px-1.5 text-[#18B660]">
                          {t.rebateRatePct}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
