import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, Check, ChevronDown } from 'lucide-react';
import { isValidRegisterPassword, isValidRegisterPhone } from './RegisterView';
import type { Lang } from './WinGoView';

const BASE = import.meta.env.BASE_URL;
const LOGO_IMG = `${BASE}assets/register/hgnice-logo.png`;
const BACK_IMG = `${BASE}assets/register/icon-back.png`;
const FLAG_US_IMG = `${BASE}assets/register/flag-us.png`;
const FLAG_BD_IMG = `${BASE}assets/register/flag-bd.png`;
const ICON_PHONE_TAB = `${BASE}assets/register/icon-phone-tab.png`;
const ICON_PHONE = `${BASE}assets/register/icon-phone.png`;
const ICON_LOCK = `${BASE}assets/register/icon-lock.png`;
const ICON_SHIELD = `${BASE}assets/register/icon-shield.png`;
const ICON_EYE_OFF = `${BASE}assets/register/icon-eye-off.png`;
const ICON_EYE_ON = `${BASE}assets/register/icon-eye-on.png`;

const COUNTRY_CODES = ['+880', '+91', '+92', '+977', '+62', '+63', '+66'];

const HEADER_GRADIENT =
  'linear-gradient(90deg, #F95959 0%, #F96865 25%, #F97872 50%, #FE8980 75%, #FF9A8E 100%)';

interface ForgotPasswordViewProps {
  lang: Lang;
  initialCountryCode: string;
  onSelectLang: (next: Lang) => void;
  onCheckPhoneExists: (countryCode: string, phone: string) => boolean;
  onResetPassword: (countryCode: string, phone: string, newPassword: string) => boolean;
  onBack: () => void;
  onToast: (msg: string) => void;
}

