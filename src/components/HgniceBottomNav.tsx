import React, { useEffect, useState } from 'react';

export type NavTabId = 'home' | 'activity' | 'promotion' | 'wallet' | 'account';

interface HgniceBottomNavProps {
  active: NavTabId;
  lang: 'en' | 'bn';
  avatarSrc?: string;
  onSelect: (tab: NavTabId) => void;
  positionClass?: string;
}

const BASE = import.meta.env.BASE_URL;
const NAV_HOME_IMG = `${BASE}assets/neox/neox-nav-home.jpg`;
const NAV_ACTIVITY_IMG = `${BASE}assets/neox/neox-nav-activity.jpg`;
const NAV_EARN_IMG = `${BASE}assets/neox/neox-nav-earn.jpg`;
const NAV_ACCOUNT_IMG = `${BASE}assets/neox/neox-nav-account.jpg`;
const DEFAULT_AVATAR = `${BASE}assets/neox/neox-avatar.jpg`;

function isValidCustomAvatar(src?: string): boolean {
  if (!src || typeof src !== 'string') return false;
  if (src.endsWith('neox-avatar.jpg')) return false;
  return src.includes('assets/neox/') || src.startsWith('data:image/');
}

export const HgniceBottomNav: React.FC<HgniceBottomNavProps> = ({
  active,
  lang,
  avatarSrc,
  onSelect,
  positionClass = 'absolute inset-x-0 bottom-0',
}) => {
  const isBn = lang === 'bn';
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [avatarSrc]);

  const navImg =
    active === 'home'
      ? NAV_HOME_IMG
      : active === 'activity'
      ? NAV_ACTIVITY_IMG
      : active === 'wallet'
      ? NAV_EARN_IMG
      : NAV_ACCOUNT_IMG;
  const resolvedAvatar = avatarSrc || DEFAULT_AVATAR;
  const showCustomAvatar = !imgError && isValidCustomAvatar(resolvedAvatar);

  return (
    <nav
      aria-label={isBn ? 'প্রধান নেভিগেশন' : 'Bottom navigation'}
      className={`${positionClass} z-30 w-full aspect-[1080/216] select-none`}
    >
      <img
        src={navImg}
        alt=""
        draggable={false}
        className="block w-full h-full object-fill pointer-events-none select-none"
      />

      {/* Overlay custom user avatar seamlessly inside exact Profile circle */}
      {showCustomAvatar && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute rounded-full overflow-hidden"
          style={{
            left: '83.61%',
            top: '39.35%',
            width: '4.91%',
            height: '25.46%',
          }}
        >
          <img
            src={resolvedAvatar}
            alt=""
            draggable={false}
            onError={() => setImgError(true)}
            className="w-full h-full object-cover select-none"
          />
        </span>
      )}

      {/* 5 exact transparent hitboxes over original screenshot buttons */}
      <button
        type="button"
        aria-label={isBn ? 'হোম' : 'Home'}
        onClick={() => onSelect('home')}
        className="absolute left-[0%] top-[24%] w-[20%] h-[76%] bg-transparent cursor-pointer touch-manipulation"
      />
      <button
        type="button"
        aria-label={isBn ? 'প্রোমো' : 'Promo'}
        onClick={() => onSelect('activity')}
        className="absolute left-[20%] top-[24%] w-[20%] h-[76%] bg-transparent cursor-pointer touch-manipulation"
      />
      <button
        type="button"
        aria-label={isBn ? 'আমন্ত্রণ চাকা' : 'Invitation wheel'}
        onClick={() => onSelect('promotion')}
        className="absolute left-[40%] top-[0%] w-[20%] h-[100%] bg-transparent cursor-pointer touch-manipulation"
      />
      <button
        type="button"
        aria-label={isBn ? 'আয় করুন' : 'Earn'}
        onClick={() => onSelect('wallet')}
        className="absolute left-[60%] top-[24%] w-[20%] h-[76%] bg-transparent cursor-pointer touch-manipulation"
      />
      <button
        type="button"
        aria-label={isBn ? 'প্রোফাইল' : 'Profile'}
        onClick={() => onSelect('account')}
        className="absolute left-[80%] top-[24%] w-[20%] h-[76%] bg-transparent cursor-pointer touch-manipulation"
      />
    </nav>
  );
};
