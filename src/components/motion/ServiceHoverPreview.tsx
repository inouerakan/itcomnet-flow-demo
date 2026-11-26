"use client";

import Image from "next/image";
import { useRef } from "react";
import type { Media } from "@/content/media";
import { duration, ease, gsap, useGSAP } from "@/lib/gsap";

const HOVER_QUERY =
  "(prefers-reduced-motion: no-preference) and (min-width: 1024px) and (hover: hover) and (pointer: fine)";

/**
 * Home §02: pada desktop dengan pointer presisi, gambar layanan muncul mengikuti kursor (quickTo).
 * Baris layanan tetap markup server; komponen ini membaca [data-service-index] lewat delegasi event.
 * Gambar melayang adalah duplikat dekoratif (aria-hidden, alt kosong). Di bawah 1024px gambar
 * sudah tampil di bawah nama layanan.
 */
export function ServiceHoverPreview({ images, children }: { images: Media[]; children: React.ReactNode }) {
  const scope = useRef<HTMLDivElement>(null);
  const floating = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = scope.current;
      const box = floating.current;
      if (!root || !box) return;
      const mm = gsap.matchMedia();

      mm.add(HOVER_QUERY, () => {
        const items = Array.from(box.querySelectorAll<HTMLElement>("[data-preview]"));
        gsap.set(box, { autoAlpha: 0, scale: 0.92, xPercent: -50, yPercent: -50 });
        gsap.set(items, { autoAlpha: 0 });
        const xTo = gsap.quickTo(box, "x", { duration: 0.5, ease: "power3" });
        const yTo = gsap.quickTo(box, "y", { duration: 0.5, ease: "power3" });
        let current = -1;

        const show = (index: number) => {
          if (index === current) return;
          items.forEach((item, i) =>
            gsap.to(item, { autoAlpha: i === index ? 1 : 0, duration: duration.fast, overwrite: true }),
          );
          if (current === -1) {
            gsap.to(box, { autoAlpha: 1, scale: 1, duration: duration.base, ease: ease.out, overwrite: "auto" });
          }
          current = index;
        };
        const hide = () => {
          current = -1;
          gsap.to(box, { autoAlpha: 0, scale: 0.92, duration: duration.fast, overwrite: "auto" });
        };

        const onMove = (event: PointerEvent) => {
          xTo(event.clientX);
          yTo(event.clientY);
          const row = (event.target as Element).closest<HTMLElement>("[data-service-index]");
          if (row) show(Number(row.dataset.serviceIndex));
          else hide();
        };
        const onEnter = (event: PointerEvent) => {
          gsap.set(box, { x: event.clientX, y: event.clientY });
        };

        root.addEventListener("pointerenter", onEnter);
        root.addEventListener("pointermove", onMove);
        root.addEventListener("pointerleave", hide);
        return () => {
          root.removeEventListener("pointerenter", onEnter);
          root.removeEventListener("pointermove", onMove);
          root.removeEventListener("pointerleave", hide);
        };
      });
    },
    { scope },
  );

  return (
    <div ref={scope} className="relative">
      {children}
      <div
        ref={floating}
        aria-hidden="true"
        className="pointer-events-none invisible fixed top-0 left-0 z-30 hidden aspect-[5/2] w-[min(28rem,32vw)] lg:block"
      >
        {images.map((media) => (
          <div key={media.src} data-preview="" className="absolute inset-0 overflow-hidden">
            <Image
              src={media.src}
              fill
              alt=""
              sizes="28rem"
              className={`object-cover ${media.roundedCorners ? "scale-[1.08]" : ""}`}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
