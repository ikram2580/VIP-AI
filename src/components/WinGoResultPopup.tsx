import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, X } from 'lucide-react';

export interface WinGoResultData {
  isWin: boolean;
  bonus: number;
  period: string;
  modeLabel: string;
  resultNumber: number;
  triggerId?: number;
}

interface WinGoResultPopupProps {
  data: WinGoResultData | null;
  lang: 'en' | 'bn';
  onClose: () => void;
}

const AUTO_CLOSE_SECONDS = 3;

const CONFETTI_COLORS = [
  '#FFD93D',
  '#FF4D6D',
  '#38BDF8',
  '#22C55E',
  '#A855F7',
  '#FB923C',
  '#FACC15',
  '#EC4899',
  '#F97316',
  '#4ADE80',
];

function getResultBadgeMeta(n: number, isBn: boolean) {
  const isBig = n >= 5;
  const sizeLabel = isBn ? (isBig ? 'বড়' : 'ছোট') : isBig ? 'Big' : 'Small';

  if (n === 0) {
    return {
      colorText: 'Red  Violet',
      pillBg:
        'linear-gradient(122deg, #F95959 0%, #F95959 50%, #DC3FF5 50%, #DC3FF5 100%)',
      ballBg:
        'linear-gradient(135deg, #F95959 0%, #F95959 50%, #DC3FF5 50%, #DC3FF5 100%)',
      sizeBg:
        'linear-gradient(122deg, #F95959 0%, #F95959 50%, #DC3FF5 50%, #DC3FF5 100%)',
      sizeLabel,
    };
  }
  if (n === 5) {
    return {
      colorText: 'Green  Violet',
      pillBg:
        'linear-gradient(122deg, #27B963 0%, #27B963 50%, #DC3FF5 50%, #DC3FF5 100%)',
      ballBg:
        'linear-gradient(135deg, #27B963 0%, #27B963 50%, #DC3FF5 50%, #DC3FF5 100%)',
      sizeBg:
        'linear-gradient(122deg, #27B963 0%, #27B963 50%, #DC3FF5 50%, #DC3FF5 100%)',
      sizeLabel,
    };
  }
  if (n % 2 === 1) {
    return {
      colorText: 'Green',
      pillBg: '#27B963',
      ballBg: '#27B963',
      sizeBg: '#27B963',
      sizeLabel,
    };
  }
  return {
    colorText: 'Red',
    pillBg: '#F95959',
    ballBg: '#F95959',
    sizeBg: '#F95959',
    sizeLabel,
  };
}

