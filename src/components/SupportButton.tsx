import React, { useRef, useState } from 'react';

interface DragOrigin {
  pointerId: number;
  startClientX: number;
  startClientY: number;
  startLeft: number;
  startTop: number;
  moved: boolean;
}

interface SupportButtonProps {
  containerRef: React.RefObject<HTMLDivElement | null>;
  initialClassName?: string;
  sizeClassName?: string;
  onClick: () => void;
}

export function SupportButton({
  containerRef,
  initialClassName = 'right-2.5 bottom-[92px]',
  sizeClassName = 'w-[56px] h-[56px]',
  onClick,
}: SupportButtonProps) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const dragRef = useRef<DragOrigin | null>(null);

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    const btn = btnRef.current;
    const container = containerRef.current;
    if (!btn || !container) return;

    e.preventDefault();
    btn.setPointerCapture(e.pointerId);

    dragRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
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

    const dx = e.clientX - origin.startClientX;
    const dy = e.clientY - origin.startClientY;

    if (!origin.moved && Math.hypot(dx, dy) >= 5) {
      origin.moved = true;
    }

    if (origin.moved) {
      const padding = 4;
      const maxX = Math.max(padding, container.clientWidth - btn.offsetWidth - padding);
      const maxY = Math.max(padding, container.clientHeight - btn.offsetHeight - padding);
      setPos({
        x: Math.min(maxX, Math.max(padding, origin.startLeft + dx)),
        y: Math.min(maxY, Math.max(padding, origin.startTop + dy)),
      });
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

    if (wasClick) {
      onClick();
    }
  };

  return (
    <button
      ref={btnRef}
      type="button"
      aria-label="Customer support"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      style={pos ? { left: `${pos.x}px`, top: `${pos.y}px` } : undefined}
      className={`absolute ${pos ? '' : initialClassName} ${sizeClassName} rounded-full bg-white p-[6px] shadow-[0_3px_12px_rgba(30,41,59,0.10)] flex items-center justify-center touch-none select-none cursor-grab active:cursor-grabbing z-40 outline-none focus-visible:ring-2 focus-visible:ring-[#F95959]`}
    >
      <img
        src={`${import.meta.env.BASE_URL}assets/neox/support/ico-7-online.png`}
        alt="Customer support"
        draggable={false}
        className="w-full h-full object-contain block pointer-events-none select-none rounded-full"
      />
    </button>
  );
}
