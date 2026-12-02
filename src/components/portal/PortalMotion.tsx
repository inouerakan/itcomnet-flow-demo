"use client";

import type { ReactNode } from "react";
import {
  AnimatePresence,
  LazyMotion,
  MotionConfig,
  domMax,
  m,
} from "motion/react";

export const PORTAL_EASE = [0.22, 1, 0.36, 1] as const;

export const PORTAL_TRANSITION = {
  duration: 0.2,
  ease: PORTAL_EASE,
} as const;

export const PORTAL_STAGGER_CONTAINER = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.04,
    },
  },
} as const;

export const PORTAL_STAGGER_ITEM = {
  hidden: { opacity: 0, y: 8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: PORTAL_TRANSITION,
  },
} as const;

export function PortalMotionProvider({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={domMax}>
      <MotionConfig reducedMotion="user" transition={PORTAL_TRANSITION}>
        {children}
      </MotionConfig>
    </LazyMotion>
  );
}

export function PortalViewTransition({
  viewKey,
  children,
}: {
  viewKey: string;
  children: ReactNode;
}) {
  return (
    <m.div
      key={viewKey}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: PORTAL_EASE }}
      className="min-w-0 w-full"
    >
      {children}
    </m.div>
  );
}

export { AnimatePresence, m };
