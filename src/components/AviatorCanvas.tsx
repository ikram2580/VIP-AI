import React, { useEffect, useMemo, useRef } from 'react';
import type { AviatorPhase } from './aviatorData';
import { formatMult } from './aviatorData';

const BASE = import.meta.env.BASE_URL || '/';
export const AVIATOR_PLANE_SRC = `${BASE}assets/aviator/aviator-plane.png`;

interface AviatorCanvasProps {
  phase: AviatorPhase;
  multiplier: number;
  takeoffAtMs: number;
  crashAtMs: number;
  waitProgress: number; // 0..1
  animationEnabled: boolean;
  livePlayers: number;
  avatars: string[];
  showReconnectToast: boolean;
  errorToast?: string | null;
  onDismissErrorToast?: () => void;
}

const MiniSpribeBadge: React.FC = () => {
  const dots = useMemo(() => {
    const pts: Array<{ x: number; y: number; r: number }> = [];
    const size = 11;
    const center = (size - 1) / 2;
    for (let row = 0; row < size; row++) {
      for (let col = 0; col < size; col++) {
        const dx = (col - center) / center;
        const dy = (row - center) / center;
        const dist = Math.hypot(dx, dy);
        if (dist > 0.96) continue;
        const topArc =
          Math.abs(Math.hypot(dx, dy + 0.34) - 0.31) < 0.17 &&
          (dx < 0.25 || dy < -0.34);
        const botArc =
          Math.abs(Math.hypot(dx, dy - 0.34) - 0.31) < 0.17 &&
          (dx > -0.25 || dy > 0.34);
        const midBar = Math.abs(dy - dx * 0.42) < 0.17 && Math.abs(dx) < 0.36;
        const isS = topArc || botArc || midBar;
        pts.push({
          x: 4 + col * 3.1,
          y: 4 + row * 3.1,
          r: isS ? 1.55 : Math.max(0.45, (1 - dist * 0.65) * 0.8),
        });
      }
    }
    return pts;
  }, []);

  return (
    <div className="mt-2.5 rounded-[12px] border border-[#49732B]/85 bg-gradient-to-b from-[#172212]/90 to-[#0C1209]/95 px-3.5 py-2 shadow-[0_0_24px_rgba(74,132,34,0.22)] flex flex-col items-center">
      <div className="flex items-center gap-2">
        <svg viewBox="0 0 38 38" className="w-[28px] h-[28px] shrink-0">
          {dots.map((d, i) => (
            <circle
              key={i}
              cx={d.x}
              cy={d.y}
              r={d.r}
              fill="#FFFFFF"
              opacity={d.r > 1 ? 1 : 0.68}
            />
          ))}
        </svg>
        <span className="text-white font-black tracking-[0.04em] text-[19px] leading-none">
          SPRIBE
        </span>
      </div>

      <div className="mt-1.5 flex items-center gap-1.5 rounded-full border border-[#4C872B]/80 bg-[#0D1A09]/90 px-2.5 py-[2px]">
        <span className="text-[#D2F0BE] text-[10px] font-semibold tracking-wide">
          Official Game
        </span>
        <span className="w-3.5 h-3.5 rounded-full bg-[#35C419] flex items-center justify-center">
          <svg
            viewBox="0 0 16 16"
            className="w-2.5 h-2.5 text-white"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
          >
            <path d="M3.5 8.5l3 3 6-6.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </div>

      <div className="mt-1 text-[9.5px] font-medium text-[#D8E2D0]/85 tracking-wide">
        Since 2019
      </div>
    </div>
  );
};

