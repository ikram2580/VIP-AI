import React, { useEffect } from 'react';
import { Check } from 'lucide-react';

const BASE = import.meta.env.BASE_URL;
const PERM_POPUP_IMG = `${BASE}assets/neox/neox-perm-popup.jpg`;

/**
 * Exact NeoXclub Cloudflare Turnstile animated overlay placed inside the
 * cleaned #313131 left interior of the original screenshot box.
 * Uses a slower, authentic stepped 8-dot fading ring animation ("Verifying...")
 * before smoothly revealing the solid green circle checkmark + "Success!".
 */
interface CloudflareTurnstileProps {
  status: 'verifying' | 'verified';
  onStatusChange: (next: 'verifying' | 'verified') => void;
  topPercent: string;
  heightPercent: string;
  delayMs?: number;
}

const DOT_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];

export const CloudflareTurnstileOverlay: React.FC<CloudflareTurnstileProps> = ({
  status,
  onStatusChange,
  topPercent,
  heightPercent,
  delayMs = 3200,
}) => {
  useEffect(() => {
    if (status !== 'verifying') return;
    const doneTimer = window.setTimeout(() => {
      onStatusChange('verified');
    }, delayMs);
    return () => {
      window.clearTimeout(doneTimer);
    };
  }, [status, delayMs, onStatusChange]);

  return (
    <button
      type="button"
      aria-label={status === 'verified' ? 'Verified' : 'Verifying security check'}
      onClick={() => {
        if (status === 'verified') {
          onStatusChange('verifying');
        }
      }}
      className="absolute flex items-center gap-[clamp(10px,3vw,14px)] pl-[clamp(12px,3.6vw,18px)] bg-transparent cursor-pointer text-left"
      style={{
        left: '4.6%',
        top: topPercent,
        width: '69%',
        height: heightPercent,
      }}
    >
      {status === 'verifying' ? (
        <>
          <style>{`
            @keyframes cfTurnstileDot {
              0%, 100% { opacity: 1; transform: translate(-50%, -50%) scale(1.12); }
              50% { opacity: 0.25; transform: translate(-50%, -50%) scale(0.72); }
            }
          `}</style>
          <span
            aria-hidden="true"
            className="relative w-[clamp(26px,7vw,31px)] h-[clamp(26px,7vw,31px)] shrink-0"
          >
            {DOT_ANGLES.map((deg, idx) => {
              const rad = ((deg - 90) * Math.PI) / 180;
              const radiusPct = 36;
              const x = 50 + Math.cos(rad) * radiusPct;
              const y = 50 + Math.sin(rad) * radiusPct;
              const delay = (idx * 0.115).toFixed(3);
              return (
                <span
                  key={deg}
                  className="absolute w-[clamp(4.4px,1.25vw,5.4px)] h-[clamp(4.4px,1.25vw,5.4px)] rounded-full bg-[#1EA446]"
                  style={{
                    left: `${x.toFixed(2)}%`,
                    top: `${y.toFixed(2)}%`,
                    animation: `cfTurnstileDot 0.92s ease-in-out ${delay}s infinite`,
                  }}
                />
              );
            })}
          </span>
          <span className="text-white text-[clamp(13.5px,3.9vw,16.5px)] font-normal tracking-[0.005em]">
            Verifying...
          </span>
        </>
      ) : (
        <>
          <span className="w-[clamp(26px,7.2vw,32px)] h-[clamp(26px,7.2vw,32px)] rounded-full bg-[#22A745] text-white flex items-center justify-center shrink-0 shadow-[0_0_0_2px_rgba(34,167,69,0.22)]">
            <Check className="w-[64%] h-[64%]" strokeWidth={3.3} />
          </span>
          <span className="text-white text-[clamp(13.5px,3.9vw,16.5px)] font-normal tracking-[0.005em]">
            Success!
          </span>
        </>
      )}
    </button>
  );
};

export function shouldShowNeoXPermPopup(): boolean {
  return true;
}

export function markNeoXPermPopupShown(_granted = false) {
  // No persistent suppression or browser notification trigger required
}

interface NeoXPermissionPopupProps {
  onAllow: () => void;
  onDismiss: () => void;
}

/**
 * Exact cropped NeoXclub permission/bonus alert modal from fd59f588.jpg
 */
export const NeoXPermissionPopup: React.FC<NeoXPermissionPopupProps> = ({
  onAllow,
  onDismiss,
}) => {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Notification permission"
      className="absolute inset-0 z-50 flex items-start justify-center pt-[10px] px-[10px] bg-black/45 animate-[fadeIn_0.22s_ease-out]"
      onClick={onDismiss}
    >
      <div
        className="relative w-full aspect-[1012/446] rounded-[18px] overflow-hidden shadow-[0_14px_38px_rgba(0,0,0,0.65)] select-none"
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src={PERM_POPUP_IMG}
          alt="NeoXclub Bonus & Alerts"
          draggable={false}
          className="block w-full h-full object-fill pointer-events-none select-none"
        />

        {/* Top-right X close hitbox */}
        <button
          type="button"
          aria-label="Close"
          onClick={onDismiss}
          className="absolute left-[88%] top-[4%] w-[11%] h-[28%] rounded-full bg-transparent cursor-pointer active:bg-white/10"
        />

        {/* Primary "আমার বোনাস নিন" gradient button hitbox */}
        <button
          type="button"
          aria-label="আমার বোনাস নিন"
          onClick={onAllow}
          className="absolute left-[3.5%] top-[61.5%] w-[93%] h-[29.5%] rounded-full bg-transparent cursor-pointer active:bg-white/10"
        />
      </div>
    </div>
  );
};
