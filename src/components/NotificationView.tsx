import React, { useState } from 'react';
import { ChevronLeft, Trash2 } from 'lucide-react';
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
const EMPTY_IMG = `${BASE}assets/neox/neox-notif-empty.jpg`;

export const NotificationView: React.FC<NotificationViewProps> = ({
  lang,
  notifications,
  onDelete,
  onBack,
}) => {
  const isBn = lang === 'bn';
  const [tab, setTab] = useState<'personal' | 'platform'>('personal');
  const [markedRead, setMarkedRead] = useState(false);

  const hasPersonal = notifications.length > 0 && !markedRead;

  return (
    <div className="relative w-full h-full flex flex-col bg-[#131313] select-none overflow-hidden">
      {/* Exact Dark NeoXclub Header */}
      <header className="relative shrink-0 h-[56px] bg-[#1F1F1F] px-3 flex items-center justify-between z-20">
        <button
          type="button"
          aria-label={isBn ? 'ফিরে যান' : 'Back'}
          onClick={onBack}
          className="w-9 h-9 -ml-1 flex items-center justify-center rounded-full text-white active:bg-white/10 cursor-pointer z-10"
        >
          <ChevronLeft size={26} strokeWidth={2.2} />
        </button>
        <h1 className="absolute left-1/2 -translate-x-1/2 text-[19px] font-bold text-white whitespace-nowrap">
          {isBn ? 'বিজ্ঞপ্তি' : 'Notifications'}
        </h1>
        <span className="w-9" />
      </header>

      {/* Exact Two-Tab Underline Bar: ব্যক্তিগত | প্ল্যাটফর্ম */}
      <div className="shrink-0 grid grid-cols-2 bg-[#131313] border-b border-[#1E1E1E]">
        <button
          type="button"
          onClick={() => setTab('personal')}
          className={`relative h-[48px] text-[15px] font-semibold cursor-pointer transition-colors ${
            tab === 'personal' ? 'text-[#A875F8]' : 'text-white/95'
          }`}
        >
          {isBn ? 'ব্যক্তিগত' : 'Personal'}
          {tab === 'personal' && (
            <span
              aria-hidden="true"
              className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[38px] h-[3px] rounded-full bg-[#A875F8]"
            />
          )}
        </button>

        <button
          type="button"
          onClick={() => setTab('platform')}
          className={`relative h-[48px] text-[15px] font-semibold cursor-pointer transition-colors ${
            tab === 'platform' ? 'text-[#A875F8]' : 'text-white/95'
          }`}
        >
          {isBn ? 'প্ল্যাটফর্ম' : 'Platform'}
          {tab === 'platform' && (
            <span
              aria-hidden="true"
              className="absolute bottom-0 left-1/2 -translate-x-1/2 w-[38px] h-[3px] rounded-full bg-[#A875F8]"
            />
          )}
        </button>
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto px-4 pt-4 pb-6">
        {tab === 'personal' ? (
          hasPersonal ? (
            <div className="space-y-3">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className="bg-[#1F1F1F] rounded-[12px] px-4 py-3.5 border border-[#2B2B2B]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[15px] font-semibold text-white truncate">
                      {n.title}
                    </span>
                    <button
                      type="button"
                      aria-label={isBn ? 'মুছুন' : 'Delete notification'}
                      onClick={() => onDelete(n.id)}
                      className="text-[#F87171] p-0.5 cursor-pointer active:opacity-70 shrink-0"
                    >
                      <Trash2 size={17} strokeWidth={1.8} />
                    </button>
                  </div>
                  <div className="mt-1 text-[11.5px] text-[#9CA3AF] tabular-nums">
                    {n.time}
                  </div>
                  <p className="mt-2 text-[13px] leading-[1.5] text-[#D1D5DB]">
                    {n.body}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-start pt-[46px] text-center">
              <img
                src={EMPTY_IMG}
                alt=""
                draggable={false}
                className="w-[96px] h-[138px] object-contain pointer-events-none select-none"
              />
              <p className="mt-1 text-[14px] text-[#9CA3AF]">
                {isBn
                  ? 'আপনি কোনো ব্যক্তিগত বিজ্ঞপ্তি পাননি।'
                  : 'You have not received any personal notifications.'}
              </p>
            </div>
          )
        ) : (
          <div className="pt-2 text-center">
            <div className="text-[14px] text-[#7D828C]">
              {isBn ? 'আর নেই' : 'No more'}
            </div>
          </div>
        )}
      </div>

      {/* Exact Dark Footer with Read All pill + 31-day red notice */}
      {tab === 'personal' && (
        <div className="shrink-0 bg-[#1F1F1F] px-6 pt-4 pb-6 flex flex-col items-center">
          <button
            type="button"
            onClick={() => {
              setMarkedRead(true);
            }}
            className="w-[62%] max-w-[260px] h-[44px] rounded-full text-white text-[15.5px] font-semibold cursor-pointer active:opacity-90 shadow-[0_6px_18px_rgba(139,92,246,0.35)]"
            style={{
              background:
                'linear-gradient(90deg, #E879F9 0%, #9F67FA 52%, #6366F1 100%)',
            }}
          >
            {isBn ? 'সব পড়ুন' : 'Read all'}
          </button>
          <p className="mt-3 text-[12.5px] text-[#E11D48] text-center">
            {isBn
              ? 'বার্তা সর্বোচ্চ ৩১ দিন পর্যন্ত সংরক্ষণ করা যাবে।'
              : 'Messages can be stored for up to 31 days.'}
          </p>
        </div>
      )}
    </div>
  );
};
