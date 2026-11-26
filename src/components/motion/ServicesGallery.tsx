"use client";

import { useRef } from "react";
import { ScrollTrigger, gsap, useGSAP } from "@/lib/gsap";
import { getLenis } from "@/lib/lenis";
import { PLAY_ONCE, imageReveal } from "./patterns";

const pad = (n: number) => String(n).padStart(2, "0");

const HORIZONTAL = "(min-width: 1024px) and (prefers-reduced-motion: no-preference)";
const VERTICAL_MOTION = "(max-width: 1023px) and (prefers-reduced-motion: no-preference)";
const PATH_ANGLE_DEG = 8;
const PATH_SLOPE = Math.tan((PATH_ANGLE_DEG * Math.PI) / 180);

/**
 * /services (BUILD_PLAN §2.3). Desktop: seksi di-pin, panel bergeser horizontal
 * (x, ease none, end = lebar lintasan), reveal di dalam panel memakai containerAnimation,
 * progres "03 / 08". Fokus keyboard ke panel menggeser halaman ke posisi panel.
 * Mobile dan reduced motion: daftar vertikal biasa (layout ditentukan CSS, bukan JS).
 */
export function ServicesGallery({
  total,
  label,
  children,
}: {
  total: number;
  label: string;
  children: React.ReactNode;
}) {
  const scope = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = scope.current;
      if (!root) return;
      const pinEl = root.querySelector<HTMLElement>("[data-services-pin]");
      const track = root.querySelector<HTMLElement>("[data-services-track]");
      const progress = root.querySelector<HTMLElement>("[data-services-progress]");
      if (!pinEl || !track) return;
      const panels = Array.from(track.querySelectorAll<HTMLElement>("[data-service-panel]"));
      const mm = gsap.matchMedia();

      mm.add(HORIZONTAL, () => {
        // overflow: clip — tidak bisa digulir oleh fokus browser, sehingga posisi hanya dari GSAP.
        gsap.set(pinEl, { overflow: "clip" });

        const contentWidth = () => {
          const style = getComputedStyle(pinEl);
          return pinEl.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
        };
        const distance = () => Math.max(0, track.scrollWidth - contentWidth());

        const layoutPanels = () => {
          panels.forEach((panel) => {
            gsap.set(panel, { y: panel.offsetLeft * PATH_SLOPE });
          });
        };
        layoutPanels();
        ScrollTrigger.addEventListener("refreshInit", layoutPanels);

        const tween = gsap.to(track, {
          x: () => -distance(),
          y: () => -distance() * PATH_SLOPE,
          ease: "none",
          scrollTrigger: {
            trigger: pinEl,
            pin: true,
            start: "top top",
            end: () => `+=${distance()}`,
            scrub: true,
            invalidateOnRefresh: true,
            onUpdate(self) {
              if (!progress) return;
              const index = Math.min(total - 1, Math.round(self.progress * (total - 1)));
              progress.textContent = `${pad(index + 1)} / ${pad(total)}`;
            },
          },
        });

        panels.forEach((panel) => {
          const photo = panel.querySelector<HTMLElement>("[data-photo]");
          if (photo) {
            imageReveal(photo, {
              scrollTrigger: { trigger: panel, containerAnimation: tween, start: "left 85%", ...PLAY_ONCE },
            });
          }
        });

        // Panel bisa difokus dengan keyboard; fokus menggulir halaman ke posisi panel.
        const onFocus = (event: FocusEvent) => {
          const panel = (event.target as Element).closest<HTMLElement>("[data-service-panel]");
          const st = tween.scrollTrigger;
          if (!panel || !st) return;
          const ratio = distance() === 0 ? 0 : Math.min(1, panel.offsetLeft / distance());
          const targetY = st.start + ratio * (st.end - st.start);
          const lenis = getLenis();
          if (lenis) {
            lenis.scrollTo(targetY, { immediate: true, userData: { initiator: "programmatic" } });
          } else {
            window.scrollTo({ top: targetY, behavior: "instant" });
          }
        };
        panels.forEach((panel) => panel.setAttribute("tabindex", "0"));
        track.addEventListener("focusin", onFocus);

        return () => {
          ScrollTrigger.removeEventListener("refreshInit", layoutPanels);
          track.removeEventListener("focusin", onFocus);
          panels.forEach((panel) => panel.removeAttribute("tabindex"));
        };
      });

      mm.add(VERTICAL_MOTION, () => {
        panels.forEach((panel) => {
          const photo = panel.querySelector<HTMLElement>("[data-photo]");
          if (photo) imageReveal(photo);
        });
      });
    },
    { scope },
  );

  return (
    <div ref={scope} role="group" aria-label={label} data-motion-managed="" className="pb-section">
      <div
        data-services-pin=""
        className="site-container lg:motion-safe:flex lg:motion-safe:h-svh lg:motion-safe:flex-col lg:motion-safe:justify-center lg:motion-safe:overflow-x-auto"
      >
        <p
          data-services-progress=""
          aria-hidden="true"
          className="label-mono mb-6 hidden text-charcoal tabular-nums lg:motion-safe:block"
        >
          {pad(1)} / {pad(total)}
        </p>
        {children}
      </div>
    </div>
  );
}
