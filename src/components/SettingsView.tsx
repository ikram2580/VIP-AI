import React, { useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  User,
  X,
} from 'lucide-react';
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
export const AVATAR_OPTIONS: string[] = [
  `${BASE}assets/neox/avatars/av-1.png`,
  `${BASE}assets/neox/avatars/av-2.jpg`,
  `${BASE}assets/neox/avatars/av-3.png`,
  `${BASE}assets/neox/avatars/av-4.png`,
  `${BASE}assets/neox/avatars/av-5.png`,
  `${BASE}assets/neox/avatars/av-6.png`,
  `${BASE}assets/neox/avatars/av-7.png`,
  `${BASE}assets/neox/avatars/av-8.png`,
];

const BTN_GRADIENT =
  'linear-gradient(90deg, #E879F9 0%, #9F67FA 52%, #6366F1 100%)';

function maskEmail(email: string): string {
  const trimmed = email.trim();
  const at = trimmed.indexOf('@');
  if (at <= 0) return trimmed;
  const local = trimmed.slice(0, at);
  const domain = trimmed.slice(at);
  if (local.length <= 2) return `${local[0]}***${domain}`;
  return `${local.slice(0, 2)}***${local.slice(-1)}${domain}`;
}

const SolidCopyIcon: React.FC = () => (
  <svg
    viewBox="0 0 24 24"
    aria-hidden="true"
    className="w-[16px] h-[16px] shrink-0 fill-[#C8C8CE]"
  >
    <path d="M16 1H6C4.9 1 4 1.9 4 3v12h2V3h10V1zm3 4H10C8.9 5 8 5.9 8 7v14c0 1.1.9 2 2 2h9c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2z" />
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

  // Modals inside Account & Security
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

  /* -------------------- CHANGE AVATAR SUBVIEW (NeoX Dark) -------------------- */
  if (subView === 'avatar') {
    return (
      <div className="relative w-full h-full flex flex-col bg-[#131313] select-none">
        <header className="relative h-[54px] shrink-0 bg-[#1F1F1F] flex items-center justify-between px-3">
          <button
            type="button"
            aria-label="Back"
            onClick={() => setSubView('center')}
            className="w-9 h-9 -ml-1 flex items-center justify-center text-white rounded-full active:bg-white/10 cursor-pointer z-10"
          >
            <ChevronLeft size={26} strokeWidth={2.2} />
          </button>
          <span className="absolute left-1/2 -translate-x-1/2 text-[18px] font-bold text-white whitespace-nowrap">
            {isBn ? 'অ্যাভাটার পরিবর্তন' : 'Change Avatar'}
          </span>
          <span className="w-9" />
        </header>

        <div className="flex-1 overflow-y-auto px-4 pt-5 pb-6">
          <div className="grid grid-cols-4 gap-3.5">
            {AVATAR_OPTIONS.map((src, idx) => {
              const selected = avatarSrc === src;
              return (
                <button
                  key={src}
                  type="button"
                  aria-label={`Select avatar ${idx + 1}`}
                  onClick={() => onSaveAvatar(src)}
                  className="relative aspect-square rounded-full p-[2px] cursor-pointer transition-transform active:scale-95"
                  style={{
                    background: selected ? '#A78BFA' : 'rgba(167,139,250,0.35)',
                  }}
                >
                  <img
                    src={src}
                    alt={`Avatar ${idx + 1}`}
                    draggable={false}
                    className="w-full h-full rounded-full object-cover select-none pointer-events-none"
                  />
                  {selected && (
                    <span
                      aria-hidden="true"
                      className="absolute right-0 bottom-0 w-[22px] h-[22px] rounded-full bg-[#18B661] border-2 border-[#131313] flex items-center justify-center text-white shadow"
                    >
                      <Check size={12} strokeWidth={3.2} />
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

  /* -------------------- CHANGE LOGIN PASSWORD SUBVIEW (NeoX Dark) -------------------- */
  if (subView === 'password') {
    return (
      <div className="relative w-full h-full flex flex-col bg-[#131313] select-none">
        <header className="relative h-[54px] shrink-0 bg-[#1F1F1F] flex items-center justify-between px-3">
          <button
            type="button"
            aria-label="Back"
            onClick={() => setSubView('center')}
            className="w-9 h-9 -ml-1 flex items-center justify-center text-white rounded-full active:bg-white/10 cursor-pointer z-10"
          >
            <ChevronLeft size={26} strokeWidth={2.2} />
          </button>
          <span className="absolute left-1/2 -translate-x-1/2 text-[18px] font-bold text-white whitespace-nowrap">
            {isBn ? 'লগইন পাসওয়ার্ড পরিবর্তন' : 'Change Password'}
          </span>
          <span className="w-9" />
        </header>

        <form
          onSubmit={handleSavePassword}
          className="flex-1 overflow-y-auto px-4 pt-6 pb-8 flex flex-col"
        >
          <div className="space-y-5">
            <div>
              <label className="flex items-center gap-2 text-[14.5px] text-[#E5E5EC] mb-2">
                <Lock size={17} className="text-[#A78BFA]" />
                <span>{isBn ? 'বর্তমান পাসওয়ার্ড' : 'Current password'}</span>
              </label>
              <div className="flex items-center h-[48px] bg-[#1F1F1F] border border-[#2B2B2E] rounded-[12px] px-4 focus-within:border-[#A78BFA]">
                <input
                  type={showOld ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={oldPass}
                  onChange={(e) => setOldPass(e.target.value)}
                  placeholder={isBn ? 'বর্তমান পাসওয়ার্ড লিখুন' : 'Enter current password'}
                  className="flex-1 min-w-0 bg-transparent text-[15px] text-white placeholder:text-[#73737D] outline-none"
                />
                <button
                  type="button"
                  aria-label={showOld ? 'Hide password' : 'Show password'}
                  onClick={() => setShowOld((p) => !p)}
                  className="ml-2 text-[#8E8E98] cursor-pointer"
                >
                  {showOld ? <Eye size={19} strokeWidth={1.7} /> : <EyeOff size={19} strokeWidth={1.7} />}
                </button>
              </div>
            </div>

            <div>
              <label className="flex items-center gap-2 text-[14.5px] text-[#E5E5EC] mb-2">
                <Lock size={17} className="text-[#A78BFA]" />
                <span>{isBn ? 'নতুন পাসওয়ার্ড' : 'New password'}</span>
              </label>
              <div className="flex items-center h-[48px] bg-[#1F1F1F] border border-[#2B2B2E] rounded-[12px] px-4 focus-within:border-[#A78BFA]">
                <input
                  type={showNew ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={newPass}
                  onChange={(e) => setNewPass(e.target.value)}
                  placeholder={isBn ? 'নতুন পাসওয়ার্ড লিখুন' : 'Enter new password'}
                  className="flex-1 min-w-0 bg-transparent text-[15px] text-white placeholder:text-[#73737D] outline-none"
                />
                <button
                  type="button"
                  aria-label={showNew ? 'Hide password' : 'Show password'}
                  onClick={() => setShowNew((p) => !p)}
                  className="ml-2 text-[#8E8E98] cursor-pointer"
                >
                  {showNew ? <Eye size={19} strokeWidth={1.7} /> : <EyeOff size={19} strokeWidth={1.7} />}
                </button>
              </div>
            </div>

            <div>
              <label className="flex items-center gap-2 text-[14.5px] text-[#E5E5EC] mb-2">
                <Lock size={17} className="text-[#A78BFA]" />
                <span>{isBn ? 'নতুন পাসওয়ার্ড নিশ্চিত করুন' : 'Confirm new password'}</span>
              </label>
              <div className="flex items-center h-[48px] bg-[#1F1F1F] border border-[#2B2B2E] rounded-[12px] px-4 focus-within:border-[#A78BFA]">
                <input
                  type={showConfirm ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPass}
                  onChange={(e) => setConfirmPass(e.target.value)}
                  placeholder={isBn ? 'আবার নতুন পাসওয়ার্ড লিখুন' : 'Re-enter new password'}
                  className="flex-1 min-w-0 bg-transparent text-[15px] text-white placeholder:text-[#73737D] outline-none"
                />
                <button
                  type="button"
                  aria-label={showConfirm ? 'Hide password' : 'Show password'}
                  onClick={() => setShowConfirm((p) => !p)}
                  className="ml-2 text-[#8E8E98] cursor-pointer"
                >
                  {showConfirm ? (
                    <Eye size={19} strokeWidth={1.7} />
                  ) : (
                    <EyeOff size={19} strokeWidth={1.7} />
                  )}
                </button>
              </div>
            </div>

            <div className="flex justify-end pt-0.5">
              <button
                type="button"
                onClick={() =>
                  onForgotPassword
                    ? onForgotPassword()
                    : onToast(
                        isBn
                          ? 'পাসওয়ার্ড রিসেট করতে সাপোর্টে যোগাযোগ করুন'
                          : 'Please contact Live Support to reset password'
                      )
                }
                className="inline-flex items-center gap-1 text-[13.5px] text-[#EAC017] cursor-pointer active:opacity-75"
              >
                <span>
                  {isBn
                    ? 'পাসওয়ার্ড ভুলে গেছেন?'
                    : 'Forgot login password?'}
                </span>
                <ChevronRight size={15} />
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="mt-12 w-full h-[46px] rounded-full text-white text-[15.5px] font-semibold cursor-pointer active:scale-[0.98] shadow-[0_6px_18px_rgba(147,76,245,0.35)]"
            style={{ background: BTN_GRADIENT }}
          >
            {isBn ? 'সংরক্ষণ করুন' : 'Save Changes'}
          </button>
        </form>
      </div>
    );
  }

  /* -------------------- MAIN ACCOUNT & SECURITY (100% NeoX Dark) -------------------- */
  return (
    <div className="relative w-full h-full flex flex-col bg-[#131313] overflow-hidden select-none">
      <header className="relative h-[54px] shrink-0 bg-[#1F1F1F] flex items-center justify-between px-3">
        <button
          type="button"
          aria-label="Back"
          onClick={onBack}
          className="w-9 h-9 -ml-1 flex items-center justify-center text-white rounded-full active:bg-white/10 cursor-pointer z-10"
        >
          <ChevronLeft size={26} strokeWidth={2.2} />
        </button>
        <span className="absolute left-1/2 -translate-x-1/2 text-[18px] font-bold text-white whitespace-nowrap">
          {isBn ? 'অ্যাকাউন্ট ও নিরাপত্তা' : 'Account & Security'}
        </span>
        <span className="w-9" />
      </header>

      <div className="flex-1 overflow-y-auto px-[14px] pt-4 pb-8 space-y-4">
        {/* Profile Card — pure NeoX dark surface, zero old banner */}
        <div className="bg-[#1F1F1F] border border-[#2B2B2E] rounded-[14px] px-4 divide-y divide-[#2B2B2E]">
          <button
            type="button"
            onClick={() => setSubView('avatar')}
            className="w-full py-3.5 flex items-center justify-between cursor-pointer active:opacity-80"
          >
            <img
              src={avatarSrc}
              alt="Avatar"
              draggable={false}
              className="w-[56px] h-[56px] rounded-full object-cover shrink-0 ring-2 ring-[#A78BFA]/50"
            />
            <div className="flex items-center gap-1.5 text-[#A0A0AA] text-[14px]">
              <span>{isBn ? 'অ্যাভাটার পরিবর্তন' : 'Change Avatar'}</span>
              <ChevronRight size={17} strokeWidth={1.8} />
            </div>
          </button>

          <button
            type="button"
            onClick={openNicknameModal}
            className="w-full h-[54px] flex items-center justify-between cursor-pointer active:opacity-80"
          >
            <span className="text-[14.5px] text-[#A0A0AA]">
              {isBn ? 'ডাকনাম' : 'Nickname'}
            </span>
            <div className="flex items-center gap-1.5 min-w-0 max-w-[68%]">
              <span className="text-[14.5px] text-white font-medium truncate">
                {nickname}
              </span>
              <ChevronRight size={17} strokeWidth={1.8} className="text-[#A0A0AA] shrink-0" />
            </div>
          </button>

          <div className="w-full h-[54px] flex items-center justify-between">
            <span className="text-[14.5px] text-[#A0A0AA]">UID</span>
            <button
              type="button"
              onClick={onCopyUid}
              className="flex items-center gap-2 text-white text-[14.5px] font-medium tabular-nums cursor-pointer active:opacity-75"
            >
              <span>{uid}</span>
              <SolidCopyIcon />
            </button>
          </div>
        </div>

        {/* Security Card */}
        <div className="bg-[#1F1F1F] border border-[#2B2B2E] rounded-[14px] px-4 divide-y divide-[#2B2B2E]">
          <button
            type="button"
            onClick={() => setSubView('password')}
            className="w-full h-[60px] flex items-center justify-between cursor-pointer active:opacity-80"
          >
            <div className="flex items-center gap-3">
              <span className="w-[34px] h-[34px] rounded-[9px] bg-gradient-to-br from-[#E879F9] via-[#9F67FA] to-[#6366F1] flex items-center justify-center shrink-0">
                <Lock size={17} className="text-white" strokeWidth={2} />
              </span>
              <span className="text-[15px] text-white">
                {isBn ? 'লগইন পাসওয়ার্ড' : 'Login Password'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[#A0A0AA] text-[14px]">
              <span>{isBn ? 'পরিবর্তন' : 'Edit'}</span>
              <ChevronRight size={17} strokeWidth={1.8} />
            </div>
          </button>

          <button
            type="button"
            onClick={openEmailModal}
            className="w-full h-[60px] flex items-center justify-between cursor-pointer active:opacity-80"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-[34px] h-[34px] rounded-[9px] bg-gradient-to-br from-[#E879F9] via-[#9F67FA] to-[#6366F1] flex items-center justify-center shrink-0">
                <Mail size={17} className="text-white" strokeWidth={2} />
              </span>
              <span className="text-[15px] text-white truncate">
                {isBn ? 'ইমেইল যুক্ত করুন' : 'Bind Email'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[#A0A0AA] text-[14px] shrink-0 max-w-[46%]">
              <span className="truncate">
                {email ? maskEmail(email) : isBn ? 'যুক্ত করুন' : 'Unbound'}
              </span>
              <ChevronRight size={17} strokeWidth={1.8} />
            </div>
          </button>
        </div>
      </div>

      {/* -------------------- CHANGE NICKNAME MODAL (NeoX Dark) -------------------- */}
      {nicknameOpen && (
        <div
          className="fixed md:absolute inset-0 z-50 bg-black/70 flex flex-col items-center justify-center px-5"
          onClick={() => setNicknameOpen(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleConfirmNickname}
            className="w-full max-w-[350px] rounded-[16px] bg-[#1F1F1F] border border-[#2B2B2E] px-5 pt-6 pb-6 shadow-2xl"
          >
            <h3 className="text-[19px] font-semibold text-white text-center">
              {isBn ? 'ডাকনাম পরিবর্তন' : 'Change Information'}
            </h3>

            <div className="mt-6">
              <div className="flex items-center gap-2 mb-2.5">
                <User size={18} className="text-[#A78BFA] shrink-0" strokeWidth={2} />
                <span className="text-[14.5px] text-[#E5E5EC]">
                  {isBn ? 'ডাকনাম' : 'Nickname'}
                </span>
              </div>
              <input
                type="text"
                maxLength={20}
                autoFocus
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                placeholder={isBn ? 'নতুন ডাকনাম লিখুন' : 'Enter nickname'}
                className="w-full h-[46px] rounded-[10px] bg-[#151518] border border-[#32323A] px-4 text-[15px] text-white placeholder:text-[#73737D] outline-none focus:border-[#A78BFA]"
              />
            </div>

            <button
              type="submit"
              className="mt-6 w-full h-[46px] rounded-full text-white text-[15.5px] font-medium cursor-pointer active:scale-[0.98]"
              style={{ background: BTN_GRADIENT }}
            >
              {isBn ? 'নিশ্চিত করুন' : 'Confirm'}
            </button>
          </form>

          <button
            type="button"
            aria-label="Close"
            onClick={() => setNicknameOpen(false)}
            className="mt-5 w-9 h-9 rounded-full border-2 border-white/85 flex items-center justify-center text-white cursor-pointer active:opacity-75"
          >
            <X size={18} strokeWidth={2.2} />
          </button>
        </div>
      )}

      {/* -------------------- BIND EMAIL MODAL (NeoX Dark) -------------------- */}
      {emailOpen && (
        <div
          className="fixed md:absolute inset-0 z-50 bg-black/70 flex flex-col items-center justify-center px-5"
          onClick={() => setEmailOpen(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleConfirmEmail}
            className="w-full max-w-[350px] rounded-[16px] bg-[#1F1F1F] border border-[#2B2B2E] px-5 pt-6 pb-6 shadow-2xl"
          >
            <h3 className="text-[19px] font-semibold text-white text-center">
              {isBn ? 'ইমেইল যুক্ত করুন' : 'Bind Email'}
            </h3>

            <div className="mt-6">
              <div className="flex items-center gap-2 mb-2.5">
                <Mail size={18} className="text-[#A78BFA] shrink-0" strokeWidth={2} />
                <span className="text-[14.5px] text-[#E5E5EC]">
                  {isBn ? 'ইমেইল ঠিকানা' : 'Email address'}
                </span>
              </div>
              <input
                type="email"
                autoFocus
                value={draftEmail}
                onChange={(e) => setDraftEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full h-[46px] rounded-[10px] bg-[#151518] border border-[#32323A] px-4 text-[15px] text-white placeholder:text-[#73737D] outline-none focus:border-[#A78BFA]"
              />
            </div>

            <button
              type="submit"
              className="mt-6 w-full h-[46px] rounded-full text-white text-[15.5px] font-medium cursor-pointer active:scale-[0.98]"
              style={{ background: BTN_GRADIENT }}
            >
              {isBn ? 'নিশ্চিত করুন' : 'Confirm'}
            </button>
          </form>

          <button
            type="button"
            aria-label="Close"
            onClick={() => setEmailOpen(false)}
            className="mt-5 w-9 h-9 rounded-full border-2 border-white/85 flex items-center justify-center text-white cursor-pointer active:opacity-75"
          >
            <X size={18} strokeWidth={2.2} />
          </button>
        </div>
      )}
    </div>
  );
};
