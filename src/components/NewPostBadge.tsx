import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

export interface NewPostBadgeProps {
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  title?: string;
  size?: 'sm' | 'md';
  className?: string;
}

/**
 * Determines whether a posted item should display the animated NEW badge.
 * Shows on items posted within the last 30 days OR among the newest top items in a sorted feed.
 */
export function isRecentlyPosted(
  dateOrTimestamp?: string | number | Date | null,
  index?: number
): boolean {
  if (typeof index === 'number' && index < 2) {
    return true;
  }
  if (!dateOrTimestamp) return false;
  const ts =
    typeof dateOrTimestamp === 'number'
      ? dateOrTimestamp
      : new Date(dateOrTimestamp).getTime();
  if (!Number.isFinite(ts) || ts <= 0) return false;
  const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
  return Date.now() - ts <= thirtyDaysMs;
}

/**
 * Interactive animated "NEW" starburst badge button for newly posted materials,
 * news updates, exams, videos, and bookstore items.
 */
export default function NewPostBadge({
  onClick,
  title = 'Kitu Kipya Kilichopostiwa — Bonyeza kufungua',
  size = 'sm',
  className = '',
}: NewPostBadgeProps) {
  const prefersReducedMotion = useReducedMotion();

  const imgSizeClass = size === 'md' ? 'h-8 w-auto' : 'h-7 w-auto';

  const sharedAnimation = {
    animate: prefersReducedMotion
      ? undefined
      : {
          scale: [1, 1.08, 1],
          rotate: [0, -2.5, 2.5, 0],
        },
    transition: prefersReducedMotion
      ? undefined
      : {
          duration: 2.2,
          repeat: Infinity,
          ease: 'easeInOut' as const,
        },
  };

  const badgeImage = (
    <img
      src="/assets/aistudio/image_b7ebf228.png"
      alt="NEW"
      className={`${imgSizeClass} object-contain mix-blend-multiply drop-shadow-xs pointer-events-none`}
    />
  );

  if (!onClick) {
    return (
      <motion.span
        title={title}
        aria-label={title}
        {...sharedAnimation}
        className={`group relative inline-flex items-center justify-center rounded-full px-1 py-0.5 bg-white/95 shadow-sm ring-1 ring-amber-300/80 shrink-0 select-none ${className}`}
      >
        {badgeImage}
      </motion.span>
    );
  }

  return (
    <motion.button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick(e);
      }}
      title={title}
      aria-label={title}
      whileHover={prefersReducedMotion ? undefined : { scale: 1.12, rotate: -3 }}
      whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
      {...sharedAnimation}
      className={`group relative inline-flex items-center justify-center rounded-full px-1 py-0.5 bg-white/95 shadow-sm ring-1 ring-amber-300/80 hover:ring-red-400 cursor-pointer shrink-0 select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D75] ${className}`}
    >
      {badgeImage}
    </motion.button>
  );
}
