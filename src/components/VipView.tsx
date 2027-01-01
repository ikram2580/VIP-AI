import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Crown,
  Gift,
  Lock,
  Shield,
  TrendingUp,
} from 'lucide-react';
import type { Lang } from './WinGoView';
import {
  VIP_TIERS,
  getCurrentMonthKey,
  getVipTier,
  type VipHistoryItem,
  type VipTierConfig,
} from '../lib/vipConfig';

interface VipBadgeProps {
  level: number;
  className?: string;
}

const BADGE_PALETTES: Record<number, { outer: string; inner: string; accent: string }> = {
  0: { outer: '#C6D4E8', inner: '#7B93B2', accent: '#E8F0FA' },
  1: { outer: '#E89B72', inner: '#B85F39', accent: '#FFD9C2' },
  2: { outer: '#EDA574', inner: '#C1623B', accent: '#FFE2CC' },
  3: { outer: '#F2AE79', inner: '#C7683E', accent: '#FFE8D2' },
  4: { outer: '#99D8FF', inner: '#4A8FE0', accent: '#E0F3FF' },
  5: { outer: '#8AD0FF', inner: '#3E82DC', accent: '#DCF1FF' },
  6: { outer: '#86C4FF', inner: '#4C74EA', accent: '#E0EEFF' },
  7: { outer: '#89BCFF', inner: '#4F72EE', accent: '#E3ECFF' },
  8: { outer: '#FFA3BE', inner: '#D95D82', accent: '#FFE3EC' },
  9: { outer: '#FAD07A', inner: '#C98924', accent: '#FFF2CC' },
  10: { outer: '#FFE084', inner: '#C97B12', accent: '#FFF6D6' },
};

const NeoXVipHexBadge: React.FC<{ level: number; size?: number }> = ({
  level,
  size = 44,
}) => {
  const pal = BADGE_PALETTES[level] || BADGE_PALETTES[0];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-label={`VIP${level}`}
      className="shrink-0 drop-shadow-[0_3px_8px_rgba(0,0,0,0.4)]"
    >
      <defs>
        <linearGradient id={`vipOuter${level}`} x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={pal.accent} />
          <stop offset="45%" stopColor={pal.outer} />
          <stop offset="100%" stopColor={pal.inner} />
        </linearGradient>
        <linearGradient id={`vipInner${level}`} x1="12" y1="12" x2="52" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={pal.outer} />
          <stop offset="100%" stopColor={pal.inner} />
        </linearGradient>
      </defs>
      {/* Side wings */}
      <path d="M8 22L16 17V47L8 42L6 32L8 22Z" fill={pal.inner} opacity="0.88" />
      <path d="M56 22L48 17V47L56 42L58 32L56 22Z" fill={pal.inner} opacity="0.88" />
      {/* Outer hexagon shield */}
      <path
        d="M32 4L54 17V43L32 58L10 43V17L32 4Z"
        fill={`url(#vipOuter${level})`}
        stroke="#FFFFFF"
        strokeWidth="1.5"
        strokeOpacity="0.55"
      />
      {/* Inner faceted shield */}
      <path
        d="M32 10L48 20V40L32 51L16 40V20L32 10Z"
        fill={`url(#vipInner${level})`}
        stroke={pal.accent}
        strokeWidth="1.2"
        strokeOpacity="0.7"
      />
      {/* Center emblem */}
      {level === 0 ? (
        <path d="M23 26L32 41L41 26L32 30L23 26Z" fill="#FFFFFF" opacity="0.95" />
      ) : level <= 3 ? (
        <path d="M32 21L41 36H23L32 21Z" fill="#FFFFFF" opacity="0.92" />
      ) : level <= 7 ? (
        <path d="M32 19L42 30L32 41L22 30L32 19Z" fill="#FFFFFF" opacity="0.94" />
      ) : (
        <path
          d="M32 18L35.4 26.2L44 27L37.4 32.8L39.4 41.3L32 36.8L24.6 41.3L26.6 32.8L20 27L28.6 26.2L32 18Z"
          fill="#FFFFFF"
          opacity="0.95"
        />
      )}
      {/* Bottom numeric ribbon */}
      <rect x="23" y="45" width="18" height="12" rx="3" fill="#1F1D28" fillOpacity="0.85" stroke={pal.accent} strokeWidth="0.9" />
      <text
        x="32"
        y="54"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="9"
        fontWeight="800"
        fontFamily="Roboto, sans-serif"
      >
        {level}
      </text>
    </svg>
  );
};

