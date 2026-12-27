import React from 'react';

export type NavTabId = 'home' | 'activity' | 'promotion' | 'wallet' | 'account';

interface HgniceBottomNavProps {
  active: NavTabId;
  lang: 'en' | 'bn';
  onSelect: (tab: NavTabId) => void;
  positionClass?: string;
}

const BASE = import.meta.env.BASE_URL;
const HOME_NAV_IMG = `${BASE}assets/hgnice-home-nav-v2.png`;
const ACCOUNT_NAV_IMG = `${BASE}assets/hgnice-account-nav-v2.png`;
const WALLET_NAV_IMG = `${BASE}assets/hgnice-wallet-nav-v2.png`;
const PROMO_NAV_IMG = `${BASE}assets/hgnice-promo-nav-v2.png`;

/**
 * 100% real screenshot-extracted HGNICE bottom navigation bar
 * (`hgnice-home-nav-v2.png`, `hgnice-account-nav-v2.png`, `hgnice-wallet-nav-v2.png`,
 * `hgnice-promo-nav-v2.png`) with transparent curved top arch & clickable 5-column hitboxes.
 */
export const HgniceBottomNav: React.FC<HgniceBottomNavProps> = ({
  active,
  lang,
  onSelect,
  positionClass = 'absolute inset-x-0 bottom-0',
}) => {
  const isBn = lang === 'bn';
  const navSrc =
    active === 'account'
      ? ACCOUNT_NAV_IMG
      : active === 'wallet'
      ? WALLET_NAV_IMG
      : active === 'promotion'
      ? PROMO_NAV_IMG
      : HOME_NAV_IMG;

  return (
    <nav
      aria-label={isBn ? 'প্রধান নেভিগেশন' : 'Bottom navigation'}
      className={`${positionClass} w-full aspect-[1080/246] z-30 pointer-events-none select-none`}
    >
      <img
        src={navSrc}
        alt=""
        draggable={false}
        className="block w-full h-full object-fill pointer-events-none select-none"
      />
      {active === 'activity' && (
        <span
          aria-hidden="true"
          className="absolute left-[26.8%] bottom-[7%] w-[6.4%] h-[4px] rounded-full bg-[#FA6160] pointer-events-none"
        />
      )}

      {/* Razor-thin crisp white ring aligned to exact center of bottom nav arch (matching 8cba45a2.jpg) */}
      <div
        aria-hidden="true"
        className="absolute left-1/2 -translate-x-1/2 top-[3.6%] w-[15.2%] aspect-square rounded-full border-[1.5px] border-white shadow-[0_2px_6px_rgba(249,89,89,0.16)] flex items-center justify-center pointer-events-none"
        style={{
          background:
            'linear-gradient(180deg, #FF6D68 0%, #FA6B67 55%, #FF968C 100%)',
        }}
      >
        <svg
          viewBox="0 0 48 48"
          className="w-[62%] h-[62%] text-white"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Top crown trapezoid */}
          <path d="M12.5 11.5H35.5L42.5 20.5H5.5L12.5 11.5Z" fill="white" />
          {/* Bottom pavilion with crisp V cutout matching 8cba45a2.jpg */}
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M6 23.2H42L25.4 39.8C24.6 40.6 23.4 40.6 22.6 39.8L6 23.2ZM18 25.4C17.4 24.4 16 24.3 15.3 25.2C14.8 25.8 14.8 26.7 15.2 27.3L22.2 36.2C23.1 37.3 24.9 37.3 25.8 36.2L32.8 27.3C33.2 26.7 33.2 25.8 32.7 25.2C32 24.3 30.6 24.4 30 25.4L24 33L18 25.4Z"
            fill="white"
          />
        </svg>
      </div>

      {/* Exact 5-tab interactive hitboxes directly over the screenshot icons & labels */}
      <div className="absolute inset-x-0 bottom-0 h-[66%] grid grid-cols-5 pointer-events-auto">
        <button
          type="button"
          aria-label={isBn ? 'হোম' : 'Home'}
          onClick={() => onSelect('home')}
          className="h-full w-full bg-transparent cursor-pointer active:bg-black/5"
        />
        <button
          type="button"
          aria-label={isBn ? 'অ্যাক্টিভিটি' : 'Activity'}
          onClick={() => onSelect('activity')}
          className="h-full w-full bg-transparent cursor-pointer active:bg-black/5"
        />
        <button
          type="button"
          aria-label={isBn ? 'প্রমোশন' : 'Promotion'}
          onClick={() => onSelect('promotion')}
          className="h-full w-full bg-transparent cursor-pointer active:bg-black/5 -mt-[34%] h-[134%]"
        />
        <button
          type="button"
          aria-label={isBn ? 'ওয়ালেট' : 'Wallet'}
          onClick={() => onSelect('wallet')}
          className="h-full w-full bg-transparent cursor-pointer active:bg-black/5"
        />
        <button
          type="button"
          aria-label={isBn ? 'অ্যাকাউন্ট' : 'Account'}
          onClick={() => onSelect('account')}
          className="h-full w-full bg-transparent cursor-pointer active:bg-black/5"
        />
      </div>
    </nav>
  );
};