export const AviatorCanvas: React.FC<AviatorCanvasProps> = ({
  phase,
  multiplier,
  takeoffAtMs,
  crashAtMs,
  waitProgress,
  animationEnabled,
  livePlayers,
  avatars,
  showReconnectToast,
  errorToast,
  onDismissErrorToast,
}) => {
  const raysCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const curveSvgRef = useRef<SVGPathElement | null>(null);
  const areaSvgRef = useRef<SVGPathElement | null>(null);
  const dropLineRef = useRef<SVGLineElement | null>(null);
  const planeWrapRef = useRef<HTMLDivElement | null>(null);

  // Refs prevent React re-renders (e.g. cash-out, bet, live rows) from EVER resetting or lagging the plane
  const stateRef = useRef({
    phase,
    multiplier,
    takeoffAtMs,
    crashAtMs,
    animationEnabled,
  });
  stateRef.current = { phase, multiplier, takeoffAtMs, crashAtMs, animationEnabled };

  const angleRef = useRef(0);
  const lastPlanePosRef = useRef({ x: 6, y: 92, rot: -4 });
  const crashStartPosRef = useRef({ x: 6, y: 92, rot: -4 });
  const lastPhaseSeenRef = useRef<AviatorPhase>(phase);

  // Dedicated 60fps imperative animation loop for sunburst + curve + REAL plane sprite
  useEffect(() => {
    const canvas = raysCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const frame = () => {
      const s = stateRef.current;
      const now = Date.now();
      const w = canvas.width;
      const h = canvas.height;

      // Capture exact exit origin right when transitioning to crashed (ZERO jump/reverse!)
      if (lastPhaseSeenRef.current !== s.phase) {
        if (s.phase === 'crashed') {
          crashStartPosRef.current = { ...lastPlanePosRef.current };
        } else if (s.phase === 'waiting' || s.phase === 'flying') {
          if (s.phase === 'waiting') {
            lastPlanePosRef.current = { x: 6, y: 92, rot: -2 };
          }
        }
        lastPhaseSeenRef.current = s.phase;
      }

      // 1. Background + exact screenshot altitude ambient glows
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#050507';
      ctx.fillRect(0, 0, w, h);

      const glow = ctx.createRadialGradient(
        w * 0.5,
        h * 0.54,
        12,
        w * 0.5,
        h * 0.54,
        w * 0.56
      );
      if (s.phase === 'crashed') {
        glow.addColorStop(0, 'rgba(135, 14, 34, 0.16)');
        glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      } else if (s.phase === 'flying' && s.multiplier >= 10) {
        // Exact royal purple/magenta glow (10.13x screenshot)
        glow.addColorStop(0, 'rgba(150, 26, 175, 0.36)');
        glow.addColorStop(0.48, 'rgba(92, 16, 120, 0.18)');
        glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      } else if (s.phase === 'flying' && s.multiplier >= 2.0) {
        // Exact cyan-blue glow (6.36x screenshot)
        glow.addColorStop(0, 'rgba(26, 138, 218, 0.38)');
        glow.addColorStop(0.5, 'rgba(16, 78, 138, 0.18)');
        glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      } else if (s.phase === 'flying') {
        glow.addColorStop(0, 'rgba(32, 118, 195, 0.22)');
        glow.addColorStop(0.55, 'rgba(15, 52, 96, 0.08)');
        glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      } else {
        glow.addColorStop(0, 'rgba(28, 28, 34, 0.10)');
        glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      }
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      // 2. Rotating dark sunburst rays from bottom-left origin
      const rayCount = 34;
      const step = (Math.PI * 2) / rayCount;
      const radius = Math.hypot(w, h) * 1.25;
      ctx.save();
      ctx.translate(0, h);
      ctx.rotate(angleRef.current);
      for (let i = 0; i < rayCount; i++) {
        if (i % 2 === 0) {
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.arc(0, 0, radius, i * step, (i + 0.5) * step);
          ctx.closePath();
          ctx.fillStyle =
            s.phase === 'crashed'
              ? 'rgba(255, 255, 255, 0.048)'
              : 'rgba(255, 255, 255, 0.062)';
          ctx.fill();
        }
      }
      ctx.restore();

      if (s.animationEnabled && s.phase === 'flying') {
        angleRef.current += 0.0028;
      } else if (s.animationEnabled && s.phase === 'waiting') {
        angleRef.current += 0.0008;
      }

      // 3. Strictly monotonic forward plane motion (NEVER jumps backwards!)
      const planeEl = planeWrapRef.current;
      const curveEl = curveSvgRef.current;
      const areaEl = areaSvgRef.current;
      const dropEl = dropLineRef.current;

      if (s.phase === 'waiting') {
        if (curveEl) curveEl.setAttribute('d', '');
        if (areaEl) areaEl.setAttribute('d', '');
        if (dropEl) dropEl.setAttribute('opacity', '0');
        if (planeEl) {
          planeEl.style.opacity = '1';
          planeEl.style.left = '8px';
          planeEl.style.bottom = '8px';
          planeEl.style.top = 'auto';
          planeEl.style.transform = 'rotate(0deg)';
        }
        lastPlanePosRef.current = { x: 4, y: 92, rot: 0 };
      } else if (s.phase === 'flying') {
        const elapsed = s.takeoffAtMs > 0 ? Math.max(0, (now - s.takeoffAtMs) / 1000) : 0;
        // Strictly monotonic ease-out curve in X: accelerates smoothly right, then holds cruise X
        const tx = 1 - Math.exp(-elapsed / 4.2); // 0 -> 1 monotonically forever!
        const endX = 4 + tx * 58; // 4% -> 62% smoothly forward ONLY
        const ty = 1 - Math.exp(-elapsed / 4.8);
        const gentleBob = s.animationEnabled ? Math.sin(elapsed * 2.6) * Math.min(1.6, elapsed * 0.4) : 0;
        const endY = Math.max(22, 92 - ty * 66 + gentleBob);
        const rot = Math.max(-7, -tx * 6);

        lastPlanePosRef.current = { x: endX, y: endY, rot };

        const ctrlX = endX * 0.56;
        const ctrlY = Math.min(97.5, endY + (98 - endY) * 0.78);
        const curvePath = `M 0 98 Q ${ctrlX.toFixed(2)} ${ctrlY.toFixed(2)} ${endX.toFixed(2)} ${endY.toFixed(2)}`;
        const areaPath = `${curvePath} L ${endX.toFixed(2)} 98 L 0 98 Z`;

        if (curveEl) curveEl.setAttribute('d', curvePath);
        if (areaEl) areaEl.setAttribute('d', areaPath);
        if (dropEl) {
          dropEl.setAttribute('x1', endX.toFixed(2));
          dropEl.setAttribute('y1', endY.toFixed(2));
          dropEl.setAttribute('x2', endX.toFixed(2));
          dropEl.setAttribute('y2', '98');
          dropEl.setAttribute('opacity', '1');
        }
        if (planeEl) {
          planeEl.style.opacity = '1';
          planeEl.style.top = 'auto';
          planeEl.style.left = `calc(${endX.toFixed(2)}% - 8px)`;
          planeEl.style.bottom = `calc(${(100 - endY).toFixed(2)}% - 6px)`;
          planeEl.style.transform = `rotate(${rot.toFixed(2)}deg)`;
        }
      } else {
        // CRASHED: instant 1.00x keeps plane idling right behind the red 1.00x text (matching screenshot 28142137.jpg)
        if (curveEl) curveEl.setAttribute('d', '');
        if (areaEl) areaEl.setAttribute('d', '');
        if (dropEl) dropEl.setAttribute('opacity', '0');

        if (planeEl) {
          if (s.multiplier <= 1.005) {
            planeEl.style.opacity = '0.92';
            planeEl.style.top = '50%';
            planeEl.style.bottom = 'auto';
            planeEl.style.left = '50%';
            planeEl.style.transform = 'translate(-50%, -18%) rotate(0deg)';
          } else {
            const crashElapsed = s.crashAtMs > 0 ? Math.max(0, (now - s.crashAtMs) / 1000) : 1;
            const exitProg = Math.min(1, crashElapsed / 0.58);
            const ease = exitProg * exitProg;
            if (exitProg >= 1 || !s.animationEnabled) {
              planeEl.style.opacity = '0';
            } else {
              const origin = crashStartPosRef.current;
              const exitX = origin.x + ease * 78;
              const exitY = origin.y - ease * 62;
              planeEl.style.opacity = String(1 - ease * 0.85);
              planeEl.style.top = 'auto';
              planeEl.style.left = `calc(${exitX.toFixed(2)}% - 8px)`;
              planeEl.style.bottom = `calc(${(100 - exitY).toFixed(2)}% - 6px)`;
              planeEl.style.transform = `rotate(${(origin.rot - ease * 10).toFixed(2)}deg)`;
            }
          }
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="relative w-full h-[218px] rounded-[16px] overflow-hidden border border-[#222327] bg-[#050507] select-none">
      {/* Sunburst background canvas */}
      <canvas
        ref={raysCanvasRef}
        width={430}
        height={218}
        className="absolute inset-0 w-full h-full pointer-events-none"
      />

      {/* Exact insufficient balance pill toast */}
      {errorToast && (
        <div className="absolute top-2.5 inset-x-3 z-30 flex items-center justify-between gap-2 rounded-full bg-[#1C0D10]/92 border border-[#7D2130]/85 px-4 py-1.5 shadow-[0_6px_22px_rgba(0,0,0,0.6)]">
          <span className="text-[13px] font-medium text-[#E8DCDF] truncate">
            {errorToast}
          </span>
          {onDismissErrorToast && (
            <button
              type="button"
              onClick={onDismissErrorToast}
              className="text-[#C8B8BC] hover:text-white text-[18px] leading-none px-0.5 cursor-pointer"
            >
              ×
            </button>
          )}
        </div>
      )}

      {showReconnectToast && !errorToast && (
        <div className="absolute top-2.5 left-1/2 -translate-x-1/2 z-20 px-4 py-1 rounded-full bg-[#3A280A]/88 border border-[#D48D1C]/65 text-[#F6C86E] text-[12px] font-semibold tracking-wide whitespace-nowrap">
          সংযুক্ত হওয়ার চেষ্টা করছে...
        </div>
      )}

      {/* Smooth 60fps imperative SVG trajectory curve + fill */}
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full pointer-events-none"
      >
        <defs>
          <linearGradient id="aviatorExactFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(229, 5, 57, 0.58)" />
            <stop offset="100%" stopColor="rgba(165, 4, 42, 0.16)" />
          </linearGradient>
        </defs>
        <path ref={areaSvgRef} d="" fill="url(#aviatorExactFill)" />
        <path
          ref={curveSvgRef}
          d=""
          fill="none"
          stroke="#F2053D"
          vectorEffect="non-scaling-stroke"
          style={{ strokeWidth: '3.6px' }}
        />
        <line
          ref={dropLineRef}
          x1="0"
          y1="0"
          x2="0"
          y2="98"
          stroke="rgba(229,5,57,0.34)"
          vectorEffect="non-scaling-stroke"
          opacity="0"
          style={{ strokeWidth: '1px' }}
        />
      </svg>

      {/* REAL OFFICIAL SPRIBE PLANE PNG extracted pixel-for-pixel from the video */}
      <div
        ref={planeWrapRef}
        className="absolute z-10 pointer-events-none will-change-transform"
        style={{
          left: '8px',
          bottom: '8px',
          width: '96px',
          height: '45px',
          transformOrigin: '16% 85%',
        }}
      >
        <img
          src={AVIATOR_PLANE_SRC}
          alt=""
          draggable={false}
          className="w-full h-full object-contain drop-shadow-[0_0_8px_rgba(229,5,57,0.35)]"
        />
      </div>

      {/* Exact WAITING screen partner lockup */}
      {phase === 'waiting' && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center pt-1 pb-4 px-4 pointer-events-none">
          <div className="flex items-center gap-3">
            <span
              className="text-[#E50539] font-black italic tracking-tighter leading-none"
              style={{ fontSize: '32px', fontFamily: 'system-ui, -apple-system, sans-serif' }}
            >
              UFC
            </span>
            <span className="w-[1.5px] h-[34px] bg-white/75" />
            <div className="flex flex-col items-center leading-none">
              <img
                src={AVIATOR_PLANE_SRC}
                alt=""
                draggable={false}
                className="w-[46px] h-[22px] object-contain -mb-0.5"
              />
              <span
                className="text-[#E50539] font-black italic tracking-tight leading-none"
                style={{ fontSize: '15px' }}
              >
                Aviator
              </span>
            </div>
          </div>

          <div className="mt-1.5 text-white font-black uppercase tracking-[0.06em] text-[12.5px]">
            OFFICIAL PARTNERS
          </div>

          <div className="mt-2 w-[212px] h-[4px] rounded-full bg-[#3A3B40]/85 overflow-hidden">
            <div
              className="h-full bg-[#E50539] rounded-full transition-all duration-75"
              style={{ width: `${Math.max(0, Math.min(100, (1 - waitProgress) * 100))}%` }}
            />
          </div>

          <MiniSpribeBadge />
        </div>
      )}

      {/* Center readout: FLYING */}
      {phase === 'flying' && (
        <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none">
          <div
            className="text-white font-extrabold tabular-nums leading-none"
            style={{
              fontSize: 'clamp(50px, 14.5vw, 62px)',
              letterSpacing: '-0.025em',
              fontFamily: "'Inter', 'Roboto', system-ui, -apple-system, sans-serif",
              textShadow: '0 2px 18px rgba(0,0,0,0.45)',
            }}
          >
            {formatMult(multiplier)}
          </div>
        </div>
      )}

      {/* Center readout: CRASHED */}
      {phase === 'crashed' && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center pointer-events-none">
          <div className="text-white font-medium text-[22px] tracking-wide leading-snug drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
            উড়ে গেছে!
          </div>
          <div
            className="text-[#E50539] font-extrabold tabular-nums leading-none mt-1"
            style={{
              fontSize: 'clamp(52px, 15vw, 66px)',
              letterSpacing: '-0.025em',
              fontFamily: "'Inter', 'Roboto', system-ui, -apple-system, sans-serif",
              textShadow: '0 3px 20px rgba(0,0,0,0.65)',
            }}
          >
            {formatMult(multiplier)}
          </div>
        </div>
      )}

      <div className="absolute bottom-0 inset-x-0 h-[1.5px] bg-white/10 pointer-events-none" />

      <div className="absolute bottom-2.5 right-2.5 z-10 flex items-center gap-1.5 rounded-full bg-black/62 backdrop-blur-sm border border-white/10 px-2 py-0.5">
        <div className="flex items-center -space-x-2">
          {avatars.slice(0, 3).map((src, i) => (
            <img
              key={src + i}
              src={src}
              alt=""
              draggable={false}
              className="w-[22px] h-[22px] rounded-full object-cover border-[1.5px] border-[#28A909]"
            />
          ))}
        </div>
        <span className="text-white text-[12.5px] font-semibold tabular-nums pr-0.5">
          {livePlayers.toLocaleString('en-US')}
        </span>
      </div>
    </div>
  );
};
