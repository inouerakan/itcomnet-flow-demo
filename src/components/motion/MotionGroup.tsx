"use client";

import { useRef } from "react";
import { ScrollTrigger, duration, ease, gsap, motionQueries, useGSAP } from "@/lib/gsap";
import { runRevealPatterns } from "./patterns";

/** True setelah render klien pertama; dipakai agar page enter hanya jalan saat navigasi. */
let hasHydrated = false;

/**
 * Menjalankan pola data-reveal di dalam children (AGENTS.md §6: useGSAP + scope + matchMedia).
 * `pageEnter` menambahkan animasi masuk halaman (opacity + y 16 → 0, 0.45s) — hanya pada
 * navigasi klien, tidak pada muat pertama, agar konten server tidak berkedip.
 */
export function MotionGroup({
  children,
  pageEnter = false,
  className,
}: {
  children: React.ReactNode;
  pageEnter?: boolean;
  className?: string;
}) {
  const scope = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = scope.current;
      if (!root) return;
      const isNavigation = pageEnter && hasHydrated;
      if (pageEnter) hasHydrated = true;

      const mm = gsap.matchMedia();
      mm.add(
        { motionOK: motionQueries.motionOK, isMobile: motionQueries.mobile },
        (context) => {
          const { motionOK, isMobile } = context.conditions as { motionOK: boolean; isMobile: boolean };
          if (!motionOK) return;

          if (pageEnter && isNavigation) {
            gsap.from(root, {
              autoAlpha: 0,
              y: 16,
              duration: duration.base,
              ease: ease.out,
              // Transform pada pembungkus mengganggu elemen fixed/pin di dalamnya.
              clearProps: "transform,opacity,visibility",
              onComplete: () => ScrollTrigger.refresh(),
            });
          }
          runRevealPatterns(root, { isMobile });
        },
      );
    },
    { scope },
  );

  return (
    <div ref={scope} className={className}>
      {children}
    </div>
  );
}
