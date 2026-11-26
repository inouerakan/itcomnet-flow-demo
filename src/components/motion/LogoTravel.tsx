"use client";

import { useRef } from "react";
import { gsap, motionQueries, useGSAP } from "@/lib/gsap";

/**
 * Logo layar pembuka berpindah mulus ke slot logo di hero, mengikuti scroll (scrub, bisa mundur).
 *
 * - Awal: wadah [data-logo-start] (tidak dianimasikan); yang bergerak adalah anaknya
 *   [data-logo-travel] — transform/scale saja (AGENTS.md §6.5).
 * - Tujuan: [data-logo-end] di hero; disembunyikan GSAP selama motion aktif karena logo yang
 *   berpindah mendarat tepat di atasnya.
 * - Posisi diukur ulang setiap refresh (invalidateOnRefresh), jadi tetap tepat saat resize.
 * - Nama perusahaan memudar dan naik di paruh awal agar logo melintas di ruang yang bersih
 *   (opacity saja — teks tetap ada untuk pembaca layar).
 * - Reduced motion / tanpa JS: tidak ada perpindahan; kedua logo tampil di tempatnya.
 */
export function LogoTravel({ children }: { children: React.ReactNode }) {
  const scope = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = scope.current;
      if (!root) return;
      const intro = root.querySelector<HTMLElement>("[data-intro]");
      const start = root.querySelector<HTMLElement>("[data-logo-start]");
      const travel = root.querySelector<HTMLElement>("[data-logo-travel]");
      const end = root.querySelector<HTMLElement>("[data-logo-end]");
      const name = root.querySelector<HTMLElement>("[data-intro-name]");
      if (!intro || !start || !travel || !end) return;

      const mm = gsap.matchMedia();
      mm.add(motionQueries.motionOK, () => {
        gsap.set(end, { autoAlpha: 0 });

        // Selisih pusat kedua kotak. Keduanya ada di alur dokumen dan ikut tergulir bersama,
        // sehingga selisih di viewport = selisih di dokumen, di posisi scroll mana pun.
        const geometry = () => {
          const a = start.getBoundingClientRect();
          const b = end.getBoundingClientRect();
          return {
            x: b.left + b.width / 2 - (a.left + a.width / 2),
            y: b.top + b.height / 2 - (a.top + a.height / 2),
            scale: a.width > 0 ? b.width / a.width : 1,
          };
        };

        gsap.to(travel, {
          x: () => geometry().x,
          y: () => geometry().y,
          scale: () => geometry().scale,
          ease: "none",
          scrollTrigger: {
            trigger: intro,
            start: "top top",
            end: "bottom top",
            scrub: 0.6,
            invalidateOnRefresh: true,
          },
        });

        if (name) {
          gsap.to(name, {
            opacity: 0,
            y: -40,
            ease: "none",
            scrollTrigger: { trigger: intro, start: "top top", end: "35% top", scrub: 0.6 },
          });
        }
      });
    },
    { scope },
  );

  return (
    <div ref={scope}>
      {children}
    </div>
  );
}
