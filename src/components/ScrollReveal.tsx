import React from 'react';
import { motion } from 'motion/react';
import {
  EDITORIAL_SCROLL_EASE,
  ScrollRevealDirection,
  getRevealOffset,
  getStaggerDelay,
} from '../utils/scrollMotion';

interface ScrollRevealProps {
  children: React.ReactNode;
  className?: string;
  direction?: ScrollRevealDirection;
  distance?: number;
  delay?: number;
  duration?: number;
  as?: 'div' | 'section' | 'article' | 'header' | 'footer';
  id?: string;
  'aria-labelledby'?: string;
  'aria-label'?: string;
}

/**
 * Smooth, GPU-composited scroll-triggered reveal wrapper.
 * Uses viewport amount: "some" so tall mobile sections never stay hidden.
 */
export function ScrollReveal({
  children,
  className = '',
  direction = 'up',
  distance = 14,
  delay = 0,
  duration = 0.38,
  as = 'div',
  id,
  'aria-labelledby': ariaLabelledBy,
  'aria-label': ariaLabel,
}: ScrollRevealProps) {
  const offset = getRevealOffset(direction, distance);
  const MotionTag = motion[as];

  return (
    <MotionTag
      id={id}
      aria-labelledby={ariaLabelledBy}
      aria-label={ariaLabel}
      initial={{ opacity: 0, x: offset.x, y: offset.y }}
      whileInView={{ opacity: 1, x: 0, y: 0 }}
      viewport={{ once: true, amount: 'some', margin: '0px 0px 40px 0px' }}
      transition={{
        duration,
        delay,
        ease: EDITORIAL_SCROLL_EASE,
      }}
      className={className}
    >
      {children}
    </MotionTag>
  );
}

interface ScrollStaggerProps {
  children: React.ReactNode;
  className?: string;
  step?: number;
  maxDelay?: number;
  delayChildren?: number;
}

/**
 * Coordinates staggered entrance animations for card grids and lists on scroll.
 */
export function ScrollStagger({
  children,
  className = '',
  step = 0.04,
  maxDelay = 0.24,
  delayChildren = 0.02,
}: ScrollStaggerProps) {
  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 'some', margin: '0px 0px 40px 0px' }}
      variants={{
        hidden: {},
        visible: {
          transition: {
            delayChildren,
            staggerChildren: Math.min(step, maxDelay),
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface ScrollStaggerItemProps {
  children: React.ReactNode;
  className?: string;
  index?: number;
  direction?: ScrollRevealDirection;
  distance?: number;
}

/**
 * Individual card/item inside a ScrollStagger container.
 * Uses GPU-only opacity and transform for crisp 60fps scrolling.
 */
export function ScrollStaggerItem({
  children,
  className = '',
  index,
  direction = 'up',
  distance = 12,
}: ScrollStaggerItemProps) {
  const offset = getRevealOffset(direction, distance);
  const customDelay = typeof index === 'number' ? getStaggerDelay(index) : 0;

  return (
    <motion.div
      variants={{
        hidden: { opacity: 0, x: offset.x, y: offset.y },
        visible: {
          opacity: 1,
          x: 0,
          y: 0,
          transition: {
            duration: 0.34,
            delay: customDelay,
            ease: EDITORIAL_SCROLL_EASE,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
