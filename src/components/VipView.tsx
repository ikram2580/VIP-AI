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
} from '../lib/vipConfig';

const BASE = import.meta.env.BASE_URL;
const VIP0_BADGE_IMG = `${BASE}assets/vip0-badge-exact.png`;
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

const VIP_RIBBON_STYLES: Record<
  number,
  { bg: string; text: string; shadow: string }
> = {
  1: {
    bg: 'linear-gradient(180deg, #B8CCE2 0%, #8FA9C9 52%, #6E8BB2 100%)',
    text: '#FFFFFF',
    shadow: '0 1px 1.5px rgba(46,68,99,0.42)',
  },
  2: {
    bg: 'linear-gradient(180deg, #F6CB84 0%, #E79F44 52%, #C97A22 100%)',
    text: '#FFFFFF',
    shadow: '0 1px 1.5px rgba(128,66,0,0.42)',
  },
  3: {
    bg: 'linear-gradient(180deg, #FFA9A1 0%, #EB756B 52%, #CD5046 100%)',
    text: '#FFFFFF',
    shadow: '0 1px 1.5px rgba(120,24,18,0.4)',
  },
  4: {
    bg: 'linear-gradient(180deg, #83CEFF 0%, #4495E5 52%, #2B70BC 100%)',
    text: '#FFFFFF',
    shadow: '0 1px 1.5px rgba(14,55,107,0.42)',
  },
  5: {
    bg: 'linear-gradient(180deg, #EB93C8 0%, #C45295 52%, #9B3170 100%)',
    text: '#FFFFFF',
    shadow: '0 1px 1.5px rgba(86,16,56,0.42)',
  },
  6: {
    bg: 'linear-gradient(180deg, #6FDCC0 0%, #2AA885 52%, #187C60 100%)',
    text: '#FFFFFF',
    shadow: '0 1px 1.5px rgba(10,64,48,0.42)',
  },
  7: {
    bg: 'linear-gradient(180deg, #7FD0A6 0%, #3A7D5E 52%, #22543D 100%)',
    text: '#FFFFFF',
    shadow: '0 1px 1.5px rgba(15,48,32,0.42)',
  },
  8: {
    bg: 'linear-gradient(180deg, #8CA3FF 0%, #4D62DC 52%, #3143B0 100%)',
    text: '#FFFFFF',
    shadow: '0 1px 1.5px rgba(24,35,107,0.42)',
  },
  9: {
    bg: 'linear-gradient(180deg, #C393FF 0%, #8344DE 52%, #5F24B4 100%)',
    text: '#FFFFFF',
    shadow: '0 1px 1.5px rgba(56,16,112,0.42)',
  },
  10: {
    bg: 'linear-gradient(180deg, #FBD66B 0%, #DA961E 52%, #A66A08 100%)',
    text: '#FFFFFF',
    shadow: '0 1px 1.5px rgba(96,54,0,0.48)',
  },
};

