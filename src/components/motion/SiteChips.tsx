"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { experienceCopy } from "@/content/pages";
import { Flip, duration, ease, gsap, motionQueries } from "@/lib/gsap";

/**
 * Chip lokasi klien (BUILD_PLAN §2.5): memilih chip memperbarui keterangan.
 * Indikator aktif berpindah antar chip dengan Flip; reduced motion: berpindah langsung.
 */
export function SiteChips({ client, sites }: { client: string; sites: string[] }) {
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);
  const flipState = useRef<Flip.FlipState | null>(null);

  const select = (index: number) => {
    const indicator = listRef.current?.querySelector("[data-chip-indicator]");
    if (indicator && window.matchMedia(motionQueries.motionOK).matches) {
      flipState.current = Flip.getState(indicator);
    }
    setActive(index);
  };

  useLayoutEffect(() => {
    const state = flipState.current;
    if (!state) return;
    flipState.current = null;
    const indicator = listRef.current?.querySelector("[data-chip-indicator]");
    if (!indicator) return;
    const tween = Flip.from(state, { duration: duration.base, ease: ease.move, targets: indicator });
    return () => {
      tween.kill();
      gsap.set(indicator, { clearProps: "transform,width,height" });
    };
  }, [active]);

  const current = sites[active];

  return (
    <div>
      <p className="label-mono mt-4 text-charcoal" id="site-chips-label">
        {experienceCopy.sitesLabel} · {sites.length}
      </p>
      <ul
        ref={listRef}
        aria-labelledby="site-chips-label"
        className="mt-3 flex flex-wrap gap-2"
      >
        {sites.map((site, index) => {
          const isActive = index === active;
          return (
            <li key={site}>
              <button
                type="button"
                aria-pressed={isActive}
                onClick={() => select(index)}
                className="relative isolate inline-flex min-h-touch items-center rounded-control border border-line-strong bg-surface px-3 aria-pressed:border-ink aria-pressed:text-paper"
              >
                {isActive ? (
                  <span
                    data-chip-indicator=""
                    data-flip-id="site-chip-indicator"
                    aria-hidden="true"
                    className="absolute -inset-px -z-10 rounded-control bg-ink"
                  />
                ) : null}
                {site}
              </button>
            </li>
          );
        })}
      </ul>
      <p aria-live="polite" className="mt-4 text-lead">
        {client} — <span className="font-semibold">{current}</span>
      </p>
    </div>
  );
}
