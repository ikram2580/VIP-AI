import React, { useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Eye, EyeOff, Mail, X } from 'lucide-react';
import type { Lang } from './WinGoView';

interface SettingsViewProps {
  lang: Lang;
  uid: string;
  nickname: string;
  vipLevel: number;
  avatarSrc: string;
  email?: string;
  onSaveNickname: (nextName: string) => void;
  onSaveAvatar: (nextAvatarSrc: string) => void;
  onChangePassword: (oldPass: string, newPass: string) => boolean;
  onBindEmail: (nextEmail: string) => void;
  onForgotPassword?: () => void;
  onCopyUid: () => void;
  onBack: () => void;
  onToast: (msg: string) => void;
}

type SettingsSubView = 'center' | 'avatar' | 'password';

const BASE = import.meta.env.BASE_URL;
const LOCK_CARD_ICON = `${BASE}assets/settings-lock.jpg`;
const MAIL_CARD_ICON = `${BASE}assets/settings-mail.jpg`;
const USER_ICON = `${BASE}assets/settings-user.jpg`;

export const AVATAR_OPTIONS: string[] = Array.from({ length: 20 }, (_, i) => {
  const idx = String(i + 1).padStart(2, '0');
  return `${BASE}assets/avatars/av-${idx}.jpg`;
});

function maskEmail(email: string): string {
  const trimmed = email.trim();
  const at = trimmed.indexOf('@');
  if (at <= 0) return trimmed;
  const local = trimmed.slice(0, at);
  const domain = trimmed.slice(at);
  if (local.length <= 2) return `${local[0]}***${domain}`;
  return `${local.slice(0, 2)}***${local.slice(-1)}${domain}`;
}

const CoralPadlock: React.FC = () => (
  <svg
    viewBox="0 0 24 24"
    className="w-[20px] h-[20px] shrink-0"
    fill="none"
    aria-hidden="true"
  >
    <path
      d="M7.5 10V7.5a4.5 4.5 0 0 1 9 0V10"
      stroke="#FA6160"
      strokeWidth="2.1"
      strokeLinecap="round"
    />
    <rect x="4.5" y="10" width="15" height="10.5" rx="3" fill="#FA6160" />
    <circle cx="12" cy="15.2" r="2" fill="#FFFFFF" />
  </svg>
);

const CoralCopyIcon: React.FC = () => (
  <svg
    viewBox="0 0 18 18"
    className="w-[16px] h-[16px] shrink-0"
    fill="none"
    stroke="#FA6160"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <rect x="5.5" y="5.5" width="9.5" height="9.5" rx="1.8" />
    <path d="M12.5 5.5V4.2A1.7 1.7 0 0 0 10.8 2.5H4.2A1.7 1.7 0 0 0 2.5 4.2v6.6a1.7 1.7 0 0 0 1.7 1.7h1.3" />
  </svg>
);

