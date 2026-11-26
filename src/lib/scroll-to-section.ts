"use client";

import { ScrollTrigger, motionQueries } from "@/lib/gsap";
import { getLenis } from "@/lib/lenis";

let pending: { onRefresh: () => void; timer: number } | null = null;

function clearPending() {
  if (!pending) return;
  ScrollTrigger.removeEventListener("refresh", pending.onRefresh);
  window.clearTimeout(pending.timer);
  pending = null;
}

/** Posisi dokumen elemen; benar juga untuk elemen di dalam pin-spacer ScrollTrigger. */
function documentTop(el: Element): number {
  return el.getBoundingClientRect().top + window.scrollY;
}

/**
 * Gulir ke seksi halaman tunggal.
 * - Smooth bila motion diizinkan, langsung bila reduced motion (tanpa scroll-behavior global
 *   karena itu mengganggu ScrollTrigger).
 * - ScrollTrigger.refresh() (mis. setelah font/gambar dimuat) memutus smooth scroll yang
 *   sedang berjalan, terutama di Safari — scroll diulang ke posisi yang dihitung ulang.
 * - Fokus dipindah ke seksi (tanpa menggulir) agar pengguna keyboard/pembaca layar ikut pindah.
 */
export function scrollToSection(id: string, options: { updateHash?: boolean; instant?: boolean } = {}) {
  const target = document.getElementById(id);
  if (!target) return false;
  const smooth = !options.instant && window.matchMedia(motionQueries.motionOK).matches;
  const go = (behavior: ScrollBehavior) => {
    const top = documentTop(target);
    const lenis = getLenis();
    if (lenis) {
      lenis.scrollTo(top, {
        immediate: behavior === "instant",
        userData: { initiator: "programmatic" },
      });
      return;
    }
    window.scrollTo({ top, behavior });
  };

  clearPending();
  const onRefresh = () => go("instant");
  pending = { onRefresh, timer: window.setTimeout(clearPending, 3000) };
  ScrollTrigger.addEventListener("refresh", onRefresh);
  go(smooth ? "smooth" : "instant");

  if (options.updateHash !== false && window.location.hash !== `#${id}`) {
    window.history.pushState(null, "", `#${id}`);
  }
  if (!target.hasAttribute("tabindex")) target.setAttribute("tabindex", "-1");
  target.focus({ preventScroll: true });
  return true;
}
