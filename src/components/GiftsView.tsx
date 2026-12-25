import React, { useState } from 'react';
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

const BASE = import.meta.env.BASE_URL;
const GIFTS_SCROLL_IMG = `${BASE}assets/exact-gifts-scroll.jpg`;

/** Valid redeemable gift codes (case-insensitive, one-time per account) */
const GIFT_CODES: Record<string, number> = {
  HGNICE200: 200,
  WELCOME100: 100,
  BONUS50: 50,
  VIP500: 500,
  GIFT20: 20,
  HGNICE50: 50,
};

/**
 * 100% real screenshot-based Gifts redemption page (`exact-gifts-scroll.jpg`
 * cropped directly from 71f40e72.jpg) with transparent interactive hitboxes,
 * real one-time gift code redemption logic, live History rows (starting cleanly
 * empty), and clean Redemption Notes text without cut-off words.
 */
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
    <div className="relative w-full h-full bg-[#F7F7FF] overflow-y-auto overflow-x-hidden select-none">
      <form
        onSubmit={handleReceive}
        className="relative w-full aspect-[1080/2132] bg-[#F7F7FF]"
      >
        <img
          src={GIFTS_SCROLL_IMG}
          alt="HGNICE Gifts"
          draggable={false}
          className="block w-full h-full object-fill pointer-events-none select-none"
        />

        {/* Back arrow hitbox matching screenshot top-left `<` */}
        <button
          type="button"
          aria-label={isBn ? 'ফিরে যান' : 'Back'}
          onClick={onBack}
          className="absolute left-[0.8%] top-[0.6%] w-[12%] h-[5.2%] rounded-full bg-transparent cursor-pointer active:bg-white/15"
        />

        {/* Real gift code input directly inside exact screenshot `#F7F7FF` field */}
        <input
          id="gift-code-input"
          type="text"
          autoComplete="off"
          placeholder={
            isBn ? 'গিফট কোড লিখুন' : 'Please enter gift code'
          }
          value={codeInput}
          onChange={(e) => setCodeInput(e.target.value)}
          className="absolute left-[5.93%] top-[27.95%] w-[88.15%] h-[4.5%] rounded-[6px] bg-transparent px-[3.5%] text-[clamp(12px,3.5vw,15px)] text-[#1E2637] placeholder:text-[#B5BCCB] outline-none"
        />

        {/* Exact coral `Receive` button hitbox */}
        <button
          type="submit"
          aria-label={isBn ? 'গ্রহণ করুন' : 'Receive'}
          className="absolute left-[5.93%] top-[35.04%] w-[88.15%] h-[4.17%] rounded-full bg-transparent cursor-pointer active:bg-white/15"
        />

        {/* Live Gift Redemption History directly inside the exact screenshot History card */}
        <div className="absolute left-[5.8%] top-[49.6%] w-[88.4%] h-[13.6%] overflow-y-auto flex flex-col justify-start">
          {history.length > 0 && (
            <div className="divide-y divide-[#F1F2F7]">
              {history.map((item) => (
                <div
                  key={item.id}
                  className="py-[2.2%] flex items-center justify-between gap-2"
                >
                  <div className="leading-snug">
                    <div className="text-[clamp(12.5px,3.55vw,15px)] font-bold text-[#18B660]">
                      {isBn
                        ? 'সফলভাবে গ্রহণ করা হয়েছে'
                        : 'Successfully received'}
                    </div>
                    <div className="mt-[2px] text-[clamp(10.5px,3vw,13px)] text-[#9BA3B4] tabular-nums">
                      {item.createdAt}
                    </div>
                  </div>
                  <div className="text-[clamp(13px,3.7vw,15.5px)] font-semibold text-[#F5A623] tabular-nums whitespace-nowrap">
                    ৳{item.amount.toFixed(2)}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-[3%] text-center text-[clamp(11px,3.1vw,13.5px)] text-[#7A8499]">
            {isBn ? 'আর নেই' : 'No more'}
          </div>
        </div>

        {/* Crisp Redemption Notes directly inside exact screenshot rounded inner box */}
        <div className="absolute left-[7.6%] top-[74.1%] w-[84.8%] h-[17.6%] flex flex-col justify-center gap-[5%] text-[clamp(11px,3.2vw,13.5px)] leading-[1.45] text-[#667085] pointer-events-none">
          <div className="flex items-start gap-[2.4%]">
            <span className="mt-[0.42em] w-[0.55em] h-[0.55em] rotate-45 bg-[#FF7A6D] shrink-0" />
            <p>
              {isBn
                ? 'একটি কোডে একটি উপহার পাওয়া যায়। ক্যাশ সরাসরি ব্যালেন্সে যোগ হবে; কুপন "My Top-Up Coupons"-এ জমা হবে।'
                : 'One code claims one gift. Cash is credited directly; coupons go to "My Top-Up Coupons".'}
            </p>
          </div>
          <div className="flex items-start gap-[2.4%]">
            <span className="mt-[0.42em] w-[0.55em] h-[0.55em] rotate-45 bg-[#FF7A6D] shrink-0" />
            <p>
              {isBn
                ? 'কুপনের খরচের সীমা এবং মেয়াদ থাকে, মেয়াদ শেষ হওয়ার আগে সেগুলো ব্যবহার করুন।'
                : 'Coupons have a spending threshold and validity period, please use them before they expire.'}
            </p>
          </div>
        </div>
      </form>

      {/* Extra bottom spacing for smooth scroll */}
      <div className="w-full h-6 bg-[#F7F7FF]" />
    </div>
  );
};