export const ForgotPasswordView: React.FC<ForgotPasswordViewProps> = ({
  initialCountryCode,
  onSelectLang,
  onCheckPhoneExists,
  onResetPassword,
  onBack,
  onToast,
}) => {
  // Always opens in English immediately; corner switcher changes language anytime
  const [fpLang, setFpLang] = useState<Lang>('en');
  const isBn = fpLang === 'bn';

  const [countryCode, setCountryCode] = useState(initialCountryCode || '+880');
  const [phone, setPhone] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmPwd, setConfirmPwd] = useState('');
  const [codeInput, setCodeInput] = useState('');
  const [agree, setAgree] = useState(false);

  const [showPwd, setShowPwd] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);

  const [pwdError, setPwdError] = useState('');
  const [confirmError, setConfirmError] = useState('');
  const [sentCode, setSentCode] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  const [centerAlert, setCenterAlert] = useState<string | null>(null);
  const alertTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(id);
  }, [cooldown]);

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

  const switchLang = (next: Lang) => {
    setFpLang(next);
    setLangMenuOpen(false);
    onSelectLang(next);
  };

  const handlePwdChange = (val: string) => {
    setNewPwd(val);
    if (!val) {
      setPwdError('');
    } else if (!/^[A-Za-z0-9]+$/.test(val)) {
      setPwdError(
        isBn
          ? 'শুধুমাত্র ইংরেজি অক্ষর ও সংখ্যা ব্যবহার করুন'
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
      setConfirmError(isBn ? 'পাসওয়ার্ড দুটি মেলেনি' : 'Passwords do not match');
    } else {
      setConfirmError('');
    }
  };

  const handleConfirmChange = (val: string) => {
    setConfirmPwd(val);
    if (val && newPwd && val !== newPwd) {
      setConfirmError(isBn ? 'পাসওয়ার্ড দুটি মেলেনি' : 'Passwords do not match');
    } else {
      setConfirmError('');
    }
  };

  const handleSendCode = () => {
    if (cooldown > 0) return;
    const digits = phone.replace(/\D/g, '');
    if (!isValidRegisterPhone(countryCode, digits)) {
      showCenterAlert(
        isBn
          ? 'ভুল ফোন নাম্বার।\nশূন্য ছাড়া সঠিক নাম্বার লিখুন।'
          : 'Invalid phone\nnumber.\nPlease enter\na valid\nnumber.'
      );
      return;
    }
    if (!onCheckPhoneExists(countryCode, digits)) {
      showCenterAlert(
        isBn
          ? 'এই নাম্বারটি\nনিবন্ধিত নয়।'
          : 'Phone number\nis not\nregistered.'
      );
      return;
    }
    const generated = String(Math.floor(100000 + Math.random() * 900000));
    setSentCode(generated);
    setCooldown(60);
    onToast(
      isBn
        ? `ভেরিফিকেশন কোড পাঠানো হয়েছে: ${generated}`
        : `Verification code sent: ${generated}`
    );
  };

  const handleReset = (e: React.FormEvent) => {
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

    if (!onCheckPhoneExists(countryCode, digits)) {
      showCenterAlert(
        isBn
          ? 'এই নাম্বারটি\nনিবন্ধিত নয়।'
          : 'Phone number\nis not\nregistered.'
      );
      return;
    }

    if (!isValidRegisterPassword(newPwd)) {
      setPwdError(
        isBn
          ? 'পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে এবং ইংরেজি অক্ষর থাকতে হবে'
          : 'The password must be at least 8 digits and must contain letters + numbers'
      );
      return;
    }

    if (newPwd !== confirmPwd) {
      setConfirmError(isBn ? 'পাসওয়ার্ড দুটি মেলেনি' : 'Passwords do not match');
      return;
    }

    if (!sentCode || codeInput.trim() !== sentCode) {
      showCenterAlert(
        isBn
          ? 'ভুল ভেরিফিকেশন কোড।'
          : 'Invalid\nverification\ncode.'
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

    const ok = onResetPassword(countryCode, digits, newPwd);
    if (!ok) {
      showCenterAlert(
        isBn ? 'পাসওয়ার্ড পরিবর্তন করা যায়নি।' : 'Could not reset\npassword.'
      );
    }
  };

  return (
    <div className="relative w-full h-full flex flex-col bg-[#F7F7FF] overflow-hidden select-none">
      {/* Fixed Exact HGNICE Coral Top Bar matching c252471c.jpg & 59ff90f4.jpg */}
      <header
        className="relative shrink-0 h-[48px] px-3 flex items-center justify-between z-30"
        style={{ background: HEADER_GRADIENT }}
      >
        <button
          type="button"
          aria-label="Back"
          onClick={onBack}
          className="w-9 h-9 -ml-1 flex items-center justify-center rounded-full active:bg-white/15 cursor-pointer z-10"
        >
          <img
            src={BACK_IMG}
            alt=""
            draggable={false}
            className="h-[18px] w-auto object-contain pointer-events-none"
          />
        </button>

        <img
          src={LOGO_IMG}
          alt="HGNICE"
          draggable={false}
          className="absolute left-1/2 -translate-x-1/2 h-[22px] w-auto object-contain pointer-events-none"
        />

        <div className="relative z-30">
          <button
            type="button"
            aria-label="Language"
            onClick={() => setLangMenuOpen((v) => !v)}
            className="flex items-center gap-[6px] pl-1 pr-0.5 py-1 rounded-full cursor-pointer active:bg-white/15"
          >
            <img
              src={isBn ? FLAG_BD_IMG : FLAG_US_IMG}
              alt=""
              draggable={false}
              className="w-[24px] h-[24px] rounded-full object-cover shrink-0 pointer-events-none"
            />
            <span className="text-[14.5px] font-normal text-white leading-none">
              {isBn ? 'BN' : 'EN'}
            </span>
          </button>

          {langMenuOpen && (
            <div className="absolute right-0 top-[36px] w-[124px] rounded-[10px] bg-white text-[#1E2637] shadow-[0_10px_26px_rgba(24,29,56,0.18)] border border-[#EEF0F7] overflow-hidden text-[13.5px]">
              <button
                type="button"
                onClick={() => switchLang('en')}
                className={`w-full px-3 py-2.5 flex items-center gap-2.5 cursor-pointer ${
                  !isBn ? 'bg-[#FFF3F2] text-[#F95959] font-semibold' : ''
                }`}
              >
                <img
                  src={FLAG_US_IMG}
                  alt=""
                  className="w-[20px] h-[20px] rounded-full object-cover"
                />
                <span>English</span>
              </button>
              <button
                type="button"
                onClick={() => switchLang('bn')}
                className={`w-full px-3 py-2.5 flex items-center gap-2.5 cursor-pointer ${
                  isBn ? 'bg-[#FFF3F2] text-[#F95959] font-semibold' : ''
                }`}
              >
                <img
                  src={FLAG_BD_IMG}
                  alt=""
                  className="w-[20px] h-[20px] rounded-full object-cover"
                />
                <span>বাংলা</span>
              </button>
            </div>
          )}
        </div>
      </header>

      <div
        onClick={() => langMenuOpen && setLangMenuOpen(false)}
        className="flex-1 overflow-y-auto overscroll-contain bg-[#F7F7FF]"
      >
        {/* Scrollable coral title continuation matching c252471c.jpg */}
        <div
          className="px-5 pt-2 pb-[36px] text-white"
          style={{ background: HEADER_GRADIENT }}
        >
          <h1 className="text-[19px] font-semibold leading-tight">
            {isBn ? 'পাসওয়ার্ড ভুলে গেছেন' : 'Forgot password'}
          </h1>
          <p className="mt-2.5 text-[12.5px] text-white/95 leading-[1.4]">
            {isBn
              ? 'অনুগ্রহ করে আপনার মোবাইল নাম্বারের মাধ্যমে পাসওয়ার্ড পরিবর্তন করুন'
              : 'Please retrieve/change your password through your mobile phone number or email'}
          </p>
        </div>

        <div className="px-[21px] pt-3 pb-10">
          {/* Exact Phone Reset Tab */}
          <div className="flex flex-col items-center pb-[12px] border-b-[2px] border-[#FA6160] mb-[22px]">
            <img
              src={ICON_PHONE_TAB}
              alt=""
              draggable={false}
              className="w-[21px] h-[24px] object-contain pointer-events-none"
            />
            <span className="mt-[8px] text-[15.5px] font-semibold text-[#F95959] leading-none">
              {isBn ? 'ফোন রিসেট' : 'Phone Reset'}
            </span>
          </div>

          <form onSubmit={handleReset} className="space-y-[20px]">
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

            {/* A new password */}
            <div>
              <div className="flex items-center gap-[9px] mb-[11px]">
                <img
                  src={ICON_LOCK}
                  alt=""
                  draggable={false}
                  className="w-[21px] h-[21px] object-contain shrink-0 pointer-events-none"
                />
                <label className="text-[15px] font-normal text-[#1E2637] leading-none">
                  {isBn ? 'নতুন পাসওয়ার্ড' : 'A new password'}
                </label>
              </div>
              <div className="relative">
                <input
                  type={showPwd ? 'text' : 'password'}
                  value={newPwd}
                  onChange={(e) => handlePwdChange(e.target.value)}
                  placeholder={isBn ? 'নতুন পাসওয়ার্ড লিখুন' : 'A new password'}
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

              {pwdError && (
                <div className="mt-[9px] flex items-start gap-[5px] text-[12.5px] text-[#E65550] leading-[1.35]">
                  <AlertCircle size={15} strokeWidth={1.9} className="shrink-0 mt-[1px]" />
                  <span>{pwdError}</span>
                </div>
              )}
            </div>

            {/* Confirm new password */}
            <div>
              <div className="flex items-center gap-[9px] mb-[11px]">
                <img
                  src={ICON_LOCK}
                  alt=""
                  draggable={false}
                  className="w-[21px] h-[21px] object-contain shrink-0 pointer-events-none"
                />
                <label className="text-[15px] font-normal text-[#1E2637] leading-none">
                  {isBn ? 'পাসওয়ার্ড নিশ্চিত করুন' : 'Confirm new password'}
                </label>
              </div>
              <div className="relative">
                <input
                  type={showConfirm ? 'text' : 'password'}
                  value={confirmPwd}
                  onChange={(e) => handleConfirmChange(e.target.value)}
                  placeholder={
                    isBn ? 'পুনরায় নতুন পাসওয়ার্ড লিখুন' : 'Confirm new password'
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
                  <AlertCircle size={15} strokeWidth={1.9} className="shrink-0 mt-[1px]" />
                  <span>{confirmError}</span>
                </div>
              )}
            </div>

            {/* Verification Code with exact Send pill button */}
            <div>
              <div className="flex items-center gap-[9px] mb-[11px]">
                <img
                  src={ICON_SHIELD}
                  alt=""
                  draggable={false}
                  className="w-[19px] h-[21px] object-contain shrink-0 pointer-events-none"
                />
                <label className="text-[15px] font-normal text-[#1E2637] leading-none">
                  {isBn ? 'ভেরিফিকেশন কোড' : 'Verification Code'}
                </label>
              </div>
              <div className="relative flex items-center">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value.replace(/\D/g, ''))}
                  placeholder={
                    isBn
                      ? 'কনফার্মেশন কোড লিখুন'
                      : 'Please enter the confirmation code'
                  }
                  className="w-full h-[46px] rounded-[10px] bg-white pl-[14px] pr-[92px] text-[14.5px] text-[#1E2637] placeholder:text-[#B8BEC9] outline-none focus:outline-none focus:ring-0 border border-transparent focus:border-[#D8DCE6] tabular-nums"
                />
                <button
                  type="button"
                  disabled={cooldown > 0}
                  onClick={handleSendCode}
                  className="absolute right-[6px] h-[34px] min-w-[74px] px-3 rounded-full text-white text-[13.5px] font-medium cursor-pointer disabled:opacity-65 disabled:cursor-default"
                  style={{
                    background:
                      'linear-gradient(90deg, #F95959 0%, #FB7B75 55%, #FF9A8E 100%)',
                  }}
                >
                  {cooldown > 0 ? `${cooldown}s` : isBn ? 'পাঠান' : 'Send'}
                </button>
              </div>
            </div>

            {/* Privacy Agreement */}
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
                    <span className="text-[#F95959]">【প্রাইভেসি অ্যাগ্রিমেন্ট】</span>
                  </>
                ) : (
                  <>
                    I have read and agree{' '}
                    <span className="text-[#F95959]">【Privacy Agreement】</span>
                  </>
                )}
              </span>
            </button>

            {/* Exact Reset Button */}
            <div className="pt-[10px]">
              <button
                type="submit"
                className="w-[84%] mx-auto block h-[45px] rounded-full text-white font-semibold text-[16.5px] tracking-[0.03em] cursor-pointer active:opacity-90"
                style={{
                  background:
                    'linear-gradient(90deg, #F95959 0%, #FB7B75 55%, #FF9A8E 100%)',
                }}
              >
                {isBn ? 'রিসেট' : 'Reset'}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Centered dark translucent alert */}
      {centerAlert && (
        <div
          onClick={() => setCenterAlert(null)}
          className="absolute inset-0 z-50 flex items-center justify-center px-8 pointer-events-auto"
        >
          <div className="min-w-[118px] max-w-[180px] rounded-[12px] bg-[#2D2E32]/88 px-5 py-4 flex flex-col items-center text-center text-white shadow-[0_8px_24px_rgba(0,0,0,0.22)]">
            <span className="text-[30px] font-semibold leading-none mb-2.5">!</span>
            <p className="text-[13.5px] leading-[1.4] whitespace-pre-line">
              {centerAlert}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
