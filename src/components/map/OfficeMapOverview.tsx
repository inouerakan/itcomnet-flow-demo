import Image from "next/image";
import type { Office } from "@/lib/content";
import { MapPin } from "./MapPin";
import { fullViewBox, toPercent } from "./geometry";

/** Arah label agar tiga pin yang berdekatan tidak saling menutup (mengikuti prototype). */
const labelPlacement: Record<string, string> = {
  bandung: "right-full mr-3 -translate-y-1/2",
  cirebon: "bottom-full mb-2 -translate-x-1/2",
  yogyakarta: "left-full ml-3 -translate-y-1/2",
};

/**
 * Peta Indonesia statis untuk Home (BUILD_PLAN §2.1 seksi 03).
 * Daratan dimuat sebagai <img> SVG yang di-cache; pin dan label HTML berukuran tetap.
 * Label disembunyikan di layar sempit (DESIGN.md §9).
 */
export function OfficeMapOverview({ offices, label }: { offices: Office[]; label: string }) {
  return (
    <figure className="relative aspect-[5/2] w-full" aria-label={label} role="img" data-reveal="pins">
      <Image
        src="/map/indonesia.svg"
        alt=""
        fill
        unoptimized
        sizes="(min-width: 1600px) 1552px, 100vw"
        className="object-contain"
      />
      {offices.map((office) => {
        const position = toPercent(office, fullViewBox);
        return (
          <span key={office.id} aria-hidden="true">
            <MapPin {...position} />
            <span
              className="absolute hidden lg:block"
              style={{ left: `${position.left}%`, top: `${position.top}%` }}
            >
              <span
                className={`label-mono absolute rounded-control bg-paper/90 px-1.5 whitespace-nowrap text-ink ${labelPlacement[office.id] ?? "left-full ml-3"}`}
              >
                {office.city}
              </span>
            </span>
          </span>
        );
      })}
    </figure>
  );
}
