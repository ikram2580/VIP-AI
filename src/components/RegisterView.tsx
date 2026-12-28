import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Check, ChevronDown } from 'lucide-react';
import type { Lang } from './WinGoView';

const BASE = import.meta.env.BASE_URL;
const LOGO_IMG = `${BASE}assets/register/hgnice-logo.png`;
const BACK_IMG = `${BASE}assets/register/icon-back.png`;
const FLAG_US_IMG = `${BASE}assets/register/flag-us.png`;
const FLAG_BD_IMG = `${BASE}assets/register/flag-bd.png`;
const ICON_PHONE_TAB = `${BASE}assets/register/icon-phone-tab.png`;
const ICON_PHONE = `${BASE}assets/register/icon-phone.png`;
const ICON_LOCK = `${BASE}assets/register/icon-lock.png`;
const ICON_INVITE = `${BASE}assets/register/icon-invite.png`;
const ICON_EYE_OFF = `${BASE}assets/register/icon-eye-off.png`;
const ICON_EYE_ON = `${BASE}assets/register/icon-eye-on.png`;

const COUNTRY_CODES = ['+880', '+91', '+92', '+977', '+62', '+63', '+66'];

const HEADER_GRADIENT =
  'linear-gradient(90deg, #F95959 0%, #F96865 25%, #F97872 50%, #FE8980 75%, #FF9A8E 100%)';

export interface RegisterPayload {
  countryCode: string;
  phone: string;
  password: string;
  inviteCode: string;
}

interface RegisterViewProps {
  lang: Lang;
  initialCountryCode: string;
  initialInviteCode: string;
  noticeMessage?: string | null;
  onSelectLang: (next: Lang) => void;
  onCheckPhoneExists: (countryCode: string, phone: string) => boolean;
  onSubmit: (payload: RegisterPayload) => boolean;
  onGoLogin: () => void;
}

/**
 * Validates registration password:
 * - English letters (A-Z, a-z) and optional digits (0-9) ONLY
 * - No Bengali/other scripts, no dots, no spaces, no special symbols
 * - Minimum 8 characters
 * - Cannot be digits-only (must include at least one English letter)
 */
export function isValidRegisterPassword(pwd: string): boolean {
  if (pwd.length < 8) return false;
  if (!/^[A-Za-z0-9]+$/.test(pwd)) return false;
  if (!/[A-Za-z]/.test(pwd)) return false;
  return true;
}

/**
 * Validates phone number strictly without leading zero.
 * For +880: expects 10 digits starting with 1[3-9] (e.g. 1850116353).
 */
export function isValidRegisterPhone(
  countryCode: string,
  rawPhone: string
): boolean {
  const digits = rawPhone.replace(/\D/g, '');
  if (!digits) return false;
  if (digits.startsWith('0')) return false;
  if (countryCode === '+880') {
    return /^1[3-9]\d{8}$/.test(digits);
  }
  return digits.length >= 7 && digits.length <= 14;
}