export const VipBadge: React.FC<VipBadgeProps> = ({ level, className = '' }) => {
  const safeLevel = Math.max(0, Math.min(10, Math.floor(level || 0)));
  return (
    <span className={`inline-flex items-center justify-center ${className}`}>
      <NeoXVipHexBadge level={safeLevel} size={38} />
    </span>
  );
};

interface VipViewProps {
  lang: Lang;
  nickname: string;
  avatarSrc: string;
  vipLevel: number;
  exp: number;
  totalDeposited?: number;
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
  vipLevel,
  exp,
  totalDeposited = 0,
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
  const [selectedLevel, setSelectedLevel] = useState<number>(
    Math.max(0, Math.min(10, vipLevel || 0))
  );
  const [historyOpen, setHistoryOpen] = useState(false);

  const nextTier = getVipTier(Math.min(10, Math.max(1, (vipLevel || 0) + 1)));
  const selectedTier = selectedLevel > 0 ? getVipTier(selectedLevel) : null;

  const depTarget = nextTier.depositRequired;
  const wagerTarget = nextTier.expRequired;
  const depPct = Math.min(100, (totalDeposited / Math.max(1, depTarget)) * 100);
  const wagerPct = Math.min(100, (exp / Math.max(1, wagerTarget)) * 100);

  const isSelectedUnlocked = selectedTier ? vipLevel >= selectedTier.level : true;
  const isLevelUpClaimed = selectedTier
    ? claimedLevelUps.includes(selectedTier.level)
    : false;
  const isMonthlyClaimed = selectedTier
    ? claimedThisMonth.includes(selectedTier.level)
    : false;