export const SettingsView: React.FC<SettingsViewProps> = ({
  lang,
  uid,
  nickname,
  avatarSrc,
  email,
  onSaveNickname,
  onSaveAvatar,
  onChangePassword,
  onBindEmail,
  onForgotPassword,
  onCopyUid,
  onBack,
  onToast,
}) => {
  const isBn = lang === 'bn';
  const [subView, setSubView] = useState<SettingsSubView>('center');

  // Modals inside Settings Center
  const [nicknameOpen, setNicknameOpen] = useState(false);
  const [draftName, setDraftName] = useState(nickname);

  const [emailOpen, setEmailOpen] = useState(false);
  const [draftEmail, setDraftEmail] = useState(email || '');

  // Change password state
  const [oldPass, setOldPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [showOld, setShowOld] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const openNicknameModal = () => {
    setDraftName(nickname);
    setNicknameOpen(true);
  };

  const handleConfirmNickname = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draftName.trim().slice(0, 20);
    if (trimmed.length < 2) {
      onToast(
        isBn
          ? 'নাম কমপক্ষে ২ অক্ষরের হতে হবে'
          : 'Nickname must be at least 2 characters'
      );
      return;
    }
    onSaveNickname(trimmed);
    setNicknameOpen(false);
  };

  const openEmailModal = () => {
    setDraftEmail(email || '');
    setEmailOpen(true);
  };

  const handleConfirmEmail = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draftEmail.trim();
    const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
    if (!valid) {
      onToast(
        isBn ? 'সঠিক ইমেইল ঠিকানা লিখুন' : 'Please enter a valid email address'
      );
      return;
    }
    onBindEmail(trimmed);
    setEmailOpen(false);
  };

  const handleSavePassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!oldPass) {
      onToast(
        isBn
          ? 'বর্তমান লগইন পাসওয়ার্ড লিখুন'
          : 'Please enter your current login password'
      );
      return;
    }
    if (newPass.length < 6) {
      onToast(
        isBn
          ? 'নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে'
          : 'New password must be at least 6 characters'
      );
      return;
    }
    if (newPass !== confirmPass) {
      onToast(
        isBn ? 'নতুন পাসওয়ার্ড মেলেনি' : 'New passwords do not match'
      );
      return;
    }
    const ok = onChangePassword(oldPass, newPass);
    if (ok) {
      setOldPass('');
      setNewPass('');
      setConfirmPass('');
      setSubView('center');
    }
  };

  /* -------------------- CHANGE AVATAR SUBVIEW -------------------- */
  if (subView === 'avatar') {
    return (
      <div className="relative w-full h-full flex flex-col bg-[#F7F8FF]">
        <div className="relative h-[48px] shrink-0 bg-white flex items-center justify-between px-3">
          <button
            type="button"
            aria-label="Back"
            onClick={() => setSubView('center')}
            className="w-8 h-8 flex items-center justify-center text-[#1E2637] cursor-pointer z-10"
          >
            <ChevronLeft size={22} strokeWidth={1.9} />
          </button>
          <span className="absolute left-1/2 -translate-x-1/2 text-[17px] font-medium text-[#1E2637] whitespace-nowrap">
            {isBn ? 'অ্যাভাটার পরিবর্তন' : 'Change avatar'}
          </span>
          <span className="w-8" />
        </div>

        <div className="flex-1 overflow-y-auto px-3.5 py-3.5">
          <div className="grid grid-cols-3 gap-3 pb-4">
            {AVATAR_OPTIONS.map((src, idx) => {
              const selected = avatarSrc === src;
              return (
                <button
                  key={src}
                  type="button"
                  aria-label={`Select avatar ${idx + 1}`}
                  onClick={() => onSaveAvatar(src)}
                  className={`relative aspect-square rounded-[10px] overflow-hidden cursor-pointer transition-transform active:scale-[0.97] ${
                    selected
                      ? 'border-[2.5px] border-[#FA6160]'
                      : 'border border-transparent'
                  }`}
                >
                  <img
                    src={src}
                    alt={`Avatar ${idx + 1}`}
                    draggable={false}
                    className="w-full h-full object-cover select-none pointer-events-none"
                  />
                  {selected && (
                    <span
                      aria-hidden="true"
                      className="absolute right-1.5 bottom-1.5 w-[21px] h-[21px] rounded-full bg-[#FA6160] flex items-center justify-center text-white shadow-sm"
                    >
                      <Check size={13} strokeWidth={3} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  /* -------------------- CHANGE LOGIN PASSWORD SUBVIEW -------------------- */
  if (subView === 'password') {
    return (
      <div className="relative w-full h-full flex flex-col bg-[#F7F8FF]">
        <div className="relative h-[48px] shrink-0 bg-white flex items-center justify-between px-3">
          <button
            type="button"
            aria-label="Back"
            onClick={() => setSubView('center')}
            className="w-8 h-8 flex items-center justify-center text-[#1E2637] cursor-pointer z-10"
          >
            <ChevronLeft size={22} strokeWidth={1.9} />
          </button>
          <span className="absolute left-1/2 -translate-x-1/2 text-[17px] font-medium text-[#1E2637] whitespace-nowrap">
            {isBn ? 'লগইন পাসওয়ার্ড পরিবর্তন' : 'Change login password'}
          </span>
          <span className="w-8" />
        </div>

        <form
          onSubmit={handleSavePassword}
          className="flex-1 overflow-y-auto px-4 pt-6 pb-8 flex flex-col"
        >
          <div className="space-y-5">
            {/* Current Login Password */}
            <div>
              <label className="flex items-center gap-2.5 text-[15px] text-[#1E2637] mb-2.5">
                <CoralPadlock />
                <span>{isBn ? 'লগইন পাসওয়ার্ড' : 'Login password'}</span>
              </label>
              <div className="flex items-center h-[48px] bg-white rounded-[10px] px-4">
                <input
                  type={showOld ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={oldPass}
                  onChange={(e) => setOldPass(e.target.value)}
                  placeholder={isBn ? 'লগইন পাসওয়ার্ড' : 'Login password'}
                  className="flex-1 min-w-0 bg-transparent text-[15px] text-[#1E2637] placeholder:text-[#A8B0C2] outline-none"
                />
                <button
                  type="button"
                  aria-label={showOld ? 'Hide password' : 'Show password'}
                  onClick={() => setShowOld((p) => !p)}
                  className="ml-2 text-[#B5BCCB] cursor-pointer"
                >
                  {showOld ? <Eye size={19} strokeWidth={1.6} /> : <EyeOff size={19} strokeWidth={1.6} />}
                </button>
              </div>
            </div>

            {/* New Login Password */}
            <div>
              <label className="flex items-center gap-2.5 text-[15px] text-[#1E2637] mb-2.5">
                <CoralPadlock />
                <span>{isBn ? 'নতুন লগইন পাসওয়ার্ড' : 'New login password'}</span>
              </label>
              <div className="flex items-center h-[48px] bg-white rounded-[10px] px-4">
                <input
                  type={showNew ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  placeholder={isBn ? 'নতুন লগইন পাসওয়ার্ড' : 'New login password'}
                  className="flex-1 min-w-0 bg-transparent text-[15px] text-[#1E2637] placeholder:text-[#A8B0C2] outline-none"
                />
                <button
                  type="button"
                  aria-label={showNew ? 'Hide password' : 'Show password'}
                  onClick={() => setShowNew((p) => !p)}
                  className="ml-2 text-[#B5BCCB] cursor-pointer"
                >
                  {showNew ? <Eye size={19} strokeWidth={1.6} /> : <EyeOff size={19} strokeWidth={1.6} />}
                </button>
              </div>
            </div>

            {/* Confirm New Password */}
            <div>
              <label className="flex items-center gap-2.5 text-[15px] text-[#1E2637] mb-2.5">
                <CoralPadlock />
                <span>{isBn ? 'নতুন পাসওয়ার্ড নিশ্চিত করুন' : 'Confirm new password'}</span>
              </label>
              <div className="flex items-center h-[48px] bg-white rounded-[10px] px-4">
                <input
                  type={showConfirm ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPass}
                  onChange={(e) => setConfirmPass(e.target.value)}
                  placeholder={isBn ? 'নতুন পাসওয়ার্ড নিশ্চিত করুন' : 'Confirm new password'}
                  className="flex-1 min-w-0 bg-transparent text-[15px] text-[#1E2637] placeholder:text-[#A8B0C2] outline-none"
                />
                <button
                  type="button"
                  aria-label={showConfirm ? 'Hide password' : 'Show password'}
                  onClick={() => setShowConfirm((p) => !p)}
                  className="ml-2 text-[#B5BCCB] cursor-pointer"
                >
                  {showConfirm ? (
                    <Eye size={19} strokeWidth={1.6} />
                  ) : (
                    <EyeOff size={19} strokeWidth={1.6} />
                  )}
                </button>
              </div>
            </div>

            {/* Forgot password link */}
            <div className="flex justify-end pt-0.5">
              <button
                type="button"
                onClick={() =>
                  onForgotPassword
                    ? onForgotPassword()
                    : onToast(
                        isBn
                          ? 'পাসওয়ার্ড রিসেট করতে কাস্টমার সার্ভিসে যোগাযোগ করুন'
                          : 'Please contact Customer Service to reset password'
                      )
                }
                className="inline-flex items-center gap-1 text-[13.5px] text-[#6C7589] cursor-pointer active:opacity-70"
              >
                <span>
                  {isBn
                    ? 'পুরনো লগইন পাসওয়ার্ড ভুলে গেছেন'
                    : 'Forgot original login password'}
                </span>
                <ChevronRight size={15} />
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="mt-14 mx-auto w-[86%] h-[46px] rounded-full text-white text-[16px] font-semibold cursor-pointer active:opacity-90 shadow-[0_4px_12px_rgba(250,97,96,0.28)]"
            style={{
              background: 'linear-gradient(90deg, #FA6160 0%, #FF8E7E 100%)',
            }}
          >
            {isBn ? 'পরিবর্তন সংরক্ষণ করুন' : 'Save changes'}
          </button>
        </form>
      </div>
    );
  }

  /* -------------------- MAIN SETTINGS CENTER -------------------- */
  return (
    <div className="relative w-full h-full flex flex-col bg-[#F7F8FF] overflow-hidden">
      <div className="flex-1 overflow-y-auto pb-8">
        {/* Coral curved header arch */}
        <div
          className="relative w-full h-[176px] rounded-b-[28px] shrink-0"
          style={{
            background:
              'linear-gradient(90deg, #FA5F5E 0%, #FB7973 50%, #FF9689 100%)',
          }}
        >
          <div className="relative h-[48px] flex items-center justify-between px-3 text-white">
            <button
              type="button"
              aria-label="Back"
              onClick={onBack}
              className="w-8 h-8 flex items-center justify-center text-white cursor-pointer z-10"
            >
              <ChevronLeft size={23} strokeWidth={1.9} />
            </button>
            <span className="absolute left-1/2 -translate-x-1/2 text-[17.5px] font-medium whitespace-nowrap">
              {isBn ? 'সেটিংস সেন্টার' : 'Settings Center'}
            </span>
            <span className="w-8" />
          </div>
        </div>

        {/* Floating white profile card */}
        <div className="relative z-10 -mt-[120px] mx-3.5 bg-white rounded-[12px] px-4 shadow-[0_3px_14px_rgba(30,38,55,0.05)]">
          {/* Avatar row */}
          <button
            type="button"
            onClick={() => setSubView('avatar')}
            className="w-full py-4 flex items-center justify-between cursor-pointer active:opacity-80"
          >
            <img
              src={avatarSrc}
              alt="Avatar"
              draggable={false}
              className="w-[70px] h-[70px] rounded-full object-cover shrink-0 bg-[#F3F4F8]"
            />
            <div className="flex items-center gap-2 text-[#7A8499] text-[14.5px]">
              <span>{isBn ? 'অ্যাভাটার পরিবর্তন' : 'Change avatar'}</span>
              <ChevronRight size={17} strokeWidth={1.7} />
            </div>
          </button>

          {/* Nickname row */}
          <button
            type="button"
            onClick={openNicknameModal}
            className="w-full h-[56px] flex items-center justify-between border-b border-[#F2F3F8] cursor-pointer active:opacity-80"
          >
            <span className="text-[15px] text-[#7A8499]">
              {isBn ? 'নিকনেম' : 'Nickname'}
            </span>
            <div className="flex items-center gap-2 min-w-0 max-w-[68%]">
              <span className="text-[15px] text-[#1E2637] truncate">
                {nickname}
              </span>
              <ChevronRight
                size={17}
                strokeWidth={1.7}
                className="text-[#7A8499] shrink-0"
              />
            </div>
          </button>

          {/* UID row */}
          <div className="w-full h-[56px] flex items-center justify-between">
            <span className="text-[15px] text-[#7A8499]">UID</span>
            <button
              type="button"
              onClick={onCopyUid}
              className="flex items-center gap-2 text-[#1E2637] text-[15px] tabular-nums cursor-pointer active:opacity-75"
            >
              <span>{uid}</span>
              <CoralCopyIcon />
            </button>
          </div>
        </div>

        {/* Security information heading */}
        <div className="mt-6 mb-3 px-4 flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="w-[3.5px] h-[16px] rounded-full bg-[#FA6160]"
          />
          <h2 className="text-[17px] font-semibold text-[#1E2637] leading-none">
            {isBn ? 'সিকিউরিটি ইনফরমেশন' : 'Security information'}
          </h2>
        </div>

        {/* Security rows */}
        <div className="px-3.5 space-y-3">
          {/* Login password */}
          <button
            type="button"
            onClick={() => setSubView('password')}
            className="w-full h-[68px] bg-white rounded-[12px] px-4 flex items-center justify-between shadow-[0_2px_10px_rgba(30,38,55,0.03)] cursor-pointer active:opacity-85"
          >
            <div className="flex items-center gap-3.5">
              <img
                src={LOCK_CARD_ICON}
                alt=""
                draggable={false}
                className="w-[36px] h-[36px] rounded-[8px] object-contain shrink-0"
              />
              <span className="text-[15.5px] text-[#1E2637]">
                {isBn ? 'লগইন পাসওয়ার্ড' : 'Login password'}
              </span>
            </div>
            <div className="flex items-center gap-2 text-[#7A8499] text-[14.5px]">
              <span>{isBn ? 'এডিট' : 'Edit'}</span>
              <ChevronRight size={17} strokeWidth={1.7} />
            </div>
          </button>

          {/* Bind mailbox */}
          <button
            type="button"
            onClick={openEmailModal}
            className="w-full h-[68px] bg-white rounded-[12px] px-4 flex items-center justify-between shadow-[0_2px_10px_rgba(30,38,55,0.03)] cursor-pointer active:opacity-85"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <img
                src={MAIL_CARD_ICON}
                alt=""
                draggable={false}
                className="w-[36px] h-[36px] rounded-[8px] object-contain shrink-0"
              />
              <span className="text-[15.5px] text-[#1E2637] truncate">
                {isBn ? 'মেইলবক্স যুক্ত করুন' : 'Bind mailbox'}
              </span>
            </div>
            <div className="flex items-center gap-2 text-[#7A8499] text-[14.5px] shrink-0 max-w-[46%]">
              <span className="truncate">
                {email ? maskEmail(email) : isBn ? 'যুক্ত করুন' : 'to bind'}
              </span>
              <ChevronRight size={17} strokeWidth={1.7} />
            </div>
          </button>
        </div>
      </div>

      {/* -------------------- CHANGE NICKNAME MODAL (c0840ea7.jpg) -------------------- */}
      {nicknameOpen && (
        <div className="absolute inset-0 z-50 bg-black/45 flex flex-col items-center justify-center px-5">
          <div className="w-full max-w-[376px] rounded-[14px] bg-[#FA6460] p-2.5 shadow-2xl">
            {/* Coral header with flanking horizontal lines */}
            <div className="flex items-center justify-center gap-3.5 pt-1.5 pb-3 px-2">
              <span className="flex-1 h-[1px] bg-white/55" />
              <span className="text-white text-[18px] font-semibold whitespace-nowrap">
                {isBn ? 'নিকনেম পরিবর্তন' : 'Change Nickname'}
              </span>
              <span className="flex-1 h-[1px] bg-white/55" />
            </div>

            {/* Inner white panel */}
            <form
              onSubmit={handleConfirmNickname}
              className="rounded-[10px] bg-white px-4 pt-5 pb-5 min-h-[264px] flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center gap-2 mb-3.5">
                  <img
                    src={USER_ICON}
                    alt=""
                    draggable={false}
                    className="w-[22px] h-[22px] object-contain shrink-0"
                  />
                  <span className="text-[15.5px] font-medium text-[#1E2637]">
                    {isBn ? 'নিকনেম' : 'Nickname'}
                  </span>
                </div>
                <input
                  type="text"
                  maxLength={20}
                  autoFocus
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  placeholder={isBn ? 'নতুন নাম লিখুন' : 'Enter nickname'}
                  className="w-full h-[46px] rounded-[10px] bg-[#F5F6FA] px-4 text-[15px] text-[#1E2637] outline-none focus:ring-1 focus:ring-[#FA6160]/40"
                />
              </div>

              <button
                type="submit"
                className="w-full h-[44px] rounded-full text-white text-[15.5px] font-semibold cursor-pointer active:opacity-90"
                style={{
                  background:
                    'linear-gradient(90deg, #FA6160 0%, #FF8E7E 100%)',
                }}
              >
                {isBn ? 'নিশ্চিত করুন' : 'Confirm'}
              </button>
            </form>
          </div>

          <button
            type="button"
            aria-label="Close"
            onClick={() => setNicknameOpen(false)}
            className="mt-5 w-[30px] h-[30px] rounded-full border-[1.5px] border-white flex items-center justify-center text-white cursor-pointer active:opacity-75"
          >
            <X size={17} strokeWidth={2} />
          </button>
        </div>
      )}

      {/* -------------------- BIND MAILBOX MODAL -------------------- */}
      {emailOpen && (
        <div className="absolute inset-0 z-50 bg-black/45 flex flex-col items-center justify-center px-5">
          <div className="w-full max-w-[376px] rounded-[14px] bg-[#FA6460] p-2.5 shadow-2xl">
            <div className="flex items-center justify-center gap-3.5 pt-1.5 pb-3 px-2">
              <span className="flex-1 h-[1px] bg-white/55" />
              <span className="text-white text-[18px] font-semibold whitespace-nowrap">
                {isBn ? 'মেইলবক্স যুক্ত করুন' : 'Bind mailbox'}
              </span>
              <span className="flex-1 h-[1px] bg-white/55" />
            </div>

            <form
              onSubmit={handleConfirmEmail}
              className="rounded-[10px] bg-white px-4 pt-5 pb-5 min-h-[264px] flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center gap-2 mb-3.5">
                  <span className="w-[22px] h-[22px] rounded-full bg-[#FFE6E5] flex items-center justify-center text-[#FA6160]">
                    <Mail size={13} strokeWidth={2.2} />
                  </span>
                  <span className="text-[15.5px] font-medium text-[#1E2637]">
                    {isBn ? 'ইমেইল ঠিকানা' : 'Email address'}
                  </span>
                </div>
                <input
                  type="email"
                  autoFocus
                  value={draftEmail}
                  onChange={(e) => setDraftEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full h-[46px] rounded-[10px] bg-[#F5F6FA] px-4 text-[15px] text-[#1E2637] outline-none focus:ring-1 focus:ring-[#FA6160]/40"
                />
              </div>

              <button
                type="submit"
                className="w-full h-[44px] rounded-full text-white text-[15.5px] font-semibold cursor-pointer active:opacity-90"
                style={{
                  background:
                    'linear-gradient(90deg, #FA6160 0%, #FF8E7E 100%)',
                }}
              >
                {isBn ? 'নিশ্চিত করুন' : 'Confirm'}
              </button>
            </form>
          </div>

          <button
            type="button"
            aria-label="Close"
            onClick={() => setEmailOpen(false)}
            className="mt-5 w-[30px] h-[30px] rounded-full border-[1.5px] border-white flex items-center justify-center text-white cursor-pointer active:opacity-75"
          >
            <X size={17} strokeWidth={2} />
          </button>
        </div>
      )}
    </div>
  );
};
