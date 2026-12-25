import { useEffect, useId, useRef, useState } from 'react';
import type { LucideIcon } from 'lucide-react';

export interface LiquidNavItem<T extends string> {
  id: T;
  label: string;
  icon: LucideIcon;
  badgeCount?: number;
}

interface LiquidNotchNavProps<T extends string> {
  items: ReadonlyArray<LiquidNavItem<T>>;
  activeId: T;
  onChange: (id: T) => void;
}

const BAR_HEIGHT = 68;
const BAR_RADIUS = 22;
const NOTCH_HALF_WIDTH = 30;
const NOTCH_DEPTH = 22;
const HORIZONTAL_INSET = 18;

function computeNotchCenter(barWidth: number, count: number, index: number): number {
  const usable = Math.max(0, barWidth - HORIZONTAL_INSET * 2);
  const slotWidth = usable / Math.max(1, count);
  const rawCenter = HORIZONTAL_INSET + slotWidth * (index + 0.5);
  const minCenter = BAR_RADIUS + NOTCH_HALF_WIDTH + 2;
  const maxCenter = barWidth - BAR_RADIUS - NOTCH_HALF_WIDTH - 2;
  if (maxCenter <= minCenter) {
    return barWidth / 2;
  }
  return Math.min(maxCenter, Math.max(minCenter, rawCenter));
}

function buildNotchPath(width: number, notchCenter: number): string {
  const w = Math.max(180, width);
  const h = BAR_HEIGHT;
  const r = BAR_RADIUS;
  const nw = NOTCH_HALF_WIDTH;
  const depth = NOTCH_DEPTH;

  const leftEdge = Math.max(r, notchCenter - nw);
  const rightEdge = Math.min(w - r, notchCenter + nw);
  const cx = (leftEdge + rightEdge) / 2;
  const half = (rightEdge - leftEdge) / 2;

  return [
    `M ${r} 0`,
    `L ${leftEdge.toFixed(2)} 0`,
    `C ${(cx - half * 0.52).toFixed(2)} 0, ${(cx - half * 0.58).toFixed(2)} ${depth}, ${cx.toFixed(2)} ${depth}`,
    `C ${(cx + half * 0.58).toFixed(2)} ${depth}, ${(cx + half * 0.52).toFixed(2)} 0, ${rightEdge.toFixed(2)} 0`,
    `L ${w - r} 0`,
    `Q ${w} 0, ${w} ${r}`,
    `L ${w} ${h - r}`,
    `Q ${w} ${h}, ${w - r} ${h}`,
    `L ${r} ${h}`,
    `Q 0 ${h}, 0 ${h - r}`,
    `L 0 ${r}`,
    `Q 0 0, ${r} 0`,
    'Z',
  ].join(' ');
}

