import React, { useMemo, useState } from 'react';
import type {
  AviatorBetRecord,
  AviatorChatMsg,
  AviatorSettings,
} from './aviatorData';
import {
  AVIATOR_MAX_BET,
  AVIATOR_MAX_WIN,
  AVIATOR_MIN_BET,
  formatMoney,
  formatMult,
  getMultColor,
} from './aviatorData';

/* ------------------------------------------------------------------ */
/*  SPRIBE SPLASH SCREEN (matches screenshot 93c9ffe6.jpg)            */
/* ------------------------------------------------------------------ */

export const AviatorSplashScreen: React.FC = () => {
  const dots = useMemo(() => {
    const pts: Array<{ x: number; y: number; r: number }> = [];
    const size = 13;
    const center = (size - 1) / 2;
    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        const dx = (col - center) / center;
        const dy = (row - center) / center;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.96) continue;

        // Carve crisp "S" silhouette in center of halftone circle
        const nx = dx; // -1..1
        const ny = dy; // -1..1
        const topArc =
          Math.abs(Math.hypot(nx, ny + 0.34) - 0.31) < 0.16 &&
          (nx < 0.25 || ny < -0.34);
        const botArc =
          Math.abs(Math.hypot(nx, ny - 0.34) - 0.31) < 0.16 &&
          (nx > -0.25 || ny > 0.34);
        const midBar = Math.abs(ny - nx * 0.42) < 0.16 && Math.abs(nx) < 0.36;
        const isS = topArc || botArc || midBar;

        const r = isS
          ? 2.85
          : Math.max(0.75, (1 - dist * 0.65) * 1.35);

        pts.push({
          x: 6 + col * 5.2,
          y: 6 + row * 5.2,
          r,
        });
      }
    }
    return pts;
  }, []);

  return (
    <div className="absolute inset-0 z-40 bg-black flex flex-col items-center justify-center select-none">
      <style>{`
        @keyframes spribeDotPulse {
          0%, 100% { transform: scale(0.72); opacity: 0.55; }
          50% { transform: scale(1.22); opacity: 1; }
        }
      `}</style>
      <div className="text-[14px] font-bold tracking-[0.14em] text-[#4E5158] uppercase mb-2.5">
        POWERED BY
      </div>
      <div className="flex items-center gap-3.5">
        <svg viewBox="0 0 74 74" className="w-[62px] h-[62px] shrink-0">
          {dots.map((d, i) => (
            <circle key={i} cx={d.x} cy={d.y} r={d.r} fill="#FFFFFF" />
          ))}
        </svg>
        <div className="flex flex-col leading-none">
          <div
            className="text-white font-black tracking-[0.04em]"
            style={{ fontSize: '36px' }}
          >
            SPRIBE
          </div>
          <div className="text-[8.8px] text-white/85 font-semibold tracking-[0.08em] uppercase mt-1">
            INSIGHTFUL ENTERTAINMENT
          </div>
        </div>
      </div>
      <div className="flex items-center gap-3 mt-7">
        {[0, 1, 2].map((idx) => (
          <span
            key={idx}
            className="rounded-full bg-[#E50539]"
            style={{
              width: idx === 1 ? '14px' : '9px',
              height: idx === 1 ? '14px' : '9px',
              animation: `spribeDotPulse 1.15s ease-in-out ${idx * 0.22}s infinite`,
            }}
          />
        ))}
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  SWITCH TOGGLE                                                     */
/* ------------------------------------------------------------------ */

export const AviatorSwitch: React.FC<{
  checked: boolean;
  onToggle: () => void;
}> = ({ checked, onToggle }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    onClick={onToggle}
    className={`relative w-[38px] h-[22px] rounded-full transition-colors cursor-pointer shrink-0 border ${
      checked
        ? 'bg-[#28A909] border-[#42CC22]'
        : 'bg-[#1D1E22] border-[#45474D]'
    }`}
  >
    <span
      className={`absolute top-[2px] w-[16px] h-[16px] rounded-full transition-transform ${
        checked ? 'left-[18px] bg-white' : 'left-[2px] bg-[#D1D5DB]'
      }`}
    />
  </button>
);

/* ------------------------------------------------------------------ */
/*  HAMBURGER MENU DROPDOWN (matches screenshot 4f637f1b.jpg)         */
/* ------------------------------------------------------------------ */

export type AviatorModalType =
  | null
  | 'avatar'
  | 'freeBets'
  | 'myBets'
  | 'limits'
  | 'howToPlay'
  | 'rules'
  | 'provablyFair';

interface AviatorMenuDropdownProps {
  uidDisplay: string;
  avatarSrc: string;
  settings: AviatorSettings;
  onToggleSetting: (key: keyof AviatorSettings) => void;
  onOpenModal: (modal: AviatorModalType) => void;
  onGoHome: () => void;
  onClose: () => void;
}

export const AviatorMenuDropdown: React.FC<AviatorMenuDropdownProps> = ({
  uidDisplay,
  avatarSrc,
  settings,
  onToggleSetting,
  onOpenModal,
  onGoHome,
  onClose,
}) => (
  <div className="fixed inset-0 z-50 flex justify-center pointer-events-none">
    <div className="relative w-full max-w-[430px] h-full pointer-events-auto">
      <div
        className="absolute inset-0 bg-black/55"
        onClick={onClose}
      />
      <div className="absolute right-2.5 top-[104px] w-[308px] rounded-[14px] overflow-hidden bg-[#1D1E22] border border-[#2E3036] shadow-[0_18px_48px_rgba(0,0,0,0.75)]">
        {/* Top User Row */}
        <div className="flex items-center justify-between gap-2 px-3.5 py-3 bg-[#1F2024] border-b border-[#2C2E34]">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={avatarSrc}
              alt=""
              className="w-10 h-10 rounded-full object-cover border border-white/15 shrink-0"
            />
            <div className="text-white font-bold text-[15px] tracking-wide truncate tabular-nums">
              {uidDisplay}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenModal('avatar')}
            className="flex items-center gap-1.5 rounded-full border border-[#44464E] bg-[#25262B] hover:bg-[#2F3138] px-2.5 py-1 text-[10.5px] leading-[1.15] text-[#D1D5DB] cursor-pointer shrink-0"
          >
            <svg
              viewBox="0 0 24 24"
              className="w-4 h-4 text-[#9CA3AF] shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
            >
              <circle cx="12" cy="12" r="9" />
              <circle cx="12" cy="9.5" r="3" />
              <path d="M6.8 18c1.1-2.2 3-3.2 5.2-3.2s4.1 1 5.2 3.2" />
            </svg>
            <span className="text-left">
              পরিবর্তন
              <br />
              অ্যাভাটার
            </span>
          </button>
        </div>

        {/* Toggles Section */}
        <div className="divide-y divide-[#2B2D33]">
          <div className="flex items-center justify-between px-4 py-2.5">
            <div className="flex items-center gap-3 text-[14px] text-[#E5E7EB]">
              <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#8B9099]" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M11 5L6 9H3v6h3l5 4V5z" />
                <path d="M15.5 8.5a5 5 0 010 7" />
              </svg>
              <span>শব্দ</span>
            </div>
            <AviatorSwitch
              checked={settings.sound}
              onToggle={() => onToggleSetting('sound')}
            />
          </div>
          <div className="flex items-center justify-between px-4 py-2.5">
            <div className="flex items-center gap-3 text-[14px] text-[#E5E7EB]">
              <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#8B9099]" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M9 18V5l12-2v13" />
                <circle cx="6" cy="18" r="3" />
                <circle cx="18" cy="16" r="3" />
              </svg>
              <span>সঙ্গীত</span>
            </div>
            <AviatorSwitch
              checked={settings.music}
              onToggle={() => onToggleSetting('music')}
            />
          </div>
          <div className="flex items-center justify-between px-4 py-2.5">
            <div className="flex items-center gap-3 text-[14px] text-[#E5E7EB]">
              <svg viewBox="0 0 24 24" className="w-4 h-4 text-[#8B9099]" fill="none" stroke="currentColor" strokeWidth="1.8">
                <circle cx="12" cy="12" r="2.2" />
                <path d="M12 9.8C10 5 14 5 12 9.8M9.8 13.5C5 14 6.5 18 9.8 13.5M14.2 13.5C19 14 17.5 18 14.2 13.5" />
              </svg>
              <span>অ্যানিমেশন</span>
            </div>
            <AviatorSwitch
              checked={settings.animation}
              onToggle={() => onToggleSetting('animation')}
            />
          </div>
        </div>

        {/* Navigation Links Section */}
        <div className="border-t-4 border-[#131417] divide-y divide-[#2C2E34]">
          {[
            {
              key: 'freeBets' as const,
              label: 'বিনামূল্যে বেটসমূহ',
              icon: (
                <path d="M12 3l2.7 5.5 6.1.9-4.4 4.3 1 6-5.4-2.9L6.6 19.7l1-6L3.2 9.4l6.1-.9L12 3z" />
              ),
            },
            {
              key: 'myBets' as const,
              label: 'আমার বেটের ইতিহাস',
              icon: (
                <>
                  <path d="M3 12a9 9 0 109-9 9.75 9.75 0 00-6.74 2.74L3 8" />
                  <path d="M3 3v5h5M12 7v5l3 2" />
                </>
              ),
            },
            {
              key: 'limits' as const,
              label: 'গেমের লিমিট',
              icon: (
                <>
                  <rect x="2" y="6" width="20" height="12" rx="2" />
                  <circle cx="12" cy="12" r="2.6" />
                </>
              ),
            },
            {
              key: 'howToPlay' as const,
              label: 'কিভাবে খেলতে হবে',
              icon: (
                <>
                  <circle cx="12" cy="12" r="9" fill="#6B7280" stroke="none" />
                  <path d="M9.5 9.5a2.5 2.5 0 014.5 1.5c0 1.6-2 2-2 3.5" stroke="#1D1E22" strokeWidth="2" />
                  <circle cx="12" cy="17.2" r="1" fill="#1D1E22" stroke="none" />
                </>
              ),
            },
            {
              key: 'rules' as const,
              label: 'গেমের নিয়ম',
              icon: (
                <>
                  <path d="M7 4h11v13a3 3 0 01-3 3H7a2 2 0 01-2-2V6a2 2 0 012-2z" />
                  <path d="M9 9h6M9 13h6M9 17h4" />
                </>
              ),
            },
            {
              key: 'provablyFair' as const,
              label: 'Provably Fair সেটিংস',
              icon: (
                <>
                  <path d="M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3z" />
                  <path d="M9 12l2 2 4-4" />
                </>
              ),
            },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => onOpenModal(item.key)}
              className="w-full flex items-center gap-3 px-4 py-3 text-left text-[14px] text-[#E5E7EB] hover:bg-white/5 active:bg-white/10 transition-colors cursor-pointer"
            >
              <svg
                viewBox="0 0 24 24"
                className="w-[18px] h-[18px] text-[#8B9099] shrink-0"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {item.icon}
              </svg>
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        {/* Bottom Home Bar */}
        <button
          type="button"
          onClick={onGoHome}
          className="w-full flex items-center justify-center gap-2 py-3 bg-[#26272B] hover:bg-[#303238] border-t border-[#34363D] text-[#A8ADB8] text-[14px] font-medium cursor-pointer"
        >
          <svg
            viewBox="0 0 24 24"
            className="w-4 h-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          >
            <path d="M3 10.5L12 3l9 7.5" />
            <path d="M5 9.5V20h14V9.5" />
            <path d="M9 20v-6h6v6" />
          </svg>
          <span>হোম</span>
        </button>
      </div>
    </div>
  </div>
);

/* ------------------------------------------------------------------ */
/*  LIVE CHAT DRAWER (matches screenshot 71da2b32.jpg)                */
/* ------------------------------------------------------------------ */

interface AviatorChatDrawerProps {
  messages: AviatorChatMsg[];
  onlineCount: number;
  onToggleLike: (id: string) => void;
  onSendMessage: (text: string) => void;
  onClose: () => void;
}

export const AviatorChatDrawer: React.FC<AviatorChatDrawerProps> = ({
  messages,
  onlineCount,
  onToggleLike,
  onSendMessage,
  onClose,
}) => {
  const [filter, setFilter] = useState<'all' | 'aviator'>('all');
  const [draft, setDraft] = useState('');
  const [showInfo, setShowInfo] = useState(false);

  const visible =
    filter === 'all' ? messages : messages.filter((m) => m.game === 'Aviator');

  const handleSend = () => {
    const clean = draft.trim();
    if (!clean) return;
    onSendMessage(clean);
    setDraft('');
  };

  return (
    <div className="absolute inset-0 z-40 flex flex-col bg-[#141517]">
      {/* Top pill header matching 71da2b32.jpg */}
      <div className="px-2 pt-2 pb-1.5 shrink-0">
        <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#1D1E21] border border-[#2C2D32] px-2.5 py-2">
          <button
            type="button"
            onClick={() => setFilter((f) => (f === 'all' ? 'aviator' : 'all'))}
            className="flex items-center gap-1.5 rounded-full bg-[#2A2B30] border border-[#3B3D44] px-3 py-1.5 text-[12.5px] font-medium text-[#D1D5DB] cursor-pointer"
          >
            <span>{filter === 'all' ? 'সব গেম' : 'Aviator'}</span>
            <svg viewBox="0 0 20 20" className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M5 7.5l5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>

          <div className="flex items-center gap-2">
            <span className="text-[12.5px] text-[#9CA3AF] font-medium">
              অনলাইন:{' '}
              <span className="text-[#35C419] font-bold tabular-nums">
                {onlineCount}
              </span>
            </span>
            <button
              type="button"
              onClick={() => setShowInfo((s) => !s)}
              aria-label="Chat Info"
              className="w-7 h-7 rounded-full bg-[#2B2C31] border border-[#3D3F46] flex items-center justify-center text-[#9CA3AF] text-[13px] font-bold cursor-pointer"
            >
              i
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Chat"
              className="w-7 h-7 rounded-full bg-[#2B2C31] border border-[#3D3F46] flex items-center justify-center text-[#D1D5DB] text-[16px] leading-none cursor-pointer"
            >
              ×
            </button>
          </div>
        </div>
        {showInfo && (
          <div className="mt-1.5 rounded-xl bg-[#1E1F24] border border-[#33363F] px-3 py-2 text-[12px] text-[#B8BCC6]">
            লাইভ চ্যাটে অন্যান্য খেলোয়াড়দের বড় জয় এবং বার্তা দেখতে পারবেন। সর্বোচ্চ ১৬০ অক্ষর পাঠানো যাবে।
          </div>
        )}
      </div>

      {/* Chat Messages Feed */}
      <div className="flex-1 overflow-y-auto px-2 py-2 space-y-3">
        {visible.map((msg) => {
          if (msg.type === 'bot-win' && msg.card) {
            return (
              <div key={msg.id} className="flex items-center gap-1.5">
                <div className="relative flex-1 rounded-[16px] bg-[#451B4D] border border-[#6E2D7A] px-3 pt-2.5 pb-3 pl-4">
                  {/* Left floating blue B Bot avatar */}
                  <div className="absolute -left-1.5 bottom-3 flex flex-col items-center">
                    <div className="w-8 h-8 rounded-full bg-[#0A84D6] border-2 border-[#34B4FF] flex items-center justify-center text-white font-black text-[15px] shadow">
                      B
                    </div>
                    <span className="-mt-1.5 px-2 py-[1px] rounded-full bg-[#28A909] text-white text-[9.5px] font-bold leading-tight shadow">
                      Bot
                    </span>
                  </div>

                  {/* Header */}
                  <div className="flex items-center justify-between text-[12.5px] mb-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[#4E9BFF] font-semibold">{msg.sender}</span>
                      <span className="text-[#A89BB0] text-[11.5px] tabular-nums">{msg.time}</span>
                    </div>
                    <span className="text-white/90 font-semibold text-[12px]">
                      {msg.game}
                    </span>
                  </div>

                  <div className="text-white text-[13.5px] font-medium mb-2">
                    {msg.text}
                  </div>

                  {/* Inner dark purple card */}
                  <div className="rounded-[12px] bg-[#301036] border border-[#5B2266] px-3 py-2.5">
                    <div className="flex items-center gap-2.5 mb-2.5">
                      <img
                        src={msg.card.avatar}
                        alt=""
                        className="w-10 h-10 rounded-full object-cover border border-white/15 shrink-0"
                      />
                      <span className="text-white font-bold text-[15px]">{msg.card.player}</span>
                    </div>

                    <div className="text-[#B8A6C1] text-[11.5px] mb-0.5">
                      ক্যাশ আউট করা হয়েছে:জয়:
                    </div>
                    <div className="flex items-center justify-between gap-2 tabular-nums">
                      <span className="text-[#D938B8] font-bold text-[15px]">
                        {formatMult(msg.card.cashoutMult)}
                      </span>
                      <span className="text-[#35C419] font-bold text-[15px]">
                        {formatMoney(msg.card.win)} BDT
                      </span>
                    </div>

                    {/* Plane divider */}
                    <div className="relative flex items-center my-2">
                      <div className="flex-1 h-[1px] bg-white/15" />
                      <svg
                        viewBox="0 0 60 28"
                        className="w-8 h-4 mx-2 text-[#9F8DA9]"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                      >
                        <path d="M5 17c10-4 24-6 41-4l8 2-11 4c-14 2-28 2-38-2z" />
                        <path d="M22 12l12-7-3 7" />
                        <path d="M20 18l-4 6 10-5" />
                        <line x1="54" y1="8" x2="54" y2="21" />
                      </svg>
                      <div className="flex-1 h-[1px] bg-white/15" />
                    </div>

                    <div className="grid grid-cols-2 gap-2 tabular-nums">
                      <div>
                        <div className="text-[#B8A6C1] text-[11.5px]">রাউন্ড:</div>
                        <div className="text-white font-semibold text-[13.5px]">
                          {formatMult(msg.card.roundMult)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[#B8A6C1] text-[11.5px]">বেট:</div>
                        <div className="text-white font-semibold text-[13.5px]">
                          {formatMoney(msg.card.bet)} BDT
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Heart reaction button */}
                <button
                  type="button"
                  onClick={() => onToggleLike(msg.id)}
                  aria-label="Like"
                  className="w-8 h-8 flex items-center justify-center shrink-0 cursor-pointer active:scale-110 transition-transform"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className={`w-5 h-5 ${
                      msg.liked ? 'text-[#E50539] fill-[#E50539]' : 'text-[#6B7280] fill-[#6B7280]'
                    }`}
                  >
                    <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                  </svg>
                </button>
              </div>
            );
          }

          return (
            <div key={msg.id} className="flex justify-end pr-2">
              <div className="max-w-[82%] rounded-2xl bg-[#272A32] border border-[#3B404D] px-3 py-2">
                <div className="flex items-center justify-between gap-3 text-[11px] text-[#9CA3AF] mb-0.5">
                  <span className="text-[#4E9BFF] font-semibold">{msg.sender}</span>
                  <span className="tabular-nums">{msg.time}</span>
                </div>
                <div className="text-white text-[13px] break-words">{msg.text}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Bottom Message Composer (matches 71da2b32.jpg) */}
      <div className="px-2 pb-2 pt-1 shrink-0 bg-[#141517]">
        <div className="rounded-[18px] bg-[#1E1F23] border border-[#32343B] px-3.5 pt-2.5 pb-2">
          <input
            type="text"
            value={draft}
            maxLength={160}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSend();
            }}
            placeholder="আপনার বার্তা..."
            className="w-full bg-transparent text-white placeholder-[#7C828D] text-[14px] outline-none"
          />
          <div className="flex items-center justify-between mt-2">
            <span className="w-7" />
            <span className="text-[12px] text-[#9CA3AF] font-medium tabular-nums">
              <span className="text-[11px] font-bold">AA</span> {160 - draft.length}
            </span>
            <button
              type="button"
              onClick={handleSend}
              aria-label="Send"
              className={`w-7 h-7 flex items-center justify-center rounded-full cursor-pointer transition-colors ${
                draft.trim()
                  ? 'text-[#35C419] hover:bg-white/10'
                  : 'text-[#6B7280]'
              }`}
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5" fill="currentColor">
                <path d="M2 21l21-9L2 3v7l15 2-15 2v7z" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/*  INFO / SETTINGS / LIMITS MODALS (limits matches 89a5d74e.jpg)     */
/* ------------------------------------------------------------------ */

interface AviatorInfoModalProps {
  modal: AviatorModalType;
  avatars: string[];
  selectedAvatar: string;
  onSelectAvatar: (src: string) => void;
  myBets: AviatorBetRecord[];
  serverSeed: string;
  clientSeed: string;
  nonce: number;
  onRegenerateSeed: () => void;
  onOpenModal?: (modal: AviatorModalType) => void;
  onOpenChat?: () => void;
  onClose: () => void;
}

export const AviatorInfoModal: React.FC<AviatorInfoModalProps> = ({
  modal,
  avatars,
  selectedAvatar,
  onSelectAvatar,
  myBets,
  serverSeed,
  clientSeed,
  nonce,
  onRegenerateSeed,
  onOpenModal,
  onOpenChat,
  onClose,
}) => {
  if (!modal) return null;

  const titles: Record<Exclude<AviatorModalType, null>, string> = {
    avatar: 'অ্যাভাটার পরিবর্তন করুন',
    freeBets: 'বিনামূল্যে বেটসমূহ',
    myBets: 'আমার বেটের ইতিহাস',
    limits: 'গেমের লিমিট',
    howToPlay: 'কিভাবে খেলতে হবে?',
    rules: 'গেমের নিয়ম',
    provablyFair: 'Provably Fair সেটিংস',
  };

  // EXACT golden-amber "কিভাবে খেলতে হবে?" modal matching screenshot 6248501b.jpg
  if (modal === 'howToPlay') {
    return (
      <div className="fixed inset-0 z-[60] flex items-start justify-center pt-[108px] px-2.5">
        <div className="absolute inset-0 bg-black/68" onClick={onClose} />
        <div className="relative w-full max-w-[404px] rounded-[12px] overflow-hidden shadow-[0_18px_50px_rgba(0,0,0,0.82)] bg-[#F0AE1E]">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 bg-[#E09912]">
            <h3 className="text-[#4F3202] font-semibold text-[16px]">
              {titles.howToPlay}
            </h3>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="text-[#6B4306] hover:text-[#2D1A00] text-[24px] leading-none px-1 cursor-pointer font-bold"
            >
              ×
            </button>
          </div>

          {/* 3 exact numbered steps with magenta circular icons */}
          <div className="px-4 py-5 space-y-5 bg-[#F4B423]">
            {/* 01 */}
            <div className="flex items-start gap-2.5">
              <span className="text-[#4C3103] font-bold text-[19px] leading-none pt-3 tabular-nums shrink-0 w-[26px]">
                01
              </span>
              <div className="w-[46px] h-[46px] rounded-full bg-[#E11D48] flex items-center justify-center shrink-0 shadow-[0_2px_8px_rgba(225,29,72,0.35)]">
                <svg viewBox="0 0 28 28" className="w-7 h-7 text-white" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="4" y="8" width="16" height="10" rx="1.5" transform="rotate(-12 12 13)" />
                  <path d="M6.5 17.5l14-3" />
                  <circle cx="12" cy="13" r="2.2" />
                </svg>
              </div>
              <p className="text-[#3C2604] text-[15px] leading-[1.42] font-medium pt-0.5">
                একটি বেট তৈরি করুন বা একই সাথে দুটি বেট ধরুন এবং রাউন্ডটি শুরু হওয়ার জন্য অপেক্ষা করুন।
              </p>
            </div>

            {/* 02 */}
            <div className="flex items-start gap-2.5">
              <span className="text-[#4C3103] font-bold text-[19px] leading-none pt-3 tabular-nums shrink-0 w-[26px]">
                02
              </span>
              <div className="w-[46px] h-[46px] rounded-full bg-[#E11D48] flex items-center justify-center shrink-0 shadow-[0_2px_8px_rgba(225,29,72,0.35)]">
                <svg viewBox="0 0 28 28" className="w-7 h-7 text-white" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="14" cy="14" r="9" />
                  <circle cx="14" cy="14" r="1.8" fill="currentColor" />
                  <path d="M14 12.2C14 8.5 17 6.5 19.5 8.5" />
                  <path d="M15.8 14C19.5 14 21.5 17 19.5 19.5" />
                  <path d="M12.2 14C8.5 14 6.5 11 8.5 8.5" />
                  <path d="M14 15.8C14 19.5 11 21.5 8.5 19.5" />
                </svg>
              </div>
              <p className="text-[#3C2604] text-[15px] leading-[1.42] font-medium pt-0.5">
                লাকি প্লেনটি দেখে রাখুন। আপনার জয় হবে, লাকি প্লেনের সহগ দিয়ে আপনার বেটের গুণফল।
              </p>
            </div>

            {/* 03 */}
            <div className="flex items-start gap-2.5">
              <span className="text-[#4C3103] font-bold text-[19px] leading-none pt-3 tabular-nums shrink-0 w-[26px]">
                03
              </span>
              <div className="w-[46px] h-[46px] rounded-full bg-[#E11D48] flex items-center justify-center shrink-0 shadow-[0_2px_8px_rgba(225,29,72,0.35)]">
                <svg viewBox="0 0 28 28" className="w-7 h-7 text-white" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="4" y="9" width="16" height="9" rx="1.5" transform="rotate(-12 12 13)" />
                  <path d="M7 18.5l14.5-3.2M8.2 21l14-3" />
                  <circle cx="12" cy="13" r="1.9" />
                </svg>
              </div>
              <p className="text-[#3C2604] text-[15px] leading-[1.42] font-medium pt-0.5">
                বিমান উড়ে যাওয়ার আগে ক্যাশ আউট করুন এবং টাকা আপনার!
              </p>
            </div>
          </div>

          {/* Bottom Rules button */}
          <button
            type="button"
            onClick={() => onOpenModal?.('rules')}
            className="w-full py-3.5 bg-[#E09912] hover:bg-[#D18D0E] text-[#4C3103] font-semibold text-[15px] text-center cursor-pointer transition-colors"
          >
            বিস্তারিত নিয়মাবলী
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center pt-[108px] px-2.5">
      <div className="absolute inset-0 bg-black/68" onClick={onClose} />
      <div
        className={`relative w-full max-w-[410px] flex flex-col rounded-[14px] overflow-hidden bg-[#1D1E22] border border-[#2F3138] shadow-[0_18px_50px_rgba(0,0,0,0.82)] ${
          modal === 'avatar' ? 'max-h-[78vh]' : 'max-h-[72vh]'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-[#2C2D31] border-b border-[#373940] shrink-0">
          <h3 className="text-[#D4D8DF] font-semibold text-[15.5px]">
            {titles[modal]}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="text-[#9CA3AF] hover:text-white text-[23px] leading-none px-1 cursor-pointer"
          >
            ×
          </button>
        </div>

        {/* Body */}
        <div
          className={`overflow-y-auto ${
            modal === 'myBets' ? 'px-2.5 py-2.5' : modal === 'avatar' ? 'px-4 py-3.5' : 'p-3.5'
          }`}
        >
          {modal === 'limits' && (
            <div className="rounded-[12px] overflow-hidden bg-[#18191C] border border-[#2C2E34] divide-y divide-[#2C2E34]">
              <div className="flex items-center justify-between px-3.5 py-2.5">
                <span className="text-[#E5E7EB] text-[13.5px]">
                  সর্বনিম্ন বেট BDT:
                </span>
                <span className="px-3.5 py-0.5 rounded-full border border-[#28A909] bg-[#163612] text-white font-semibold text-[13.5px] tabular-nums">
                  {formatMoney(AVIATOR_MIN_BET)}
                </span>
              </div>
              <div className="flex items-center justify-between px-3.5 py-2.5">
                <span className="text-[#E5E7EB] text-[13.5px]">
                  সর্বোচ্চ বেট BDT:
                </span>
                <span className="px-3.5 py-0.5 rounded-full border border-[#28A909] bg-[#163612] text-white font-semibold text-[13.5px] tabular-nums">
                  {formatMoney(AVIATOR_MAX_BET)}
                </span>
              </div>
              <div className="flex items-center justify-between px-3.5 py-2.5">
                <span className="text-[#E5E7EB] text-[13.5px]">
                  একটি বেটের জন্য সর্বোচ্চ জয় BDT:
                </span>
                <span className="px-3.5 py-0.5 rounded-full border border-[#28A909] bg-[#163612] text-white font-semibold text-[13.5px] tabular-nums">
                  {formatMoney(AVIATOR_MAX_WIN)}
                </span>
              </div>
            </div>
          )}

          {/* EXACT 5-column 72-avatar gallery matching screenshots ce4cf60d.jpg & 159613e0.jpg */}
          {modal === 'avatar' && (
            <div className="space-y-3 py-0.5">
              <div className="grid grid-cols-5 gap-2.5">
                {avatars.slice(0, 70).map((src) => {
                  const active = src === selectedAvatar;
                  return (
                    <button
                      key={src}
                      type="button"
                      onClick={() => {
                        onSelectAvatar(src);
                        onClose();
                      }}
                      className={`relative aspect-square rounded-full overflow-hidden transition-transform active:scale-95 cursor-pointer bg-[#2A2B30] ${
                        active
                          ? 'ring-[3.5px] ring-[#6CB81B] shadow-[0_0_12px_rgba(108,184,27,0.45)]'
                          : 'ring-[3px] ring-[#303136] hover:ring-white/35'
                      }`}
                    >
                      <img
                        src={src}
                        alt=""
                        loading="lazy"
                        className="w-full h-full object-cover scale-[1.16]"
                      />
                    </button>
                  );
                })}
              </div>
              {avatars.length > 70 && (
                <div className="flex items-center justify-center gap-2.5 pt-0.5">
                  {avatars.slice(70).map((src) => {
                    const active = src === selectedAvatar;
                    return (
                      <button
                        key={src}
                        type="button"
                        onClick={() => {
                          onSelectAvatar(src);
                          onClose();
                        }}
                        className={`relative w-[17.5%] aspect-square rounded-full overflow-hidden transition-transform active:scale-95 cursor-pointer bg-[#2A2B30] ${
                          active
                            ? 'ring-[3.5px] ring-[#6CB81B] shadow-[0_0_12px_rgba(108,184,27,0.45)]'
                            : 'ring-[3px] ring-[#303136] hover:ring-white/35'
                        }`}
                      >
                        <img
                          src={src}
                          alt=""
                          loading="lazy"
                          className="w-full h-full object-cover scale-[1.16]"
                        />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {modal === 'freeBets' && (
            <div className="py-6 text-center space-y-2">
              <div className="text-[#9CA3AF] text-[14px]">
                বর্তমানে কোনো বিনামূল্যে বেট উপলব্ধ নেই।
              </div>
              <div className="text-[12px] text-[#6B7280]">
                নতুন অফার বা রেইন বোনাস এলে এখানে স্বয়ংক্রিয়ভাবে দেখানো হবে।
              </div>
            </div>
          )}

          {/* EXACT My Bet History modal matching screenshot 31091d80.jpg */}
          {modal === 'myBets' && (
            <div>
              {myBets.length === 0 ? (
                <div className="py-8 text-center text-[#9CA3AF] text-[13.5px]">
                  এখনো কোনো বেটের ইতিহাস নেই।
                </div>
              ) : (
                <div className="space-y-1.5">
                  <div className="grid grid-cols-[0.82fr_0.82fr_0.75fr_0.9fr_48px] items-center px-2 py-1 text-[11.5px] text-[#8B9099] font-medium">
                    <span>তারিখ</span>
                    <span className="text-right">বেট BDT</span>
                    <span className="text-center">X</span>
                    <span className="text-right">ক্যাশ আউট BDT</span>
                    <span />
                  </div>
                  {myBets.map((b) => {
                    const won = b.win > 0;
                    const displayMult = b.multiplier ?? b.roundCrash;
                    const pillColor =
                      displayMult >= 10
                        ? '#D938B8'
                        : displayMult >= 2
                        ? '#913EF8'
                        : '#34B4FF';
                    const shortDate = (b.date || '').replace(/\./g, '-');
                    return (
                      <div
                        key={b.id}
                        className={`grid grid-cols-[0.82fr_0.82fr_0.75fr_0.9fr_48px] items-center px-2.5 py-2 rounded-[10px] text-[13px] tabular-nums ${
                          won
                            ? 'bg-[#1D3B0B] border border-[#3E8F15]'
                            : 'bg-[#131417] border border-[#23252A]'
                        }`}
                      >
                        <div className="leading-[1.15]">
                          <div className="text-[#C8CCD4] text-[12px] font-medium">
                            {b.time}
                          </div>
                          <div className="text-[#9CA3AF] text-[10.5px]">
                            {shortDate}
                          </div>
                        </div>
                        <span className="text-right text-white font-semibold text-[13.5px]">
                          {formatMoney(b.bet)}
                        </span>
                        <div className="flex justify-center">
                          <span
                            className="px-2 py-[2px] rounded-full bg-black/75 font-bold text-[11.5px] leading-none"
                            style={{ color: pillColor }}
                          >
                            {formatMult(displayMult)}
                          </span>
                        </div>
                        <span className="text-right font-semibold text-white text-[13.5px]">
                          {won ? formatMoney(b.win) : ''}
                        </span>
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenModal?.('provablyFair')}
                            aria-label="Fairness"
                            className="text-[#35C419] hover:opacity-80 cursor-pointer"
                          >
                            <svg viewBox="0 0 24 24" className="w-[15px] h-[15px]" fill="none" stroke="currentColor" strokeWidth="1.9">
                              <path d="M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6l7-3z" />
                              <path d="M9 12l2 2 4-4" />
                            </svg>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onOpenChat?.();
                            }}
                            aria-label="Chat"
                            className="text-[#8B9099] hover:text-white cursor-pointer"
                          >
                            <svg viewBox="0 0 24 24" className="w-[15px] h-[15px]" fill="none" stroke="currentColor" strokeWidth="1.8">
                              <path d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z" />
                            </svg>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {modal === 'rules' && (
            <div className="space-y-2.5 text-[13px] text-[#C8CCD4] leading-relaxed">
              <p>
                প্রতিটি রাউন্ডে বিমান উড্ডয়নের পর মাল্টিপ্লায়ার 1.00x থেকে শুরু হয়ে বাড়তে থাকে।
              </p>
              <p>
                যে কোনো সময় ক্যাশ আউট করে আপনার বেটের সাথে বর্তমান মাল্টিপ্লায়ার গুণফল জিততে পারবেন।
              </p>
              <p>
                একটি রাউন্ডে দুটি আলাদা বেট প্যানেল ব্যবহার করে একসাথে ২টি বেট ধরা যাবে।
              </p>
              <p>
                সর্বনিম্ন বেট {formatMoney(AVIATOR_MIN_BET)} BDT, সর্বোচ্চ বেট{' '}
                {formatMoney(AVIATOR_MAX_BET)} BDT এবং সর্বোচ্চ একক জয়{' '}
                {formatMoney(AVIATOR_MAX_WIN)} BDT।
              </p>
            </div>
          )}

          {modal === 'provablyFair' && (
            <div className="space-y-3 text-[12.5px]">
              <p className="text-[#B8BCC6] leading-relaxed">
                Aviator সম্পূর্ণ Provably Fair অ্যালগরিদম দ্বারা পরিচালিত। প্রতিটি রাউন্ডের ফলাফল সার্ভার সিড ও ক্লায়েন্ট সিড দ্বারা যাচাইযোগ্য।
              </p>
              <div className="rounded-xl bg-[#15161A] border border-[#2B2D35] p-3 space-y-2">
                <div>
                  <div className="text-[#8B9099] text-[11px]">Server Seed (SHA-256)</div>
                  <div className="text-[#E5E7EB] font-mono text-[11px] break-all mt-0.5">
                    {serverSeed}
                  </div>
                </div>
                <div>
                  <div className="text-[#8B9099] text-[11px]">Client Seed</div>
                  <div className="text-[#35C419] font-mono text-[11px] break-all mt-0.5">
                    {clientSeed}
                  </div>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-[#8B9099]">Round Nonce: #{nonce}</span>
                  <button
                    type="button"
                    onClick={onRegenerateSeed}
                    className="px-3 py-1 rounded-full bg-[#28A909] text-white font-semibold text-[11.5px] cursor-pointer"
                  >
                    নতুন সিড
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
