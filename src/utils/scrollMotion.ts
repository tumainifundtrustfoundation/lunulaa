export type ScrollRevealDirection = 'up' | 'down' | 'left' | 'right' | 'none';

export const EDITORIAL_SCROLL_EASE = [0.16, 1, 0.3, 1] as const;

export const DEFAULT_REVEAL_DISTANCE = 20;
export const DEFAULT_STAGGER_STEP = 0.055;
export const MAX_STAGGER_DELAY = 0.38;

/**
 * Clamp a numeric value within [min, max].
 */
export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

/**
 * Compute initial x/y translation offset for a scroll reveal animation.
 */
export function getRevealOffset(
  direction: ScrollRevealDirection,
  distance: number = DEFAULT_REVEAL_DISTANCE
): { x: number; y: number } {
  const safeDistance = clampNumber(Math.abs(distance), 0, 64);
  switch (direction) {
    case 'up':
      return { x: 0, y: safeDistance };
    case 'down':
      return { x: 0, y: -safeDistance };
    case 'left':
      return { x: safeDistance, y: 0 };
    case 'right':
      return { x: -safeDistance, y: 0 };
    case 'none':
    default:
      return { x: 0, y: 0 };
  }
}

/**
 * Compute a bounded stagger delay so long grids remain responsive.
 */
export function getStaggerDelay(
  index: number,
  step: number = DEFAULT_STAGGER_STEP,
  maxDelay: number = MAX_STAGGER_DELAY
): number {
  const safeIndex = Math.max(0, Math.floor(Number.isFinite(index) ? index : 0));
  const safeStep = clampNumber(step, 0, 0.2);
  const safeMax = clampNumber(maxDelay, 0, 1.0);
  return Number(Math.min(safeIndex * safeStep, safeMax).toFixed(3));
}

/**
 * Compute subtle hero image parallax transform range (pixels) for GPU-only y translation.
 */
export function getParallaxRange(intensityPx: number = 28): [number, number] {
  const clamped = clampNumber(Math.abs(intensityPx), 0, 60);
  if (clamped === 0) return [0, 0];
  const top = Math.round(clamped * 0.4);
  return [top === 0 ? 0 : -top, Math.round(clamped)];
}
