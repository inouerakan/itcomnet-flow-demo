import Image from "next/image";
import { company } from "@/lib/content";

/**
 * Logo perusahaan: tanda vektor bersih dari assets/logos/logo.png (latar transparan).
 * Logo berupa tanda saja; nama resmi ditampilkan sebagai teks di sebelahnya.
 */
export const BRAND_LOGO = { src: "/brand/itcom-logo.png", width: 469, height: 480 } as const;

export function BrandLogo({ eager = false, showName = true }: { eager?: boolean; showName?: boolean }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-2 sm:gap-2.5 md:gap-3">
      <Image
        src={BRAND_LOGO.src}
        width={BRAND_LOGO.width}
        height={BRAND_LOGO.height}
        alt={showName ? "" : company.legalName}
        sizes="44px"
        loading={eager ? "eager" : "lazy"}
        className="h-8 w-auto shrink-0 transition-[height] duration-[700ms] ease-[cubic-bezier(0.22,1,0.36,1)] sm:h-9 md:h-10 group-data-[scrolled=true]/header:h-6 sm:group-data-[scrolled=true]/header:h-7 motion-reduce:transition-none"
      />
      {showName ? (
        <span className="truncate whitespace-nowrap font-mono text-[9.5px] font-medium uppercase leading-none tracking-[0.02em] sm:text-label sm:tracking-[0.06em]">
          {company.legalName}
        </span>
      ) : null}
    </span>
  );
}
