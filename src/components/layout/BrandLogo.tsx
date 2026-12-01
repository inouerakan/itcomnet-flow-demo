import Image from "next/image";
import { company } from "@/lib/content";

/**
 * Logo perusahaan: tanda dari assets/logos/ITCom_logos.jpeg, dipotong dari ruang kosongnya dan
 * dibuat berlatar transparan oleh scripts/crop-logo.mjs (tanda tidak diubah) — aman di latar
 * terang maupun gelap. Logo berupa tanda saja; nama resmi ditampilkan sebagai teks di sebelahnya.
 */
export const BRAND_LOGO = { src: "/brand/itcom-logo-mark.png", width: 472, height: 480 } as const;

export function BrandLogo({ eager = false, showName = true }: { eager?: boolean; showName?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 md:gap-3">
      <Image
        src={BRAND_LOGO.src}
        width={BRAND_LOGO.width}
        height={BRAND_LOGO.height}
        alt={showName ? "" : company.legalName}
        sizes="44px"
        loading={eager ? "eager" : "lazy"}
        className="h-9 w-auto transition-[height] duration-[700ms] ease-[cubic-bezier(0.22,1,0.36,1)] md:h-10 group-data-[scrolled=true]/header:h-7 motion-reduce:transition-none"
      />
      {showName ? (
        <>
          {/* Warna mengikuti header (terang di atas layar pembuka, gelap di tempat lain). */}
          <span className="label-mono hidden max-w-[18ch] leading-tight sm:block">
            {company.legalName}
          </span>
          {/* Di layar sempit nama disembunyikan secara visual, tetap terbaca pembaca layar. */}
          <span className="sr-only sm:hidden">{company.legalName}</span>
        </>
      ) : null}
    </span>
  );
}
