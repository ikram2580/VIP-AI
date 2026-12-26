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
