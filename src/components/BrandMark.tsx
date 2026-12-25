import { useId } from 'react';

interface BrandMarkProps {
  size?: number;
  animated?: boolean;
  className?: string;
}

export function BrandMark({ size = 28, animated = false, className = '' }: BrandMarkProps) {
  const uid = useId().replace(/:/g, '');
  const bgId = `tt-bg-${uid}`;
  const checkId = `tt-check-${uid}`;
  const glowId = `tt-glow-${uid}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 128 128"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <defs>
        <linearGradient id={bgId} x1="16" y1="8" x2="112" y2="120" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0E172E" />
          <stop offset="100%" stopColor="#070B17" />
        </linearGradient>
        <linearGradient id={checkId} x1="56" y1="54" x2="100" y2="26" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#5B5BFF" />
          <stop offset="48%" stopColor="#2563EB" />
          <stop offset="100%" stopColor="#06F2FF" />
        </linearGradient>
        <filter id={glowId} x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow dx="0" dy="0" stdDeviation="3.5" floodColor="#06F2FF" floodOpacity="0.4" />
        </filter>
      </defs>

      <rect x="2" y="2" width="124" height="124" rx="28" fill={`url(#${bgId})`} />
      <rect x="3" y="3" width="122" height="122" rx="27" stroke="rgba(255,255,255,0.1)" strokeWidth="2" />

      <path
        d="M 29 34 L 80 34 L 72 43 L 37 43 L 37 50 L 55 50 L 55 90 L 61 90 L 61 67 L 69 75 L 69 98 L 47 98 L 47 58 L 29 58 Z"
        fill="#FFFFFF"
        className={animated ? 'animate-tt-t' : undefined}
      />

      <path
        d="M 59 52 L 71 65 L 98 28"
        stroke={`url(#${checkId})`}
        strokeWidth="9.5"
        strokeLinecap="round"
        strokeLinejoin="miter"
        strokeMiterlimit="10"
        pathLength={100}
        filter={`url(#${glowId})`}
        className={animated ? 'animate-tt-check' : undefined}
      />
    </svg>
  );
}

export function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}
