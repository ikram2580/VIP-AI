import React, { useState } from 'react';
import { ChevronLeft, Gift, History, Sparkles } from 'lucide-react';
import type { Lang } from './WinGoView';

export interface GiftRecord {
  id: string;
  code: string;
  amount: number;
  createdAt: string;
}

interface GiftsViewProps {
  lang: Lang;
  history: GiftRecord[];
  claimedCodes: string[];
  onRedeem: (code: string, amount: number) => void;
  onBack: () => void;
  onToast: (msg: string) => void;
}

/** Valid redeemable gift codes (case-insensitive, one-time per account) */
const GIFT_CODES: Record<string, number> = {
  NEOX200: 200,
  WELCOME100: 100,
  BONUS50: 50,
  VIP500: 500,
  GIFT20: 20,
  NEOX50: 50,
};

const BTN_GRADIENT =
  'linear-gradient(90deg, #8B5CF6 0%, #E879F9 50%, #60A5FA 100%)';

export const GiftsView: React.FC<GiftsViewProps> = ({
  lang,
  history,
  claimedCodes,
  onRedeem,
  onBack,
  onToast,
}) => {
  const isBn = lang === 'bn';
  const [codeInput, setCodeInput] = useState('');

  const handleReceive = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = codeInput.trim().toUpperCase();
    if (!cleaned) {
      onToast(
        isBn ? 'অনুগ্রহ করে গিফট কোড লিখুন' : 'Please enter gift code'
      );
      return;
    }
    if (claimedCodes.includes(cleaned)) {
      onToast(
        isBn
          ? 'এই গিফট কোডটি ইতিমধ্যেই ব্যবহার করা হয়েছে'
          : 'This gift code has already been used'
      );
      return;
    }
    const reward = GIFT_CODES[cleaned];
    if (!reward) {
      onToast(
        isBn
          ? 'অবৈধ বা মেয়াদোত্তীর্ণ গিফট কোড'
          : 'Invalid or expired gift code'
      );
      return;
    }
    onRedeem(cleaned, reward);
    setCodeInput('');
  };

  return (
    <div className="relative w-full h-full flex flex-col bg-[#0D0B12] text-white select-none">
      {/* Header */}
      <header className="shrink-0 h-[52px] px-3 flex items-center justify-between bg-[#14121C] border-b border-[#262235]">
        <button
          type="button"
          aria-label={isBn ? 'ফিরে যান' : 'Back'}
          onClick={onBack}
          className="w-9 h-9 -ml-1 rounded-full flex items-center justify-center text-white/90 active:bg-white/10 cursor-pointer"
        >
          <ChevronLeft size={22} />
        </button>
        <h1 className="text-[16px] font-semibold tracking-tight">
          {isBn ? 'গিফট রিডিম' : 'Gift Redemption'}
        </h1>
        <span className="w-9" />
      </header>

      <div className="flex-1 overflow-y-auto overscroll-contain px-4 pt-4 pb-8 space-y-4">
        {/* Hero Card */}
        <div
          className="rounded-[18px] p-5 border border-[#4C2F7C] shadow-[0_10px_28px_rgba(124,58,237,0.22)] flex items-center justify-between gap-3"
          style={{
            background:
              'linear-gradient(135deg, #2E1065 0%, #6D28D9 55%, #A21CAF 100%)',
          }}
        >
          <div className="space-y-1">
            <div className="text-[13px] text-white/80 font-medium">
              {isBn ? 'বোনাস ও রিওয়ার্ড' : 'Bonus & Rewards'}
            </div>
            <div className="text-[20px] font-bold text-white leading-snug">
              {isBn ? 'গিফট কোড ব্যবহার করুন' : 'Redeem your gift code'}
            </div>
            <div className="text-[12px] text-white/75">
              {isBn
                ? 'ক্যাশ সরাসরি আপনার ব্যালেন্সে যোগ হবে'
                : 'Cash rewards credit directly to your balance'}
            </div>
          </div>
          <div className="w-[58px] h-[58px] rounded-[16px] bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
            <Gift size={30} className="text-[#FDE047]" />
          </div>
        </div>

        {/* Redemption Form */}
        <form
          onSubmit={handleReceive}
          className="rounded-[16px] bg-[#16141F] border border-[#2A253A] p-4 space-y-3.5"
        >
          <label
            htmlFor="gift-code-input"
            className="block text-[13.5px] font-semibold text-white/90"
          >
            {isBn ? 'গিফট কোড' : 'Gift code'}
          </label>
          <input
            id="gift-code-input"
            type="text"
            autoComplete="off"
            placeholder={
              isBn ? 'গিফট কোড লিখুন' : 'Please enter gift code'
            }
            value={codeInput}
            onChange={(e) => setCodeInput(e.target.value)}
            className="w-full h-[46px] rounded-[12px] bg-[#0F0D16] border border-[#342E48] focus:border-[#A855F7] px-3.5 text-[14.5px] text-white placeholder:text-[#6B657F] outline-none uppercase"
          />
          <button
            type="submit"
            className="w-full h-[44px] rounded-full text-white text-[15px] font-semibold shadow-[0_8px_20px_rgba(168,85,247,0.3)] cursor-pointer active:scale-[0.98] transition-transform"
            style={{ background: BTN_GRADIENT }}
          >
            {isBn ? 'গ্রহণ করুন' : 'Receive'}
          </button>
        </form>

        {/* History */}
        <section className="rounded-[16px] bg-[#16141F] border border-[#2A253A] p-4 space-y-3">
          <div className="flex items-center gap-2 text-[14.5px] font-semibold text-white">
            <History size={17} className="text-[#A78BFA]" />
            <span>{isBn ? 'হিস্ট্রি' : 'History'}</span>
          </div>

          {history.length === 0 ? (
            <div className="py-5 text-center text-[13px] text-[#7D7792]">
              {isBn ? 'কোনো রেকর্ড নেই' : 'No more'}
            </div>
          ) : (
            <div className="divide-y divide-[#252134]">
              {history.map((item) => (
                <div
                  key={item.id}
                  className="py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="leading-snug min-w-0">
                    <div className="text-[13.5px] font-semibold text-[#34D399]">
                      {isBn
                        ? 'সফলভাবে গ্রহণ করা হয়েছে'
                        : 'Successfully received'}
                    </div>
                    <div className="mt-0.5 text-[11.5px] text-[#8E86A8] tabular-nums">
                      {item.code} · {item.createdAt}
                    </div>
                  </div>
                  <div className="text-[14.5px] font-bold text-[#FBBF24] tabular-nums whitespace-nowrap">
                    ৳{item.amount.toFixed(2)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Notes */}
        <section className="rounded-[16px] bg-[#16141F] border border-[#2A253A] p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-[14px] font-semibold text-white">
            <Sparkles size={16} className="text-[#E879F9]" />
            <span>{isBn ? 'রিডিম নির্দেশনা' : 'Redemption Notes'}</span>
          </div>
          <div className="space-y-2 text-[12.5px] leading-relaxed text-[#A19BB5]">
            <div className="flex items-start gap-2">
              <span className="mt-[0.5em] w-1.5 h-1.5 rounded-full bg-[#A855F7] shrink-0" />
              <p>
                {isBn
                  ? 'একটি কোডে একটি উপহার পাওয়া যায়। ক্যাশ সরাসরি ব্যালেন্সে যোগ হবে; কুপন "My Top-Up Coupons"-এ জমা হবে।'
                  : 'One code claims one gift. Cash is credited directly; coupons go to "My Top-Up Coupons".'}
              </p>
            </div>
            <div className="flex items-start gap-2">
              <span className="mt-[0.5em] w-1.5 h-1.5 rounded-full bg-[#A855F7] shrink-0" />
              <p>
                {isBn
                  ? 'কুপনের খরচের সীমা এবং মেয়াদ থাকে, মেয়াদ শেষ হওয়ার আগে সেগুলো ব্যবহার করুন।'
                  : 'Coupons have a spending threshold and validity period, please use them before they expire.'}
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
