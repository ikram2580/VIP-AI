import React, { useState } from 'react';
import { ChevronLeft, Mail, Trash2 } from 'lucide-react';
import type { Lang } from './WinGoView';

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  time: string;
}

interface NotificationViewProps {
  lang: Lang;
  notifications: NotificationItem[];
  onDelete: (id: string) => void;
  onBack: () => void;
}

const BASE = import.meta.env.BASE_URL;
const MEGAPHONE_IMG = `${BASE}assets/notif-megaphone.jpg`;

export const NotificationView: React.FC<NotificationViewProps> = ({
  lang,
  notifications,
  onDelete,
  onBack,
}) => {
  const isBn = lang === 'bn';
  const [tab, setTab] = useState<'notification' | 'information'>('notification');

  return (
    <div className="relative w-full h-full flex flex-col bg-[#F7F8FF] select-none">
      {/* Centered Header matching 6a6fca97.jpg & 9dc691c3.jpg */}
      <header className="relative shrink-0 h-[50px] bg-white px-3 flex items-center justify-between border-b border-[#EFEFF6]">
        <button
          type="button"
          aria-label="Back"
          onClick={onBack}
          className="w-9 h-9 -ml-1 flex items-center justify-center rounded-full text-[#1E2637] active:bg-[#F3F4F9] cursor-pointer z-10"
        >
          <ChevronLeft size={23} strokeWidth={1.9} />
        </button>
        <h1 className="absolute left-1/2 -translate-x-1/2 text-[17.5px] font-normal text-[#1E2637] whitespace-nowrap">
          {isBn ? 'নোটিফিকেশন' : 'Notification'}
        </h1>
        <span className="w-9" />
      </header>

      {/* Two-tab bar: Notification | Information */}
      <div className="shrink-0 px-3 pt-3 pb-2">
        <div className="grid grid-cols-2 rounded-[6px] overflow-hidden bg-white shadow-[0_1px_4px_rgba(30,38,55,0.03)]">
          <button
            type="button"
            onClick={() => setTab('notification')}
            className={`h-[40px] text-[14.5px] font-normal cursor-pointer transition-colors ${
              tab === 'notification'
                ? 'bg-[#FA5D5D] text-white'
                : 'bg-white text-[#6E778B]'
            }`}
          >
            {isBn ? 'নোটিফিকেশন' : 'Notification'}
          </button>
          <button
            type="button"
            onClick={() => setTab('information')}
            className={`h-[40px] text-[14.5px] font-normal cursor-pointer transition-colors ${
              tab === 'information'
                ? 'bg-[#FA5D5D] text-white'
                : 'bg-white text-[#6E778B]'
            }`}
          >
            {isBn ? 'ইনফরমেশন' : 'Information'}
          </button>
        </div>
      </div>

      {/* Tab Body */}
      <div className="flex-1 overflow-y-auto px-3 pt-1 pb-10 space-y-2.5">
        {tab === 'notification' ? (
          <>
            {notifications.map((n) => (
              <div
                key={n.id}
                className="bg-white rounded-[8px] px-3.5 py-3 shadow-[0_1px_5px_rgba(30,38,55,0.03)]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-[20px] h-[18px] rounded-[4px] bg-[#6E778B] text-white flex items-center justify-center shrink-0">
                      <Mail size={12} strokeWidth={2.2} />
                    </span>
                    <span className="text-[15px] font-semibold text-[#1E2637] truncate">
                      {n.title}
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label="Delete notification"
                    onClick={() => onDelete(n.id)}
                    className="text-[#F95959] p-0.5 cursor-pointer active:opacity-70 shrink-0"
                  >
                    <Trash2 size={18} strokeWidth={1.7} />
                  </button>
                </div>
                <div className="mt-1 text-[12px] text-[#9BA3B4] tabular-nums">
                  {n.time}
                </div>
                <p className="mt-2.5 text-[13px] leading-[1.48] text-[#6E778B]">
                  {n.body}
                </p>
              </div>
            ))}
            <div className="pt-1 text-center text-[13.5px] text-[#4B5565]">
              {isBn ? 'আর কিছু নেই' : 'No more'}
            </div>
          </>
        ) : (
          <>
            <div className="bg-white rounded-[8px] px-3.5 py-3.5 shadow-[0_1px_5px_rgba(30,38,55,0.03)]">
              <div className="flex items-center gap-2">
                <img
                  src={MEGAPHONE_IMG}
                  alt=""
                  draggable={false}
                  className="w-[28px] h-[27px] object-contain shrink-0 pointer-events-none select-none"
                />
                <span className="text-[15.5px] font-normal text-[#1E2637]">
                  LIVECHAT
                </span>
              </div>
              <p className="mt-2.5 text-[13px] leading-[1.5] text-[#6E778B]">
                Attention! ! ! To all HGNICE, Curently our customer service only
                use LIVE CHAT WE DON&apos;T HAVE TELEGRAM ACCOUNT LIVE CHAT
                available on our website, apart from what we have inform you
                that this is not HGNICE costumer service, do not provide
                personal data and transaction outside the application or website
                for recharge and withdrawal , please be careful with those
                acting on behalf of HGNICE. Thank You!
              </p>
              <div className="mt-3 text-[12.5px] text-[#9BA3B4] tabular-nums">
                2025-06-09 15:38:09
              </div>
            </div>
            <div className="pt-1 text-center text-[13.5px] text-[#4B5565]">
              {isBn ? 'আর কিছু নেই' : 'No more'}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
