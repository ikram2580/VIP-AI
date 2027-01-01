import React, { useState } from 'react';
import { Check, X } from 'lucide-react';
import type { Lang } from './WinGoView';

export interface FirstDepositTier {
  deposit: number;
  bonus: number;
  turnoverMult: number;
}

export const FIRST_DEPOSIT_TIERS: FirstDepositTier[] = [
  { deposit: 100000, bonus: 5000, turnoverMult: 3 },
  { deposit: 50000, bonus: 2500, turnoverMult: 3 },
  { deposit: 30000, bonus: 1500, turnoverMult: 3 },
  { deposit: 10000, bonus: 500, turnoverMult: 2 },
  { deposit: 5000, bonus: 250, turnoverMult: 2 },
  { deposit: 1000, bonus: 50, turnoverMult: 1 },
  { deposit: 500, bonus: 25, turnoverMult: 1 },
  { deposit: 100, bonus: 5, turnoverMult: 1 },
];

export function getFirstDepositTierForAmount(amount: number): FirstDepositTier | null {
  for (const tier of FIRST_DEPOSIT_TIERS) {
    if (amount >= tier.deposit) return tier;
  }
  return null;
}

interface FirstDepositBonusModalProps {
  lang: Lang;
  claimedTiers: number[];
  firstDepositAmount: number;
  onClaimTier: (tier: FirstDepositTier) => void;
  onDepositClick: () => void;
  onActivityClick: () => void;
  onClose: (dontShowFor24h: boolean) => void;
}

const BTN_GRADIENT =
  'linear-gradient(90deg, #E879F9 0%, #9F67FA 52%, #6366F1 100%)';

function formatBonus(n: number): string {
  return n.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export const FirstDepositBonusModal: React.FC<FirstDepositBonusModalProps> = ({
  lang,
  claimedTiers,
  firstDepositAmount,
  onClaimTier,
  onDepositClick,
  onActivityClick,
  onClose,
}) => {
  const isBn = lang === 'bn';
  const [dontShowToday, setDontShowToday] = useState(false);

  return (
    <div className="absolute inset-0 z-50 bg-black/70 flex flex-col items-center justify-center px-5">
      <div className="w-full max-w-[344px] rounded-[16px] bg-[#161619] border border-[#2B2B2E] overflow-hidden shadow-2xl flex flex-col max-h-[72vh]">
        {/* Dark Header */}
        <div className="bg-[#1F1F1F] pt-4 pb-3 px-4 text-center border-b border-[#2B2B2E] shrink-0">
          <h2 className="text-[16px] font-bold text-white leading-snug">
            {isBn ? 'অতিরিক্ত প্রথম ডিপোজিট বোনাস' : 'Extra first deposit bonus'}
          </h2>
          <p className="mt-1 text-[11.5px] text-[#9A9AA4]">
            {isBn
              ? 'প্রতিটি অ্যাকাউন্টে শুধুমাত্র একবার এই বোনাস পাওয়া যাবে'
              : 'Each account can only receive rewards once'}
          </p>
        </div>

        {/* Scrollable tier cards */}
        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5">
          {FIRST_DEPOSIT_TIERS.map((tier) => {
            const progressVal = Math.min(tier.deposit, Math.max(0, firstDepositAmount));
            const pct = Math.min(100, (progressVal / tier.deposit) * 100);
            const isClaimed = claimedTiers.includes(tier.deposit);
            const canClaim = !isClaimed && firstDepositAmount >= tier.deposit;

            return (
              <div
                key={tier.deposit}
                className="bg-[#1F1F1F] border border-[#2B2B2E] rounded-[12px] px-3 py-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[14px] font-medium text-white leading-tight">
                    {isBn ? 'প্রথম ডিপোজিট ' : 'First deposit '}
                    <span className="text-[#EAC017] font-semibold tabular-nums">
                      {tier.deposit}
                    </span>
                  </div>
                  <span className="text-[13.5px] font-semibold text-[#EAC017] whitespace-nowrap tabular-nums">
                    + ৳{formatBonus(tier.bonus)}
                  </span>
                </div>

                <p className="mt-1 text-[11px] leading-[1.35] text-[#9A9AA4]">
                  {isBn
                    ? `প্রথমবার ${tier.deposit} টাকা ডিপোজিট করলে ${tier.bonus} টাকা বোনাস পাবেন`
                    : `Deposit ${tier.deposit} for the first time and you will receive ${tier.bonus} bonus`}
                </p>

                <div className="mt-2.5 flex items-center gap-2.5">
                  <div className="relative flex-1 h-[16px] rounded-full bg-[#2A2A31] overflow-hidden">
                    {pct > 0 && (
                      <div
                        className="absolute inset-y-0 left-0 rounded-full"
                        style={{ width: `${pct}%`, background: BTN_GRADIENT }}
                      />
                    )}
                    <span className="relative z-10 w-full h-full flex items-center justify-center text-[10.5px] font-medium text-white tabular-nums">
                      {Math.round(progressVal)}/{tier.deposit}
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={isClaimed}
                    onClick={() => {
                      if (canClaim) {
                        onClaimTier(tier);
                      } else {
                        onClose(dontShowToday);
                        onDepositClick();
                      }
                    }}
                    className={`min-w-[78px] h-[28px] rounded-full text-[12px] font-medium cursor-pointer transition-colors ${
                      isClaimed
                        ? 'border border-[#22C55E] text-[#22C55E] bg-[#22C55E]/10 cursor-default'
                        : canClaim
                          ? 'text-white active:opacity-90'
                          : 'border border-[#EAC017] text-[#EAC017] bg-transparent active:bg-[#EAC017]/10'
                    }`}
                    style={canClaim ? { background: BTN_GRADIENT } : undefined}
                  >
                    {isClaimed
                      ? isBn
                        ? 'প্রাপ্ত'
                        : 'Received'
                      : canClaim
                        ? isBn
                          ? 'ক্লেইম'
                          : 'Claim'
                        : isBn
                          ? 'ডিপোজিট'
                          : 'Deposit'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="bg-[#1F1F1F] px-3.5 py-3 flex items-center justify-between gap-2 border-t border-[#2B2B2E] shrink-0">
          <button
            type="button"
            onClick={() => setDontShowToday((v) => !v)}
            className="flex items-center gap-2 text-[12px] text-[#A0A0AA] cursor-pointer"
          >
            <span
              className={`w-[18px] h-[18px] rounded-full border flex items-center justify-center transition-colors shrink-0 ${
                dontShowToday
                  ? 'bg-[#9F67FA] border-[#9F67FA] text-white'
                  : 'border-[#4A4A54] bg-transparent'
              }`}
            >
              {dontShowToday && <Check size={11} strokeWidth={3} />}
            </span>
            <span className="leading-tight">
              {isBn ? '২৪ ঘন্টা আর দেখাবেন না' : 'No more reminders today'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose(dontShowToday);
              onActivityClick();
            }}
            className="h-[32px] px-5 rounded-full text-white text-[13px] font-semibold cursor-pointer active:opacity-90 shrink-0"
            style={{ background: BTN_GRADIENT }}
          >
            {isBn ? 'অ্যাক্টিভিটি' : 'Activity'}
          </button>
        </div>
      </div>

      {/* Floating circular X close button */}
      <button
        type="button"
        aria-label="Close"
        onClick={() => onClose(dontShowToday)}
        className="mt-4 w-[32px] h-[32px] rounded-full border-[1.8px] border-white/90 bg-black/30 text-white flex items-center justify-center cursor-pointer active:scale-95 transition-transform"
      >
        <X size={18} strokeWidth={2.2} />
      </button>
    </div>
  );
};
