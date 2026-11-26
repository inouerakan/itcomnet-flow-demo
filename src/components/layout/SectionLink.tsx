"use client";

import type { SectionId } from "@/content/navigation";
import { scrollToSection } from "@/lib/scroll-to-section";

/**
 * Tautan ke seksi halaman tunggal. Tanpa JS: tautan hash biasa (/#id).
 * Dengan JS: gulir halus (atau langsung pada reduced motion) lewat scrollToSection.
 * `onNavigate` dipanggil sebelum menggulir (mis. menutup menu yang mengunci scroll).
 */
export function SectionLink({
  section,
  children,
  className,
  onNavigate,
}: {
  section: SectionId;
  children: React.ReactNode;
  className?: string;
  onNavigate?: () => void;
}) {
  return (
    <a
      href={`/#${section}`}
      className={className}
      onClick={(event) => {
        if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
        if (window.location.pathname !== "/") return; // biarkan browser pindah ke halaman utama
        event.preventDefault();
        onNavigate?.();
        // Tunggu satu frame agar menu (yang mengunci scroll halaman) benar-benar tertutup.
        requestAnimationFrame(() => scrollToSection(section));
      }}
    >
      {children}
    </a>
  );
}
