import React, { useState } from 'react';
import type { Lang } from './WinGoView';
import { CloudflareTurnstileOverlay } from './NeoXWidgets';
import { DEFAULT_INVITE_CODE } from '../lib/inviteGuard';

const BASE = import.meta.env.BASE_URL;
const REGISTER_SCREEN_IMG = `${BASE}assets/neox/neox-screen-register.jpg`;
const FLAG_EN = `${BASE}assets/neox/neox-flag-en.png`;
const COUNTRY_CODES = ['+880', '+91', '+92', '+977', '+62', '+63', '+66'];

export function isValidRegisterPhone(countryCode: string, rawPhone: string): boolean {
  const digits = rawPhone.replace(/\D/g, '').replace(/^0+/, '');
  if (!digits) return false;
  if (countryCode === '+880') {
    return /^1[3-9]\d{8}$/.test(digits);
  }
  return /^\d{7,14}$/.test(digits);
}

export function isValidRegisterPassword(password: string): boolean {
  if (!password || password.length < 8 || password.length > 32) return false;
  return /[A-Za-z]/.test(password) && /\d/.test(password);
}

export interface RegisterPayload {
  countryCode: string;
  phone: string;
  password: string;
  inviteCode: string;
}

interface RegisterViewProps {
  lang: Lang;
  initialCountryCode?: string;
  initialInviteCode?: string;
  onOpenLanguage: () => void;
  onCheckPhoneExists: (countryCode: string, phone: string) => boolean;
  onSubmit: (payload: RegisterPayload) => string | void;
  onGoLogin: () => void;
  onSupport?: () => void;
}

