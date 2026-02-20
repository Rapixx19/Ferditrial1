'use client';

import { motion, AnimatePresence, type Variants } from 'framer-motion';
import { usePathname } from 'next/navigation';
import { ReactNode, Children, isValidElement } from 'react';

interface PageTransitionProps {
  children: ReactNode;
  staggerChildren?: boolean;
}

// Spring physics configuration for smooth, natural feel
const springTransition = {
  type: 'spring' as const,
  stiffness: 260,
  damping: 25,
};

const pageVariants: Variants = {
  initial: {
    opacity: 0,
    y: 20,
    scale: 0.99,
  },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: springTransition,
  },
  exit: {
    opacity: 0,
    y: -10,
    scale: 0.99,
    transition: {
      type: 'tween',
      ease: 'easeIn',
      duration: 0.15,
    },
  },
};

/**
 * PageTransition - Wraps page content with spring-based fade-in + slide-up animation
 * Usage: Wrap your page content with <PageTransition>...</PageTransition>
 *
 * Props:
 * - staggerChildren: If true, children will animate in sequence with a stagger effect
 */
export function PageTransition({ children, staggerChildren = false }: PageTransitionProps) {
  const pathname = usePathname();

  if (staggerChildren) {
    return (
      <AnimatePresence mode="wait">
        <motion.div
          key={pathname}
          initial="initial"
          animate="animate"
          exit="exit"
          variants={{
            initial: {},
            animate: {
              transition: {
                staggerChildren: 0.06,
                delayChildren: 0.02,
              },
            },
            exit: {},
          }}
        >
          {Children.map(children, (child, index) => {
            if (isValidElement(child)) {
              return (
                <motion.div
                  key={index}
                  variants={staggeredItemVariants}
                >
                  {child}
                </motion.div>
              );
            }
            return child;
          })}
        </motion.div>
      </AnimatePresence>
    );
  }

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={pathname}
        initial="initial"
        animate="animate"
        exit="exit"
        variants={pageVariants}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

/**
 * FadeIn - Simple fade-in animation for individual elements with spring physics
 */
export function FadeIn({
  children,
  delay = 0,
}: {
  children: ReactNode;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        type: 'spring',
        stiffness: 300,
        damping: 30,
        delay,
      }}
    >
      {children}
    </motion.div>
  );
}

/**
 * StaggeredList - Animate children with stagger effect using spring physics
 */
export function StaggeredList({
  children,
  className,
  staggerDelay = 0.05,
}: {
  children: ReactNode;
  className?: string;
  staggerDelay?: number;
}) {
  return (
    <motion.div
      className={className}
      initial="hidden"
      animate="visible"
      variants={{
        visible: {
          transition: {
            staggerChildren: staggerDelay,
          },
        },
      }}
    >
      {children}
    </motion.div>
  );
}

export const staggeredItemVariants: Variants = {
  hidden: {
    opacity: 0,
    y: 20,
    scale: 0.98,
  },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      type: 'spring',
      stiffness: 260,
      damping: 25,
    },
  },
};

/**
 * SlideIn - Slide element in from a direction with spring physics
 */
export function SlideIn({
  children,
  from = 'bottom',
  delay = 0,
}: {
  children: ReactNode;
  from?: 'top' | 'bottom' | 'left' | 'right';
  delay?: number;
}) {
  const initialPosition = {
    top: { y: -30, x: 0 },
    bottom: { y: 30, x: 0 },
    left: { x: -30, y: 0 },
    right: { x: 30, y: 0 },
  }[from];

  return (
    <motion.div
      initial={{ opacity: 0, ...initialPosition }}
      animate={{ opacity: 1, x: 0, y: 0 }}
      transition={{
        type: 'spring',
        stiffness: 260,
        damping: 25,
        delay,
      }}
    >
      {children}
    </motion.div>
  );
}

/**
 * ScaleIn - Scale element in with spring physics
 */
export function ScaleIn({
  children,
  delay = 0,
}: {
  children: ReactNode;
  delay?: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{
        type: 'spring',
        stiffness: 300,
        damping: 25,
        delay,
      }}
    >
      {children}
    </motion.div>
  );
}

export default PageTransition;
