import React, { useState } from 'react';

interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'default' | 'inverted';
}

const OFFICIAL_LOGO_URL =
  'https://tk9rw7hjwx6mslhx.public.blob.vercel-storage.com/creative%20educational%20institute.jpg';
const FALLBACK_LOGO_URL = '/images/lupanulla-brand-logo.jpg';

/**
 * Official circular crest logo for Lupanulla Elimu Hub — Tanzania.
 * Zooms slightly inside a circular mask so the deep blue seal sits cleanly
 * without square outer margins on both light and dark surfaces.
 */
export default function Logo({ className = '', size = 'md', variant = 'default' }: LogoProps) {
  const [imgSrc, setImgSrc] = useState<string>(OFFICIAL_LOGO_URL);

  const sizeClasses = {
    sm: 'h-9 w-9',
    md: 'h-10 w-10',
    lg: 'h-20 w-20',
  };

  const ringClass =
    variant === 'inverted'
      ? 'ring-2 ring-white/25 bg-[#0F3D75]'
      : 'ring-1 ring-[#0F3D75]/20 bg-[#0F3D75]';

  return (
    <div
      className={`${sizeClasses[size]} shrink-0 inline-flex items-center justify-center rounded-full overflow-hidden shadow-sm ${ringClass} ${className}`}
      aria-label="Lupanulla Elimu Hub Logo"
    >
      <img
        src={imgSrc}
        alt="Lupanulla Elimu Hub — Tanzania"
        referrerPolicy="no-referrer"
        onError={() => {
          if (imgSrc !== FALLBACK_LOGO_URL) {
            setImgSrc(FALLBACK_LOGO_URL);
          }
        }}
        className="w-full h-full object-cover scale-[1.24]"
      />
    </div>
  );
}