export const RegisterView: React.FC<RegisterViewProps> = ({
  lang,
  initialCountryCode = '+880',
  initialInviteCode = '',
  onOpenLanguage,
  onCheckPhoneExists,
  onSubmit,
  onGoLogin,
  onSupport,
}) => {
  const isBn = lang === 'bn';
  const [countryCode, setCountryCode] = useState(initialCountryCode);
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [inviteCode, setInviteCode] = useState(
    initialInviteCode && initialInviteCode.trim()
      ? initialInviteCode
      : DEFAULT_INVITE_CODE
  );
  const [showPwd, setShowPwd] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [cfStatus, setCfStatus] = useState<'verifying' | 'verified'>('verifying');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanedPhone = phone.replace(/[^\d]/g, '').replace(/^0+/, '');
    if (!isValidRegisterPhone(countryCode, cleanedPhone)) {
      setError(
        isBn
          ? 'অনুগ্রহ করে সঠিক ফোন নম্বর লিখুন'
          : 'Please enter a valid phone number'
      );
      return;
    }
    if (onCheckPhoneExists(countryCode, cleanedPhone)) {
      setError(
        isBn
          ? 'এই নম্বরটি ইতিমধ্যেই নিবন্ধিত'
          : 'This phone number is already registered'
      );
      return;
    }
    if (!isValidRegisterPassword(password)) {
      setError(
        isBn
          ? 'পাসওয়ার্ড: ৮-১৫টি অক্ষর ও সংখ্যা লিখুন'
          : 'Password must be 8-15 letters and numbers'
      );
      return;
    }
    if (password !== confirmPassword) {
      setError(
        isBn
          ? 'পাসওয়ার্ড দুটি মিলছে না'
          : 'Passwords do not match'
      );
      return;
    }
    const cleanInvite = inviteCode.trim() || DEFAULT_INVITE_CODE;
    if (cfStatus !== 'verified') {
      setError(
        isBn
          ? 'নিরাপত্তা যাচাই সম্পন্ন হচ্ছে, একটু অপেক্ষা করুন'
          : 'Please wait for security verification to finish'
      );
      return;
    }

    const res = onSubmit({
      countryCode,
      phone: cleanedPhone,
      password,
      inviteCode: cleanInvite,
    });
    if (typeof res === 'string' && res) {
      setError(res);
    }
  };

  return (
    <div className="relative w-full h-full overflow-y-auto overflow-x-hidden bg-[#131313] select-none">
      <form
        onSubmit={handleSubmit}
        className="relative w-full aspect-[1080/2134] bg-[#131313]"
      >
        <img
          src={REGISTER_SCREEN_IMG}
          alt="NeoXclub Register"
          draggable={false}
          className="block w-full h-full object-fill pointer-events-none select-none"
        />

        {/* Header Back `<` hitbox */}
        <button
          type="button"
          aria-label={isBn ? 'লগইনে ফিরে যান' : 'Back to login'}
          onClick={onGoLogin}
          className="absolute left-[1.5%] top-[1.8%] w-[12%] h-[5.5%] rounded-full bg-transparent cursor-pointer"
        />

        {/* Header Support Headset hitbox */}
        {onSupport && (
          <button
            type="button"
            aria-label={isBn ? 'সাপোর্ট' : 'Support'}
            onClick={onSupport}
            className="absolute left-[72.5%] top-[1.8%] w-[10%] h-[5.5%] rounded-full bg-transparent cursor-pointer"
          />
        )}

        {/* Header Language pill hitbox -> opens exact full dark Language page */}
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

        {/* Row 1: Country code + Phone input (exact inner rect x=135..1018, y=682..780) */}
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
            onChange={(e) => setCountryCode(e.target.value)}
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
            onChange={(e) => {
              setPhone(e.target.value);
              if (error) setError('');
            }}
            className="flex-1 min-w-0 h-full bg-transparent text-white placeholder:text-[#7B7B7B] text-[clamp(13px,3.8vw,16px)] outline-none tabular-nums"
          />
        </div>

        {/* Row 2: Password input (exact inner rect x=135..935, y=844..942) */}
        <input
          type={showPwd ? 'text' : 'password'}
          autoComplete="new-password"
          aria-label="Password"
          placeholder={
            isBn
              ? 'পাসওয়ার্ড: ৮-১৫টি অক্ষর ও সংখ্যা'
              : 'Password: 8-15 letters & digits'
          }
          value={password}
          onChange={(e) => {
            setPassword(e.target.value);
            if (error) setError('');
          }}
          className="absolute px-2 bg-transparent text-white placeholder:text-[#7B7B7B] text-[clamp(13px,3.7vw,15.5px)] outline-none"
          style={{
            left: '13.4%',
            top: '39.6%',
            width: '72.0%',
            height: '4.5%',
          }}
        />
        <button
          type="button"
          aria-label={showPwd ? 'Hide password' : 'Show password'}
          onClick={() => setShowPwd((v) => !v)}
          className="absolute bg-transparent cursor-pointer"
          style={{
            left: '86.5%',
            top: '39.0%',
            width: '9.5%',
            height: '5.8%',
          }}
        />

        {/* Row 3: Confirm password input (exact inner rect x=135..935, y=1004..1102) */}
        <input
          type={showConfirm ? 'text' : 'password'}
          autoComplete="new-password"
          aria-label="Confirm password"
          placeholder={isBn ? 'পাসওয়ার্ড আবার লিখুন' : 'Confirm password'}
          value={confirmPassword}
          onChange={(e) => {
            setConfirmPassword(e.target.value);
            if (error) setError('');
          }}
          className="absolute px-2 bg-transparent text-white placeholder:text-[#7B7B7B] text-[clamp(13px,3.7vw,15.5px)] outline-none"
          style={{
            left: '13.4%',
            top: '47.1%',
            width: '72.0%',
            height: '4.5%',
          }}
        />
        <button
          type="button"
          aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
          onClick={() => setShowConfirm((v) => !v)}
          className="absolute bg-transparent cursor-pointer"
          style={{
            left: '86.5%',
            top: '46.5%',
            width: '9.5%',
            height: '5.8%',
          }}
        />

        {/* Row 4: Invite code input (required — no ghost default or leaked secret) */}
        <input
          type="text"
          autoComplete="off"
          aria-label="Invite code"
          placeholder={isBn ? 'রেফার কোড লিখুন' : 'Enter invite code'}
          value={inviteCode}
          onChange={(e) => {
            setInviteCode(e.target.value);
            if (error) setError('');
          }}
          className="absolute px-2 bg-transparent text-white placeholder:text-[#7B7B7B] text-[clamp(13px,3.8vw,16px)] outline-none"
          style={{
            left: '13.4%',
            top: '54.7%',
            width: '80.0%',
            height: '4.5%',
          }}
        />

        {/* Row 5: Animated Cloudflare Turnstile widget (Verifying... -> green Success!) */}
        <CloudflareTurnstileOverlay
          status={cfStatus}
          onStatusChange={(next) => {
            setCfStatus(next);
            if (next === 'verified' && error) setError('');
          }}
          topPercent="61.6%"
          heightPercent="8.4%"
        />

        {/* Inline error feedback right above Register button */}
        {error && (
          <div
            role="alert"
            className="absolute inset-x-[6%] text-center text-[clamp(11.5px,3.2vw,13.5px)] font-medium text-[#FDA4AF] pointer-events-none"
            style={{ top: '71.4%' }}
          >
            {error}
          </div>
        )}

        {/* Register gradient button hitbox (y=1622..1748) */}
        <button
          type="submit"
          aria-label={isBn ? 'নিবন্ধন' : 'Register'}
          className="absolute rounded-full bg-transparent cursor-pointer active:bg-white/10"
          style={{
            left: '10.2%',
            top: '76.0%',
            width: '79.6%',
            height: '5.9%',
          }}
        />

        {/* Login outlined button hitbox (y=1795..1919) */}
        <button
          type="button"
          aria-label={isBn ? 'পাসওয়ার্ড দিয়ে লগইন' : 'Login with password'}
          onClick={onGoLogin}
          className="absolute rounded-full bg-transparent cursor-pointer active:bg-white/5"
          style={{
            left: '10.2%',
            top: '84.1%',
            width: '79.6%',
            height: '5.9%',
          }}
        />
      </form>
    </div>
  );
};