  const fmtMoney = (n: number) =>
    `৳${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const fmtPlain = (n: number) => String(Math.round(n));

  return (
    <div className="relative w-full h-full bg-[#131313] text-white flex flex-col overflow-hidden select-none">
      {/* Dark NeoXclub Header */}
      <header className="relative shrink-0 h-[52px] bg-[#1F1F1F] px-3 flex items-center justify-between border-b border-[#2B2B2E]/70">
        <button
          type="button"
          aria-label="Back"
          onClick={onBack}
          className="w-9 h-9 rounded-full flex items-center justify-center text-white active:bg-white/10 cursor-pointer"
        >
          <ChevronLeft size={23} strokeWidth={2.2} />
        </button>
        <h1 className="text-[19px] font-semibold tracking-[0.02em] text-white">VIP</h1>
        <span className="w-9" />
      </header>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto pb-8 px-3 pt-3.5 space-y-3">
        {/* Top Silver-Blue VIP Summary Card (matching 6ed304b4.jpg) */}
        <div
          className="relative rounded-[14px] p-3.5 flex items-center gap-3 overflow-hidden"
          style={{
            background:
              'linear-gradient(135deg, #F4F7FC 0%, #DCE6F7 52%, #CEDDF5 100%)',
          }}
        >
          <NeoXVipHexBadge level={vipLevel} size={62} />

          <div className="flex-1 min-w-0">
            <div className="text-[20px] font-bold text-[#1E2433] leading-tight">
              VIP{vipLevel}
            </div>

            {/* Deposit Progress Bar */}
            <div className="mt-2 h-[22px] rounded-full bg-[#C3D1EA]/70 relative overflow-hidden flex items-center px-2.5">
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-[#B892F8] to-[#7484FA] transition-all"
                style={{ width: `${Math.max(0, depPct)}%` }}
              />
              <span className="relative z-10 text-[11.5px] font-medium text-[#2A3347] tabular-nums truncate">
                {isBn ? 'জমা করুন:' : 'Deposit:'} {fmtPlain(totalDeposited)} / {depTarget}
              </span>
            </div>

            {/* Wager Progress Bar */}
            <div className="mt-1.5 h-[22px] rounded-full bg-[#C3D1EA]/70 relative overflow-hidden flex items-center px-2.5">
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-[#B892F8] to-[#7484FA] transition-all"
                style={{ width: `${Math.max(0, wagerPct)}%` }}
              />
              <span className="relative z-10 text-[11.5px] font-medium text-[#2A3347] tabular-nums truncate">
                {isBn ? 'বাজি:' : 'Wager:'} {exp.toFixed(2)} / {wagerTarget}
              </span>
            </div>
          </div>

          {/* Right Quick Icons (History / Rules) */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              aria-label="VIP History"
              onClick={() => setHistoryOpen((v) => !v)}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#5A6A8C] active:bg-black/5 cursor-pointer"
            >
              <ClipboardCheck size={20} strokeWidth={2} />
            </button>
            <button
              type="button"
              aria-label="VIP Schedule"
              onClick={() =>
                onToast(
                  isBn
                    ? 'মাসিক ও সাপ্তাহিক পুরস্কার স্বয়ংক্রিয়ভাবে আপডেট হয়।'
                    : 'Monthly and weekly rewards unlock automatically.'
                )
              }
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#5A6A8C] active:bg-black/5 cursor-pointer"
            >
              <Clock size={20} strokeWidth={2} />
            </button>
          </div>
        </div>

        {/* Bonus Preview Strip (matches 6ed304b4 / abe58e17 / 3c2af1dc) */}
        {selectedLevel === 0 ? (
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-[12px] bg-[#1F1F1F] border border-[#2E2E33] px-3 py-3 flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-[10px] bg-[#2D2418] flex items-center justify-center shrink-0">
                <Shield size={22} className="text-[#F2C14E]" />
              </div>
              <div className="min-w-0 text-center flex-1">
                <div className="text-[11.5px] text-[#C8C8CE] leading-tight">
                  {isBn ? 'দৈনিক উত্তোলন সীমা' : 'Daily Limit'}
                </div>
                <div className="mt-1 text-[17px] font-bold text-[#EAB308] leading-none">
                  ∞
                </div>
              </div>
            </div>

            <div className="rounded-[12px] bg-[#1F1F1F] border border-[#2E2E33] px-3 py-3 flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-[10px] bg-[#2D2418] flex items-center justify-center shrink-0">
                <Gift size={22} className="text-[#F2C14E]" />
              </div>
              <div className="min-w-0 text-center flex-1">
                <div className="text-[11.5px] text-[#C8C8CE] leading-tight">
                  {isBn ? 'ফি-মুক্ত লেনদেন' : 'Free Transfers'}
                </div>
                <div className="mt-1 text-[16px] font-bold text-[#EAB308] leading-none">
                  4
                </div>
              </div>
            </div>
          </div>
        ) : (
          selectedTier && (
            <div className="flex items-stretch gap-2 overflow-x-auto pb-0.5 no-scrollbar">
              {selectedTier.weeklyBonus > 0 && (
                <div className="relative min-w-[148px] flex-1 rounded-[12px] bg-[#1F1F1F] border border-[#2E2E33] px-2.5 py-2.5 flex items-center gap-2">
                  {!isSelectedUnlocked && (
                    <Lock size={12} className="absolute top-1.5 left-1.5 text-[#8E8E98]" />
                  )}
                  <div className="w-9 h-9 rounded-[9px] bg-[#2D2418] flex items-center justify-center shrink-0">
                    <Crown size={20} className="text-[#F2C14E]" />
                  </div>
                  <div className="min-w-0 text-center flex-1">
                    <div className="text-[11px] text-[#C4C4CC] truncate">
                      {isBn ? 'সাপ্তাহিক বোনাস' : 'Weekly Bonus'}
                    </div>
                    <div className="text-[14px] font-bold text-[#EAB308] tabular-nums">
                      {fmtMoney(selectedTier.weeklyBonus)}
                    </div>
                  </div>
                </div>
              )}

              <div className="relative min-w-[148px] flex-1 rounded-[12px] bg-[#1F1F1F] border border-[#2E2E33] px-2.5 py-2.5 flex items-center gap-2">
                {!isSelectedUnlocked && (
                  <Lock size={12} className="absolute top-1.5 left-1.5 text-[#8E8E98]" />
                )}
                <div className="w-9 h-9 rounded-[9px] bg-[#2D2418] flex items-center justify-center shrink-0">
                  <Gift size={20} className="text-[#F2C14E]" />
                </div>
                <div className="min-w-0 text-center flex-1">
                  <div className="text-[11px] text-[#C4C4CC] truncate">
                    {isBn ? 'মাসিক বোনাস' : 'Monthly Bonus'}
                  </div>
                  <div className="text-[14px] font-bold text-[#EAB308] tabular-nums">
                    {fmtMoney(selectedTier.monthlyBonus)}
                  </div>
                </div>
              </div>

              <div className="relative min-w-[148px] flex-1 rounded-[12px] bg-[#1F1F1F] border border-[#2E2E33] px-2.5 py-2.5 flex items-center gap-2">
                {!isSelectedUnlocked && (
                  <Lock size={12} className="absolute top-1.5 left-1.5 text-[#8E8E98]" />
                )}
                <div className="w-9 h-9 rounded-[9px] bg-[#2D2418] flex items-center justify-center shrink-0">
                  <TrendingUp size={20} className="text-[#F2C14E]" />
                </div>
                <div className="min-w-0 text-center flex-1">
                  <div className="text-[11px] text-[#C4C4CC] truncate">
                    {isBn ? 'আপগ্রেড বোনাস' : 'Upgrade Bonus'}
                  </div>
                  <div className="text-[14px] font-bold text-[#EAB308] tabular-nums">
                    {fmtMoney(selectedTier.levelUpBonus)}
                  </div>
                </div>
              </div>
            </div>
          )
        )}

        {/* Optional VIP History Panel */}
        {historyOpen && (
          <div className="rounded-[12px] bg-[#1F1F1F] border border-[#2E2E33] p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[13.5px] font-semibold text-white">
                {isBn ? 'VIP ইতিহাস' : 'VIP History'}
              </span>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                className="text-[11.5px] text-[#A78BFA] cursor-pointer"
              >
                {isBn ? 'বন্ধ করুন' : 'Close'}
              </button>
            </div>
            {history.length === 0 ? (
              <p className="text-[12px] text-[#8E8E98] py-2 text-center">
                {isBn ? 'কোনো রেকর্ড নেই' : 'No records yet'}
              </p>
            ) : (
              <div className="space-y-1.5 max-h-[160px] overflow-y-auto">
                {history.slice(0, 12).map((h) => (
                  <div
                    key={h.id}
                    className="flex items-center justify-between text-[12px] border-b border-[#2B2B2E] pb-1.5 last:border-0"
                  >
                    <div className="min-w-0">
                      <div className="text-white/90 truncate">{h.title}</div>
                      <div className="text-[10.5px] text-[#8E8E98]">{h.time}</div>
                    </div>
                    <span className="text-[#EAB308] font-semibold tabular-nums">
                      {h.amountText}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Two-Column Main Panel: Left VIP0..10 Rail | Right Benefits & Claim */}
        <div className="flex items-start gap-2.5 pt-1">
          {/* Left Vertical VIP Level Selector */}
          <div className="w-[88px] shrink-0 space-y-2">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((lvl) => {
              const isSelected = selectedLevel === lvl;
              const isCurrent = vipLevel === lvl;
              const isLocked = lvl > vipLevel;
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setSelectedLevel(lvl)}
                  className={`w-full rounded-[10px] py-2.5 px-1.5 flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#B18FD9] text-white'
                      : 'bg-[#1D1D20] text-[#D8D8E0] border border-[#2B2B2E]/60'
                  }`}
                >
                  <div className="flex items-center gap-1">
                    <NeoXVipHexBadge level={lvl} size={24} />
                    <span className="text-[13.5px] font-semibold leading-none">
                      VIP{lvl}
                    </span>
                  </div>
                  {isCurrent ? (
                    <span
                      className={`text-[10.5px] font-medium ${
                        isSelected ? 'text-[#2B1F45]' : 'text-[#A78BFA]'
                      }`}
                    >
                      {isBn ? 'বর্তমান' : 'Current'}
                    </span>
                  ) : isLocked ? (
                    <span className="w-5 h-5 rounded-full bg-white/15 flex items-center justify-center">
                      <Lock size={11} className={isSelected ? 'text-white' : 'text-[#9A9AA2]'} />
                    </span>
                  ) : (
                    <span className="text-[10px] text-[#34D399] font-medium">
                      {isBn ? 'আনলকড' : 'Open'}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Right Panel */}
          <div className="flex-1 min-w-0 space-y-3">
            {selectedLevel === 0 || !selectedTier ? (
              <>
                <div className="rounded-[12px] bg-[#1F1F1F] px-4 py-8 text-center">
                  <div className="text-[17px] font-medium text-white">
                    {isBn ? 'VIP0 সুবিধাসমূহ' : 'VIP0 Benefits'}
                  </div>
                  <div className="mt-4 text-[14.5px] text-[#9A9AA4]">
                    {isBn ? 'কোনো সুবিধা নেই' : 'No benefits'}
                  </div>
                </div>
                <div className="rounded-[12px] bg-[#1F1F1F] px-4 py-10 text-center">
                  <div className="text-[14.5px] text-[#9A9AA4]">
                    {isBn ? 'কোনো পুরস্কার নেই' : 'No rewards'}
                  </div>
                </div>
              </>
            ) : (
              <>
                {/* Maintenance Card */}
                <div className="rounded-[12px] bg-[#1F1F1F] overflow-hidden">
                  <div className="py-2.5 text-center text-[15px] font-medium text-[#E8E8EE] border-b border-[#2C2C30]">
                    {isBn ? 'লেভেল রক্ষণাবেক্ষণ' : 'Level Maintenance'}
                  </div>
                  <div className="grid grid-cols-2 divide-x divide-[#2C2C30] py-3.5">
                    <div className="text-center px-2">
                      <div className="text-[12.5px] text-[#BDBDC6]">
                        {isBn ? 'জমা করুন' : 'Deposit'}
                      </div>
                      <div className="mt-1 text-[16px] font-semibold text-[#EAB308] tabular-nums">
                        {selectedTier.maintenanceDeposit}
                      </div>
                    </div>
                    <div className="text-center px-2">
                      <div className="text-[12.5px] text-[#BDBDC6]">
                        {isBn ? 'বাজি' : 'Wager'}
                      </div>
                      <div className="mt-1 text-[16px] font-semibold text-[#EAB308] tabular-nums">
                        {selectedTier.maintenanceExp}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Benefits Card */}
                <div className="rounded-[12px] bg-[#1F1F1F] p-4 space-y-3.5">
                  <div className="text-center text-[16.5px] font-medium text-white">
                    {isBn
                      ? `VIP${selectedTier.level} সুবিধাসমূহ`
                      : `VIP${selectedTier.level} Benefits`}
                  </div>

                  {selectedTier.weeklyBonus > 0 && (
                    <div className="flex items-center justify-between text-[13.5px]">
                      <span className="text-[#E0E0E6]">
                        {isBn ? 'সাপ্তাহিক পুরস্কার' : 'Weekly Reward'}
                      </span>
                      <span className="text-[#EAB308] font-semibold tabular-nums">
                        {fmtMoney(selectedTier.weeklyBonus)}
                      </span>
                    </div>
                  )}

                  <div className="text-[14px] text-[#E0E0E6]">
                    {isBn ? 'মাসিক পুরস্কারের শর্তাবলি' : 'Monthly Reward Terms'}
                  </div>

                  <div className="flex items-center justify-between text-[13.5px]">
                    <div className="flex items-center gap-2 text-[#D8D8E0]">
                      <span className="w-6 h-6 rounded-[6px] bg-[#7C6CE0]/25 text-[#9B8AFB] text-[10px] font-bold flex items-center justify-center">
                        30
                      </span>
                      <span>{isBn ? 'মাসিক জমা' : 'Monthly Deposit'}</span>
                    </div>
                    <span className="text-[#EF5350] font-semibold tabular-nums">
                      {selectedTier.maintenanceDeposit}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[13.5px]">
                    <div className="flex items-center gap-2 text-[#D8D8E0]">
                      <span className="w-6 h-6 rounded-[6px] bg-[#7C6CE0]/25 text-[#9B8AFB] text-[10px] font-bold flex items-center justify-center">
                        30
                      </span>
                      <span>{isBn ? 'মাসিক বাজি' : 'Monthly Wager'}</span>
                    </div>
                    <span className="text-[#EF5350] font-semibold tabular-nums">
                      {selectedTier.maintenanceExp}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-[13.5px] pt-1">
                    <span className="text-[#E0E0E6]">
                      {isBn ? 'মাসিক পুরস্কার' : 'Monthly Reward'}
                    </span>
                    <button
                      type="button"
                      disabled={!isSelectedUnlocked || isMonthlyClaimed}
                      onClick={() => onClaimMonthly(selectedTier)}
                      className={`font-semibold tabular-nums ${
                        isSelectedUnlocked && !isMonthlyClaimed
                          ? 'text-[#34D399] underline cursor-pointer'
                          : 'text-[#EAB308]'
                      }`}
                    >
                      {fmtMoney(selectedTier.monthlyBonus)}
                    </button>
                  </div>
                </div>

                {/* Level-Up Reward Card */}
                <div className="rounded-[12px] bg-[#1F1F1F] p-4 text-center space-y-3">
                  <div className="text-[14.5px] text-[#E5E5EC]">
                    {isBn ? 'লেভেল আপ পুরস্কার' : 'Level Up Reward'}
                  </div>
                  <div className="text-[20px] font-bold text-[#EAB308] tabular-nums">
                    {fmtMoney(selectedTier.levelUpBonus)}
                  </div>
                  <button
                    type="button"
                    disabled={!isSelectedUnlocked || isLevelUpClaimed}
                    onClick={() => onClaimLevelUp(selectedTier)}
                    className={`w-full h-[44px] rounded-full text-[15px] font-semibold transition-all ${
                      isLevelUpClaimed
                        ? 'bg-[#2C2C32] text-[#34D399] cursor-default'
                        : isSelectedUnlocked
                        ? 'text-white cursor-pointer active:scale-[0.985]'
                        : 'bg-[#2D2D30] text-[#7D7D85] cursor-not-allowed'
                    }`}
                    style={
                      isSelectedUnlocked && !isLevelUpClaimed
                        ? {
                            background:
                              'linear-gradient(90deg, #E85DF2 0%, #B455FA 50%, #5F68F8 100%)',
                          }
                        : undefined
                    }
                  >
                    {isLevelUpClaimed
                      ? isBn
                        ? 'গৃহীত হয়েছে'
                        : 'Claimed'
                      : isBn
                      ? 'গ্রহণ করুন'
                      : 'Claim'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Footer tip linking back to Deposit / Games */}
        <div className="pt-1 flex items-center justify-center gap-1.5 text-[11.5px] text-[#8A8A94]">
          <span>
            {isBn
              ? 'জমা ও বাজি বাড়ার সাথে সাথে আপনার VIP লেভেল আপগ্রেড হবে'
              : 'Deposit and wager more to unlock higher VIP tiers'}
          </span>
          <ChevronRight size={13} />
        </div>
      </div>
    </div>
  );
};
