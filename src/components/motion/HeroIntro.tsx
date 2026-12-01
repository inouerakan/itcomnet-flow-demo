"use client";

import { useRef } from "react";
import { SplitText, duration, ease, gsap, motionQueries, useGSAP } from "@/lib/gsap";

/**
 * Hero (layar pembuka utama). Diputar langsung saat komponen dimuat:
 * line reveal judul → garis aksen → teks & tombol. Reduced motion: tampil langsung.
 */
export function HeroIntro({ children, className }: { children: React.ReactNode; className?: string }) {
  const scope = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const root = scope.current;
      if (!root) return;
      const mm = gsap.matchMedia();

      mm.add(motionQueries.motionOK, () => {
        const title = root.querySelector<HTMLElement>("[data-hero-title]");
        const rule = root.querySelector<HTMLElement>("[data-hero-rule]");
        const after = root.querySelectorAll<HTMLElement>("[data-hero-after]");
        const tl = gsap.timeline({
          defaults: { ease: ease.out },
        });

        if (title) {
          let played = false;
          const releaseMasks = (self: SplitText) => {
            self.masks.forEach((mask) => {
              (mask as HTMLElement).style.overflow = "visible";
            });
          };
          SplitText.create(title, {
            type: "lines",
            mask: "lines",
            aria: "auto",
            autoSplit: true,
            onSplit(self) {
              // Split ulang (resize/font) setelah intro selesai tidak menyembunyikan judul lagi,
              // dan melepas clip masker agar descender huruf (mis. "g") tidak terpotong.
              if (played) {
                releaseMasks(self);
                return;
              }
              const tween = gsap.from(self.lines, {
                yPercent: 110,
                duration: duration.slow,
                ease: ease.out,
                stagger: 0.08,
                onComplete: () => {
                  played = true;
                  releaseMasks(self);
                },
              });
              tl.add(tween, 0);
              return tween;
            },
          });
        }
        if (rule) {
          tl.from(rule, { scaleX: 0, transformOrigin: "left center", duration: duration.base }, "-=0.45");
        }
        if (after.length) {
          tl.from(after, { opacity: 0, y: 12, duration: duration.base, stagger: 0.06 }, "<0.1");
        }
      });
    },
    { scope },
  );

  return (
    <section ref={scope} data-hero="" aria-labelledby="hero-title" className={className}>
      {children}
    </section>
  );
}
