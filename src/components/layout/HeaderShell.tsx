"use client";

import { useEffect, useRef } from "react";

/**
 * Pembungkus header:
 * - selalu sticky di atas layar dan menyusut menjadi floating pill beropasitas rendah setelah
 *   halaman digulir (sentinel + IntersectionObserver);
 * - teks terang (data-tone="dark") selama berada di atas permukaan gelap (blok Value for Money, dll.).
 */
export function HeaderShell({ children }: { children: React.ReactNode }) {
  const headerRef = useRef<HTMLElement>(null);
  const sentinelRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const header = headerRef.current;
    const sentinel = sentinelRef.current;
    if (!header || !sentinel) return;

    const observer = new IntersectionObserver(([entry]) => {
      header.dataset.scrolled = entry && !entry.isIntersecting ? "true" : "false";
    });
    observer.observe(sentinel);

    // Teks header terang bila permukaan tepat di bawah tengah header berlatar gelap.
    let frame = 0;
    let tone: "dark" | "light" | null = null;
    const measure = () => {
      frame = 0;
      const rect = header.getBoundingClientRect();
      const y = rect.top + rect.height / 2;
      const under = document
        .elementsFromPoint(window.innerWidth / 2, y)
        .find((el) => !header.contains(el));
      const next = under?.closest('[data-surface="dark"]') ? "dark" : "light";
      if (next === tone) return;
      tone = next;
      header.dataset.tone = next;
      if (next === "dark") header.dataset.surface = "dark";
      else delete header.dataset.surface;
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  return (
    <>
      <span ref={sentinelRef} aria-hidden="true" className="absolute top-0 left-0 h-6 w-px" />
      <header
        ref={headerRef}
        data-scrolled="false"
        data-site-header=""
        // Warna & latar pill diatur di globals.css berdasarkan data-tone / data-scrolled.
        // Tinggi luar selalu h-header agar tidak ada pergeseran layout saat menyusut menjadi pill.
        className="group/header sticky top-0 z-40 mx-auto flex h-header w-full max-w-site items-center px-0 transition-[padding] duration-[700ms] ease-[cubic-bezier(0.22,1,0.36,1)] data-[scrolled=true]:pointer-events-none data-[scrolled=true]:px-3 data-[scrolled=true]:pt-2 md:data-[scrolled=true]:px-6 motion-reduce:transition-none"
      >
        {children}
      </header>
    </>
  );
}
