"use client";

import type Lenis from "lenis";

type LenisListener = (instance: Lenis | null) => void;

let activeLenis: Lenis | null = null;
const listeners = new Set<LenisListener>();

/** Daftarkan instance Lenis aktif dari MotionRoot. */
export function setLenis(instance: Lenis | null) {
  activeLenis = instance;
  listeners.forEach((listener) => listener(instance));
}

/** Ambil instance Lenis aktif (null saat reduced motion / sebelum mount). */
export function getLenis(): Lenis | null {
  return activeLenis;
}

/**
 * Dengarkan perubahan instance Lenis (langsung memanggil listener jika sudah aktif).
 * Mengembalikan fungsi unsubscribe.
 */
export function subscribeLenis(listener: LenisListener): () => void {
  listeners.add(listener);
  if (activeLenis) listener(activeLenis);
  return () => {
    listeners.delete(listener);
  };
}