export const RegisterView: React.FC<RegisterViewProps> = ({
  initialCountryCode,
  initialInviteCode,
  noticeMessage,
  onSelectLang,
  onCheckPhoneExists,
  onSubmit,
  onGoLogin,
}) => {
  // Always opens in English immediately; user can switch language from top-right corner
  const [regLang, setRegLang] = useState<Lang>('en');
  const isBn = regLang === 'bn';

  const [countryCode, setCountryCode] = useState(initialCountryCode || '+880');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [inviteCode, setInviteCode] = useState(initialInviteCode || '');
  const [agree, setAgree] = useState(false);

  const [showPwd, setShowPwd] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);

  const [pwdError, setPwdError] = useState('');
  const [confirmError, setConfirmError] = useState('');
  const [centerAlert, setCenterAlert] = useState<string | null>(null);
  const alertTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (alertTimerRef.current) window.clearTimeout(alertTimerRef.current);
    };
  }, []);

  const showCenterAlert = (msg: string) => {
    setCenterAlert(msg);
    if (alertTimerRef.current) window.clearTimeout(alertTimerRef.current);
    alertTimerRef.current = window.setTimeout(() => setCenterAlert(null), 2400);
  };

  const switchRegisterLang = (next: Lang) => {
    setRegLang(next);
    setLangMenuOpen(false);
    // Clear previous error text so message matches new language cleanly on re-check
    if (pwdError) {
      setPwdError(
        next === 'bn'
          ? 'পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে এবং ইংরেজি অক্ষর থাকতে হবে'
          : 'The password must be at least 8 digits and must contain letters + numbers'
      );
    }
    if (confirmError) {
      setConfirmError(
        next === 'bn' ? 'পাসওয়ার্ড দুটি মেলেনি' : 'Passwords do not match'
      );
    }
    onSelectLang(next);
  };

  const handlePasswordChange = (val: string) => {
    setPassword(val);
    if (val.length === 0) {
      setPwdError('');
    } else if (!/^[A-Za-z0-9]+$/.test(val)) {
      setPwdError(
        isBn
          ? 'শুধুমাত্র ইংরেজি অক্ষর ও সংখ্যা ব্যবহার করুন (কোনো চিহ্ন, ডট বা বাংলা নয়)'
          : 'Only English letters and numbers are allowed'
      );
    } else if (val.length < 8 || !/[A-Za-z]/.test(val)) {
      setPwdError(
        isBn
          ? 'পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে এবং ইংরেজি অক্ষর থাকতে হবে'
          : 'The password must be at least 8 digits and must contain letters + numbers'
      );
    } else {
      setPwdError('');
    }

    if (confirmPwd && val !== confirmPwd) {
      setConfirmError(
        isBn ? 'পাসওয়ার্ড দুটি মেলেনি' : 'Passwords do not match'
      );
    } else {
      setConfirmError('');
    }
  };

  const handleConfirmChange = (val: string) => {
    setConfirmPwd(val);
    if (val && password && val !== password) {
      setConfirmError(
        isBn ? 'পাসওয়ার্ড দুটি মেলেনি' : 'Passwords do not match'
      );
    } else {
      setConfirmError('');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const digits = phone.replace(/\D/g, '');

    if (!isValidRegisterPhone(countryCode, digits)) {
      showCenterAlert(
        isBn
          ? 'ভুল ফোন নাম্বার।\nশূন্য ছাড়া সঠিক নাম্বার লিখুন।'
          : 'Invalid phone\nnumber.\nPlease enter\na valid\nnumber.'
      );
      return;
    }

    if (onCheckPhoneExists(countryCode, digits)) {
      showCenterAlert(
        isBn
          ? 'এই ফোন নাম্বারটি\nইতিমধ্যেই নিবন্ধিত।\nঅনুগ্রহ করে লগইন করুন।'
          : 'Phone number\nhas been\nregistered.\nPlease log in.'
      );
      return;
    }

    if (!isValidRegisterPassword(password)) {
      setPwdError(
        isBn
          ? 'পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে এবং ইংরেজি অক্ষর থাকতে হবে'
          : 'The password must be at least 8 digits and must contain letters + numbers'
      );
      return;
    }

    if (password !== confirmPwd) {
      setConfirmError(
        isBn ? 'পাসওয়ার্ড দুটি মেলেনি' : 'Passwords do not match'
      );
      return;
    }

    if (!agree) {
      showCenterAlert(
        isBn
          ? 'অনুগ্রহ করে\nপ্রাইভেসি অ্যাগ্রিমেন্টে\nসম্মত হন।'
          : 'Please agree\nto the Privacy\nAgreement.'
      );
      return;
    }

    const ok = onSubmit({
      countryCode,
      phone: digits,
      password,
      inviteCode: inviteCode.trim(),
    });
    if (!ok) {
      showCenterAlert(
        isBn
          ? 'এই ফোন নাম্বারটি\nইতিমধ্যেই নিবন্ধিত।'
          : 'Phone number\nhas been\nregistered.'
      );
    }
  };

  return (
    <div className="relative w-full h-full flex flex-col bg-[#F7F7FF] overflow-hidden select-none">
      {/* Fixed Exact HGNICE Coral Top Bar matching 3efbe196.jpg & 119923e6.jpg */}
      <header
        className="relative shrink-0 h-[48px] px-3 flex items-center justify-between z-30"
        style={{ background: HEADER_GRADIENT }}
      >
        <button
          type="button"
          aria-label={isBn ? 'লগইনে ফিরে যান' : 'Back to login'}
          onClick={onGoLogin}
          className="w-9 h-9 -ml-1 flex items-center justify-center rounded-full active:bg-white/15 cursor-pointer z-10"
        >
          <img
            src={BACK_IMG}
            alt=""
            draggable={false}
            className="h-[18px] w-auto object-contain pointer-events-none"
          />
        </button>

        {/* Exact HGNICE geometric white logo */}
        <img
          src={LOGO_IMG}
          alt="HGNICE"
          draggable={false}
          className="absolute left-1/2 -translate-x-1/2 h-[22px] w-auto object-contain pointer-events-none"
        />

        {/* Exact Corner Circular Flag + EN/BN Language Switcher */}
        <div className="relative z-30">
          <button
            type="button"
            aria-label="Select language"
            onClick={() => setLangMenuOpen((v) => !v)}
            className="flex items-center gap-[6px] pl-1 pr-0.5 py-1 rounded-full cursor-pointer active:bg-white/15"
          >
            <img
              src={isBn ? FLAG_BD_IMG : FLAG_US_IMG}
              alt={isBn ? 'Bangladesh' : 'English'}
              draggable={false}
              className="w-[24px] h-[24px] rounded-full object-cover shrink-0 pointer-events-none"
            />
            <span className="text-[14.5px] font-normal text-white leading-none tracking-[0.01em]">
              {isBn ? 'BN' : 'EN'}
            </span>
          </button>

          {langMenuOpen && (
            <div className="absolute right-0 top-[36px] w-[124px] rounded-[10px] bg-white text-[#1E2637] shadow-[0_10px_26px_rgba(24,29,56,0.18)] border border-[#EEF0F7] overflow-hidden text-[13.5px]">
              <button
                type="button"
                onClick={() => switchRegisterLang('en')}
                className={`w-full px-3 py-2.5 flex items-center gap-2.5 cursor-pointer transition-colors ${
                  !isBn
                    ? 'bg-[#FFF3F2] text-[#F95959] font-semibold'
                    : 'hover:bg-[#F7F8FF]'
                }`}
              >
                <img
                  src={FLAG_US_IMG}
                  alt=""
                  draggable={false}
                  className="w-[20px] h-[20px] rounded-full object-cover shrink-0"
                />
                <span>English</span>
              </button>
              <button
                type="button"
                onClick={() => switchRegisterLang('bn')}
                className={`w-full px-3 py-2.5 flex items-center gap-2.5 cursor-pointer transition-colors ${
                  isBn
                    ? 'bg-[#FFF3F2] text-[#F95959] font-semibold'
                    : 'hover:bg-[#F7F8FF]'
                }`}
              >
                <img
                  src={FLAG_BD_IMG}
                  alt=""
                  draggable={false}
                  className="w-[20px] h-[20px] rounded-full object-cover shrink-0"
                />
                <span>বাংলা</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Scrollable Body including exact coral banner continuation */}
      <div
        onClick={() => langMenuOpen && setLangMenuOpen(false)}
        className="flex-1 overflow-y-auto overscroll-contain bg-[#F7F7FF]"
      >
        {/* Exact Coral Banner Title Section (scrolls away cleanly like 3efbe196 -> 119923e6) */}
        <div
          className="px-5 pt-2 pb-[44px] text-white"
          style={{ background: HEADER_GRADIENT }}
        >
          <h1 className="text-[19px] font-semibold leading-tight">
            {isBn ? 'রেজিস্টার' : 'Register'}
          </h1>
          <p className="mt-2.5 text-[12.5px] text-white/95 leading-snug">
            {isBn
              ? 'অনুগ্রহ করে ফোন নাম্বার দিয়ে রেজিস্ট্রেশন করুন'
              : 'Please register by phone number or email'}
          </p>
        </div>

        {/* Form Body */}
        <div className="px-[21px] pt-3 pb-10">
          {noticeMessage && (
            <div
              role="alert"
              className="mb-3 rounded-[10px] border border-[#F95959]/40 bg-[#FFF2F2] px-3.5 py-2.5 flex items-start gap-2.5 text-[#D93B3B] text-[12.5px] font-semibold leading-snug shadow-sm"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-[#F95959]" />
              <span>{noticeMessage}</span>
            </div>
          )}
          {/* Exact Centered "Register your phone" Tab */}
          <div className="flex flex-col items-center pb-[12px] border-b-[2px] border-[#FA6160] mb-[22px]">
            <img
              src={ICON_PHONE_TAB}
              alt=""
              draggable={false}
              className="w-[21px] h-[24px] object-contain pointer-events-none"
            />
            <span className="mt-[8px] text-[15.5px] font-semibold text-[#F95959] leading-none">
              {isBn ? 'ফোন নাম্বার দিয়ে রেজিস্টার করুন' : 'Register your phone'}
            </span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-[20px]">
            {/* Phone Number */}
            <div>
              <div className="flex items-center gap-[9px] mb-[11px]">
                <img
                  src={ICON_PHONE}
                  alt=""
                  draggable={false}
                  className="w-[19px] h-[22px] object-contain shrink-0 pointer-events-none"
                />
                <label className="text-[15px] font-normal text-[#1E2637] leading-none">
                  {isBn ? 'ফোন নাম্বার' : 'Phone number'}
                </label>
              </div>

              <div className="flex gap-[10px]">
                <div className="relative w-[96px] shrink-0">
                  <select
                    aria-label="Country code"
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    className="w-full h-[46px] rounded-[10px] bg-white pl-[14px] pr-[28px] text-[14.5px] text-[#768096] appearance-none outline-none focus:outline-none focus:ring-0 border border-transparent focus:border-[#D8DCE6] cursor-pointer"
                  >
                    {COUNTRY_CODES.map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={16}
                    strokeWidth={1.8}
                    className="pointer-events-none absolute right-[10px] top-1/2 -translate-y-1/2 text-[#768096]"
                  />
                </div>

                <input
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  maxLength={14}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                  placeholder={
                    isBn
                      ? 'শূন্য ছাড়া ফোন নাম্বার লিখুন'
                      : 'Please enter the phone number'
                  }
                  className="flex-1 min-w-0 h-[46px] rounded-[10px] bg-white px-[14px] text-[14.5px] text-[#1E2637] placeholder:text-[#969EAC] outline-none focus:outline-none focus:ring-0 border border-transparent focus:border-[#D8DCE6]"
                />
              </div>
            </div>

            {/* Set Password */}
            <div>
              <div className="flex items-center gap-[9px] mb-[11px]">
                <img
                  src={ICON_LOCK}
                  alt=""
                  draggable={false}
                  className="w-[21px] h-[21px] object-contain shrink-0 pointer-events-none"
                />
                <label className="text-[15px] font-normal text-[#1E2637] leading-none">
                  {isBn ? 'পাসওয়ার্ড সেট করুন' : 'Set password'}
                </label>
              </div>

              <div className="relative">
                <input
                  type={showPwd ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => handlePasswordChange(e.target.value)}
                  placeholder={isBn ? 'পাসওয়ার্ড সেট করুন' : 'Set password'}
                  className="w-full h-[46px] rounded-[10px] bg-white pl-[14px] pr-[46px] text-[14.5px] text-[#1E2637] placeholder:text-[#B8BEC9] outline-none focus:outline-none focus:ring-0 border border-transparent focus:border-[#D8DCE6]"
                />
                <button
                  type="button"
                  aria-label={showPwd ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPwd((v) => !v)}
                  className="absolute right-0 top-0 h-[46px] w-[46px] flex items-center justify-center cursor-pointer"
                >
                  <img
                    src={showPwd ? ICON_EYE_ON : ICON_EYE_OFF}
                    alt=""
                    draggable={false}
                    className="w-[20px] h-[18px] object-contain pointer-events-none"
                  />
                </button>
              </div>

              {/* Exact inline red password error matching 517eea3e.jpg */}
              {pwdError && (
                <div className="mt-[9px] flex items-start gap-[5px] text-[12.5px] text-[#E65550] leading-[1.35]">
                  <AlertCircle
                    size={15}
                    strokeWidth={1.9}
                    className="shrink-0 mt-[1px]"
                  />
                  <span>{pwdError}</span>
                </div>
              )}
            </div>

            {/* Confirm Password */}
            <div>
              <div className="flex items-center gap-[9px] mb-[11px]">
                <img
                  src={ICON_LOCK}
                  alt=""
                  draggable={false}
                  className="w-[21px] h-[21px] object-contain shrink-0 pointer-events-none"
                />
                <label className="text-[15px] font-normal text-[#1E2637] leading-none">
                  {isBn ? 'পাসওয়ার্ড নিশ্চিত করুন' : 'Confirm password'}
                </label>
              </div>

              <div className="relative">
                <input
                  type={showConfirm ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPwd}
                  onChange={(e) => handleConfirmChange(e.target.value)}
                  placeholder={
                    isBn ? 'পুনরায় পাসওয়ার্ড লিখুন' : 'Confirm password'
                  }
                  className="w-full h-[46px] rounded-[10px] bg-white pl-[14px] pr-[46px] text-[14.5px] text-[#1E2637] placeholder:text-[#B8BEC9] outline-none focus:outline-none focus:ring-0 border border-transparent focus:border-[#D8DCE6]"
                />
                <button
                  type="button"
                  aria-label={showConfirm ? 'Hide password' : 'Show password'}
                  onClick={() => setShowConfirm((v) => !v)}
                  className="absolute right-0 top-0 h-[46px] w-[46px] flex items-center justify-center cursor-pointer"
                >
                  <img
                    src={showConfirm ? ICON_EYE_ON : ICON_EYE_OFF}
                    alt=""
                    draggable={false}
                    className="w-[20px] h-[18px] object-contain pointer-events-none"
                  />
                </button>
              </div>

              {confirmError && (
                <div className="mt-[9px] flex items-start gap-[5px] text-[12.5px] text-[#E65550] leading-[1.35]">
                  <AlertCircle
                    size={15}
                    strokeWidth={1.9}
                    className="shrink-0 mt-[1px]"
                  />
                  <span>{confirmError}</span>
                </div>
              )}
            </div>

            {/* Invite Code */}
            <div>
              <div className="flex items-center gap-[9px] mb-[11px]">
                <img
                  src={ICON_INVITE}
                  alt=""
                  draggable={false}
                  className="w-[19px] h-[20px] object-contain shrink-0 pointer-events-none"
                />
                <label className="text-[15px] font-normal text-[#1E2637] leading-none">
                  {isBn ? 'ইনভাইট কোড' : 'Invite code'}
                </label>
              </div>

              <input
                type="text"
                value={inviteCode}
                onChange={(e) =>
                  setInviteCode(
                    e.target.value.replace(/[^A-Za-z0-9]/g, '').slice(0, 18)
                  )
                }
                placeholder={
                  isBn
                    ? 'ইনভাইট কোড লিখুন (ঐচ্ছিক)'
                    : 'Please enter the invitation code'
                }
                className="w-full h-[46px] rounded-[10px] bg-white px-[14px] text-[14.5px] text-[#1E2637] placeholder:text-[#B8BEC9] outline-none focus:outline-none focus:ring-0 border border-transparent focus:border-[#D8DCE6] tabular-nums"
              />
            </div>

            {/* Exact Privacy Agreement Circular Checkbox matching 3efbe196.jpg & 119923e6.jpg */}
            <button
              type="button"
              role="checkbox"
              aria-checked={agree}
              onClick={() => setAgree((v) => !v)}
              className="flex items-center gap-[10px] pt-[6px] text-left cursor-pointer"
            >
              <span
                className={`w-[20px] h-[20px] rounded-full flex items-center justify-center shrink-0 transition-colors ${
                  agree
                    ? 'bg-[#FA6160] text-white'
                    : 'border border-[#C9CFD9] bg-transparent'
                }`}
              >
                {agree && <Check size={13} strokeWidth={3} />}
              </span>
              <span className="text-[12.5px] text-[#7A8499] leading-snug">
                {isBn ? (
                  <>
                    আমি পড়েছি এবং সম্মত আছি{' '}
                    <span className="text-[#F95959]">
                      【প্রাইভেসি অ্যাগ্রিমেন্ট】
                    </span>
                  </>
                ) : (
                  <>
                    I have read and agree{' '}
                    <span className="text-[#F95959]">【Privacy Agreement】</span>
                  </>
                )}
              </span>
            </button>

            {/* Exact Register & "I have an account Login" Buttons matching 119923e6.jpg */}
            <div className="pt-[10px] space-y-[15px]">
              <button
                type="submit"
                className="w-[84%] mx-auto block h-[45px] rounded-full text-white font-semibold text-[16.5px] tracking-[0.03em] cursor-pointer active:opacity-90"
                style={{
                  background:
                    'linear-gradient(90deg, #F95959 0%, #FB7B75 55%, #FF9A8E 100%)',
                }}
              >
                {isBn ? 'রেজিস্টার' : 'Register'}
              </button>

              <button
                type="button"
                onClick={onGoLogin}
                className="w-[84%] mx-auto h-[45px] rounded-full bg-transparent border border-[#F09A98] flex items-center justify-center gap-[10px] text-[14.5px] cursor-pointer active:bg-[#FFF5F5]"
              >
                <span className="text-[#768096] tracking-[0.04em]">
                  {isBn ? 'অ্যাকাউন্ট আছে?' : 'I have an account'}
                </span>
                <span className="text-[#F95959] font-semibold tracking-[0.02em]">
                  {isBn ? 'লগইন' : 'Login'}
                </span>
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Exact Dark Translucent Centered Error Alert matching f58a508b.jpg */}
      {centerAlert && (
        <div
          onClick={() => setCenterAlert(null)}
          className="absolute inset-0 z-50 flex items-center justify-center px-8 pointer-events-auto"
        >
          <div className="min-w-[118px] max-w-[180px] rounded-[12px] bg-[#2D2E32]/88 px-5 py-4 flex flex-col items-center text-center text-white shadow-[0_8px_24px_rgba(0,0,0,0.22)]">
            <span className="text-[30px] font-semibold leading-none mb-2.5">
              !
            </span>
            <p className="text-[13.5px] leading-[1.4] whitespace-pre-line">
              {centerAlert}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
