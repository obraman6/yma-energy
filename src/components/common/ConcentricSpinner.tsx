import React from 'react';

interface ConcentricSpinnerProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  text?: string;
  subtext?: string;
  logoSrc?: string;
  className?: string;
  darkSurface?: boolean;
}

export const ConcentricSpinner: React.FC<ConcentricSpinnerProps> = ({
  size = 'md',
  text,
  subtext,
  logoSrc,
  className = '',
  darkSurface = false,
}) => {
  const config = {
    sm: {
      outer: 'w-8 h-8',
      inner: 'w-5 h-5',
      dot: 'w-2 h-2',
      logo: 'w-3.5 h-3.5',
      borderOuter: 'border-2',
      borderInner: 'border-2',
      shadow: 'shadow-[0_0_8px_rgba(246,196,69,0.75)]',
    },
    md: {
      outer: 'w-12 h-12',
      inner: 'w-7 h-7',
      dot: 'w-3 h-3',
      logo: 'w-5 h-5',
      borderOuter: 'border-3',
      borderInner: 'border-2',
      shadow: 'shadow-[0_0_12px_rgba(246,196,69,0.85)]',
    },
    lg: {
      outer: 'w-16 h-16',
      inner: 'w-10 h-10',
      dot: 'w-4 h-4',
      logo: 'w-7 h-7',
      borderOuter: 'border-4',
      borderInner: 'border-3',
      shadow: 'shadow-[0_0_16px_rgba(246,196,69,0.9)]',
    },
    xl: {
      outer: 'w-24 h-24',
      inner: 'w-16 h-16',
      dot: 'w-6 h-6',
      logo: 'w-11 h-11',
      borderOuter: 'border-[5px]',
      borderInner: 'border-4',
      shadow: 'shadow-[0_0_24px_rgba(246,196,69,0.95)]',
    },
  }[size];

  return (
    <div className={`flex flex-col items-center justify-center gap-3 ${className}`}>
      {/* Concentric Double Spinner Container */}
      <div className={`relative flex items-center justify-center ${config.outer}`}>
        {/* Outer Blue Ring (#1B598C) */}
        <div
          className={`absolute inset-0 rounded-full border-transparent animate-spin ${config.borderOuter}`}
          style={{
            borderStyle: 'solid',
            borderTopColor: '#1B598C',
            borderRightColor: '#2E7CC0',
            borderBottomColor: 'rgba(27, 89, 140, 0.2)',
          }}
        />

        {/* Inner Gold Bright Ring (#F6C445) */}
        <div
          className={`absolute ${config.inner} rounded-full border-transparent animate-spin ${config.borderInner}`}
          style={{
            borderStyle: 'solid',
            animationDirection: 'reverse',
            borderBottomColor: '#F6C445',
            borderLeftColor: 'var(--yma-primary)',
            borderTopColor: 'rgba(246, 196, 69, 0.2)',
          }}
        />

        {/* Center Content: Transparent PNG/SVG logo with NO white circle/box */}
        {logoSrc ? (
          <div className={`${config.logo} flex items-center justify-center`}>
            <img
              src={logoSrc}
              alt="YMA Energy"
              className="w-full h-full object-contain"
              referrerPolicy="no-referrer"
              onError={(e) => {
                (e.target as HTMLImageElement).style.display = 'none';
              }}
            />
          </div>
        ) : (
          <div
            className={`${config.dot} rounded-full bg-[#F6C445] animate-pulse ${config.shadow}`}
          />
        )}
      </div>

      {/* Label Text */}
      {(text || subtext) && (
        <div className="text-center space-y-0.5">
          {text && (
            <p
              className={`font-heading text-xs sm:text-sm font-bold tracking-wide ${
                darkSurface
                  ? 'text-[#FFF4D2]'
                  : 'text-[#19171B] dark:text-white'
              }`}
            >
              {text}
            </p>
          )}
          {subtext && (
            <p
              className={`text-[11px] font-medium ${
                darkSurface
                  ? 'text-[#D1D1D1]/80'
                  : 'text-[#6B7078] dark:text-[#A8A8AE]'
              }`}
            >
              {subtext}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
