import type { Office } from "@/lib/content";
import { MapPin } from "./MapPin";
import { javaViewBox, toPercent, viewBoxAttr } from "./geometry";
import { INDONESIA_PATH } from "./indonesia-path";

const labelPlacement: Record<string, string> = {
  bandung: "right-full mr-3 items-end text-right -translate-y-1/2",
  cirebon: "bottom-full mb-3 -translate-x-1/2 items-center text-center",
  yogyakarta: "left-full ml-3 -translate-y-1/2",
};

/**
 * Peta statis level Jawa (BUILD_PLAN §2.4: tampilan reduced motion dan tanpa JS).
 * Fase 2 menambahkan kamera viewBox + ScrollTrigger di atas komponen ini.
 */
export function OfficeMapJava({ offices, label }: { offices: Office[]; label: string }) {
  const box = javaViewBox();

  return (
    <figure role="img" aria-label={label} className="relative aspect-video w-full overflow-hidden bg-paper">
      <svg
        viewBox={viewBoxAttr(box)}
        preserveAspectRatio="xMidYMid meet"
        aria-hidden="true"
        className="absolute inset-0 h-full w-full"
      >
        <defs>
          <pattern id="map-grid" width="10" height="10" patternUnits="userSpaceOnUse">
            <path
              d="M10 0H0V10"
              fill="none"
              className="stroke-line"
              strokeWidth="1"
              vectorEffect="non-scaling-stroke"
            />
          </pattern>
        </defs>
        <rect x={box.x} y={box.y} width={box.width} height={box.height} fill="url(#map-grid)" />
        <path
          d={INDONESIA_PATH}
          className="fill-charcoal stroke-paper"
          strokeWidth="0.5"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      {offices.map((office) => {
        const position = toPercent(office, box);
        return (
          <span key={office.id} aria-hidden="true">
            <MapPin {...position} />
            <span className="absolute" style={{ left: `${position.left}%`, top: `${position.top}%` }}>
              <span
                className={`absolute flex flex-col whitespace-nowrap ${labelPlacement[office.id] ?? "left-full ml-3"}`}
              >
                <span className="rounded-control bg-paper/85 px-1.5 text-body font-semibold text-ink">
                  {office.city}
                </span>
                <span className="label-mono hidden rounded-control bg-paper/85 px-1.5 text-charcoal sm:block">
                  {office.type}
                </span>
              </span>
            </span>
          </span>
        );
      })}
    </figure>
  );
}
