"use client";

/**
 * Pola motion DESIGN.md §8, dipicu oleh atribut data-reveal pada markup server:
 *   data-reveal="lines"   SplitText per baris, yPercent 110 → 0, mask, sekali jalan
 *   data-reveal="image"   clip-path inset(100% 0 0 0) → inset(0), skala gambar 1.12 → dasar
 *   data-reveal="draw"    scaleX 0 → 1, origin kiri
 *   data-reveal="batch"   anak langsung masuk bertahap (ScrollTrigger.batch)
 *   data-reveal="words"   kata redup → penuh mengikuti scroll (opacity, bukan warna)
 *   data-reveal="drift"   masuk dari tepi kanan ke posisinya mengikuti scroll (Value for Money)
 *   data-reveal="pins"    pin peta [data-map-pin] muncul berurutan
 *   data-parallax         gambar di dalam wadah bergerak ±8%
 *
 * Semua fungsi dipanggil di dalam cabang gsap.matchMedia() "motion OK"; pada reduced
 * motion tidak ada yang dijalankan sehingga konten tampil apa adanya.
 * Elemen di dalam [data-motion-managed] diurus komponennya sendiri dan dilewati.
 */
import { ScrollTrigger, SplitText, duration, ease, gsap, stagger, staggerEach } from "@/lib/gsap";

const ENTER = "top 85%";

/**
 * Main sekali dan tidak pernah dibalik. Sengaja TIDAK memakai once: true — trigger "once" yang
 * posisinya sudah terlewati menghapus dirinya sendiri di tengah ScrollTrigger.refresh(), sehingga
 * daftar trigger memendek saat diiterasi (TypeError "(R=oo[to]).end", terlihat di WebKit).
 */
export const PLAY_ONCE = { toggleActions: "play none none none" } as const;

function owned(el: Element, scope: Element): boolean {
  const managed = el.closest("[data-motion-managed]");
  return managed !== null && managed !== scope && scope.contains(managed);
}

export function select(scope: Element, selector: string): HTMLElement[] {
  return Array.from(scope.querySelectorAll<HTMLElement>(selector)).filter((el) => !owned(el, scope));
}

/** Line reveal. Mengembalikan SplitText agar bisa direvert oleh context. */
export function lineReveal(el: HTMLElement, options: { delay?: number; trigger?: boolean } = {}) {
  let played = false;
  const releaseMasks = (self: SplitText) => {
    self.masks.forEach((mask) => {
      (mask as HTMLElement).style.overflow = "visible";
    });
  };
  return SplitText.create(el, {
    type: "lines",
    mask: "lines",
    autoSplit: true,
    aria: "auto",
    onSplit(self) {
      // Saat split ulang (resize/font) setelah animasi selesai, jangan sembunyikan lagi.
      if (played) {
        releaseMasks(self);
        return;
      }
      return gsap.from(self.lines, {
        yPercent: 110,
        duration: duration.slow,
        ease: ease.out,
        stagger: staggerEach(self.lines.length),
        delay: options.delay ?? 0,
        onComplete: () => {
          played = true;
          releaseMasks(self);
        },
        scrollTrigger: options.trigger === false ? undefined : { trigger: el, start: ENTER, ...PLAY_ONCE },
      });
    },
  });
}

export function imageReveal(wrapper: HTMLElement, vars: { scrollTrigger?: ScrollTrigger.Vars } = {}) {
  const img = wrapper.querySelector("img");
  const baseScale = Number(wrapper.dataset.baseScale ?? "1");
  const tl = gsap.timeline({
    scrollTrigger: vars.scrollTrigger ?? { trigger: wrapper, start: ENTER, ...PLAY_ONCE },
  });
  tl.fromTo(
    wrapper,
    { clipPath: "inset(100% 0% 0% 0%)" },
    { clipPath: "inset(0% 0% 0% 0%)", duration: duration.slow, ease: ease.out, clearProps: "clipPath" },
  );
  if (img) {
    tl.fromTo(
      img,
      { scale: 1.12 + (baseScale - 1) },
      { scale: baseScale, duration: duration.slow * 1.2, ease: ease.out },
      0,
    );
  }
  return tl;
}

export function lineDraw(el: HTMLElement, trigger: Element = el) {
  return gsap.from(el, {
    scaleX: 0,
    transformOrigin: "left center",
    duration: duration.slow,
    ease: ease.out,
    scrollTrigger: { trigger, start: ENTER, ...PLAY_ONCE },
  });
}