export function LiquidNotchNav<T extends string>({
  items,
  activeId,
  onChange,
}: LiquidNotchNavProps<T>) {
  const uid = useId().replace(/:/g, '');
  const containerRef = useRef<HTMLDivElement>(null);
  const [barWidth, setBarWidth] = useState(376);
  const activeIndex = Math.max(
    0,
    items.findIndex((item) => item.id === activeId),
  );

  const targetX = computeNotchCenter(barWidth, items.length, activeIndex);
  const [animatedX, setAnimatedX] = useState(targetX);
  const animatedXRef = useRef(targetX);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateWidth = () => {
      const next = Math.round(el.getBoundingClientRect().width);
      if (next > 0) {
        setBarWidth(next);
      }
    };
    updateWidth();
    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const startX = animatedXRef.current;
    const delta = targetX - startX;
    if (Math.abs(delta) < 0.5) {
      animatedXRef.current = targetX;
      setAnimatedX(targetX);
      return;
    }

    const duration = 260;
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = startX + delta * eased;
      animatedXRef.current = next;
      setAnimatedX(next);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [targetX]);

  const pathD = buildNotchPath(barWidth, animatedX);
  const ActiveIcon = items[activeIndex]?.icon;
  const fillGradId = `liquid-dock-fill-${uid}`;
  const rimGradId = `liquid-dock-rim-${uid}`;

  return (
    <nav
      aria-label="App bottom navigation"
      className="pointer-events-none absolute inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
    >
      <div
        ref={containerRef}
        className="pointer-events-auto relative mx-auto w-full max-w-[440px] select-none"
        style={{ height: `${BAR_HEIGHT}px` }}
      >
        {/* Ambient shadow behind dock */}
        <div
          className="pointer-events-none absolute inset-x-4 bottom-0 top-3 rounded-3xl bg-black/85 blur-xl"
          aria-hidden="true"
        />

        {/* SVG liquid notch dock fill + border (works reliably across all browsers) */}
        <svg
          width={barWidth}
          height={BAR_HEIGHT}
          viewBox={`0 0 ${barWidth} ${BAR_HEIGHT}`}
          className="pointer-events-none absolute inset-0 h-full w-full overflow-visible drop-shadow-[0_14px_32px_rgba(0,0,0,0.9)]"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={fillGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgba(30, 34, 46, 0.96)" />
              <stop offset="100%" stopColor="rgba(12, 14, 20, 0.98)" />
            </linearGradient>
            <linearGradient id={rimGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="rgba(255,255,255,0.34)" />
              <stop offset="55%" stopColor="rgba(255,255,255,0.14)" />
              <stop offset="100%" stopColor="rgba(255,255,255,0.08)" />
            </linearGradient>
          </defs>
          <path
            d={pathD}
            fill={`url(#${fillGradId})`}
            stroke={`url(#${rimGradId})`}
            strokeWidth="1.2"
          />
        </svg>

        {/* Elevated circular active orb inside the liquid notch */}
        <div
          key={activeId}
          aria-hidden="true"
          className="animate-orb-pop pointer-events-none absolute top-[-18px] flex h-[46px] w-[46px] items-center justify-center rounded-full border border-cyan-300/35"
          style={{
            left: `${animatedX}px`,
            background:
              'radial-gradient(circle at 32% 24%, rgba(30, 48, 80, 0.98), rgba(11, 17, 32, 0.99) 72%)',
            boxShadow:
              '0 10px 24px rgba(0, 0, 0, 0.85), 0 0 22px rgba(6, 242, 255, 0.28), inset 0 1px 1px rgba(255, 255, 255, 0.32)',
          }}
        >
          {ActiveIcon && <ActiveIcon className="h-[20px] w-[20px] text-[#22D3EE]" strokeWidth={2.2} />}
        </div>

        {/* All 4 interactive phone icon buttons + labels (always visible) */}
        <div
          role="tablist"
          aria-label="Workspace sections"
          className="relative z-10 grid h-full w-full items-stretch"
          style={{
            paddingLeft: `${HORIZONTAL_INSET}px`,
            paddingRight: `${HORIZONTAL_INSET}px`,
            gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`,
          }}
        >
          {items.map((item) => {
            const Icon = item.icon;
            const isActive = item.id === activeId;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                title={item.label}
                aria-selected={isActive}
                aria-label={item.label}
                onClick={() => onChange(item.id)}
                className="relative flex h-full flex-col items-center justify-end pb-2.5 outline-none transition active:scale-95 focus-visible:ring-2 focus-visible:ring-cyan-400/50"
              >
                <span
                  className={`relative mb-1 flex h-5 items-center justify-center transition-opacity duration-150 ${
                    isActive ? 'opacity-0' : 'text-[#9CA3B2] opacity-100 hover:text-white'
                  }`}
                >
                  <Icon className="h-[19px] w-[19px]" strokeWidth={1.85} />
                  {item.badgeCount !== undefined && item.badgeCount > 0 && (
                    <span className="absolute -right-2.5 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#22D3EE] px-1 text-[9px] font-bold text-black">
                      {item.badgeCount > 9 ? '9+' : item.badgeCount}
                    </span>
                  )}
                </span>
                <span
                  className={`text-[11px] font-medium leading-none tracking-tight transition-colors duration-150 ${
                    isActive ? 'text-[#22D3EE]' : 'text-[#8E95A5]'
                  }`}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
