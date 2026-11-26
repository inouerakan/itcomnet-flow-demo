"use client";

import { PauseIcon, PlayIcon } from "@phosphor-icons/react";
import Image from "next/image";
import { useRef, useState } from "react";
import { partnersCopy } from "@/content/pages";
import { gsap, motionQueries, useGSAP } from "@/lib/gsap";

type Logo = { name: string; logo: string };

/** Kecepatan pelan: piksel per detik. */
const SPEED = 40;

/**
 * Marquee logo (BUILD_PLAN §2.6 dan §2.1 seksi 05). Selalu dekoratif (aria-hidden):
 * daftar logo yang dapat dibaca tetap berupa grid di halaman.
 * Tombol jeda selalu terlihat; berhenti saat hover atau fokus. Disembunyikan pada
 * reduced motion (CSS) karena halaman menampilkan grid.
 */
export function LogoMarquee({ rows, className = "" }: { rows: Logo[][]; className?: string }) {
  const scope = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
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
        if (pausedRef.current) tweens.current.forEach((t) => t.pause());

        const hold = () => tweens.current.forEach((t) => t.pause());
        const release = () => {
          if (!pausedRef.current && !root.matches(":hover") && !root.querySelector(":focus-visible:not([data-marquee-toggle])")) {
            tweens.current.forEach((t) => t.resume());
          }
        };
        root.addEventListener("pointerenter", hold);
        root.addEventListener("pointerleave", release);
        const onFocusIn = (event: FocusEvent) => {
          if (!(event.target as Element).closest("[data-marquee-toggle]")) hold();
        };
        root.addEventListener("focusin", onFocusIn);
        root.addEventListener("focusout", release);
        return () => {
          root.removeEventListener("pointerenter", hold);
          root.removeEventListener("pointerleave", release);
          root.removeEventListener("focusin", onFocusIn);
          root.removeEventListener("focusout", release);
          tweens.current = [];
        };
      });
    },
    { scope },
  );

  // Hanya pause/resume tween yang sudah ada di context; tidak membuat tween baru.
  const toggle = () => {
    const next = !pausedRef.current;
    pausedRef.current = next;
    setPaused(next);
    tweens.current.forEach((t) => (next ? t.pause() : t.resume()));
  };

  return (
    <div ref={scope} className={`motion-reduce:hidden ${className}`} data-motion-managed="">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={toggle}
          data-marquee-toggle=""
          aria-pressed={paused}
          className="label-mono inline-flex min-h-touch items-center gap-2 rounded-control border border-line-strong px-3 text-ink hover:bg-ink hover:text-paper"
        >
          {paused ? <PlayIcon size={20} aria-hidden="true" /> : <PauseIcon size={20} aria-hidden="true" />}
          <span>{paused ? partnersCopy.play : partnersCopy.pause}</span>
        </button>
      </div>
      <div aria-hidden="true" className="mt-4 flex flex-col gap-2 overflow-hidden">
        {rows.map((row, index) => (
          <div key={index} className="overflow-hidden">
            <ul data-marquee-track="" className="flex w-max">
              {[...row, ...row].map((item, i) => (
                <li
                  key={`${item.name}-${i}`}
                  // Ukuran 3:2 eksplisit + padding tetap (≈16% lebar). Padding persen dihitung dari
                  // lebar lintasan (w-max) yang bergantung pada isinya sendiri sehingga petak
                  // membengkak; aspect-ratio pada item flex di Safari mengabaikan padding.
                  data-marquee-item=""
                  className="mr-2 h-28 w-42 shrink-0 border border-line bg-surface p-6 md:h-32 md:w-48 md:p-8"
                >
                  <div className="relative h-full w-full">
                    <Image src={item.logo} alt="" fill sizes="12rem" className="object-contain" />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
