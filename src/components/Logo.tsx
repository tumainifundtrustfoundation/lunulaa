import React, { useState } from 'react';

interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'default' | 'inverted';
}

const PRIMARY_LOGO_URL = '/images/lupanulla-brand-logo.jpg';
const FALLBACK_LOGO_URL = '/logo.jpg';
const ICON_FALLBACK_URL = '/favicon.png';

/**
 * Official circular crest logo for Lupanulla Elimu Hub — Tanzania.
 * Renders crisp local brand artwork with high-contrast framing on light and dark backgrounds.
 */
export default function Logo({ className = '', size = 'md', variant = 'default' }: LogoProps) {
  const [imgSrc, setImgSrc] = useState<string>(PRIMARY_LOGO_URL);

  const sizeClasses = {
    sm: 'h-10 w-10',
    md: 'h-12 w-12',
    lg: 'h-24 w-24',
  };

  const ringClass =
    variant === 'inverted'
      ? 'ring-2 ring-amber-200/80 bg-[#0F3D75] shadow-md'
      : 'ring-2 ring-[#0F3D75]/25 bg-[#0F3D75] shadow-sm';

  return (
    <div
      className={`${sizeClasses[size]} shrink-0 inline-flex items-center justify-center rounded-full overflow-hidden ${ringClass} ${className}`}
      aria-label="Lupanulla Elimu Hub Logo"
    >
      <img
        src={imgSrc}
        alt="Lupanulla Elimu Hub — Tanzania"
        width={size === 'lg' ? 96 : size === 'md' ? 48 : 40}
        height={size === 'lg' ? 96 : size === 'md' ? 48 : 40}
        decoding="async"
        onError={() => {
          if (imgSrc === PRIMARY_LOGO_URL) {
            setImgSrc(FALLBACK_LOGO_URL);
          } else if (imgSrc === FALLBACK_LOGO_URL) {
            setImgSrc(ICON_FALLBACK_URL);
          }
        }}
        className="w-full h-full object-cover scale-[1.2] transition-transform duration-300"
      />
    </div>
  );
}
