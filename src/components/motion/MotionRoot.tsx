"use client";

import { useEffect } from "react";
import { ScrollTrigger } from "@/lib/gsap";
import { scrollToSection } from "@/lib/scroll-to-section";

/**
 * AGENTS.md §6.8: hitung ulang posisi ScrollTrigger setelah font dan gambar
 * penentu layout selesai dimuat.
 *
 * Halaman tunggal: bila URL membawa hash (mis. /#offices dari redirect /offices), browser
 * melompat sebelum pin ScrollTrigger menambah tinggi halaman. Setelah refresh pertama,
 * posisi dikoreksi ke seksi tersebut — kecuali pengguna sudah menggulir sendiri.
 */
export function MotionRoot() {
  useEffect(() => {
    let cancelled = false;
    let userScrolled = false;
    let hashHandled = false;
    const initialHash = decodeURIComponent(window.location.hash.slice(1));
    const markUser = () => {
      userScrolled = true;
    };
    window.addEventListener("wheel", markUser, { passive: true, once: true });
    window.addEventListener("touchmove", markUser, { passive: true, once: true });
    window.addEventListener("keydown", markUser, { once: true });

    const refresh = () => {
      if (cancelled) return;
      ScrollTrigger.refresh();
      if (initialHash && !hashHandled && !userScrolled) {
        hashHandled = true;
        scrollToSection(initialHash, { updateHash: false, instant: true });
      }
    };
    document.fonts?.ready.then(refresh).catch(() => undefined);
    if (document.readyState === "complete") refresh();
    else window.addEventListener("load", refresh, { once: true });
    return () => {
      cancelled = true;
      window.removeEventListener("load", refresh);
      window.removeEventListener("wheel", markUser);
      window.removeEventListener("touchmove", markUser);
      window.removeEventListener("keydown", markUser);
    };
  }, []);

  return null;
}
