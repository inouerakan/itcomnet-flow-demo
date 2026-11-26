import Image from "next/image";
import { company } from "@/lib/content";

/**
 * Logo perusahaan: tanda dari assets/logos/ITCom_logos.jpeg, dipotong dari ruang kosongnya
 * oleh scripts/crop-logo.mjs (tanda tidak dipotong). Latar putih foto disatukan dengan latar
 * paper lewat mix-blend-multiply — jangan dipakai di latar gelap.
 * Logo berupa tanda saja; nama resmi perusahaan ditampilkan sebagai teks di sebelahnya.
 */
const LOGO = { src: "/brand/itcom-logo.png", width: 472, height: 480 } as const;

export function BrandLogo({ eager = false, showName = true }: { eager?: boolean; showName?: boolean }) {
  return (
    <span className="inline-flex items-center gap-3">
      <Image
        src={LOGO.src}
        width={LOGO.width}
        height={LOGO.height}
        alt={showName ? "" : company.legalName}
        sizes="44px"
        loading={eager ? "eager" : "lazy"}
        className="h-10 w-auto mix-blend-multiply md:h-11"
      />
      {showName ? (
        <>
          <span className="label-mono hidden max-w-[18ch] leading-tight text-ink sm:block">
            {company.legalName}
          </span>
          {/* Di layar sempit nama disembunyikan secara visual, tetap terbaca pembaca layar. */}
          <span className="sr-only sm:hidden">{company.legalName}</span>
        </>
      ) : null}
    </span>
  );
}
