import React, { useState } from 'react';
import { ChevronLeft, Copy } from 'lucide-react';
import type { Lang } from './WinGoView';

interface SettingsViewProps {
  lang: Lang;
  uid: string;
  nickname: string;
  vipLevel: number;
  avatarSrc: string;
  onSaveNickname: (nextName: string) => void;
  onCopyUid: () => void;
  onBack: () => void;
  onToast: (msg: string) => void;
}

const BASE = import.meta.env.BASE_URL;
const VIP0_BADGE_IMG = `${BASE}assets/vip0-badge.png`;

export const SettingsView: React.FC<SettingsViewProps> = ({
  lang,
  uid,
  nickname,
  vipLevel,
  avatarSrc,
  onSaveNickname,
  onCopyUid,
  onBack,
  onToast,
}) => {
  const isBn = lang === 'bn';
  const [draftName, setDraftName] = useState(nickname);

  const handleSave = (e: React.FormEvent) => {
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
  };

  return (
    <div className="relative w-full h-full flex flex-col bg-[#F7F8FF]">
      <div className="relative h-[48px] shrink-0 bg-white flex items-center justify-between px-3 border-b border-[#EFEFF6]">
        <button
          type="button"
          aria-label="Back"
          onClick={onBack}
          className="w-8 h-8 flex items-center justify-center text-[#1E2637] cursor-pointer z-10"
        >
          <ChevronLeft size={21} strokeWidth={2} />
        </button>
        <span className="absolute left-1/2 -translate-x-1/2 text-[17px] font-medium text-[#1E2637] whitespace-nowrap">
          {isBn ? 'সেটিংস' : 'Settings'}
        </span>
        <span className="w-8" />
      </div>

      <div className="flex-1 overflow-y-auto px-3.5 py-3.5 space-y-3">
        {/* Profile Summary Card */}
        <div
          className="rounded-[12px] p-4 text-white flex items-center gap-3.5 shadow-[0_4px_14px_rgba(249,89,89,0.18)]"
          style={{
            background:
              'linear-gradient(95deg, #FB6A67 0%, #FD7E77 52%, #FF9588 100%)',
          }}
        >
          <img
            src={avatarSrc}
            alt=""
            draggable={false}
            className="w-[58px] h-[58px] rounded-full object-cover border-2 border-white/80 shrink-0"
          />
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[15.5px] font-semibold truncate">
                {nickname}
              </span>
              {vipLevel === 0 ? (
                <img
                  src={VIP0_BADGE_IMG}
                  alt="VIP0"
                  draggable={false}
                  className="h-[20px] w-auto shrink-0 object-contain"
                />
              ) : (
                <span className="shrink-0 inline-flex items-center h-[19px] px-2 rounded-full bg-[#F59E0B] text-white text-[10px] font-bold">
                  VIP{vipLevel}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={onCopyUid}
              className="w-fit h-[22px] px-2.5 rounded-full bg-[#FBA84A] text-white flex items-center gap-1.5 text-[11.5px] font-medium cursor-pointer active:opacity-85"
            >
              <span>UID</span>
              <span className="opacity-80">|</span>
              <span className="tabular-nums">{uid}</span>
              <Copy size={11} />
            </button>
          </div>
        </div>

        {/* Change Nickname Form */}
        <form
          onSubmit={handleSave}
          className="bg-white rounded-[12px] p-4 shadow-[0_1px_6px_rgba(30,38,55,0.04)] space-y-3"
        >
          <div className="flex items-center justify-between">
            <label
              htmlFor="settings-nickname"
              className="text-[13.5px] font-semibold text-[#1E2637]"
            >
              {isBn ? 'নিকনেম পরিবর্তন করুন' : 'Change nickname'}
            </label>
            <span className="text-[11px] text-[#9BA3B4]">
              {draftName.trim().length}/20
            </span>
          </div>
          <input
            id="settings-nickname"
            type="text"
            maxLength={20}
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            placeholder={isBn ? 'নতুন নাম লিখুন' : 'Enter new nickname'}
            className="w-full h-[44px] rounded-[8px] bg-[#F7F8FC] border border-[#E7EAF2] px-3.5 text-[14px] text-[#1E2637] outline-none focus:border-[#F95959]"
          />
          <button
            type="submit"
            className="w-full h-[42px] rounded-full bg-gradient-to-r from-[#F95959] to-[#FF8A7A] text-white text-[14.5px] font-semibold cursor-pointer active:opacity-90"
          >
            {isBn ? 'সংরক্ষণ করুন' : 'Save'}
          </button>
        </form>

        {/* Read-only Info Rows */}
        <div className="bg-white rounded-[12px] px-4 py-1 divide-y divide-[#F2F3F8] shadow-[0_1px_6px_rgba(30,38,55,0.04)] text-[13.5px]">
          <div className="h-[46px] flex items-center justify-between">
            <span className="text-[#6C7589]">UID</span>
            <button
              type="button"
              onClick={onCopyUid}
              className="flex items-center gap-1.5 text-[#1E2637] font-medium tabular-nums cursor-pointer"
            >
              <span>{uid}</span>
              <Copy size={13} className="text-[#9BA3B4]" />
            </button>
          </div>
          <div className="h-[46px] flex items-center justify-between">
            <span className="text-[#6C7589]">{isBn ? 'ভিআইপি লেভেল' : 'VIP Level'}</span>
            <span className="text-[#1E2637] font-medium">VIP{vipLevel}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
