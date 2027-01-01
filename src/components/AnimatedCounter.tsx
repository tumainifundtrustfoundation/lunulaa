import React, { useEffect, useRef, useState } from 'react';

interface AnimatedCounterProps {
  /** Exact target number to count up to (never invented or altered). */
  value: number;
  /** Optional suffix rendered after the number, e.g. "+" */
  suffix?: string;
  /** Optional animation duration in milliseconds */
  duration?: number;
  /** Optional extra classes */
  className?: string;
}

/**
 * Lightweight count-up number animation triggered once via IntersectionObserver.
 * Respects prefers-reduced-motion by showing the exact final value immediately.
 */
export default function AnimatedCounter({
  value,
  suffix = '',
  duration = 900,
  className = '',
}: AnimatedCounterProps) {
  const safeTarget = Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0;
  const [displayValue, setDisplayValue] = useState<number>(safeTarget);
  const hasAnimatedRef = useRef(false);
  const spanRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced || safeTarget === 0) {
      setDisplayValue(safeTarget);
      hasAnimatedRef.current = true;
      return;
    }

    if (hasAnimatedRef.current) {
      setDisplayValue(safeTarget);
      return;
    }

    const node = spanRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      setDisplayValue(safeTarget);
      return;
    }

    let rafId = 0;

    const startAnimation = () => {
      if (hasAnimatedRef.current) return;
      hasAnimatedRef.current = true;
      const startTime = performance.now();

      const tick = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(elapsed / duration, 1);
        // Smooth ease-out cubic curve
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = Math.round(eased * safeTarget);
        setDisplayValue(current);

        if (progress < 1) {
          rafId = window.requestAnimationFrame(tick);
        } else {
          setDisplayValue(safeTarget);
        }
      };

      setDisplayValue(0);
      rafId = window.requestAnimationFrame(tick);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            startAnimation();
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.25 }
    );

    observer.observe(node);

    return () => {
      observer.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [safeTarget, duration]);

  return (
    <span ref={spanRef} className={`tabular-nums ${className}`}>
      {displayValue.toLocaleString()}
      {suffix}
    </span>
  );
}
