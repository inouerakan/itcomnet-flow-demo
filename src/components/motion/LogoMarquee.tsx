"use client";

import Image from "next/image";
import { useRef } from "react";
import { getProportionalLogoStyle, PROPORTIONAL_LOGO_BOX_CLASS } from "@/components/ui/logo-sizing";
import { gsap, motionQueries, useGSAP } from "@/lib/gsap";

type Logo = { name: string; logo: string; width?: number; height?: number };

/** Kecepatan pelan: piksel per detik. */
const SPEED = 40;

/**
 * Marquee logo (seksi 05 Partners): dua baris berlawanan arah; berhenti saat hover atau fokus.
 * Salinan kedua di tiap baris ditandai aria-hidden dan disembunyikan pada reduced motion agar
 * seluruh 17 logo tetap terbaca rapi tanpa gerak.
 */
export function LogoMarquee({ rows, className = "" }: { rows: Logo[][]; className?: string }) {
  const scope = useRef<HTMLDivElement>(null);
  const tweens = useRef<gsap.core.Tween[]>([]);

  useGSAP(
    () => {
      const root = scope.current;
      if (!root) return;
      const mm = gsap.matchMedia();
      mm.add(motionQueries.motionOK, () => {
        const tracks = Array.from(root.querySelectorAll<HTMLElement>("[data-marquee-track]"));
        tweens.current = tracks.map((track, index) => {
          const half = track.scrollWidth / 2;
          const reverse = index % 2 === 1;
          return gsap.fromTo(
            track,
            { x: reverse ? -half : 0 },
            { x: reverse ? 0 : -half, duration: half / SPEED, ease: "none", repeat: -1 },
          );
        });

        const hold = () => tweens.current.forEach((t) => t.pause());
        const release = () => {
          if (!root.matches(":hover") && !root.querySelector(":focus-visible")) {
            tweens.current.forEach((t) => t.resume());
          }
        };
        root.addEventListener("pointerenter", hold);
        root.addEventListener("pointerleave", release);
        root.addEventListener("focusin", hold);
        root.addEventListener("focusout", release);
        return () => {
          root.removeEventListener("pointerenter", hold);
          root.removeEventListener("pointerleave", release);
          root.removeEventListener("focusin", hold);
          root.removeEventListener("focusout", release);
          tweens.current = [];
        };
      });
    },
    { scope },
  );

  return (
    <div ref={scope} className={className} data-motion-managed="">
      <div className="flex flex-col gap-2 overflow-hidden">
        {rows.map((row, index) => (
          <div key={index} className="overflow-hidden">
            <ul data-marquee-track="" className="flex w-max motion-reduce:w-full motion-reduce:flex-wrap motion-reduce:gap-2">
              {[...row, ...row].map((item, i) => {
                const isClone = i >= row.length;
                const proportionalStyle = getProportionalLogoStyle(item.width, item.height);
                return (
                  <li
                    key={`${item.name}-${i}`}
                    aria-hidden={isClone || undefined}
                    // Petak 3:2 seragam dengan padding pengaman tipis agar logo berskala proporsional
                    // (dari lebar PNG 325 / 500 / 700 px) tampil sesuai bobot visualnya tanpa terpotong.
                    data-marquee-item=""
                    className={`mr-2 flex h-28 w-42 shrink-0 items-center justify-center bg-transparent ${
                      proportionalStyle ? "p-2 md:p-3" : "p-6 md:p-8"
                    } md:h-32 md:w-48 motion-reduce:mr-0 ${
                      isClone ? "motion-reduce:hidden" : ""
                    }`}
                  >
                    <div
                      className={proportionalStyle ? PROPORTIONAL_LOGO_BOX_CLASS : "relative h-full w-full"}
                      style={proportionalStyle}
                    >
                      <Image src={item.logo} alt={isClone ? "" : item.name} fill sizes="12rem" className="object-contain" />
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