export const VipBadge: React.FC<VipBadgeProps> = ({ level, className = '' }) => {
  const safeLevel = Math.max(0, Math.min(10, Math.floor(level || 0)));
  if (safeLevel === 0) {
    return (
      <img
        src={VIP0_BADGE_IMG}
        alt="VIP0"
        draggable={false}
        className={`h-[clamp(24px,6.4vw,28px)] w-auto shrink-0 object-contain pointer-events-none select-none ${className}`}
      />
    );
  }
  const tier = getVipTier(safeLevel);
  const rib = VIP_RIBBON_STYLES[safeLevel] || VIP_RIBBON_STYLES[1];
  return (
    <span
      className={`relative shrink-0 inline-flex items-center h-[clamp(26px,7vw,31px)] select-none pointer-events-none ${className}`}
      aria-label={`VIP${safeLevel}`}
    >
      {/* Slim slanted metallic ribbon matching exact VIP1/VIP2 screenshots */}
      <span
        className="flex items-center justify-center h-[58%] mt-[1px] pl-[12px] pr-[11px] -ml-[10px] order-2"
        style={{
          background: rib.bg,
          clipPath: 'polygon(0 0, 100% 0, 90% 100%, 0 100%)',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.45), 0 1px 2px rgba(0,0,0,0.1)',
          minWidth: safeLevel >= 10 ? '50px' : '42px',
        }}
      >
        <span
          className="text-[clamp(10.5px,2.85vw,12px)] font-bold tracking-[0.02em] leading-none whitespace-nowrap"
          style={{
            color: rib.text,
            textShadow: rib.shadow,
            fontFamily: "'DM Sans', 'Roboto', sans-serif",
          }}
        >
          VIP{safeLevel}
        </span>
      </span>
      {/* Real 3D star medallion emblem sitting cleanly over the left end of the ribbon */}
      <img
        src={tier.emblemSrc}
        alt=""
        draggable={false}
        className="relative z-10 order-1 h-full w-auto shrink-0 object-contain drop-shadow-[0_1px_2px_rgba(0,0,0,0.18)]"
      />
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
  const benefitDisplayTier = myActiveTier ?? selectedTier;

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
  const isSelectedMonthlyClaimed = claimedThisMonth.includes(selectedTier.level);

  const openRulesTab = () => {
    setBottomTab('rules');
    bottomSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="relative w-full h-full flex flex-col bg-[#F7F8FF] overflow-hidden">
      {/* Top Bar */}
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
              {isBn ? 'আমার অভিজ্ঞতা' : 'My experience'}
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
          VIP level rewards are settled at 2:00 am on the 1st of every month
        </div>

        {/* Horizontal VIP1–VIP10 Carousel — EXACT REAL SCREENSHOT CARD IMAGES */}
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
                className={`relative w-[86%] aspect-[336/184] shrink-0 snap-center rounded-[10px] overflow-hidden text-white cursor-pointer transition-transform duration-200 select-none ${
                  isSelected
                    ? 'scale-100 shadow-[0_6px_16px_rgba(30,38,55,0.16)]'
                    : 'scale-[0.97] opacity-95'
                }`}
              >
                {/* Exact original VIP card artwork (crown, VIPn text, diagonal sheen, seamless 3D emblem) */}
                <img
                  src={tier.cardImageSrc}
                  alt={`VIP${tier.level}`}
                  draggable={false}
                  className="block w-full h-full object-fill pointer-events-none select-none"
                />

                {/* Live status right beside the real baked-in VIPn title */}
                <div
                  className={`absolute top-[7.5%] flex items-center gap-1 text-[10.5px] font-medium whitespace-nowrap ${
                    tier.level === 10 ? 'left-[40.5%]' : 'left-[35.5%]'
                  }`}
                >
                  {achieved ? (
                    <>
                      <span className="w-[13px] h-[13px] rounded-full bg-[#24C16B] flex items-center justify-center shrink-0">
                        <Check size={8.5} strokeWidth={3.2} className="text-white" />
                      </span>
                      <span className="text-white/95 drop-shadow-[0_1px_1px_rgba(0,0,0,0.12)]">
                        Achieved
                      </span>
                    </>
                  ) : (
                    <>
                      <span className="w-[13px] h-[13px] rounded-full bg-[#E85454] flex items-center justify-center shrink-0">
                        <Lock size={8} strokeWidth={2.6} className="text-white" />
                      </span>
                      <span className="text-white/95 drop-shadow-[0_1px_1px_rgba(0,0,0,0.12)]">
                        Not open yet
                      </span>
                    </>
                  )}
                </div>

                {/* Live subtext */}
                <div className="absolute left-[3.8%] top-[24%] max-w-[60%]">
                  {achieved ? (
                    <span className="inline-block px-1.5 py-[1px] rounded-[3px] bg-white/15 text-[10.5px] text-white/95 leading-tight">
                      Dear VIP{tier.level} customer
                    </span>
                  ) : (
                    <div className="text-[11px] leading-[1.32] text-white/95 font-normal">
                      Upgrading VIP{tier.level} requires{' '}
                      <span className="font-medium tabular-nums">
                        {remainingExp.toLocaleString('en-US')}EXP
                      </span>
                    </div>
                  )}
                </div>

                {/* Bet ৳1=1EXP tag on locked cards */}
                {!achieved && (
                  <div className="absolute left-[3.8%] top-[51%] px-1.5 py-[1.5px] rounded-[3px] border border-white/55 bg-white/10 text-[10px] font-medium leading-none">
                    Bet ৳1=1EXP
                  </div>
                )}

                {/* Bottom live progress / maintenance bar */}
                <div className="absolute inset-x-[3.8%] bottom-[4.5%]">
                  {achieved ? (
                    tier.level === 1 ? (
                      <div className="pb-2 text-[11.5px] font-medium text-white/95">
                        {claimedLevelUps.includes(tier.level)
                          ? `Received VIP level up bonus${tier.level}`
                          : `VIP${tier.level} level up bonus ready`}
                      </div>
                    ) : (
                      <div className="space-y-[3px]">
                        <div className="flex items-center justify-between text-[10px] text-white/95 tabular-nums leading-none">
                          <span>Level maintenance</span>
                          <span>{maintPct}% Completed</span>
                        </div>
                        <div className="flex items-center gap-2 text-[9.5px] text-white/95 tabular-nums leading-none">
                          <span className="px-1.5 py-[1.5px] rounded-full bg-black/20">
                            {Math.min(exp, tier.maintenanceExp)}/{tier.maintenanceExp}
                          </span>
                        </div>
                        <div
                          className="h-[5.5px] w-full rounded-full overflow-hidden"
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
                        <div className="text-[9.5px] text-white/90 leading-tight">
                          Incomplete will be deducted by the system [{tier.deductExp}EXP]
                        </div>
                      </div>
                    )
                  ) : (
                    <div className="space-y-[3px]">
                      <div className="flex justify-end text-[10px] text-white/95 font-medium leading-none">
                        VIP{tier.level}
                      </div>
                      <div
                        className="h-[6.5px] w-full rounded-full overflow-hidden"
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
                      <div className="flex items-center justify-between gap-2 text-[9.5px] text-white/95 tabular-nums leading-tight">
                        <span className="px-1.5 py-[1.5px] rounded-full bg-black/20 font-medium shrink-0">
                          {exp}/{tier.expRequired}
                        </span>
                        <span className="text-right leading-tight">
                          {tier.expRequired} EXP can be leveled up
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Selected Tier Benefits level Card */}
        <div className="mx-3 mt-3 bg-white rounded-[10px] px-3.5 py-3 shadow-[0_1px_8px_rgba(30,38,55,0.04)]">
          <div className="flex items-center gap-2 pb-2.5 border-b border-[#F2F3F8]">
            <Gem size={18} className="text-[#F95959] fill-[#FFE4E4]" />
            <span className="text-[15px] font-semibold text-[#1E2637]">
              VIP{selectedTier.level} Benefits level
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
                    Level up rewards
                  </div>
                  <div className="text-[11px] text-[#8A92A6] leading-tight">
                    Each account can only receive 1 time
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

            {/* 2. Monthly reward (includes one-tap Claim button when unlocked) */}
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
                    Monthly reward
                  </div>
                  <div className="text-[11px] text-[#8A92A6] leading-tight">
                    Each account can only receive 1 time per month
                  </div>
                  {isSelectedUnlocked && (
                    <button
                      type="button"
                      disabled={isSelectedMonthlyClaimed}
                      onClick={() => onClaimMonthly(selectedTier)}
                      className={`mt-1 h-[21px] px-2.5 rounded-full text-[10.5px] font-semibold transition-all ${
                        isSelectedMonthlyClaimed
                          ? 'bg-[#CBD1DC] text-white cursor-default'
                          : 'bg-gradient-to-r from-[#F95959] to-[#FF8A7A] text-white cursor-pointer active:opacity-85'
                      }`}
                    >
                      {isSelectedMonthlyClaimed ? 'Received' : 'Claim monthly'}
                    </button>
                  )}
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

            {/* 3. Deposit Reward (shown for VIP2–VIP10 matching exact screenshots) */}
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
                      Deposit Reward
                    </div>
                    <div className="text-[11px] text-[#8A92A6] leading-tight">
                      Get rewards every deposit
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
                    Safe
                  </div>
                  <div className="text-[11px] text-[#8A92A6] leading-tight">
                    Increase the extra income of the safe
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
                    Rebate rate
                  </div>
                  <div className="text-[11px] text-[#8A92A6] leading-tight">
                    Increase income of rebate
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

        {/* My benefits — EXACT screenshot 2×2 grid matching VIP1 vs VIP2–VIP10 */}
        <div className="mx-3 mt-3 bg-white rounded-[10px] px-3 py-3 shadow-[0_1px_8px_rgba(30,38,55,0.04)]">
          <div className="flex items-center gap-2 pb-2.5">
            <Crown size={18} className="text-[#F95959] fill-[#F95959]" />
            <span className="text-[15px] font-semibold text-[#1E2637]">
              My benefits
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {/* Level up rewards */}
            <div className="flex flex-col">
              <div className="rounded-[8px] overflow-hidden bg-[#F7F8FC] flex-1 flex flex-col">
                <div className="relative aspect-[197/108] w-full overflow-hidden">
                  <img
                    src={BEN_LEVELUP}
                    alt=""
                    draggable={false}
                    className="w-full h-full object-cover pointer-events-none select-none"
                  />
                  <div className="absolute inset-x-0 bottom-0 h-[23px] px-1.5 bg-gradient-to-r from-[#87503C]/90 via-[#9E6146]/82 to-[#87503C]/90 flex items-center justify-between text-white text-[10.5px] font-semibold tabular-nums">
                    <span className="flex items-center gap-1">
                      <Wallet size={10} className="text-[#FFD966]" />
                      {benefitDisplayTier.levelUpBonus.toLocaleString('en-US')}
                    </span>
                    <span className="flex items-center gap-0.5 text-[#FFE066]">
                      ● {benefitDisplayTier.levelUpCoin}
                    </span>
                  </div>
                </div>
                <div className="p-2">
                  <div className="text-[12.5px] font-medium text-[#1E2637] leading-tight">
                    Level up rewards
                  </div>
                  <div className="mt-0.5 text-[10.5px] text-[#8A92A6] leading-tight">
                    Each account can only receive 1 time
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
                  ? 'Locked'
                  : isMyLevelUpClaimed
                  ? 'Received'
                  : 'Receive'}
              </button>
            </div>

            {/* Deposit Reward (only shown when active/selected tier is VIP2+, matching screenshots) */}
            {benefitDisplayTier.depositRewardPct > 0 && (
              <div className="flex flex-col">
                <div className="rounded-[8px] overflow-hidden bg-[#F7F8FC] flex-1 flex flex-col">
                  <div className="relative aspect-[197/108] w-full overflow-hidden">
                    <img
                      src={BEN_DEPOSIT}
                      alt=""
                      draggable={false}
                      className="w-full h-full object-cover pointer-events-none select-none"
                    />
                    <div className="absolute inset-x-0 bottom-0 h-[23px] px-2 bg-gradient-to-r from-[#87503C]/90 via-[#9E6146]/82 to-[#87503C]/90 flex items-center gap-1 text-white text-[11px] font-semibold tabular-nums">
                      <Wallet size={10} className="text-[#FFD966]" />
                      <span>{benefitDisplayTier.depositRewardPct}%</span>
                    </div>
                  </div>
                  <div className="p-2">
                    <div className="text-[12.5px] font-medium text-[#1E2637] leading-tight">
                      Deposit Reward
                    </div>
                    <div className="mt-0.5 text-[10.5px] text-[#8A92A6] leading-tight">
                      Get rewards every deposit
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Safe */}
            <div className="flex flex-col">
              <div className="rounded-[8px] overflow-hidden bg-[#F7F8FC] flex-1 flex flex-col">
                <div className="relative aspect-[197/108] w-full overflow-hidden">
                  <img
                    src={BEN_SAFE}
                    alt=""
                    draggable={false}
                    className="w-full h-full object-cover pointer-events-none select-none"
                  />
                  <div className="absolute inset-x-0 bottom-0 h-[23px] px-2 bg-gradient-to-r from-[#87503C]/90 via-[#9E6146]/82 to-[#87503C]/90 flex items-center gap-1 text-white text-[11px] font-semibold tabular-nums">
                    <Wallet size={10} className="text-[#FFD966]" />
                    <span>{myActiveTier ? `${myActiveTier.safeRatePct}%` : '0%'}</span>
                  </div>
                </div>
                <div className="p-2">
                  <div className="text-[12.5px] font-medium text-[#1E2637] leading-tight">
                    Safe
                  </div>
                  <div className="mt-0.5 text-[10.5px] text-[#8A92A6] leading-tight">
                    Increase the extra income of the safe
                  </div>
                </div>
              </div>
            </div>

            {/* Rebate rate */}
            <div className="flex flex-col">
              <div className="rounded-[8px] overflow-hidden bg-[#F7F8FC] flex-1 flex flex-col">
                <div className="relative aspect-[197/108] w-full overflow-hidden">
                  <img
                    src={BEN_REBATE}
                    alt=""
                    draggable={false}
                    className="w-full h-full object-cover pointer-events-none select-none"
                  />
                  <div className="absolute inset-x-0 bottom-0 h-[23px] px-2 bg-gradient-to-r from-[#87503C]/90 via-[#9E6146]/82 to-[#87503C]/90 flex items-center gap-1 text-white text-[11px] font-semibold tabular-nums">
                    <Wallet size={10} className="text-[#FFD966]" />
                    <span>{myActiveTier ? `${myActiveTier.rebateRatePct}%` : '0%'}</span>
                  </div>
                </div>
                <div className="p-2">
                  <div className="text-[12.5px] font-medium text-[#1E2637] leading-tight">
                    Rebate rate
                  </div>
                  <div className="mt-0.5 text-[10.5px] text-[#8A92A6] leading-tight">
                    Increase income of rebate
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={openRulesTab}
                className="mt-2 h-[30px] w-full rounded-full border border-[#F95959] bg-white text-[#F95959] text-[11.5px] font-medium cursor-pointer active:bg-[#FFF5F5]"
              >
                Check the details
              </button>
            </div>
          </div>
        </div>

        {/* History | Rules Tabbed Card — ZERO fake history when empty! */}
        <div
          ref={bottomSectionRef}
          className="mx-3 mt-3 bg-white rounded-[10px] overflow-hidden shadow-[0_1px_8px_rgba(30,38,55,0.04)]"
        >
          <div className="grid grid-cols-2 border-b border-[#EFEFF6]">
            {(
              [
                { id: 'history', label: 'History' },
                { id: 'rules', label: 'Rules' },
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
                  {isBn ? 'কোনো তথ্য নেই' : 'No data'}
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
                  1. Promotion &amp; EXP Standard
                </div>
                <p>
                  Every ৳1 wagered earns 1 EXP. Once your EXP reaches a tier
                  requirement, your account automatically upgrades to that VIP
                  level.
                </p>
              </div>
              <div className="rounded-[8px] bg-[#F7F8FC] p-3 space-y-1.5">
                <div className="font-semibold text-[#1E2637]">
                  2. Level-Up &amp; Monthly Rewards
                </div>
                <p>
                  Level-up rewards can be claimed once per tier. Monthly rewards
                  are settled at 2:00 AM on the 1st of every month and claimed
                  once per month.
                </p>
              </div>

              <div className="overflow-x-auto rounded-[8px] border border-[#EFEFF6]">
                <table className="w-full text-[11px] text-center border-collapse tabular-nums">
                  <thead>
                    <tr className="bg-[#FFF2F2] text-[#F95959] font-semibold">
                      <th className="py-2 px-1.5">VIP</th>
                      <th className="py-2 px-1.5">EXP</th>
                      <th className="py-2 px-1.5">Level Up</th>
                      <th className="py-2 px-1.5">Monthly</th>
                      <th className="py-2 px-1.5">Rebate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2F3F8]">
                    {VIP_TIERS.map((t) => (
                      <tr
                        key={t.level}
                        onClick={() => {
                          scrollToTier(t.level - 1);
                          onToast(`VIP${t.level}`);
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
