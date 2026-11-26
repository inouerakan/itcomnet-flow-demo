import Image from "next/image";
import { company } from "@/lib/content";

/**
 * SEMENTARA: lockup hasil ekstraksi PDF (masih membawa latar abu PDF).
 * DESIGN.md §10: production butuh SVG resmi — lihat docs/OPEN_ITEMS.md.
 * mix-blend-multiply menyamarkan latar terang di atas paper; jangan dipakai di latar gelap.
 */
const LOGO = { src: "/brand/logo-lockup-from-pdf.png", width: 1250, height: 300 } as const;

export function BrandLogo({ className, eager = false }: { className?: string; eager?: boolean }) {
  return (
    <Image
      src={LOGO.src}
      width={LOGO.width}
      height={LOGO.height}
      alt={company.legalName}
      sizes="(min-width: 768px) 167px, 150px"
      loading={eager ? "eager" : "lazy"}
      className={`mix-blend-multiply ${className ?? ""}`}
    />
  );
}
