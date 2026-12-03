"use client";

import { ArrowSquareOutIcon, PhoneIcon } from "@phosphor-icons/react";
import { useRef } from "react";
import { PLAY_ONCE } from "@/components/motion/patterns";
import { mapsHref } from "@/components/sections/OfficeCard";
import { officesCopy } from "@/content/pages";
import { toTelHref, type Office } from "@/lib/content";
import { duration, ease, gsap, motionQueries, useGSAP } from "@/lib/gsap";
import { JAVA_CLUSTER, MAP_SRC, javaViewBox, viewBoxAttr } from "./geometry";

/** Posisi popup masing-masing kantor agar ketiga popup terlihat penuh tanpa saling bertumpukan. */
const popupPlacement: Record<string, string> = {
  bandung: "top-5 -translate-x-[62%] lg:top-0 lg:right-full lg:mr-4 lg:translate-x-0 lg:-translate-y-1/2",
  cirebon: "bottom-5 -translate-x-1/2",
  yogyakarta: "bottom-5 -translate-x-[35%] lg:-translate-x-[25%]",
};

/** Posisi label ringkas untuk layar mobile (<768px) agar ketiga titik & label muat penuh di viewport 360px. */
const mobileLabelPlacement: Record<string, string> = {
  bandung: "top-full mt-2 -translate-x-[22%] items-start text-left",
  cirebon: "bottom-full mb-2 -translate-x-1/2 items-center text-center",
  yogyakarta: "bottom-full mb-2 -translate-x-[78%] items-end text-right",
};

function formatCoordinate(office: Office): string {
  const lat = `${Math.abs(office.lat).toFixed(3)}° ${office.lat < 0 ? "S" : "N"}`;
  const lon = `${Math.abs(office.lon).toFixed(3)}° ${office.lon < 0 ? "W" : "E"}`;
  return `${lat}, ${lon}`;
}

/**
 * Peta "Our Office": langsung menampilkan tampilan level Jawa dengan ketiga titik kantor,
 * garis penghubung dari Head Office, dan popup informasi lengkap pada masing-masing titik.
 * Tanpa animasi timeline zoom / pin scroll.
 */
