"use client";

import { useRef } from "react";
import { duration, ease, gsap, motionQueries, useGSAP } from "@/lib/gsap";
import { imageReveal } from "./patterns";

const HOVER_QUERY = "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)";
const CURSOR_OFFSET = 18;
const VIEWPORT_MARGIN = 16;

/**
 * Pembungkus galeri layanan:
 * - Reveal ringan pada gambar tiap kartu saat masuk layar (tanpa pin / horizontal scroll).
 * - Di desktop dengan pointer presisi, menampilkan kartu penjelasan melayang yang mengikuti
 *   kursor saat mengarahkan mouse ke tiap layanan (membaca `description` dari company.json).
 */
export function ServicesGallery({ label, children }: { label: string; children: React.ReactNode }) {
  const scope = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = scope.current;
      if (!root) return;
      const photos = root.querySelectorAll<HTMLElement>("[data-service-panel] [data-photo]");
      const panels = Array.from(root.querySelectorAll<HTMLElement>("[data-service-panel]"));

      const mm = gsap.matchMedia();
      if (photos.length) {
        mm.add(motionQueries.motionOK, () => {
          photos.forEach((photo) => imageReveal(photo));
        });
      }

      mm.add(HOVER_QUERY, () => {
        const card = tooltipRef.current;
        if (!card || !panels.length) return;
        const descEl = card.querySelector<HTMLElement>("[data-tooltip-desc]");
        if (!descEl) return;

        gsap.set(card, { display: "block", autoAlpha: 0, scale: 0.96 });
        const xTo = gsap.quickTo(card, "x", { duration: 0.22, ease: ease.out });
        const yTo = gsap.quickTo(card, "y", { duration: 0.22, ease: ease.out });

        const clampPosition = (clientX: number, clientY: number) => {
          const maxX = Math.max(VIEWPORT_MARGIN, window.innerWidth - card.offsetWidth - VIEWPORT_MARGIN);
          const maxY = Math.max(VIEWPORT_MARGIN, window.innerHeight - card.offsetHeight - VIEWPORT_MARGIN);
          return {
            x: Math.min(Math.max(VIEWPORT_MARGIN, clientX + CURSOR_OFFSET), maxX),
            y: Math.min(Math.max(VIEWPORT_MARGIN, clientY + CURSOR_OFFSET), maxY),
          };
        };

        let activePanel: HTMLElement | null = null;

        const showForPanel = (panel: HTMLElement, clientX: number, clientY: number) => {
          const desc = panel.dataset.serviceDescription ?? "";
          if (!desc) return;
          descEl.textContent = desc;

          const { x, y } = clampPosition(clientX, clientY);
          if (activePanel === null) {
            gsap.set(card, { x, y });
          } else {
            xTo(x);
            yTo(y);
          }
          activePanel = panel;
          gsap.to(card, { autoAlpha: 1, scale: 1, duration: duration.fast, ease: ease.out, overwrite: "auto" });
        };

        const hide = () => {
          if (!activePanel) return;
          activePanel = null;
          gsap.to(card, { autoAlpha: 0, scale: 0.96, duration: duration.fast, ease: ease.out, overwrite: "auto" });
        };

        const cleanups = panels.map((panel) => {
          const onEnter = (event: PointerEvent) => showForPanel(panel, event.clientX, event.clientY);
          const onMove = (event: PointerEvent) => {
            if (activePanel !== panel) {
              showForPanel(panel, event.clientX, event.clientY);
              return;
            }
            const { x, y } = clampPosition(event.clientX, event.clientY);
            xTo(x);
            yTo(y);
          };
          const onLeave = () => {
            if (activePanel === panel) hide();
          };
          panel.addEventListener("pointerenter", onEnter);
          panel.addEventListener("pointermove", onMove);
          panel.addEventListener("pointerleave", onLeave);
          return () => {
            panel.removeEventListener("pointerenter", onEnter);
            panel.removeEventListener("pointermove", onMove);
            panel.removeEventListener("pointerleave", onLeave);
          };
        });

        root.addEventListener("pointerleave", hide);
        return () => {
          root.removeEventListener("pointerleave", hide);
          cleanups.forEach((fn) => fn());
          gsap.set(card, { clearProps: "all" });
        };
      });
    },
    { scope },
  );

  return (
    <div ref={scope} role="group" aria-label={label} data-motion-managed="" className="site-container pb-section">
      {children}
      <div
        ref={tooltipRef}
        aria-hidden="true"
        className="pointer-events-none fixed top-0 left-0 z-30 hidden max-w-[36ch] border border-ink bg-surface px-4 py-3 text-ink"
      >
        <p data-tooltip-desc="" className="text-sm leading-relaxed text-charcoal" />
      </div>
    </div>
  );
}
