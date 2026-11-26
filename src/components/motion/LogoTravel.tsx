"use client";

import { useRef } from "react";
import { gsap, motionQueries, useGSAP } from "@/lib/gsap";

/** Event yang memutar intro hero (HeroIntro) saat hero sudah cukup masuk layar. */
export const HERO_REVEAL_EVENT = "hero:reveal";
/** Minta header mengukur ulang permukaan di bawahnya (lintasan bergeser tanpa event scroll). */
export const HEADER_REMEASURE_EVENT = "header:remeasure";
/** Judul hero muncul setelah logo hampir tiba, agar keduanya tidak bersilangan saat geser. */
const HERO_REVEAL_AT = 0.85;

/**
 * Transisi layar pembuka → hero berupa GESER HORIZONTAL (motion aktif):
 * - Panggung [data-slide-stage] di-pin selama satu tinggi layar; lintasan [data-slide-track]
 *   (layar pembuka | hero, berdampingan) bergeser ke kiri. Elemen yang di-pin tidak
 *   dianimasikan — yang bergerak lintasannya (AGENTS.md §6.6).
 * - Logo [data-logo-travel] bergerak dari tengah layar pembuka ke slot [data-logo-end] di hero.
 *   Karena lintasan ikut bergeser, di layar logo tampak MAJU KE KANAN menuju slotnya.
 *   Selisih posisi diukur dari wadah awal & slot yang sama-sama berada di lintasan, sehingga
 *   tidak terpengaruh posisi lintasan saat refresh.
 * - Nama perusahaan memudar di awal (opacity saja; tetap terbaca pembaca layar).
 * - Reduced motion / tanpa JS: tidak ada pin; layar pembuka dan hero tersusun vertikal.
 */
export function LogoTravel({ children }: { children: React.ReactNode }) {
  const scope = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const stage = scope.current;
      if (!stage) return;
      const track = stage.querySelector<HTMLElement>("[data-slide-track]");
      const start = stage.querySelector<HTMLElement>("[data-logo-start]");
      const travel = stage.querySelector<HTMLElement>("[data-logo-travel]");
      const end = stage.querySelector<HTMLElement>("[data-logo-end]");
      const name = stage.querySelector<HTMLElement>("[data-intro-name]");
      const hero = stage.querySelector<HTMLElement>("[data-hero]");
      if (!track || !start || !travel || !end) return;

      const mm = gsap.matchMedia();
      mm.add(motionQueries.motionOK, () => {
        // Tata letak berdampingan hanya saat motion aktif (lihat kelas group-data-[slide=on]).
        stage.dataset.slide = "on";
        gsap.set(end, { autoAlpha: 0 });

        const geometry = () => {
          const a = start.getBoundingClientRect();
          const b = end.getBoundingClientRect();
          return {
            x: b.left + b.width / 2 - (a.left + a.width / 2),
            y: b.top + b.height / 2 - (a.top + a.height / 2),
            scale: a.width > 0 ? b.width / a.width : 1,
          };
        };

        let revealed = false;
        const maybeReveal = (progress: number) => {
          if (revealed || progress < HERO_REVEAL_AT) return;
          revealed = true;
          hero?.dispatchEvent(new CustomEvent(HERO_REVEAL_EVENT));
        };

        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: stage,
            start: "top top",
            end: () => `+=${window.innerHeight}`,
            pin: true,
            scrub: 0.6,
            invalidateOnRefresh: true,
            onUpdate: (self) => maybeReveal(self.progress),
            onRefresh: (self) => maybeReveal(self.progress),
          },
        });
        tl.to(track, { xPercent: -50, duration: 1 }, 0).to(
          travel,
          { x: () => geometry().x, y: () => geometry().y, scale: () => geometry().scale, duration: 1 },
          0,
        );
        if (name) tl.to(name, { opacity: 0, y: -40, duration: 0.35 }, 0);
        // Scrub menghaluskan gerak setelah scroll berhenti; beri tahu header di tiap update.
        tl.eventCallback("onUpdate", () => window.dispatchEvent(new Event(HEADER_REMEASURE_EVENT)));

        // Fokus keyboard ke hero (mis. tombol) saat hero masih di luar layar: gulir ke akhir
        // transisi agar hero terlihat. overflow: clip mencegah browser menggeser panggung sendiri.
        const onFocusIn = (event: FocusEvent) => {
          const st = tl.scrollTrigger;
          if (!st || !hero?.contains(event.target as Node) || st.progress >= 1) return;
          window.scrollTo({ top: st.end, behavior: "instant" });
        };
        stage.addEventListener("focusin", onFocusIn);

        return () => {
          stage.removeEventListener("focusin", onFocusIn);
          delete stage.dataset.slide;
        };
      });
    },
    { scope },
  );

  return (
    <div
      ref={scope}
      data-slide-stage=""
      className="group/slide relative -mt-header data-[slide=on]:overflow-clip"
    >
      <div
        data-slide-track=""
        className="group-data-[slide=on]/slide:flex group-data-[slide=on]/slide:w-[200%] group-data-[slide=on]/slide:items-stretch"
      >
        {children}
      </div>
    </div>
  );
}