export function OfficesMapExperience({ offices }: { offices: Office[] }) {
  const scope = useRef<HTMLDivElement>(null);
  const java = javaViewBox();

  useGSAP(
    () => {
      const root = scope.current;
      if (!root) return;
      const stage = root.querySelector<HTMLElement>("[data-stage]");
      const svg = root.querySelector<SVGSVGElement>("[data-map]");
      if (!stage || !svg) return;

      const render = () => {
        const w =
          stage.clientWidth < 768
            ? 230
            : Math.max(230, Math.round((stage.clientWidth / Math.max(stage.clientHeight, 1)) * 155));
        const h = w * (stage.clientHeight / Math.max(stage.clientWidth, 1));
        svg.setAttribute("viewBox", `${JAVA_CLUSTER.cx - w / 2} ${JAVA_CLUSTER.cy - h / 2} ${w} ${h}`);
        stage.style.setProperty("--cam-cx", String(JAVA_CLUSTER.cx));
        stage.style.setProperty("--cam-cy", String(JAVA_CLUSTER.cy));
        stage.style.setProperty("--cam-k", `${stage.clientWidth / w}px`);
      };

      render();
      window.addEventListener("resize", render);

      const mm = gsap.matchMedia();
      mm.add(motionQueries.motionOK, () => {
        const land = root.querySelector<SVGUseElement>("[data-land]");
        const dots = root.querySelectorAll<HTMLElement>("[data-pin-dot]");
        const connectors = root.querySelectorAll<SVGLineElement>("[data-connector]");
        const popups = root.querySelectorAll<HTMLElement>("[data-card]");

        const tl = gsap.timeline({
          scrollTrigger: { trigger: stage, start: "top 80%", ...PLAY_ONCE },
        });
        if (land) tl.from(land, { opacity: 0, duration: duration.base, ease: ease.out });
        tl.from(dots, { y: -20, autoAlpha: 0, duration: duration.base, ease: "back.out(2)", stagger: 0.08 }, "-=0.25")
          .from(connectors, { scaleX: 0, transformOrigin: "0% 50%", duration: duration.base, ease: ease.out, stagger: 0.08 }, "-=0.25")
          .from(popups, { opacity: 0, y: 12, duration: duration.base, ease: ease.out, stagger: 0.08 }, "-=0.25");
      });

      return () => {
        window.removeEventListener("resize", render);
      };
    },
    { scope },
  );

  const stageVars = {
    "--cam-cx": JAVA_CLUSTER.cx,
    "--cam-cy": JAVA_CLUSTER.cy,
    "--cam-k": `min(calc(100cqw / ${java.width}), calc(100cqh / ${java.height}))`,
    containerType: "size",
  } as React.CSSProperties;

  return (
    <div ref={scope} data-motion-managed="" className="relative pb-6 md:pb-section">
      <div
        data-stage=""
        className="relative h-[16.5rem] overflow-hidden border-y border-line md:h-[41rem] lg:h-[42rem]"
        style={stageVars}
      >
        <svg
          data-map=""
          viewBox={viewBoxAttr(java)}
          preserveAspectRatio="xMidYMid meet"
          aria-hidden="true"
          className="absolute inset-0 h-full w-full"
        >
          <use data-land="" href={`${MAP_SRC}#land`} />
          <ConnectorLines offices={offices} />
        </svg>

        {/* Pin dan popup informasi lengkap tiap kantor */}
        <div className="pointer-events-none absolute inset-0">
          {offices.map((office) => (
            <div
              key={office.id}
              data-pin={office.id}
              className="absolute top-0 left-0"
              style={
                {
                  "--mx": office.x,
                  "--my": office.y,
                  transform:
                    "translate(calc(50cqw + (var(--mx) - var(--cam-cx)) * var(--cam-k)), calc(50cqh + (var(--my) - var(--cam-cy)) * var(--cam-k)))",
                } as React.CSSProperties
              }
            >
              <a
                href={mapsHref(office)}
                target="_blank"
                rel="noopener noreferrer"
                data-pin-link={office.id}
                aria-label={`${office.city} — ${officesCopy.openInMaps} (${officesCopy.newTab})`}
                className="group/pin pointer-events-auto absolute inline-flex size-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-pill"
              >
                <span
                  data-pin-dot=""
                  className="block size-3.5 rounded-pill border-2 border-surface bg-pin transition-transform duration-(--dur-fast) group-hover/pin:scale-125 motion-reduce:transition-none"
                />
              </a>

              {/* Label ringkas di mobile (<768px) */}
              <a
                href={mapsHref(office)}
                target="_blank"
                rel="noopener noreferrer"
                data-pin-label=""
                className={`pointer-events-auto absolute flex flex-col whitespace-nowrap underline-offset-4 hover:underline md:hidden ${mobileLabelPlacement[office.id] ?? "left-full ml-3"}`}
              >
                <span className="inline-flex items-center gap-1 rounded-control bg-paper/90 px-1.5 py-0.5 font-semibold text-ink">
                  <span>{office.city}</span>
                  <ArrowSquareOutIcon size={14} aria-hidden="true" className="text-orange-ink" />
                </span>
              </a>

              {/* Popup informasi lengkap langsung tampil di masing-masing titik (tablet & desktop) */}
              <div
                data-card={office.id}
                className={`pointer-events-auto absolute z-10 hidden w-[14.5rem] border border-line border-l-[6px] border-l-orange bg-surface p-3.5 text-ink md:block lg:w-[15.5rem] ${popupPlacement[office.id] ?? "left-4 -translate-y-1/2"}`}
              >
                <p className="label-mono text-charcoal">{office.type}</p>
                <p className="mt-1 text-h3">{office.city}</p>
                <p className="mt-1.5 text-xs leading-relaxed text-charcoal">{office.address}</p>
                <a
                  href={toTelHref(office.phone)}
                  className="mt-1 inline-flex min-h-touch items-center gap-2 text-xs font-medium underline-offset-4 hover:underline"
                >
                  <PhoneIcon size={16} aria-hidden="true" className="shrink-0" />
                  <span>{office.phone}</span>
                </a>
                <p className="label-mono text-muted">
                  {formatCoordinate(office)}
                  {office.coordinatePrecision === "approximate-area" ? ` · ${officesCopy.approximate}` : ""}
                </p>
                <a
                  href={mapsHref(office)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="-mb-1.5 mt-0.5 inline-flex min-h-touch items-center gap-1.5 text-xs font-medium text-orange-ink underline-offset-4 hover:underline"
                >
                  <span>
                    {officesCopy.openInMaps}
                    <span className="sr-only"> — {office.city} ({officesCopy.newTab})</span>
                  </span>
                  <ArrowSquareOutIcon size={16} aria-hidden="true" className="shrink-0" />
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>
      <p className="site-container label-mono mt-3 text-muted">{officesCopy.approximateNote}</p>
    </div>
  );
}

/** Garis penghubung dari Head Office ke cabang; digambar dengan scaleX (transform). */
function ConnectorLines({ offices }: { offices: Office[] }) {
  const head = offices.find((o) => o.type === "Head Office");
  if (!head) return null;
  return (
    <g>
      {offices
        .filter((o) => o.id !== head.id)
        .map((o) => {
          const dx = o.x - head.x;
          const dy = o.y - head.y;
          const length = Math.hypot(dx, dy);
          const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
          return (
            <g key={o.id} transform={`translate(${head.x} ${head.y}) rotate(${angle.toFixed(2)})`}>
              <line
                data-connector=""
                x1="0"
                y1="0"
                x2={length.toFixed(2)}
                y2="0"
                className="stroke-orange"
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
              />
            </g>
          );
        })}
    </g>
  );
}
