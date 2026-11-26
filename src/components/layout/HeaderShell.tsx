"use client";

import { useEffect, useRef } from "react";

/**
 * Pembungkus header: memberi latar paper solid setelah halaman digulir (DESIGN.md §6).
 * Memakai sentinel + IntersectionObserver, tanpa listener scroll.
 * Sembunyi-saat-scroll-turun ditambahkan di Fase 2 (BUILD_PLAN §2.8).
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
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <span ref={sentinelRef} aria-hidden="true" className="absolute top-0 left-0 h-px w-px" />
      <header
        ref={headerRef}
        data-scrolled="false"
        className="sticky top-0 z-40 border-b border-transparent transition-colors data-[scrolled=true]:border-line data-[scrolled=true]:bg-paper"
      >
        {children}
      </header>
    </>
  );
}
