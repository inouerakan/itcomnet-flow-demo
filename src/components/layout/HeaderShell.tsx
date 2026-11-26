"use client";

import { useEffect, useRef } from "react";
import { HEADER_REMEASURE_EVENT } from "@/components/motion/LogoTravel";
import { ScrollTrigger, duration, ease, gsap, motionQueries, useGSAP } from "@/lib/gsap";

/**
 * Pembungkus header (DESIGN.md §6, BUILD_PLAN §2.8):
 * - latar paper solid setelah halaman digulir (sentinel + IntersectionObserver);
 * - teks terang (data-tone="dark") selama berada di atas permukaan gelap (layar pembuka, dll.);
 * - sembunyi saat scroll turun, muncul saat scroll naik; tidak sembunyi bila fokus ada di
 *   dalam header (termasuk menu terbuka). Reduced motion: header selalu terlihat.
 */
export function HeaderShell({ children }: { children: React.ReactNode }) {
  const headerRef = useRef<HTMLElement>(null);
  const sentinelRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const header = headerRef.current;
    const sentinel = sentinelRef.current;
    if (!header || !sentinel) return;

    const observer = new IntersectionObserver(([entry]) => {
      header.dataset.scrolled = entry && !entry.isIntersecting ? "true" : "false";
    });
    observer.observe(sentinel);

    // Teks header terang bila permukaan tepat di bawah tengah header berlatar gelap
    // ([data-surface="dark"]: layar pembuka, blok Value for Money, …). Diukur dari elemen yang
    // benar-benar ada di titik itu, sehingga benar juga saat layar pembuka bergeser horizontal.
    let frame = 0;
    let tone: "dark" | "light" | null = null;
    const measure = () => {
      frame = 0;
      const y = header.offsetHeight / 2;
      const under = document
        .elementsFromPoint(window.innerWidth / 2, y)
        .find((el) => !header.contains(el));
      const next = under?.closest('[data-surface="dark"]') ? "dark" : "light";
      if (next === tone) return;
      tone = next;
      header.dataset.tone = next;
      if (next === "dark") header.dataset.surface = "dark";
      else delete header.dataset.surface;
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    window.addEventListener(HEADER_REMEASURE_EVENT, schedule);
    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener(HEADER_REMEASURE_EVENT, schedule);
    };
  }, []);

  useGSAP(
    () => {
      const header = headerRef.current;
      if (!header) return;
      const mm = gsap.matchMedia();
      mm.add(motionQueries.motionOK, () => {
        let hidden = false;
        const setHidden = (value: boolean) => {
          if (value === hidden) return;
          hidden = value;
          gsap.to(header, {
            yPercent: value ? -100 : 0,
            duration: duration.base,
            ease: ease.out,
            overwrite: true,
          });
        };
        const locked = () => header.matches(":focus-within") || header.querySelector("dialog[open]") !== null;

        const trigger = ScrollTrigger.create({
          start: 0,
          end: "max",
          onUpdate(self) {
            if (locked() || self.scroll() < header.offsetHeight) setHidden(false);
            else setHidden(self.direction === 1);
          },
        });
        const onFocusIn = () => setHidden(false);
        header.addEventListener("focusin", onFocusIn);
        return () => {
          trigger.kill();
          header.removeEventListener("focusin", onFocusIn);
        };
      });
    },
    { scope: headerRef },
  );

  return (
    <>
      <span ref={sentinelRef} aria-hidden="true" className="absolute top-0 left-0 h-px w-px" />
      <header
        ref={headerRef}
        data-scrolled="false"
        data-site-header=""
        // Warna & latar diatur di globals.css berdasarkan data-tone / data-scrolled.
        className="group/header sticky top-0 z-40 border-b border-transparent transition-colors"
      >
        {children}
      </header>
    </>
  );
}
