"use client";

import { useRef } from "react";
import { SplitText, duration, ease, gsap, motionQueries, staggerEach, useGSAP } from "@/lib/gsap";

/** Grid intro hanya pada muat pertama Home (DESIGN.md §8), bukan saat kembali lewat navigasi. */
let gridIntroPlayed = false;

/**
 * Momen utama Home (BUILD_PLAN §2.1). Timeline ≤ 1.6s:
 * grid intro → line reveal judul → garis aksen → chevron masuk dari kiri.
 * Mobile: tanpa grid intro. Reduced motion: tampil langsung.
 */
export function HeroIntro({ children, className }: { children: React.ReactNode; className?: string }) {
  const scope = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const root = scope.current;
      if (!root) return;
      const mm = gsap.matchMedia();

      mm.add({ motionOK: motionQueries.motionOK, isMobile: motionQueries.mobile }, (context) => {
        const { motionOK, isMobile } = context.conditions as { motionOK: boolean; isMobile: boolean };
        if (!motionOK) return;

        const title = root.querySelector<HTMLElement>("[data-hero-title]");
        const rule = root.querySelector<HTMLElement>("[data-hero-rule]");
        const chevron = root.querySelector<HTMLElement>("[data-hero-chevron]");
        const after = root.querySelectorAll<HTMLElement>("[data-hero-after]");
        const tl = gsap.timeline({ defaults: { ease: ease.out } });

        const playGrid = !isMobile && !gridIntroPlayed;
        gridIntroPlayed = true;
        if (playGrid) {
          // Garis grid ada di layout (di luar scope); ditarget langsung.
          const lines = document.querySelectorAll<HTMLElement>("[data-grid-line]");
          tl.from(lines, {
            scaleY: 0,
            transformOrigin: "top center",
            duration: 0.6,
            stagger: staggerEach(lines.length) / 2,
            clearProps: "transform",
          });
        }

        if (title) {
          let played = false;
          SplitText.create(title, {
            type: "lines",
            mask: "lines",
            aria: "auto",
            autoSplit: true,
            onSplit(self) {
              // Split ulang (resize/font) setelah intro selesai tidak menyembunyikan judul lagi.
              if (played) return;
              const tween = gsap.from(self.lines, {
                yPercent: 110,
                duration: duration.slow,
                ease: ease.out,
                stagger: 0.08,
                onComplete: () => {
                  played = true;
                },
              });
              tl.add(tween, playGrid ? 0.25 : 0);
              return tween;
            },
          });
        }
        if (rule) {
          tl.from(rule, { scaleX: 0, transformOrigin: "left center", duration: duration.base }, "-=0.45");
        }
        if (chevron) {
          tl.from(chevron, { x: -48, autoAlpha: 0, duration: duration.base }, "<");
        }
        if (after.length) {
          tl.from(after, { autoAlpha: 0, y: 12, duration: duration.base, stagger: 0.06 }, "<0.1");
        }
      });
    },
    { scope },
  );

  return (
    <section ref={scope} aria-labelledby="hero-title" className={className}>
      {children}
    </section>
  );
}
