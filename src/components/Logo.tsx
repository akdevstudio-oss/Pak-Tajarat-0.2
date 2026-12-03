import React from 'react';

interface LogoProps {
  logoType?: 'vector' | 'image';
  logoImageUrl?: string;
  storeName?: string;
  compact?: boolean;
  darkText?: boolean;
}

export const Logo: React.FC<LogoProps> = ({
  logoType = 'vector',
  logoImageUrl,
  storeName = 'Pak-Tajarat',
  compact = false,
  darkText = false,
}) => {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      {logoType === 'image' && logoImageUrl ? (
        <img
          src={logoImageUrl}
          alt={storeName}
          className={compact ? 'h-7 max-w-[130px] w-auto object-contain' : 'h-9 max-w-[190px] w-auto object-contain'}
          referrerPolicy="no-referrer"
        />
      ) : (
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#22C55E] to-[#0F9D58] text-white shadow-sm">
          <svg viewBox="0 0 28 28" className="h-5 w-5" fill="none" aria-hidden="true">
            <path
              d="M5 9.5L10.5 16L14 11.5L17.5 16L23 9.5V20.5C23 21.3284 22.3284 22 21.5 22H6.5C5.67157 22 5 21.3284 5 20.5V9.5Z"
              fill="currentColor"
              fillOpacity="0.95"
            />
            <path
              d="M5 7.5C5 6.67157 5.67157 6 6.5 6H21.5C22.3284 6 23 6.67157 23 7.5L14 14.5L5 7.5Z"
              fill="white"
              fillOpacity="0.35"
            />
          </svg>
        </span>
      )}
      {!compact && logoType !== 'image' && (
        <span
          className={`font-display text-[19px] font-extrabold tracking-tight ${
            darkText ? 'text-white' : 'text-slate-900 dark:text-white'
          }`}
        >
          {storeName}
        </span>
      )}
    </span>
  );
};
