import React from 'react';

export interface NewPostBadgeProps {
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  title?: string;
  size?: 'sm' | 'md';
  className?: string;
}

export type RecentDateInput =
  | string
  | number
  | Date
  | { seconds?: number; nanoseconds?: number; toDate?: () => Date }
  | null
  | undefined;

function resolveTimestampMs(value: RecentDateInput): number {
  if (value === null || value === undefined) return NaN;

  if (typeof value === 'number') {
    // Reject bare calendar years (e.g. 2024, 2026) passed as fallback numbers
    if (!Number.isFinite(value) || value <= 100_000_000) return NaN;
    // Handle Unix epoch in seconds vs milliseconds
    return value < 10_000_000_000 ? value * 1000 : value;
  }

  if (value instanceof Date) {
    return value.getTime();
  }

  if (typeof value === 'object') {
    if (typeof value.toDate === 'function') {
      const dt = value.toDate();
      return dt instanceof Date ? dt.getTime() : NaN;
    }
    if (typeof value.seconds === 'number' && Number.isFinite(value.seconds)) {
      return value.seconds * 1000;
    }
    return NaN;
  }

  if (typeof value === 'string') {
    const trimmed = value.trim();
    // Reject bare 4-digit year strings like "2026"
    if (!trimmed || /^\d{4}$/.test(trimmed)) return NaN;
    return new Date(trimmed).getTime();
  }

  return NaN;
}

/**
 * Determines whether a resource should display the animated NEW badge.
 * Applies strictly to newly uploaded resources (within the last 14 days).
 */
export function isRecentlyPosted(
  dateOrTimestamp?: RecentDateInput,
  _index?: number
): boolean {
  const ts = resolveTimestampMs(dateOrTimestamp);
  if (!Number.isFinite(ts) || ts <= 0) return false;

  const now = Date.now();
  const fourteenDaysMs = 14 * 24 * 60 * 60 * 1000;
  const maxFutureSkewMs = 24 * 60 * 60 * 1000;

  return ts <= now + maxFutureSkewMs && now - ts <= fourteenDaysMs;
}

/**
 * Compact, rounded, brand-colored animated "NEW" badge with a continuous
 * Breathing / Heartbeat Pulse effect (Navy Blue, Green, and White).
 */
export default function NewPostBadge({
  onClick,
  title = 'Kitu Kipya Kilichopostiwa — Bonyeza kufungua',
  size = 'sm',
  className = '',
}: NewPostBadgeProps) {
  const sizeClasses =
    size === 'md'
      ? 'px-2.5 py-1 text-[10px] sm:text-[11px] gap-1.5'
      : 'px-2 py-0.5 text-[9px] sm:text-[10px] gap-1';

  const content = (
    <>
      <span
        aria-hidden="true"
        className="lupanulla-new-badge-glow pointer-events-none absolute -inset-1 rounded-full blur-[5px]"
      />
      <span
        className={`lupanulla-new-badge relative inline-flex items-center justify-center rounded-full font-accent font-extrabold uppercase tracking-[0.09em] leading-none whitespace-nowrap ${sizeClasses}`}
      >
        <span
          aria-hidden="true"
          className="w-1.5 h-1.5 rounded-full bg-[#4ADE80] ring-1 ring-white/90 shrink-0"
        />
        <span>NEW</span>
      </span>
    </>
  );

  if (!onClick) {
    return (
      <span
        title={title}
        aria-label={title}
        className={`relative inline-flex items-center justify-center shrink-0 select-none ${className}`}
      >
        {content}
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick(e);
      }}
      title={title}
      aria-label={title}
      className={`relative inline-flex items-center justify-center shrink-0 select-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0F3D75] focus-visible:ring-offset-1 rounded-full ${className}`}
    >
      {content}
    </button>
  );
}
