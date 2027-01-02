import React from 'react';
import type { AviatorMarketSnapshot } from '../lib/aviatorMarketEngine';
import { AVIATOR_PLANE_SRC } from './AviatorCanvas';

interface AviatorMiniRadarProps {
  snap: AviatorMarketSnapshot;
  isBn: boolean;
  showTarget: boolean;
  autoActive: boolean;
  locked?: boolean;
  lockedHint?: string;
}

/**
 * Live synchronized mini Aviator plane preview that replaces the Dragon Eye
 * immediately on entering Aviator. Upcoming signal target stays hidden until
 * the user taps Signal (manual) or enables Auto-Active mode.
 */
export const AviatorMiniRadar: React.FC<AviatorMiniRadarProps> = ({
  snap,
  isBn,
  showTarget,
  autoActive,
  locked = false,
  lockedHint,
}) => {
  const { phase, multiplier, elapsedSec, forecast } = snap;
  const tx = phase === 'flying' ? 1 - Math.exp(-elapsedSec / 4.2) : 0;
  const endX = phase === 'flying' ? 6 + tx * 62 : phase === 'crashed' ? 92 : 6;
  const ty = phase === 'flying' ? 1 - Math.exp(-elapsedSec / 4.8) : 0;
  const endY = phase === 'flying' ? Math.max(22, 90 - ty * 60) : phase === 'crashed' ? 12 : 88;

  const ctrlX = endX * 0.56;
  const ctrlY = Math.min(96, endY + (96 - endY) * 0.78);
  const curvePath = `M 0 96 Q ${ctrlX.toFixed(2)} ${ctrlY.toFixed(2)} ${endX.toFixed(2)} ${endY.toFixed(2)}`;
  const areaPath = `${curvePath} L ${endX.toFixed(2)} 96 L 0 96 Z`;

  const liveColor =
    phase === 'crashed'
      ? '#E50539'
      : phase === 'flying' && multiplier >= 10
      ? '#E63DD3'
      : phase === 'flying' && multiplier >= 2
      ? '#A86DFF'
      : '#FFFFFF';

  const targetColor =
    forecast.tier === 'skip'
      ? '#FF2E5B'
      : forecast.tier === 'pink'
      ? '#F250D8'
      : forecast.tier === 'purple'
      ? '#B982FF'
      : '#58C7FF';

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#050507] rounded-[6px]">
      {/* Rotating-feel sunburst rays backdrop */}
      <div
        aria-hidden="true"
        className="absolute inset-0 opacity-45"
        style={{
          backgroundImage:
            'repeating-conic-gradient(from 215deg at 0% 100%, rgba(255,255,255,0.08) 0deg 8deg, transparent 8deg 16deg)',
        }}
      />

      {/* Dynamic altitude ambient glow */}
      <div
        aria-hidden="true"
        className="absolute inset-0"
        style={{
          background:
            showTarget && forecast.tier === 'skip'
              ? 'radial-gradient(circle at 50% 45%, rgba(229,5,57,0.34), transparent 72%)'
              : phase === 'flying' && multiplier >= 10
              ? 'radial-gradient(circle at 50% 45%, rgba(160,26,180,0.34), transparent 72%)'
              : phase === 'flying' && multiplier >= 2
              ? 'radial-gradient(circle at 50% 45%, rgba(26,138,218,0.32), transparent 72%)'
              : phase === 'crashed'
              ? 'radial-gradient(circle at 50% 45%, rgba(180,14,42,0.22), transparent 72%)'
              : 'radial-gradient(circle at 50% 45%, rgba(28,140,220,0.16), transparent 72%)',
        }}
      />

      {/* Live mini trajectory curve */}
      {phase === 'flying' && (
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full pointer-events-none"
        >
          <defs>
            <linearGradient id="miniRadarFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgba(229,5,57,0.52)" />
              <stop offset="100%" stopColor="rgba(160,4,40,0.08)" />
            </linearGradient>
          </defs>
          <path d={areaPath} fill="url(#miniRadarFill)" />
          <path
            d={curvePath}
            fill="none"
            stroke="#FF1B4E"
            vectorEffect="non-scaling-stroke"
            style={{ strokeWidth: '2.2px' }}
          />
        </svg>
      )}

      {/* Real SPRIBE Aviator Plane Sprite synced live inside Signal Box */}
      <div
        className="absolute pointer-events-none transition-opacity duration-200"
        style={{
          left:
            phase === 'crashed' && multiplier <= 1.005
              ? '50%'
              : `calc(${endX.toFixed(1)}% - 6px)`,
          bottom:
            phase === 'crashed' && multiplier <= 1.005
              ? '30%'
              : `calc(${(100 - endY).toFixed(1)}% - 4px)`,
          width: '44px',
          height: '21px',
          transform:
            phase === 'crashed' && multiplier <= 1.005
              ? 'translateX(-50%)'
              : `rotate(${phase === 'flying' ? -Math.min(10, tx * 10) : phase === 'crashed' ? -18 : 0}deg)`,
          opacity: phase === 'crashed' && multiplier > 1.005 ? 0.25 : 1,
          transformOrigin: '16% 85%',
        }}
      >
        <img
          src={AVIATOR_PLANE_SRC}
          alt=""
          draggable={false}
          className="w-full h-full object-contain drop-shadow-[0_0_6px_rgba(229,5,57,0.65)]"
        />
      </div>

      {/* Live readout OR revealed signal target */}
      <div className="relative z-10 flex flex-col items-center justify-center h-full px-2 pt-3 text-center pointer-events-none">
        {!showTarget ? (
          <>
            {phase === 'crashed' && (
              <div className="text-[9px] font-semibold text-white/85 leading-none mb-0.5">
                {isBn ? 'উড়ে গেছে!' : 'Flew Away!'}
              </div>
            )}
            <div
              className="font-black tabular-nums leading-none drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]"
              style={{ fontSize: phase === 'waiting' ? '15px' : '22px', color: liveColor }}
            >
              {phase === 'waiting'
                ? isBn
                  ? 'পরবর্তী রাউন্ড...'
                  : 'NEXT ROUND...'
                : `${multiplier.toFixed(2)}x`}
            </div>
            <div
              className={`mt-1.5 rounded-full bg-black/82 border px-2.5 py-[2px] text-[8.5px] font-bold ${
                locked
                  ? 'border-[#E50539]/70 text-[#FF85A1]'
                  : 'border-[#f0b44c]/45 text-[#FFE19C]'
              }`}
            >
              {locked
                ? lockedHint || (isBn ? '৳৫০০ ডিপোজিটে আনলক' : '৳500 to Unlock Signal')
                : isBn
                ? 'সিগন্যাল দেখতে ক্লিক করুন'
                : 'Tap Signal for Next'}
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center gap-1 mb-0.5">
              <span className="px-1.5 py-[0.5px] rounded-full bg-[#240610]/90 border border-[#E50539]/70 text-[7px] font-black tracking-[0.12em] text-[#FF85A1] uppercase">
                {autoActive ? (isBn ? 'অটো সিগন্যাল' : 'AUTO SIGNAL') : isBn ? 'টার্গেট' : 'TARGET'}
              </span>
            </div>
            <div
              className="font-black tabular-nums leading-none drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)]"
              style={{ fontSize: '21px', color: targetColor }}
            >
              {forecast.tier === 'skip'
                ? isBn
                  ? 'স্কিপ 1.00x'
                  : 'SKIP 1.00x'
                : `${forecast.targetCrash.toFixed(2)}x`}
            </div>

            <div className="mt-1 flex items-center gap-1 rounded-full bg-black/82 border border-white/15 px-2 py-[1px] text-[8.5px] font-bold tabular-nums">
              <span className="text-white/85">
                {phase === 'flying'
                  ? `${multiplier.toFixed(2)}x`
                  : phase === 'crashed'
                  ? isBn
                    ? 'শেষ'
                    : 'END'
                  : isBn
                  ? 'রেডি'
                  : 'WAIT'}
              </span>
              <span className="text-white/35">→</span>
              <span className="text-[#35C419]">
                {forecast.tier === 'skip'
                  ? isBn
                    ? 'বিপদ'
                    : 'TRAP'
                  : `${isBn ? 'সেফ' : 'SAFE'} ${forecast.safeCashout.toFixed(2)}x`}
              </span>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
