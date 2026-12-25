import { useState } from 'react';

interface EclipseHeroProps {
  variant?: 'compact' | 'showcase';
}

export function EclipseHero({ variant = 'compact' }: EclipseHeroProps) {
  const [imageError, setImageError] = useState(false);

  const boxClass =
    variant === 'showcase'
      ? 'h-[188px] w-[260px]'
      : 'h-[104px] w-[176px] sm:h-[132px] sm:w-[204px]';
  const imgWidthClass =
    variant === 'showcase' ? 'w-[1160px]' : 'w-[740px] sm:w-[880px]';

  return (
    <div
      className={`relative mx-auto overflow-hidden bg-black select-none ${boxClass}`}
      aria-hidden="true"
    >
      {!imageError ? (
        <img
          src="/assets/aistudio/ChatGPT_Image_Dec_21__2026__06_49_49_PM_2802c234.webp"
          alt="Task Tracker eclipse artwork"
          referrerPolicy="no-referrer"
          onError={() => setImageError(true)}
          className={`pointer-events-none absolute left-1/2 top-0 max-w-none -translate-x-[43.4%] -translate-y-[6.5%] ${imgWidthClass}`}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-black">
          <div className="h-32 w-32 rounded-full border-2 border-white/60 shadow-[0_0_48px_rgba(255,255,255,0.22)]" />
        </div>
      )}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 52% 52% at 50% 44%, transparent 48%, rgba(0,0,0,0.88) 70%, #000000 88%), linear-gradient(to bottom, #000000 0%, transparent 14%, transparent 50%, #000000 76%)',
        }}
      />
    </div>
  );
}
