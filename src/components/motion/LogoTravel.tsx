"use client";

import { useRef } from "react";
import type Lenis from "lenis";
import { gsap, motionQueries, useGSAP } from "@/lib/gsap";
import { getLenis, subscribeLenis } from "@/lib/lenis";

const SNAP_IDLE_MS = 140;
const SNAP_NATIVE_IDLE_MS = 180;
const SNAP_DURATION_S = 0.55;
const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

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
            scrub: true,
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
        // Scrub mengikuti smoothing Lenis 1:1; beri tahu header di tiap update.
        tl.eventCallback("onUpdate", () => window.dispatchEvent(new Event(HEADER_REMEASURE_EVENT)));

        // Magnet dua arah Intro <-> Hero yang digerakkan langsung lewat Lenis agar tidak bentrok.
        let snapTimer: number | null = null;
        let gestureStartY: number | null = null;
        let lastDirection = 0;
        let detachLenis: (() => void) | null = null;

        const clearSnapTimer = () => {
          if (snapTimer !== null) {
            window.clearTimeout(snapTimer);
            snapTimer = null;
          }
        };

        const attachLenis = (lenis: Lenis | null) => {
          detachLenis?.();
          detachLenis = null;
          clearSnapTimer();
          if (!lenis) return;

          const runSnap = () => {
            snapTimer = null;
            const st = tl.scrollTrigger;
            if (!st) return;

            const initiator = lenis.userData?.initiator;
            if (initiator === "programmatic" || initiator === "snap") {
              gestureStartY = null;
              return;
            }

            // Jangan menarik saat jari masih menempel di layar sentuh.
            if (lenis.isTouching) {
              snapTimer = window.setTimeout(runSnap, SNAP_IDLE_MS);
              return;
            }

            const currentY = lenis.scroll;
            const targetY = lenis.targetScroll;
            const { start, end, progress } = st;

            if (currentY <= start + 1 || currentY >= end - 1) {
              gestureStartY = null;
              return;
            }

            const dir = lastDirection || Math.sign(targetY - currentY) || lenis.direction;
            let destination: number | null = null;

            if (dir > 0) {
              // Hanya tarik ke Hero jika niat scroll tidak meluncur melewati Hero ke seksi bawah.
              if (targetY < end) destination = end;
            } else if (dir < 0) {
              const startedBelowHero = gestureStartY !== null && gestureStartY > end + 4;
              if (startedBelowHero && progress >= 0.85) {
                destination = end;
              } else if (targetY > start) {
                destination = start;
              }
            } else {
              destination = progress >= 0.5 ? end : start;
            }

            gestureStartY = null;
            if (destination === null) return;

            lenis.scrollTo(destination, {
              duration: SNAP_DURATION_S,
              easing: easeOutCubic,
              userData: { initiator: "snap" },
            });
          };

          const scheduleSnap = (delayMs: number) => {
            clearSnapTimer();
            snapTimer = window.setTimeout(runSnap, delayMs);
          };

          const onVirtualScroll = (data: { deltaY: number }) => {
            if (data.deltaY !== 0) lastDirection = Math.sign(data.deltaY);
            if (gestureStartY === null) gestureStartY = lenis.scroll;
            scheduleSnap(SNAP_IDLE_MS);
          };

          const onScroll = () => {
            if (lenis.isScrolling !== "native") return;
            if (gestureStartY === null) gestureStartY = lenis.scroll;
            if (lenis.direction !== 0) lastDirection = lenis.direction;
            scheduleSnap(SNAP_NATIVE_IDLE_MS);
          };

          const unsubVirtual = lenis.on("virtual-scroll", onVirtualScroll);
          const unsubScroll = lenis.on("scroll", onScroll);
          detachLenis = () => {
            unsubVirtual();
            unsubScroll();
          };
        };

        const unsubscribeLenis = subscribeLenis(attachLenis);

        // Fokus keyboard ke hero (mis. tombol) saat hero masih di luar layar: gulir ke akhir
        // transisi agar hero terlihat. overflow: clip mencegah browser menggeser panggung sendiri.
        const onFocusIn = (event: FocusEvent) => {
          const st = tl.scrollTrigger;
          if (!st || !hero?.contains(event.target as Node) || st.progress >= 1) return;
          const lenis = getLenis();
          if (lenis) {
            lenis.scrollTo(st.end, { immediate: true, userData: { initiator: "programmatic" } });
          } else {
            window.scrollTo({ top: st.end, behavior: "instant" });
          }
        };
        stage.addEventListener("focusin", onFocusIn);

        return () => {
          unsubscribeLenis();
          detachLenis?.();
          clearSnapTimer();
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
