import React, { useEffect, useRef, useState } from 'react';

const BASE = import.meta.env.BASE_URL;
const GIFT_PROMO_IMG = `${BASE}assets/neox/neox-dragon-btn.png`;
const SUPPORT_IMG = `${BASE}assets/neox/support/ico-7-online.png`;

interface FloatingHomeDockProps {
  containerRef: React.RefObject<HTMLDivElement | null>;
  scrollRef: React.RefObject<HTMLDivElement | null>;
  onGiftClick: () => void;
  onSupportClick: () => void;
}

interface FloatingBadgeProps {
  label: string;
  imgSrc: string;
  imgClassName: string;
  wrapperClassName: string;
  initialBottomPx: number;
  containerRef: React.RefObject<HTMLDivElement | null>;
  scrollRef: React.RefObject<HTMLDivElement | null>;
  idleTuckDelayMs: number;
  onClick: () => void;
}

const IndependentFloatingBadge: React.FC<FloatingBadgeProps> = ({
  label,
  imgSrc,
  imgClassName,
  wrapperClassName,
  initialBottomPx,
  containerRef,
  scrollRef,
  idleTuckDelayMs,
  onClick,
}) => {
  const btnRef = useRef<HTMLButtonElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [side, setSide] = useState<'left' | 'right'>('right');
  const [tucked, setTucked] = useState(false);
  const tuckTimerRef = useRef<number | null>(null);
  const idleTimerRef = useRef<number | null>(null);
  const draggingRef = useRef(false);

  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startLeft: number;
    startTop: number;
    moved: boolean;
  } | null>(null);

  const scheduleIdleTuck = () => {
    if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
    idleTimerRef.current = window.setTimeout(() => {
      if (!draggingRef.current) {
        setTucked(true);
      }
    }, idleTuckDelayMs);
  };

  // Auto-tuck smoothly off the nearest side edge when scrolling, pop back out shortly after stop
  useEffect(() => {
    const scroller = scrollRef.current;
    scheduleIdleTuck();

    const onScroll = () => {
      if (draggingRef.current) return;
      setTucked(true);
      if (tuckTimerRef.current) window.clearTimeout(tuckTimerRef.current);
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      tuckTimerRef.current = window.setTimeout(() => {
        setTucked(false);
        scheduleIdleTuck();
      }, 1150);
    };

    scroller?.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      scroller?.removeEventListener('scroll', onScroll);
      if (tuckTimerRef.current) window.clearTimeout(tuckTimerRef.current);
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
    };
  }, [scrollRef]); // eslint-disable-line react-hooks/exhaustive-deps

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    const btn = btnRef.current;
    const container = containerRef.current;
    if (!btn || !container) return;
    e.preventDefault();
    btn.setPointerCapture(e.pointerId);
    draggingRef.current = true;
    if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
    if (tuckTimerRef.current) window.clearTimeout(tuckTimerRef.current);

    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startLeft: pos ? pos.x : btn.offsetLeft,
      startTop: pos ? pos.y : btn.offsetTop,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const origin = dragRef.current;
    const btn = btnRef.current;
    const container = containerRef.current;
    if (!origin || origin.pointerId !== e.pointerId || !btn || !container) return;

    const dx = e.clientX - origin.startX;
    const dy = e.clientY - origin.startY;
    if (!origin.moved && Math.hypot(dx, dy) >= 6) {
      origin.moved = true;
      setTucked(false);
    }

    if (origin.moved) {
      const minX = 4;
      const minY = 56;
      const maxX = Math.max(minX, container.clientWidth - btn.offsetWidth - 4);
      const maxY = Math.max(minY, container.clientHeight - btn.offsetHeight - 86);
      const nextX = Math.min(maxX, Math.max(minX, origin.startLeft + dx));
      const nextY = Math.min(maxY, Math.max(minY, origin.startTop + dy));
      setPos({ x: nextX, y: nextY });
      setSide(nextX + btn.offsetWidth / 2 < container.clientWidth / 2 ? 'left' : 'right');
    }
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLButtonElement>) => {
    const origin = dragRef.current;
    const btn = btnRef.current;
    if (!origin || origin.pointerId !== e.pointerId) return;
    if (btn && btn.hasPointerCapture(e.pointerId)) {
      btn.releasePointerCapture(e.pointerId);
    }
    const wasClick = !origin.moved;
    dragRef.current = null;
    draggingRef.current = false;

    if (wasClick) {
      if (tucked) {
        setTucked(false);
        scheduleIdleTuck();
      } else {
        onClick();
        scheduleIdleTuck();
      }
    } else {
      scheduleIdleTuck();
    }
  };

  const tuckTransform = tucked
    ? side === 'right'
      ? 'translate-x-[72%] opacity-95'
      : '-translate-x-[72%] opacity-95'
    : 'translate-x-0 opacity-100';

  return (
    <button
      ref={btnRef}
      type="button"
      aria-label={label}
      onMouseEnter={() => {
        setTucked(false);
        scheduleIdleTuck();
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      style={
        pos
          ? { left: `${pos.x}px`, top: `${pos.y}px` }
          : { right: '8px', bottom: `${initialBottomPx}px` }
      }
      className={`absolute z-40 w-[58px] h-[58px] rounded-full flex items-center justify-center touch-none select-none cursor-grab active:cursor-grabbing outline-none transition-transform duration-300 ease-out will-change-transform ${wrapperClassName} ${tuckTransform}`}
    >
      <img
        src={imgSrc}
        alt={label}
        draggable={false}
        className={`w-full h-full rounded-full pointer-events-none select-none ${imgClassName}`}
      />
    </button>
  );
};

/**
 * Two completely independent draggable floating badges (Gift Promo + Customer Support).
 * Each badge can be dragged freely anywhere on X/Y independently, and automatically
 * tucks ~72% off its nearest edge while scrolling or idling (matching 01c0d423.jpg).
 */
export const FloatingHomeDock: React.FC<FloatingHomeDockProps> = ({
  containerRef,
  scrollRef,
  onGiftClick,
  onSupportClick,
}) => {
  return (
    <>
      <IndependentFloatingBadge
        label="Activity Bonus"
        imgSrc={GIFT_PROMO_IMG}
        wrapperClassName="bg-white p-[2.5px] shadow-[0_3px_10px_rgba(30,41,59,0.12)]"
        imgClassName="object-cover"
        initialBottomPx={176}
        containerRef={containerRef}
        scrollRef={scrollRef}
        idleTuckDelayMs={6500}
        onClick={onGiftClick}
      />

      <IndependentFloatingBadge
        label="Customer support"
        imgSrc={SUPPORT_IMG}
        wrapperClassName="bg-white p-[6px] shadow-[0_3px_12px_rgba(30,41,59,0.10)]"
        imgClassName="object-contain"
        initialBottomPx={104}
        containerRef={containerRef}
        scrollRef={scrollRef}
        idleTuckDelayMs={7200}
        onClick={onSupportClick}
      />
    </>
  );
};
