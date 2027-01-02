import React, { useEffect, useState } from 'react';
import { Check, RotateCw } from 'lucide-react';
import type { Lang } from './WinGoView';
import { CloudflareTurnstileOverlay } from './NeoXWidgets';

const BASE = import.meta.env.BASE_URL;
const LOGIN_SCREEN_IMG = `${BASE}assets/neox/neox-screen-login.jpg`;
const HOME_HEADER_IMG = `${BASE}assets/neox/neox-home-header.jpg`;
const HOME_SCROLL_IMG = `${BASE}assets/neox/neox-home-scroll.jpg`;
const DOWNLOAD_PILL_IMG = `${BASE}assets/neox/neox-download-pill.png`;
const ACCOUNT_SCROLL_IMG = `${BASE}assets/neox/neox-account-scroll.jpg`;
const DEFAULT_AVATAR = `${BASE}assets/neox/neox-avatar.jpg`;
const FLAG_BN = `${BASE}assets/neox/neox-flag-bn.png`;
const FLAG_EN = `${BASE}assets/neox/neox-flag-en.png`;

const NEOX_AVATARS = [
  `${BASE}assets/neox/avatars/av-1.png`,
  `${BASE}assets/neox/avatars/av-2.jpg`,
  `${BASE}assets/neox/avatars/av-3.png`,
  `${BASE}assets/neox/avatars/av-4.png`,
  `${BASE}assets/neox/avatars/av-5.png`,
  `${BASE}assets/neox/avatars/av-6.png`,
  `${BASE}assets/neox/avatars/av-7.png`,
  `${BASE}assets/neox/avatars/av-8.png`,
];

export const NEOX_BANNERS: Array<{
  src: string;
  alt: string;
  action: 'deposit' | 'wingo' | 'activity' | 'promotion' | 'vip';
}> = [
  { src: `${BASE}assets/neox/banners/banner-1-welcome.webp`, alt: 'নিওএক্সক্লাবে স্বাগতম', action: 'deposit' },
  { src: `${BASE}assets/neox/banners/banner-2-jackpot.webp`, alt: 'সুপার জ্যাকপট', action: 'wingo' },
  { src: `${BASE}assets/neox/banners/banner-3-tasks.webp`, alt: 'দৈনিক ও সাপ্তাহিক টাস্ক', action: 'activity' },
  { src: `${BASE}assets/neox/banners/banner-4-comeback.webp`, alt: 'পুরনো সদস্যদের ফিরিয়ে আনুন', action: 'promotion' },
  { src: `${BASE}assets/neox/banners/banner-5-nextdep.webp`, alt: 'পরের দিনের ডিপোজিট রিওয়ার্ড', action: 'deposit' },
  { src: `${BASE}assets/neox/banners/banner-6-wheel.webp`, alt: 'লাকি ইনভাইট হুইল', action: 'activity' },
  { src: `${BASE}assets/neox/banners/banner-7-vip.webp`, alt: 'ভিআইপি ক্লাব রিওয়ার্ড', action: 'vip' },
  { src: `${BASE}assets/neox/banners/banner-8-7day.webp`, alt: '৭ দিনের রিওয়ার্ড পাস', action: 'activity' },
];
export const NEOX_BANNER_COUNT = NEOX_BANNERS.length;

const COUNTRY_CODES = ['+880', '+91', '+92', '+977', '+62', '+63', '+66'];

/* ------------------------------------------------------------------ */
/*  EXACT NeoXclub LOGIN SCREEN (pixel-accurate screenshot)           */
/* ------------------------------------------------------------------ */

interface NeoXLoginViewProps {
  lang: Lang;
  countryCode: string;
  phone: string;
  password: string;
  remember: boolean;
  showPassword: boolean;
  onCountryCodeChange: (v: string) => void;
  onPhoneChange: (v: string) => void;
  onPasswordChange: (v: string) => void;
  onRememberToggle: () => void;
  onShowPasswordToggle: () => void;
  onOpenLanguage: () => void;
  onSubmit: (e: React.FormEvent) => void;
  onForgotPassword: () => void;
  onGoRegister: () => void;
  onSupport: () => void;
}