export function batchReveal(container: HTMLElement) {
  const items = Array.from(container.children) as HTMLElement[];
  gsap.set(items, { autoAlpha: 0, y: 16 });
  return ScrollTrigger.batch(items, {
    start: "top 90%",
    // Tanpa once (lihat PLAY_ONCE). onEnter bisa terpanggil lagi saat masuk ulang dari atas;
    // item sudah tampil sehingga tween ke autoAlpha 1 tidak mengubah apa pun.
    onEnter: (batch) =>
      gsap.to(batch, {
        autoAlpha: 1,
        y: 0,
        duration: duration.base,
        ease: ease.out,
        stagger: Math.min(stagger.each, stagger.maxTotal / Math.max(batch.length, 1)),
        overwrite: true,
      }),
  });
}

export function pinsReveal(container: HTMLElement) {
  const pins = container.querySelectorAll<HTMLElement>("[data-map-pin]");
  return gsap.from(pins, {
    scale: 0,
    autoAlpha: 0,
    duration: duration.base,
    ease: "back.out(2)",
    stagger: 0.15,
    scrollTrigger: { trigger: container, start: "top 75%", ...PLAY_ONCE },
  });
}

/** Desktop: kata redup → penuh mengikuti scroll. Mobile: reveal sekali. */
export function wordsScrub(el: HTMLElement, scrub: boolean) {
  return SplitText.create(el, {
    type: "words",
    autoSplit: true,
    aria: "auto",
    onSplit(self) {
      if (!scrub) {
        return gsap.from(el, {
          autoAlpha: 0,
          y: 16,
          duration: duration.base,
          ease: ease.out,
          scrollTrigger: { trigger: el, start: ENTER, ...PLAY_ONCE },
        });
      }
      return gsap.fromTo(
        self.words,
        { opacity: 0.25 },
        {
          opacity: 1,
          ease: ease.scrub,
          stagger: 0.1,
          scrollTrigger: { trigger: el, start: "top 80%", end: "bottom 45%", scrub: true },
        },
      );
    },
  });
}

/**
 * Teks besar masuk dari kanan: mulai dengan tepi kirinya di ±70% lebar wadah (sebagian besar
 * masih di luar tepi kanan blok, yang overflow-hidden), lalu bergeser ke posisi aslinya dan
 * berhenti saat blok berada di tengah layar.
 */
export function drift(el: HTMLElement) {
  const box = el.parentElement ?? el;
  const block = el.closest<HTMLElement>('[data-surface="dark"]') ?? box;
  return gsap.fromTo(
    el,
    { x: () => box.clientWidth * 0.7 },
    {
      x: 0,
      ease: ease.scrub,
      scrollTrigger: { trigger: block, start: "top bottom", end: "center center", scrub: true, invalidateOnRefresh: true },
    },
  );
}

export function parallax(wrapper: HTMLElement) {
  const img = wrapper.querySelector("img");
  if (!img) return null;
  return gsap.fromTo(
    img,
    { yPercent: -8, scale: 1.18 },
    {
      yPercent: 8,
      scale: 1.18,
      ease: ease.scrub,
      scrollTrigger: { trigger: wrapper, start: "top bottom", end: "bottom top", scrub: true },
    },
  );
}

/** Menjalankan semua pola data-reveal di dalam scope. Dipanggil di cabang "motion OK". */
export function runRevealPatterns(scope: HTMLElement, options: { isMobile: boolean }) {
  select(scope, '[data-reveal="lines"]').forEach((el) => lineReveal(el));
  select(scope, '[data-reveal="image"]').forEach((el) => imageReveal(el));
  select(scope, '[data-reveal="draw"]').forEach((el) => lineDraw(el));
  select(scope, '[data-reveal="batch"]').forEach((el) => batchReveal(el));
  select(scope, '[data-reveal="pins"]').forEach((el) => pinsReveal(el));
  select(scope, '[data-reveal="words"]').forEach((el) => wordsScrub(el, !options.isMobile));
  select(scope, '[data-reveal="drift"]').forEach((el) => drift(el));
  if (!options.isMobile) {
    select(scope, "[data-parallax]").forEach((el) => parallax(el));
  }
}
