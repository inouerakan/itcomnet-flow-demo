/** Token motion dari DESIGN.md §8. Nilai CSS padanannya ada di globals.css. */
export const duration = {
  fast: 0.18,
  base: 0.45,
  slow: 0.9,
} as const;

export const ease = {
  out: "power3.out",
  move: "power2.inOut",
  scrub: "none",
} as const;

/** Jeda antar elemen; total stagger dibatasi 0.6s. */
export const stagger = {
  each: 0.06,
  maxTotal: 0.6,
} as const;

export function staggerEach(count: number): number {
  if (count <= 1) return 0;
  return Math.min(stagger.each, stagger.maxTotal / (count - 1));
}

/** Kondisi gsap.matchMedia() yang dipakai semua animasi (AGENTS.md §6.3). */
export const motionQueries = {
  motionOK: "(prefers-reduced-motion: no-preference)",
  reduceMotion: "(prefers-reduced-motion: reduce)",
  mobile: "(max-width: 767px)",
  desktop: "(min-width: 768px)",
} as const;