export const NeoXLoginView: React.FC<NeoXLoginViewProps> = ({
  lang,
  countryCode,
  phone,
  password,
  remember,
  showPassword,
  onCountryCodeChange,
  onPhoneChange,
  onPasswordChange,
  onRememberToggle,
  onShowPasswordToggle,
  onOpenLanguage,
  onSubmit,
  onForgotPassword,
  onGoRegister,
  onSupport,
}) => {
  const isBn = lang === 'bn';
  const [cfStatus, setCfStatus] = useState<'verifying' | 'verified'>('verifying');
  const [cfHint, setCfHint] = useState('');

  const handleLoginFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (cfStatus !== 'verified') {
      setCfHint(
        isBn
          ? 'নিরাপত্তা যাচাই সম্পন্ন হচ্ছে, একটু অপেক্ষা করুন'
          : 'Please wait for security verification to finish'
      );
      return;
    }
    setCfHint('');
    onSubmit(e);
  };

  return (
    <div className="relative w-full h-full overflow-y-auto overflow-x-hidden bg-[#131313] select-none">
      <form
        onSubmit={handleLoginFormSubmit}
        className="relative w-full aspect-[1080/2134] bg-[#131313]"
      >
        <img
          src={LOGIN_SCREEN_IMG}
          alt="NeoXclub Login"
          draggable={false}
          className="block w-full h-full object-fill pointer-events-none select-none"
        />

        {/* Back `<` hitbox */}
        <button
          type="button"
          aria-label={isBn ? 'নিবন্ধনে যান' : 'Go to register'}
          onClick={onGoRegister}
          className="absolute left-[1.5%] top-[1.8%] w-[12%] h-[5.5%] rounded-full bg-transparent cursor-pointer"
        />

        {/* Support Headset hitbox */}
        <button
          type="button"
          aria-label={isBn ? 'সাপোর্ট' : 'Support'}
          onClick={onSupport}
          className="absolute left-[72.5%] top-[1.8%] w-[10%] h-[5.5%] rounded-full bg-transparent cursor-pointer"
        />

        {/* Language pill hitbox -> opens exact full dark Language page */}
        <button
          type="button"
          aria-label="Language"
          onClick={onOpenLanguage}
          className="absolute flex items-center justify-end gap-[clamp(5px,1.5vw,8px)] pr-[1.5%] rounded-full cursor-pointer active:opacity-80"
          style={{
            left: '83.2%',
            top: '2.1%',
            width: '13.5%',
            height: '4.6%',
            backgroundColor: isBn ? 'transparent' : '#10081A',
          }}
        >
          {!isBn && (
            <>
              <img
                src={FLAG_EN}
                alt=""
                draggable={false}
                className="w-[clamp(20px,5.6vw,25px)] h-[clamp(20px,5.6vw,25px)] rounded-full object-cover shrink-0 pointer-events-none select-none"
              />
              <span className="text-white text-[clamp(12px,3.6vw,15px)] font-medium leading-none tracking-[0.02em]">
                EN
              </span>
            </>
          )}
        </button>

        {/* Phone input (exact inner rect x=135..1018, y=682..780) */}
        <div
          className="absolute flex items-center gap-2 px-2"
          style={{
            left: '13.4%',
            top: '32.0%',
            width: '80.0%',
            height: '4.5%',
          }}
        >
          <select
            aria-label="Country code"
            value={countryCode}
            onChange={(e) => onCountryCodeChange(e.target.value)}
            className="bg-transparent text-white text-[clamp(13px,3.8vw,16px)] font-normal outline-none cursor-pointer pr-0.5"
          >
            {COUNTRY_CODES.map((code) => (
              <option key={code} value={code} className="bg-[#1F1F1F] text-white">
                {code}
              </option>
            ))}
          </select>
          <input
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            aria-label="Phone number"
            placeholder={
              isBn ? 'আপনার ফোন নম্বর লিখুন' : 'Please enter phone number'
            }
            value={phone}
            onChange={(e) => onPhoneChange(e.target.value)}
            className="flex-1 min-w-0 h-full bg-transparent text-white placeholder:text-[#7B7B7B] text-[clamp(13px,3.8vw,16px)] outline-none tabular-nums"
          />
        </div>

        {/* Password input (exact inner rect x=135..935, y=844..942) */}
        <input
          type={showPassword ? 'text' : 'password'}
          autoComplete="current-password"
          aria-label="Password"
          placeholder={isBn ? 'পাসওয়ার্ড লিখুন' : 'Please enter password'}
          value={password}
          onChange={(e) => onPasswordChange(e.target.value)}
          className="absolute px-2 bg-transparent text-white placeholder:text-[#7B7B7B] text-[clamp(13px,3.8vw,16px)] outline-none"
          style={{
            left: '13.4%',
            top: '39.6%',
            width: '72.0%',
            height: '4.5%',
          }}
        />
        <button
          type="button"
          aria-label={showPassword ? 'Hide password' : 'Show password'}
          onClick={onShowPasswordToggle}
          className="absolute bg-transparent cursor-pointer"
          style={{
            left: '86.5%',
            top: '39.0%',
            width: '9.5%',
            height: '5.8%',
          }}
        />

        {/* Animated Cloudflare Turnstile widget (Verifying... -> green Success!) */}
        <CloudflareTurnstileOverlay
          status={cfStatus}
          onStatusChange={(next) => {
            setCfStatus(next);
            if (next === 'verified' && cfHint) setCfHint('');
          }}
          topPercent="46.4%"
          heightPercent="8.4%"
        />

        {/* Inline hint only if tapped while Cloudflare is still spinning */}
        {cfHint && (
          <div
            role="alert"
            className="absolute inset-x-[6%] text-center text-[clamp(11.5px,3.2vw,13.5px)] font-medium text-[#FDA4AF] pointer-events-none"
            style={{ top: '64.6%' }}
          >
            {cfHint}
          </div>
        )}

        {/* Remember password checkbox (exact square x=43..94, y=1184..1235) */}
        <button
          type="button"
          role="checkbox"
          aria-checked={remember}
          aria-label={isBn ? 'পাসওয়ার্ড মনে রাখুন' : 'Remember password'}
          onClick={onRememberToggle}
          className="absolute bg-transparent cursor-pointer"
          style={{
            left: '3.6%',
            top: '55.2%',
            width: '40%',
            height: '3.2%',
          }}
        >
          {remember && (
            <span
              className="absolute flex items-center justify-center rounded-[5px] bg-[#9E78E8] text-white"
              style={{
                left: '1.0%',
                top: '9%',
                width: '12.0%',
                height: '76%',
              }}
            >
              <Check size={13} strokeWidth={3.2} />
            </span>
          )}
        </button>

        {/* Forgot password yellow underlined link hitbox */}
        <button
          type="button"
          aria-label={isBn ? 'পাসওয়ার্ড ভুলে গেছেন' : 'Forgot password'}
          onClick={onForgotPassword}
          className="absolute bg-transparent cursor-pointer"
          style={{
            left: '65.5%',
            top: '58.5%',
            width: '31.5%',
            height: '3.4%',
          }}
        />

        {/* Login gradient button hitbox (y=1468..1595) */}
        <button
          type="submit"
          aria-label={isBn ? 'লগইন' : 'Login'}
          className="absolute rounded-full bg-transparent cursor-pointer active:bg-white/10"
          style={{
            left: '10.2%',
            top: '68.8%',
            width: '79.6%',
            height: '6.0%',
          }}
        />

        {/* Register outlined button hitbox (y=1641..1766) */}
        <button
          type="button"
          aria-label={isBn ? 'এখনই নিবন্ধন করুন' : 'Register now'}
          onClick={onGoRegister}
          className="absolute rounded-full bg-transparent cursor-pointer active:bg-white/5"
          style={{
            left: '10.2%',
            top: '76.9%',
            width: '79.6%',
            height: '6.0%',
          }}
        />
      </form>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  EXACT NeoXclub HOME SCREEN (full stitched original screenshots)   */
/* ------------------------------------------------------------------ */

interface NeoXHomeViewProps {
  lang: Lang;
  nickname: string;
  avatarSrc: string;
  vipLevel: number;
  balance: number;
  unreadNotifications: number;
  appDownloaded: boolean;
  bannerIndex: number;
  scrollRef: React.RefObject<HTMLDivElement | null>;
  onBannerIndexChange: (idx: number) => void;
  onSelectLang: (next: Lang) => void;
  onOpenNotifications: () => void;
  onOpenDeposit: () => void;
  onOpenWithdraw: () => void;
  onOpenWinGo: () => void;
  onOpenAviator?: () => void;
  onOpenAnnouncement: () => void;
  onOpenActivity: () => void;
  onOpenPromotion?: () => void;
  onOpenDownload: () => void;
  onOpenProfile: () => void;
  onOpenVip: () => void;
}

export const NeoXHomeView: React.FC<NeoXHomeViewProps> = ({
  lang,
  nickname,
  avatarSrc,
  balance,
  unreadNotifications,
  bannerIndex,
  scrollRef,
  onBannerIndexChange,
  onSelectLang,
  onOpenNotifications,
  onOpenDeposit,
  onOpenWithdraw,
  onOpenWinGo,
  onOpenAviator,
  onOpenAnnouncement,
  onOpenActivity,
  onOpenPromotion,
  onOpenDownload,
  onOpenProfile,
  onOpenVip,
}) => {
  const isBn = lang === 'bn';
  const [langOpen, setLangOpen] = useState(false);
  const [pillDismissed, setPillDismissed] = useState(false);
  const swipeStartX = React.useRef<number | null>(null);
  const resolvedAvatar = avatarSrc || DEFAULT_AVATAR;
  const showCustomAvatar =
    Boolean(resolvedAvatar) && !resolvedAvatar.endsWith('neox-avatar.jpg');

  const handleReferralClick = onOpenPromotion || onOpenActivity;
  const activeSlide = ((bannerIndex % NEOX_BANNER_COUNT) + NEOX_BANNER_COUNT) % NEOX_BANNER_COUNT;

  const handleBannerTap = (action: (typeof NEOX_BANNERS)[number]['action']) => {
    if (action === 'deposit') onOpenDeposit();
    else if (action === 'wingo') onOpenWinGo();
    else if (action === 'vip') onOpenVip();
    else if (action === 'promotion') handleReferralClick();
    else onOpenActivity();
  };

  return (
    <div
      onClick={() => langOpen && setLangOpen(false)}
      className="relative w-full h-full flex flex-col bg-[#131313] select-none"
    >
      {/* Fixed Exact Home Header (1080 × 176) */}
      <header className="relative w-full aspect-[1080/176] shrink-0 bg-[#1B1B1B] z-20">
        <img
          src={HOME_HEADER_IMG}
          alt="NeoXclub"
          draggable={false}
          className="block w-full h-full object-fill pointer-events-none select-none"
        />

        {/* Dynamic Country Flag + Language Pill (exact match to 78d385de.jpg & home header) */}
        <div
          className="absolute left-[66.4%] top-[20.5%] w-[20.6%] h-[57%]"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            aria-label="Language"
            onClick={() => setLangOpen((v) => !v)}
            className="w-full h-full rounded-full bg-[#2C2C2E] px-[10%] flex items-center justify-between gap-1 text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)] cursor-pointer active:brightness-110"
          >
            <img
              src={isBn ? FLAG_BN : FLAG_EN}
              alt={isBn ? 'BN' : 'EN'}
              draggable={false}
              className="h-[62%] aspect-square rounded-full object-cover shrink-0 select-none pointer-events-none"
            />
            <span className="text-[clamp(11px,3.2vw,13.5px)] font-semibold leading-none tracking-[0.01em] text-white">
              {isBn ? 'Bn' : 'En'}
            </span>
            <svg
              viewBox="0 0 12 8"
              fill="none"
              className="w-[clamp(8px,2.4vw,10px)] h-auto shrink-0 text-white/90"
            >
              <path
                d="M1.5 1.5L6 6L10.5 1.5"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
          {langOpen && (
            <div className="absolute right-0 top-[106%] w-[124px] rounded-xl bg-[#1F1F1F] border border-[#3B3646] shadow-2xl overflow-hidden text-[13px] z-40">
              <button
                type="button"
                onClick={() => {
                  setLangOpen(false);
                  onSelectLang('bn');
                }}
                className={`w-full px-3 py-2.5 flex items-center gap-2 text-left cursor-pointer ${
                  isBn
                    ? 'bg-[#8B5CF6]/25 text-[#E879F9] font-semibold'
                    : 'text-white/90 hover:bg-white/5'
                }`}
              >
                <img src={FLAG_BN} alt="" className="w-4.5 h-4.5 w-[18px] h-[18px] rounded-full object-cover shrink-0" />
                <span>বাংলা</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setLangOpen(false);
                  onSelectLang('en');
                }}
                className={`w-full px-3 py-2.5 flex items-center gap-2 text-left cursor-pointer ${
                  !isBn
                    ? 'bg-[#8B5CF6]/25 text-[#E879F9] font-semibold'
                    : 'text-white/90 hover:bg-white/5'
                }`}
              >
                <img src={FLAG_EN} alt="" className="w-[18px] h-[18px] rounded-full object-cover shrink-0" />
                <span>English</span>
              </button>
            </div>
          )}
        </div>

        {/* Bell Notification Hitbox */}
        <button
          type="button"
          aria-label={isBn ? 'বিজ্ঞপ্তি' : 'Notifications'}
          onClick={onOpenNotifications}
          className="absolute left-[88.5%] top-[18%] w-[10%] h-[62%] rounded-full bg-transparent cursor-pointer"
        >
          {unreadNotifications > 0 && (
            <span className="absolute top-[14%] right-[14%] w-2 h-2 rounded-full bg-[#EC4899]" />
          )}
        </button>
      </header>

      {/* Scrollable Full Exact Home Feed (1080 × 5443) */}
      <div
        ref={scrollRef}
        className="flex-1 w-full overflow-y-auto overflow-x-hidden bg-[#131313]"
      >
        <div className="relative w-full aspect-[1080/5443] bg-[#131313]">
          <img
            src={HOME_SCROLL_IMG}
            alt="NeoXclub Home"
            draggable={false}
            className="block w-full h-full object-fill pointer-events-none select-none"
          />

          {/* Custom user avatar overlay inside exact circular frame */}
          {showCustomAvatar && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute rounded-full overflow-hidden"
              style={{
                left: '4.07%',
                top: '1.16%',
                width: '9.81%',
                height: '1.95%',
              }}
            >
              <img
                src={resolvedAvatar}
                alt=""
                draggable={false}
                className="w-full h-full object-cover select-none"
              />
            </span>
          )}

          {/* Live nickname placed seamlessly on cleaned #131313 slot */}
          <div
            className="absolute flex items-center text-white font-semibold text-[clamp(12px,3.5vw,15px)] leading-none truncate pointer-events-none"
            style={{
              left: '16.67%',
              top: '1.30%',
              width: '27.8%',
              height: '0.85%',
            }}
          >
            {nickname}
          </div>

          {/* Live balance pill matching reference screenshot (gold coin + flexible text, never overflows) */}
          <div
            className="absolute flex items-center bg-[#26262A] rounded-full pointer-events-none px-[2%] gap-[4.5px] shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
            style={{
              left: '16.5%',
              top: '2.26%',
              minWidth: '25.5%',
              maxWidth: '33%',
              height: '1.08%',
            }}
          >
            <span
              aria-hidden="true"
              className="w-[clamp(14px,3.8vw,17px)] h-[clamp(14px,3.8vw,17px)] rounded-full shrink-0 flex items-center justify-center"
              style={{
                background: 'radial-gradient(circle at 35% 30%, #FFE066 0%, #F5B422 55%, #C9820B 100%)',
                boxShadow: 'inset 0 -1px 2px rgba(120,65,0,0.45)',
              }}
            >
              <span className="w-[54%] h-[54%] rounded-full border border-[#FFE899]/80" />
            </span>
            <span
              className="text-[#F2B830] font-bold leading-none tabular-nums whitespace-nowrap"
              style={{
                fontSize: (() => {
                  const len = balance.toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  }).length;
                  if (len >= 13) return 'clamp(8px,2.1vw,10px)';
                  if (len >= 11) return 'clamp(8.8px,2.35vw,11px)';
                  if (len >= 9) return 'clamp(9.6px,2.6vw,12px)';
                  return 'clamp(10.5px,2.95vw,13px)';
                })(),
              }}
            >
              {balance.toLocaleString('en-US', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </span>
          </div>

          {/* Avatar / Name / Coin pill opens Profile */}
          <button
            type="button"
            aria-label={isBn ? 'প্রোফাইল' : 'Profile'}
            onClick={onOpenProfile}
            className="absolute left-[2.5%] top-[0.9%] w-[43.3%] h-[2.65%] bg-transparent cursor-pointer"
          />

          {/* Deposit button hitbox */}
          <button
            type="button"
            aria-label={isBn ? 'ডিপোজিট' : 'Deposit'}
            onClick={onOpenDeposit}
            className="absolute left-[50.8%] top-[1.58%] w-[20.6%] h-[1.44%] rounded-lg bg-transparent cursor-pointer active:bg-white/10"
          />

          {/* Withdraw button hitbox */}
          <button
            type="button"
            aria-label={isBn ? 'উত্তোলন' : 'Withdraw'}
            onClick={onOpenWithdraw}
            className="absolute left-[73.4%] top-[1.58%] w-[20.4%] h-[1.44%] rounded-lg bg-transparent cursor-pointer active:bg-white/10"
          />

          {/* Live 8-Banner Swipeable Carousel + 8 Dots Indicator (exact home banner slot) */}
          <div
            className="absolute bg-[#131313] flex flex-col justify-start"
            style={{
              left: '2.5%',
              top: '4.52%',
              width: '95%',
              height: '10.9%',
            }}
          >
            <div
              className="relative w-full overflow-hidden rounded-[14px] touch-pan-y"
              style={{ height: '81.5%' }}
              onTouchStart={(e) => {
                swipeStartX.current = e.touches[0]?.clientX ?? null;
              }}
              onTouchEnd={(e) => {
                const startX = swipeStartX.current;
                swipeStartX.current = null;
                if (startX === null) return;
                const endX = e.changedTouches[0]?.clientX ?? startX;
                const dx = endX - startX;
                if (Math.abs(dx) > 36) {
                  if (dx < 0) onBannerIndexChange((activeSlide + 1) % NEOX_BANNER_COUNT);
                  else onBannerIndexChange((activeSlide - 1 + NEOX_BANNER_COUNT) % NEOX_BANNER_COUNT);
                }
              }}
            >
              <div
                className="flex w-full h-full transition-transform duration-500 ease-out"
                style={{ transform: `translateX(-${activeSlide * 100}%)` }}
              >
                {NEOX_BANNERS.map((banner, idx) => (
                  <button
                    key={banner.src}
                    type="button"
                    aria-label={banner.alt}
                    onClick={() => handleBannerTap(banner.action)}
                    className="w-full h-full shrink-0 bg-[#1A1228] cursor-pointer active:opacity-95 overflow-hidden"
                  >
                    <img
                      src={banner.src}
                      alt={banner.alt}
                      draggable={false}
                      decoding={idx < 2 ? 'sync' : 'async'}
                      className="w-full h-full object-cover select-none pointer-events-none"
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* Exact 8-dot indicator row matching neox-home-scroll.jpg */}
            <div className="flex-1 flex items-center justify-center gap-[8px]">
              {NEOX_BANNERS.map((b, idx) => {
                const isActive = idx === activeSlide;
                return (
                  <button
                    key={b.src}
                    type="button"
                    aria-label={`Banner ${idx + 1}`}
                    onClick={() => onBannerIndexChange(idx)}
                    className={`h-[6px] rounded-full transition-all duration-300 cursor-pointer ${
                      isActive
                        ? 'w-[22px] bg-gradient-to-r from-[#C840FF] to-[#5E72FF]'
                        : 'w-[6px] bg-[#3E3E44]'
                    }`}
                  />
                );
              })}
            </div>
          </div>

          {/* Announcement Detail button (opens ONLY on explicit tap) */}
          <button
            type="button"
            aria-label={isBn ? 'বিস্তারিত' : 'Detail'}
            onClick={onOpenAnnouncement}
            className="absolute left-[77.5%] top-[16.05%] w-[16.8%] h-[1.4%] rounded-full bg-transparent cursor-pointer active:bg-white/10"
          />

          {/* জনপ্রিয় গেমস -> আরও */}
          <button
            type="button"
            aria-label={isBn ? 'আরও গেমস' : 'More games'}
            onClick={onOpenWinGo}
            className="absolute left-[80%] top-[19.4%] w-[17%] h-[1.6%] bg-transparent cursor-pointer"
          />

          {/* 01 WINGO & 02 Aviator hitboxes -> WinGo */}
          <button
            type="button"
            aria-label="WinGo 30s"
            onClick={onOpenWinGo}
            className="absolute left-[3.7%] top-[21.8%] w-[44.2%] h-[6.9%] rounded-2xl bg-transparent cursor-pointer active:bg-white/10"
          />
          <button
            type="button"
            aria-label="Aviator"
            onClick={onOpenAviator ?? onOpenWinGo}
            className="absolute left-[49.4%] top-[21.8%] w-[44.6%] h-[6.9%] rounded-2xl bg-transparent cursor-pointer active:bg-white/10"
          />

          {/* গেমের বিভাগ (Crash, Featured, Slots, Fish) -> WinGo */}
          <button
            type="button"
            aria-label="Crash"
            onClick={onOpenWinGo}
            className="absolute left-[3.8%] top-[30.9%] w-[45.7%] h-[4.25%] rounded-2xl bg-transparent cursor-pointer active:bg-white/10"
          />
          <button
            type="button"
            aria-label="Featured"
            onClick={onOpenWinGo}
            className="absolute left-[50.9%] top-[30.9%] w-[44.6%] h-[4.25%] rounded-2xl bg-transparent cursor-pointer active:bg-white/10"
          />
          <button
            type="button"
            aria-label="Slots"
            onClick={onOpenWinGo}
            className="absolute left-[3.8%] top-[35.65%] w-[45.7%] h-[4.28%] rounded-2xl bg-transparent cursor-pointer active:bg-white/10"
          />
          <button
            type="button"
            aria-label="Fish"
            onClick={onOpenWinGo}
            className="absolute left-[50.9%] top-[35.65%] w-[44.6%] h-[4.28%] rounded-2xl bg-transparent cursor-pointer active:bg-white/10"
          />

          {/* জনপ্রিয় পছন্দ -> আরও */}
          <button
            type="button"
            aria-label={isBn ? 'আরও জনপ্রিয় গেমস' : 'More popular picks'}
            onClick={onOpenWinGo}
            className="absolute left-[80%] top-[41.2%] w-[17%] h-[1.6%] bg-transparent cursor-pointer"
          />

          {/* জনপ্রিয় পছন্দ — 6 game cards (Row 1 + Row 2) */}
          <button
            type="button"
            aria-label="WINGO 30S"
            onClick={onOpenWinGo}
            className="absolute left-[4.0%] top-[43.9%] w-[28.9%] h-[7.75%] rounded-2xl bg-transparent cursor-pointer active:bg-white/10"
          />
          <button
            type="button"
            aria-label="AVIATOR"
            onClick={onOpenAviator ?? onOpenWinGo}
            className="absolute left-[35.5%] top-[43.9%] w-[29.1%] h-[7.75%] rounded-2xl bg-transparent cursor-pointer active:bg-white/10"
          />
          <button
            type="button"
            aria-label="CHICKEN ROAD 2"
            onClick={onOpenWinGo}
            className="absolute left-[67.1%] top-[43.9%] w-[28.9%] h-[7.75%] rounded-2xl bg-transparent cursor-pointer active:bg-white/10"
          />
          <button
            type="button"
            aria-label="AVIATOR"
            onClick={onOpenWinGo}
            className="absolute left-[4.0%] top-[52.15%] w-[28.9%] h-[7.78%] rounded-2xl bg-transparent cursor-pointer active:bg-white/10"
          />
          <button
            type="button"
            aria-label="ROULETTE"
            onClick={onOpenWinGo}
            className="absolute left-[35.5%] top-[52.15%] w-[29.1%] h-[7.78%] rounded-2xl bg-transparent cursor-pointer active:bg-white/10"
          />
          <button
            type="button"
            aria-label="LUCKY FISHING"
            onClick={onOpenWinGo}
            className="absolute left-[67.1%] top-[52.15%] w-[28.9%] h-[7.78%] rounded-2xl bg-transparent cursor-pointer active:bg-white/10"
          />

          {/* দৈনিক রেফারেল পুরস্কার bottom banner -> Promotion */}
          <button
            type="button"
            aria-label={isBn ? 'দৈনিক রেফারেল পুরস্কার' : 'Daily Referral Rewards'}
            onClick={handleReferralClick}
            className="absolute left-[3.8%] top-[94.1%] w-[45.0%] h-[5.15%] rounded-2xl bg-transparent cursor-pointer active:bg-white/10"
          />
        </div>

        {/* Bottom spacer so referral banner sits cleanly above floating pill & wheel dock */}
        <div
          aria-hidden="true"
          className={`w-full bg-[#131313] ${
            pillDismissed ? 'aspect-[1080/216]' : 'aspect-[1080/340]'
          }`}
        />
      </div>

      {/* Floating Exact APP Download Pill anchored cleanly right above HgniceBottomNav */}
      {!pillDismissed && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex flex-col items-center">
          <div className="pointer-events-auto relative w-[68.15%] aspect-[736/118] mb-0.5 drop-shadow-[0_6px_18px_rgba(0,0,0,0.45)]">
            <img
              src={DOWNLOAD_PILL_IMG}
              alt={isBn ? 'APP ডাউনলোড করুন' : 'Download APP'}
              draggable={false}
              className="block w-full h-full object-fill pointer-events-none select-none"
            />
            <button
              type="button"
              aria-label={isBn ? 'APP ডাউনলোড করুন' : 'Download APP'}
              onClick={onOpenDownload}
              className="absolute left-0 top-0 w-[85%] h-full rounded-l-full bg-transparent cursor-pointer active:bg-white/10"
            />
            <button
              type="button"
              aria-label={isBn ? 'বন্ধ করুন' : 'Dismiss'}
              onClick={() => setPillDismissed(true)}
              className="absolute right-0 top-0 w-[15%] h-full rounded-r-full bg-transparent cursor-pointer active:bg-white/10"
            />
          </div>
          {/* Exact height spacer matching curved HgniceBottomNav */}
          <div aria-hidden="true" className="w-full aspect-[1080/216]" />
        </div>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  EXACT NeoXclub ACCOUNT / PROFILE SCREEN (stitched screenshots)    */
/* ------------------------------------------------------------------ */

interface NeoXAccountViewProps {
  lang: Lang;
  nickname: string;
  uid: string;
  avatarSrc: string;
  vipLevel: number;
  balance: number;
  refreshing: boolean;
  unreadNotifications: number;
  onCopyUid: () => void;
  onRefreshBalance: () => void;
  onOpenDeposit: () => void;
  onOpenWithdraw: () => void;
  onOpenVip: () => void;
  onOpenNotifications: () => void;
  onOpenGifts: () => void;
  onOpenTransactions: () => void;
  onOpenGameHistory: () => void;
  onOpenGameStats: () => void;
  onOpenSettings: () => void;
  onOpenSupport: () => void;
  onOpenLanguage: () => void;
  onSaveNickname?: (nextName: string) => void;
  onSaveAvatar?: (nextAvatar: string) => void;
  onLogout: () => void;
}

export const NeoXAccountView: React.FC<NeoXAccountViewProps> = ({
  lang,
  nickname,
  uid,
  avatarSrc,
  vipLevel: _vipLevel,
  balance,
  refreshing,
  onCopyUid,
  onRefreshBalance,
  onOpenDeposit,
  onOpenWithdraw,
  onOpenVip,
  onOpenNotifications,
  onOpenGifts,
  onOpenTransactions,
  onOpenGameHistory,
  onOpenGameStats,
  onOpenSettings,
  onOpenSupport,
  onOpenLanguage,
  onSaveNickname,
  onSaveAvatar,
  onLogout,
}) => {
  const isBn = lang === 'bn';
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [selectedAvatar, setSelectedAvatar] = useState<string>(avatarSrc || DEFAULT_AVATAR);
  const [nickModalOpen, setNickModalOpen] = useState(false);
  const [draftNickname, setDraftNickname] = useState<string>(nickname);
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    setAvatarFailed(false);
  }, [avatarSrc]);

  const resolvedAvatar =
    avatarSrc && (avatarSrc.includes('assets/neox/') || avatarSrc.startsWith('data:image/'))
      ? avatarSrc
      : DEFAULT_AVATAR;
  const showCustomAvatar =
    !avatarFailed &&
    Boolean(resolvedAvatar) &&
    !resolvedAvatar.endsWith('neox-avatar.jpg') &&
    !resolvedAvatar.endsWith('av-2.jpg');

  const openAvatarModal = () => {
    setSelectedAvatar(resolvedAvatar);
    setAvatarModalOpen(true);
  };

  const openNickModal = () => {
    setDraftNickname(nickname);
    setNickModalOpen(true);
  };

  return (
    <div className="relative w-full h-full overflow-y-auto overflow-x-hidden bg-[#131313] select-none">
      <div className="relative w-full aspect-[1080/2239] bg-[#131313]">
        <img
          src={ACCOUNT_SCROLL_IMG}
          alt="NeoXclub Profile"
          draggable={false}
          className="block w-full h-full object-fill pointer-events-none select-none"
        />

        {/* Avatar circle -> opens exact NeoXclub 8-portrait Avatar Picker (32dd36f0.jpg) */}
        <button
          type="button"
          aria-label="Change avatar"
          onClick={openAvatarModal}
          className="absolute rounded-full overflow-hidden bg-transparent cursor-pointer"
          style={{
            left: '4.72%',
            top: '4.82%',
            width: '16.85%',
            height: '8.40%',
          }}
        >
          {showCustomAvatar && (
            <img
              src={resolvedAvatar}
              alt=""
              draggable={false}
              onError={() => setAvatarFailed(true)}
              className="w-full h-full object-cover select-none pointer-events-none"
            />
          )}
        </button>

        {/* Seamless live UID + Copy & Nickname + Pencil on cleaned purple header */}
        <div
          className="absolute flex flex-col justify-center gap-[clamp(4px,1.2vw,7px)]"
          style={{
            left: '23.4%',
            top: '5.5%',
            width: '44%',
            height: '6.2%',
          }}
        >
          <button
            type="button"
            onClick={onCopyUid}
            className="w-fit flex items-center gap-1.5 text-white text-[clamp(13px,3.8vw,16px)] font-medium leading-none cursor-pointer active:opacity-80"
          >
            <span>UID:</span>
            <span className="tabular-nums">{uid}</span>
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              className="w-[16px] h-[16px] shrink-0 fill-white"
            >
              <path d="M16 1H6C4.9 1 4 1.9 4 3v12h2V3h10V1zm3 4H10C8.9 5 8 5.9 8 7v14c0 1.1.9 2 2 2h9c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2z" />
            </svg>
          </button>

          <button
            type="button"
            onClick={openNickModal}
            className="w-fit max-w-full flex items-center gap-1.5 text-white text-[clamp(13px,3.7vw,15.5px)] font-normal leading-none cursor-pointer active:opacity-80"
          >
            <span className="truncate">{nickname}</span>
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              className="w-[14px] h-[14px] shrink-0 fill-white"
            >
              <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zm17.71-10.21a.996.996 0 0 0 0-1.41l-2.34-2.34a.996.996 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" />
            </svg>
          </button>
        </div>

        {/* Right VIP shield hitbox — dynamic badge removed so Profile always stays cleanly at VIP0 */}
        <button
          type="button"
          aria-label="VIP0"
          onClick={onOpenVip}
          className="absolute bg-transparent cursor-pointer active:scale-95 transition-transform"
          style={{
            left: '82.2%',
            top: '4.6%',
            width: '14.5%',
            height: '8.8%',
          }}
        />

        {/* Live Balance + Refresh Icon seamlessly inside cleaned #1F1F1F card */}
        <div
          className="absolute flex items-center gap-2"
          style={{
            left: '7.4%',
            top: '18.7%',
            width: '62%',
            height: '3.7%',
          }}
        >
          <span
            className="text-[#8B65C8] font-bold leading-none tracking-[-0.01em] tabular-nums whitespace-nowrap overflow-hidden text-ellipsis"
            style={{
              fontSize: (() => {
                const len = balance.toLocaleString('en-US', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                }).length;
                if (len >= 13) return 'clamp(12px,3.4vw,17px)';
                if (len >= 11) return 'clamp(13.5px,4vw,20px)';
                return 'clamp(16px,4.8vw,24px)';
              })(),
            }}
          >
            ৳
            {balance.toLocaleString('en-US', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </span>
          <button
            type="button"
            aria-label="Refresh balance"
            onClick={onRefreshBalance}
            className="w-7 h-7 flex items-center justify-center text-white/85 shrink-0 cursor-pointer active:opacity-70"
          >
            <RotateCw
              size={18}
              strokeWidth={2.2}
              className={refreshing ? 'animate-spin' : ''}
            />
          </button>
        </div>

        {/* Balance card Deposit / Withdraw hitboxes */}
        <button
          type="button"
          aria-label={isBn ? 'ডিপোজিট' : 'Deposit'}
          onClick={onOpenDeposit}
          className="absolute bg-transparent cursor-pointer active:bg-white/5 rounded-xl"
          style={{
            left: '59.5%',
            top: '16.5%',
            width: '18.5%',
            height: '8.2%',
          }}
        />
        <button
          type="button"
          aria-label={isBn ? 'উত্তোলন' : 'Withdraw'}
          onClick={onOpenWithdraw}
          className="absolute bg-transparent cursor-pointer active:bg-white/5 rounded-xl"
          style={{
            left: '79.2%',
            top: '16.5%',
            width: '17.2%',
            height: '8.2%',
          }}
        />

        {/* All 10 exact menu row hitboxes inside #1F1F1F grouped card */}
        <button
          type="button"
          aria-label={isBn ? 'বিজ্ঞপ্তি' : 'Notifications'}
          onClick={onOpenNotifications}
          className="absolute left-[4%] top-[27.3%] w-[92%] h-[5.8%] bg-transparent cursor-pointer active:bg-white/[0.04]"
        />
        <button
          type="button"
          aria-label={isBn ? 'কুপনসমূহ' : 'Coupons'}
          onClick={onOpenGifts}
          className="absolute left-[4%] top-[33.1%] w-[92%] h-[5.6%] bg-transparent cursor-pointer active:bg-white/[0.04]"
        />
        <button
          type="button"
          aria-label={isBn ? 'ব্যালেন্স রেকর্ড' : 'Balance record'}
          onClick={onOpenTransactions}
          className="absolute left-[4%] top-[38.7%] w-[92%] h-[5.5%] bg-transparent cursor-pointer active:bg-white/[0.04]"
        />
        <button
          type="button"
          aria-label={isBn ? 'গেম হিস্ট্রি' : 'Game history'}
          onClick={onOpenGameHistory}
          className="absolute left-[4%] top-[44.2%] w-[92%] h-[5.6%] bg-transparent cursor-pointer active:bg-white/[0.04]"
        />
        <button
          type="button"
          aria-label={isBn ? 'গেমের পরিসংখ্যান' : 'Game statistics'}
          onClick={onOpenGameStats}
          className="absolute left-[4%] top-[49.8%] w-[92%] h-[5.6%] bg-transparent cursor-pointer active:bg-white/[0.04]"
        />
        <button
          type="button"
          aria-label={isBn ? 'অ্যাকাউন্ট ও নিরাপত্তা' : 'Account & Security'}
          onClick={onOpenSettings}
          className="absolute left-[4%] top-[55.4%] w-[92%] h-[5.6%] bg-transparent cursor-pointer active:bg-white/[0.04]"
        />
        <button
          type="button"
          aria-label={isBn ? 'লাইভ সহায়তা' : 'Live support'}
          onClick={onOpenSupport}
          className="absolute left-[4%] top-[61.0%] w-[92%] h-[5.6%] bg-transparent cursor-pointer active:bg-white/[0.04]"
        />
        <button
          type="button"
          aria-label={isBn ? 'উপহারসমূহ' : 'Gifts'}
          onClick={onOpenGifts}
          className="absolute left-[4%] top-[66.6%] w-[92%] h-[5.6%] bg-transparent cursor-pointer active:bg-white/[0.04]"
        />

        {/* Language row + swap BN->EN cleanly when English active */}
        {!isBn && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bg-[#1F1F1F] text-[#9A9A9A] text-[clamp(12px,3.4vw,14px)] font-medium flex items-center justify-end pr-1"
            style={{
              left: '81%',
              top: '73.5%',
              width: '7.5%',
              height: '2.8%',
            }}
          >
            EN
          </div>
        )}
        <button
          type="button"
          aria-label={isBn ? 'ভাষা' : 'Language'}
          onClick={onOpenLanguage}
          className="absolute left-[4%] top-[72.2%] w-[92%] h-[5.5%] bg-transparent cursor-pointer active:bg-white/[0.04]"
        />

        <button
          type="button"
          aria-label={isBn ? 'সেটিংস' : 'Settings'}
          onClick={onOpenSettings}
          className="absolute left-[4%] top-[77.7%] w-[92%] h-[6.1%] bg-transparent cursor-pointer active:bg-white/[0.04]"
        />

        {/* Log out button hitbox */}
        <button
          type="button"
          aria-label={isBn ? 'লগ আউট' : 'Log out'}
          onClick={onLogout}
          className="absolute left-[4%] top-[90.3%] w-[92%] h-[4.8%] rounded-full bg-transparent cursor-pointer active:bg-[#8B5CF6]/10"
        />
      </div>

      {/* Bottom spacer so Log out sits cleanly above curved glowing wheel dock */}
      <div aria-hidden="true" className="w-full aspect-[1080/216] bg-[#131313]" />

      {/* Exact Avatar Picker Modal (32dd36f0.jpg) */}
      {avatarModalOpen && (
        <div
          className="fixed md:absolute inset-0 z-[60] bg-black/70 flex flex-col items-center justify-center px-5"
          onClick={() => setAvatarModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[360px] rounded-[18px] bg-[#1E1E21] border border-[#2F2F34] px-5 pt-6 pb-6 text-center shadow-2xl"
          >
            <h3 className="text-[19px] font-semibold text-white">
              {isBn ? 'অ্যাভাটার পরিবর্তন করুন' : 'Change Avatar'}
            </h3>

            <div className="mt-6 grid grid-cols-4 gap-3.5">
              {NEOX_AVATARS.map((av, idx) => {
                const isSelected =
                  selectedAvatar === av ||
                  (idx === 1 && selectedAvatar.endsWith('neox-avatar.jpg'));
                return (
                  <button
                    key={av}
                    type="button"
                    onClick={() => setSelectedAvatar(av)}
                    className="relative aspect-square rounded-full p-[2px] cursor-pointer active:scale-95 transition-transform"
                    style={{
                      background: isSelected ? '#A78BFA' : 'rgba(167,139,250,0.45)',
                    }}
                  >
                    <img
                      src={av}
                      alt={`Avatar ${idx + 1}`}
                      draggable={false}
                      className="w-full h-full rounded-full object-cover select-none pointer-events-none"
                    />
                    {isSelected && (
                      <span className="absolute right-0 bottom-0 w-6 h-6 rounded-full bg-[#18B661] border-2 border-[#1E1E21] flex items-center justify-center text-white shadow">
                        <Check size={13} strokeWidth={3.2} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                if (onSaveAvatar) onSaveAvatar(selectedAvatar);
                else onOpenSettings();
                setAvatarModalOpen(false);
              }}
              className="mt-7 w-[58%] h-[44px] rounded-full text-white text-[15.5px] font-medium cursor-pointer active:scale-[0.98] shadow-[0_6px_18px_rgba(147,76,245,0.38)]"
              style={{
                background:
                  'linear-gradient(90deg, #E85DF2 0%, #B455FA 50%, #5F68F8 100%)',
              }}
            >
              {isBn ? 'সংরক্ষণ করুন' : 'Save'}
            </button>
          </div>

          <button
            type="button"
            aria-label="Close"
            onClick={() => setAvatarModalOpen(false)}
            className="mt-5 w-10 h-10 rounded-full border-2 border-white/90 text-white flex items-center justify-center cursor-pointer active:scale-95"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="w-5 h-5">
              <path d="M6 6L18 18M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      )}

      {/* Exact Nickname Edit Modal (e71e438f.jpg) */}
      {nickModalOpen && (
        <div
          className="fixed md:absolute inset-0 z-[60] bg-black/70 flex flex-col items-center justify-center px-5"
          onClick={() => setNickModalOpen(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              const clean = draftNickname.trim();
              if (!clean) return;
              if (onSaveNickname) onSaveNickname(clean);
              else onOpenSettings();
              setNickModalOpen(false);
            }}
            className="w-full max-w-[360px] rounded-[18px] bg-[#1E1E21] border border-[#2F2F34] px-5 pt-6 pb-6 shadow-2xl"
          >
            <h3 className="text-[19px] font-semibold text-white text-center">
              {isBn ? 'তথ্য পরিবর্তন করুন' : 'Change Information'}
            </h3>

            <div className="mt-6 flex items-center gap-4">
              <label className="text-[14.5px] text-[#E5E5EC] shrink-0">
                {isBn ? 'ডাকনাম' : 'Nickname'}
              </label>
              <input
                type="text"
                maxLength={18}
                value={draftNickname}
                onChange={(e) => setDraftNickname(e.target.value)}
                placeholder={isBn ? 'নতুন ডাকনাম লিখুন' : 'Enter nickname'}
                className="flex-1 h-[44px] rounded-[10px] bg-[#17171A] border border-[#34343B] px-3.5 text-[15px] text-white outline-none focus:border-[#A78BFA]"
              />
            </div>

            <button
              type="submit"
              className="mt-7 w-full h-[46px] rounded-full text-white text-[16px] font-medium cursor-pointer active:scale-[0.98] shadow-[0_6px_18px_rgba(147,76,245,0.38)]"
              style={{
                background:
                  'linear-gradient(90deg, #E85DF2 0%, #B455FA 50%, #5F68F8 100%)',
              }}
            >
              {isBn ? 'নিশ্চিত করুন' : 'Confirm'}
            </button>
          </form>

          <button
            type="button"
            aria-label="Close"
            onClick={() => setNickModalOpen(false)}
            className="mt-5 w-10 h-10 rounded-full border-2 border-white/90 text-white flex items-center justify-center cursor-pointer active:scale-95"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="w-5 h-5">
              <path d="M6 6L18 18M18 6L6 18" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
};