export const WinGoResultPopup: React.FC<WinGoResultPopupProps> = ({
  data,
  lang,
  onClose,
}) => {
  const [autoClose, setAutoClose] = useState(true);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const isBn = lang === 'bn';

  const hasData = Boolean(data);
  const burstKey = data
    ? `${data.period}-${data.resultNumber}-${data.bonus}-${data.triggerId ?? 0}`
    : 'none';

  // Subtle outward sparkle/confetti radiating behind the popup edges (never covers text or numbers)
  const burstPieces = useMemo(() => {
    if (!data?.isWin) return [];
    const total = 18;
    return Array.from({ length: total }).map((_, i) => {
      const goldenAngle = (i * 137.508 * Math.PI) / 180;
      const ring = 148 + ((i * 23) % 44);
      const bx = Math.round(Math.cos(goldenAngle) * ring);
      const by = Math.round(Math.sin(goldenAngle) * (ring * 1.12) - 18);
      const fall = Math.round(18 + ((i * 13) % 24));
      const drift = Math.round((Math.cos(goldenAngle) >= 0 ? 1 : -1) * (6 + (i % 3) * 4));
      const isLong = i % 3 === 0;
      return {
        id: `${burstKey}-b-${i}`,
        width: isLong ? 8 : 5 + (i % 2),
        height: isLong ? 3.5 : 5 + (i % 2),
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        bx: `${bx}px`,
        by: `${by}px`,
        fall: `${fall}px`,
        drift: `${drift}px`,
        dur: `${1.55 + (i % 4) * 0.14}s`,
        delay: `${0.06 + (i % 5) * 0.04}s`,
      };
    });
  }, [data?.isWin, burstKey]);

  // Reset checkmark ON on every new popup
  useEffect(() => {
    if (!hasData) return;
    setAutoClose(true);
  }, [hasData, burstKey]);

  // Silent 3s auto-close timer (label stays locked at 3s without ticking on screen)
  // Auto-closes BOTH Win and Loss popups after 3s ONLY when checked; stays open indefinitely if unchecked
  useEffect(() => {
    if (!hasData || !autoClose) return;
    const id = window.setTimeout(() => {
      onCloseRef.current();
    }, AUTO_CLOSE_SECONDS * 1000);

    return () => window.clearTimeout(id);
  }, [hasData, burstKey, autoClose]);

  if (!data) return null;

  const badge = getResultBadgeMeta(data.resultNumber, isBn);
  const isWin = data.isWin;
  const shellSrc = `${import.meta.env.BASE_URL}assets/${
    isWin ? 'popup-win-clean.png' : 'popup-loss-clean.png'
  }`;

  return (
    <div
      key={burstKey}
      role="dialog"
      aria-modal="true"
      onClick={onClose}
      className="absolute inset-0 z-50 bg-black/58 flex items-center justify-center p-4 overflow-hidden"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative z-10 w-full max-w-[min(324px,86vw)] flex flex-col items-center animate-popup-bounce"
      >
        {/* Subtle Golden Halo & Delicate Behind-Card Confetti Sparkle (WIN ONLY) */}
        {isWin && (
          <>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-[-4%] left-1/2 -translate-x-1/2 w-[56%] aspect-square rounded-full animate-medallion-halo z-0"
              style={{
                background:
                  'radial-gradient(circle, rgba(255,214,88,0.48) 0%, rgba(255,148,66,0.18) 48%, rgba(255,100,66,0) 74%)',
              }}
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-[40%] left-1/2 -translate-x-1/2 w-0 h-0 z-0 opacity-80"
            >
              {burstPieces.map((p) => (
                <span
                  key={p.id}
                  className="absolute left-0 top-0 rounded-[1.5px] animate-confetti-burst"
                  style={
                    {
                      width: `${p.width}px`,
                      height: `${p.height}px`,
                      backgroundColor: p.color,
                      '--bx': p.bx,
                      '--by': p.by,
                      '--fall': p.fall,
                      '--drift': p.drift,
                      '--dur': p.dur,
                      '--delay': p.delay,
                    } as React.CSSProperties
                  }
                />
              ))}
            </div>
          </>
        )}

        {/* Real Screenshot-Extracted Popup Shell (Winged Rocket Medallion + Curled Ribbons + Recessed Slot + Curved Paper Receipt) */}
        <div className="relative z-10 w-full aspect-[852/1192] select-none">
          <img
            src={shellSrc}
            alt=""
            draggable={false}
            className="w-full h-full object-contain pointer-events-none drop-shadow-[0_18px_38px_rgba(0,0,0,0.34)]"
          />

          {/* Live Title — exact mapped band y=33.9% */}
          <h2
            className={`absolute left-[10%] right-[10%] top-[33.9%] -translate-y-1/2 text-center text-[clamp(21px,6.2vw,25px)] font-bold tracking-tight leading-snug ${
              isWin
                ? 'text-white drop-shadow-[0_1px_2px_rgba(180,38,18,0.24)]'
                : 'text-[#6D85A5]'
            }`}
          >
            {isWin
              ? isBn
                ? 'জ্যাকপট আঘাত'
                : 'Congratulations'
              : isBn
              ? 'দুর্ভাগ্যবশত'
              : 'Sorry'}
          </h2>

          {/* Live Lottery Results Row — exact mapped band y=47.7% */}
          <div className="absolute left-[7%] right-[7%] top-[47.7%] -translate-y-1/2 flex items-center justify-center gap-1.5 flex-nowrap">
            <span
              className={`text-[clamp(10.5px,3vw,12px)] font-medium mr-0.5 whitespace-nowrap ${
                isWin ? 'text-white/95' : 'text-[#5A7294]'
              }`}
            >
              {isBn ? 'লটারির ফলাফল' : 'Lottery results'}
            </span>
            <span
              className="h-[22px] px-2 rounded-[4px] text-[10.5px] font-medium text-white inline-flex items-center justify-center whitespace-nowrap shrink-0"
              style={{ background: badge.pillBg }}
            >
              {badge.colorText}
            </span>
            <span
              className="w-[22px] h-[22px] rounded-full text-[11.5px] font-bold text-white inline-flex items-center justify-center shrink-0"
              style={{ background: badge.ballBg }}
            >
              {data.resultNumber}
            </span>
            <span
              className="h-[22px] px-2 rounded-[4px] text-[10.5px] font-medium text-white inline-flex items-center justify-center whitespace-nowrap shrink-0"
              style={{ background: badge.sizeBg }}
            >
              {badge.sizeLabel}
            </span>
          </div>

          {/* Live Receipt Content — exact mapped interior of curved white paper (y=59.2%..76.4%) */}
          <div className="absolute left-[18%] right-[18%] top-[59.2%] bottom-[23.6%] flex flex-col items-center justify-center text-center pointer-events-none">
            {isWin ? (
              <>
                <span className="text-[clamp(11.5px,3.3vw,13px)] font-semibold text-[#F95A56] leading-tight">
                  {isBn ? 'বোনাস' : 'Bonus'}
                </span>
                <span className="mt-0.5 text-[clamp(18px,5.1vw,21px)] font-bold text-[#F95252] leading-none tabular-nums tracking-tight">
                  ৳
                  {data.bonus.toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </span>
              </>
            ) : (
              <span className="text-[clamp(23px,6.5vw,27px)] font-bold text-[#706766] leading-none mb-1">
                {isBn ? 'জিতেনি' : 'Lose'}
              </span>
            )}

            <div className="mt-1.5 text-[clamp(9.5px,2.7vw,11px)] font-medium text-[#757983] leading-[1.34]">
              <div>
                {isBn ? 'সমস্যা' : 'Period'}: {data.modeLabel}
              </div>
              <div className="tabular-nums tracking-wide text-[#5E6573]">
                {data.period}
              </div>
            </div>
          </div>

          {/* Interactive 3s Auto-Close Checkbox — exact mapped band y=89.3%, left=10.6% */}
          <button
            type="button"
            onClick={() => setAutoClose((prev) => !prev)}
            className="absolute left-[10.6%] top-[89.3%] -translate-y-1/2 flex items-center gap-2 text-[clamp(11px,3.1vw,12.5px)] font-medium cursor-pointer text-white whitespace-nowrap"
          >
            <span
              className={`w-[20px] h-[20px] rounded-full border-[1.6px] flex items-center justify-center transition-colors shrink-0 ${
                autoClose
                  ? 'border-white bg-white/15'
                  : 'border-white/75 bg-transparent'
              }`}
            >
              {autoClose && (
                <Check size={13} strokeWidth={2.8} className="text-white" />
              )}
            </span>
            <span>
              {isBn
                ? '3 সেকেন্ডে স্বয়ংক্রিয় বন্ধ'
                : '3 seconds auto close'}
            </span>
          </button>
        </div>

        {/* Bottom Circular Close Button */}
        <button
          type="button"
          aria-label={isBn ? 'বন্ধ করুন' : 'Close'}
          onClick={onClose}
          className="relative z-20 mt-2.5 w-[34px] h-[34px] rounded-full border-2 border-white/95 text-white flex items-center justify-center cursor-pointer active:bg-white/20 shadow-md"
        >
          <X size={20} strokeWidth={2.5} />
        </button>
      </div>
    </div>
  );
};
