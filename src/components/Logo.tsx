import React from 'react';

export const DEFAULT_BRAND_LOGO = '/assets/aistudio/PakTijarat_Marketplace_Logo_348fa531.png';

interface LogoProps {
  logoType?: 'vector' | 'image';
  logoImageUrl?: string;
  storeName?: string;
  compact?: boolean;
  darkText?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export const Logo: React.FC<LogoProps> = ({
  logoType = 'image',
  logoImageUrl,
  storeName = 'Pak-Tajarat',
  compact = false,
  darkText = false,
  size = 'md',
}) => {
  const effectiveLogoUrl = logoImageUrl?.trim() || DEFAULT_BRAND_LOGO;
  const showImage = logoType === 'image' || !logoImageUrl;

  const sizeClass =
    size === 'lg'
      ? 'h-12 w-12 sm:h-14 sm:w-14'
      : size === 'sm'
      ? 'h-8 w-8'
      : 'h-9 w-9 sm:h-10 sm:w-10';

  return (
    <span className="inline-flex items-center gap-2 sm:gap-2.5 select-none">
      {showImage ? (
        <span
          className={`inline-flex ${sizeClass} items-center justify-center rounded-full bg-white p-0.5 shadow-sm ring-1 ring-emerald-500/20 overflow-hidden shrink-0`}
        >
          <img
            src={effectiveLogoUrl}
            alt={storeName}
            className="h-full w-full object-contain rounded-full"
            referrerPolicy="no-referrer"
          />
        </span>
      ) : (
        <span
          className={`inline-flex ${sizeClass} items-center justify-center rounded-full bg-gradient-to-br from-[#22C55E] to-[#0F9D58] text-white shadow-sm shrink-0`}
        >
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
      {!compact && (
        <span
          className={`font-display text-[17px] sm:text-[19px] font-extrabold tracking-tight whitespace-nowrap ${
            darkText ? 'text-white' : 'text-slate-900 dark:text-white'
          }`}
        >
          {storeName}
        </span>
      )}
    </span>
  );
};
