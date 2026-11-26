"use client";

import { useRef, useState } from "react";
import { officesCopy } from "@/content/pages";
import type { Office } from "@/lib/content";
import { ScrollTrigger, duration, ease, gsap, motionQueries, useGSAP } from "@/lib/gsap";
import { PLAY_ONCE } from "@/components/motion/patterns";
import { JAVA_CLUSTER, MAP_SIZE, MAP_SRC, javaViewBox, viewBoxAttr } from "./geometry";

type Camera = { cx: number; cy: number; w: number };

/** Arah label agar tiga pin yang berdekatan tidak saling menutup. */
const labelPlacement: Record<string, string> = {
  bandung: "right-full mr-3 items-end text-right -translate-y-1/2",
  cirebon: "bottom-full mb-3 -translate-x-1/2 items-center text-center",
  yogyakarta: "left-full ml-3 -translate-y-1/2",
};

function formatCoordinate(office: Office): string {
  const lat = `${Math.abs(office.lat).toFixed(3)}° ${office.lat < 0 ? "S" : "N"}`;
  const lon = `${Math.abs(office.lon).toFixed(3)}° ${office.lon < 0 ? "W" : "E"}`;
  return `${lat}, ${lon}`;
}

/**
 * Peta "Our Office" (BUILD_PLAN §2.4, DESIGN.md §9).
 *
 * Satu SVG; "kamera" {cx, cy, w} ditween GSAP dan viewBox dihitung tiap frame dengan
 * tinggi mengikuti rasio stage. Pin, cincin, dan label adalah HTML berukuran tetap yang
 * diposisikan lewat CSS variable kamera (--cam-cx, --cam-cy, --cam-k).
 *
 * Tanpa JS dan reduced motion: peta statis level Jawa (nilai default CSS memakai unit cq
 * sehingga pin tetap tepat tanpa JS). Daftar alamat HTML ada di bawah komponen ini.
 */
export function OfficesMapExperience({
  offices,
  label,
  titleId,
}: {
  offices: Office[];
  /** Label seksi bernomor, mis. "03  Offices". */
  label: string;
  /** id judul h2 (dipakai aria-labelledby oleh seksi). */
  titleId: string;
}) {
  const scope = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<string | null>(null);
  const activeRef = useRef<string | null>(null);
  const goTo = useRef<((id: string) => void) | null>(null);
  // Klik sebelum hydration diputar ulang oleh React sebelum efek GSAP siap; simpan dulu.
  const pendingCity = useRef<string | null>(null);
  const java = javaViewBox();

  const setActiveCity = (id: string | null) => {
    if (activeRef.current === id) return;
    activeRef.current = id;
    setActive(id);
  };

  useGSAP(
    (_context, contextSafe) => {
      const root = scope.current;
      if (!root) return;
      const stage = root.querySelector<HTMLElement>("[data-stage]");
      const svg = root.querySelector<SVGSVGElement>("[data-map]");
      if (!stage || !svg) return;

      const q = (selector: string) => Array.from(root.querySelectorAll<HTMLElement>(selector));
      const cardFor = (id: string) => root.querySelector<HTMLElement>(`[data-card="${id}"]`);
      const ringsFor = (id: string) => q(`[data-pin="${id}"] [data-ring]`);

      const cam: Camera = { cx: JAVA_CLUSTER.cx, cy: JAVA_CLUSTER.cy, w: JAVA_CLUSTER.width };
      const ratio = () => stage.clientHeight / Math.max(stage.clientWidth, 1);
      const narrow = () => stage.clientWidth < 768;

      const render = () => {
        const h = cam.w * ratio();
        svg.setAttribute("viewBox", `${cam.cx - cam.w / 2} ${cam.cy - h / 2} ${cam.w} ${h}`);
        stage.style.setProperty("--cam-cx", String(cam.cx));
        stage.style.setProperty("--cam-cy", String(cam.cy));
        stage.style.setProperty("--cam-k", `${stage.clientWidth / cam.w}px`);
      };

      const overview = (): Camera => ({ cx: MAP_SIZE.width / 2, cy: MAP_SIZE.height / 2, w: MAP_SIZE.width });
      const javaCam = () => ({ cx: JAVA_CLUSTER.cx, cy: JAVA_CLUSTER.cy, w: narrow() ? 140 : JAVA_CLUSTER.width });
      // Geser kamera agar pin aktif tidak tertutup kartu. Desktop: kartu kiri bawah, pin digeser
      // ke kanan. Mobile: judul + tombol di atas dan kartu di bawah, pin sedikit di bawah tengah.
      const focus = (office: Office) => ({
        cx: () => office.x - (narrow() ? 0 : office.zoomWidth * 0.12),
        cy: () => office.y - (narrow() ? office.zoomWidth * ratio() * 0.04 : 0),
        w: office.zoomWidth,
      });
      const resolve = (o: Office): Camera => {
        const f = focus(o);
        return { cx: f.cx(), cy: f.cy(), w: f.w };
      };

      const flushPending = () => {
        const id = pendingCity.current;
        pendingCity.current = null;
        if (id) requestAnimationFrame(() => goTo.current?.(id));
      };

      const mm = gsap.matchMedia();

      // reduceMotion ikut didaftarkan: matchMedia hanya memanggil callback bila minimal satu
      // kondisi cocok, sehingga tanpa ini cabang reduced motion di desktop tidak pernah jalan.
      mm.add(
        { motionOK: motionQueries.motionOK, reduceMotion: motionQueries.reduceMotion, isMobile: motionQueries.mobile },
        (context) => {
        const { motionOK, isMobile } = context.conditions as { motionOK: boolean; isMobile: boolean };
        const onResize = () => render();
        window.addEventListener("resize", onResize);

        if (!motionOK) {
          // Reduced motion: tanpa pin; peta statis level Jawa; tombol kota mengganti tampilan
          // langsung (crossfade kartu ≤ 0.18s).
          Object.assign(cam, javaCam());
          render();
          goTo.current = (contextSafe ?? ((fn) => fn))((id: string) => {
            const office = offices.find((o) => o.id === id);
            if (!office) return;
            Object.assign(cam, resolve(office));
            render();
            offices.forEach((o) => {
              const card = cardFor(o.id);
              if (card) gsap.to(card, { autoAlpha: o.id === id ? 1 : 0, duration: duration.fast });
            });
            setActiveCity(id);
          });
          flushPending();
          return () => {
            window.removeEventListener("resize", onResize);
            goTo.current = null;
          };
        }

        // ---- Motion: zoom kamera mengikuti scroll ----
        Object.assign(cam, overview());
        render();

        const land = root.querySelector<SVGUseElement>("[data-land]");
        const dots = q("[data-pin-dot]");
        const labels = q("[data-pin-label]");
        const connectors = Array.from(root.querySelectorAll<SVGLineElement>("[data-connector]"));
        const summary = root.querySelector<HTMLElement>("[data-summary]");

        // Intro (tidak di-scrub): garis pantai fade-in, pin jatuh berurutan.
        const intro = gsap.timeline({
          scrollTrigger: { trigger: stage, start: "top 80%", ...PLAY_ONCE },
        });
        if (land) intro.from(land, { opacity: 0, duration: duration.slow, ease: ease.out });
        intro.from(
          dots,
          { y: -28, autoAlpha: 0, duration: duration.base, ease: "back.out(2)", stagger: 0.12 },
          "-=0.5",
        );

        gsap.set(connectors, { scaleX: 0, transformOrigin: "0% 50%" });

        // Timeline hanya menggerakkan kamera dan garis penghubung. Visibilitas kartu, ringkasan,
        // cincin, dan label dihitung dari posisi playhead (syncOverlays) sehingga selalu benar
        // ke dua arah scroll.
        const tl = gsap.timeline({
          defaults: { ease: ease.move, duration: 1 },
          scrollTrigger: {
            trigger: stage,
            start: "top top",
            end: isMobile ? "+=400%" : "+=500%",
            pin: true,
            scrub: 0.6,
            invalidateOnRefresh: true,
            onRefresh: () => {
              render();
              syncOverlays();
            },
          },
        });

        tl.addLabel("overview")
          .to(cam, { cx: () => javaCam().cx, cy: () => javaCam().cy, w: () => javaCam().w })
          .to(connectors, { scaleX: 1, duration: 0.5, ease: ease.out, stagger: 0.15 }, "-=0.4")
          .addLabel("java");

        offices.forEach((office) => {
          tl.addLabel(`${office.id}-in`)
            .to(cam, focus(office))
            .addLabel(office.id)
            .to({}, { duration: 0.6 })
            .to({}, { duration: 0.25 })
            .addLabel(`${office.id}-out`);
        });
        tl.to(cam, { cx: () => overview().cx, cy: () => overview().cy, w: () => overview().w }).addLabel("end");

        const FADE_IN = 0.35;
        const FADE_OUT = 0.25;
        const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
        const label = (name: string) => tl.labels[name] ?? 0;
        const showCard = (el: HTMLElement | null, alpha: number) => {
          if (el) gsap.set(el, { autoAlpha: alpha, y: (1 - alpha) * 24 });
        };

        function syncOverlays() {
          const t = tl.time();
          let current: string | null = null;
          offices.forEach((office) => {
            const arrive = label(office.id);
            const out = label(`${office.id}-out`);
            const alpha = Math.min(clamp01((t - (arrive - FADE_IN)) / FADE_IN), clamp01((out - t) / FADE_OUT));
            showCard(cardFor(office.id), alpha);
            if (t >= label(`${office.id}-in`) && t < out) current = office.id;

            // Cincin: satu denyut saat tiba di kota, tidak berulang.
            ringsFor(office.id).forEach((ring, index) => {
              const p = (t - (arrive - FADE_IN) - index * 0.15) / 0.6;
              const inPulse = p > 0 && p < 1;
              gsap.set(ring, {
                autoAlpha: inPulse ? 0.9 * Math.sin(Math.PI * p) : 0,
                scale: 0.4 + 1.2 * clamp01(p),
              });
            });
          });
          const end = label("end");
          showCard(summary, clamp01((t - (end - FADE_IN)) / FADE_IN));
          // Mobile: label disembunyikan di overview, tampil mulai level Jawa.
          if (isMobile) gsap.set(labels, { autoAlpha: clamp01(t / label("java")) });
          setActiveCity(current);
        }

        tl.eventCallback("onUpdate", () => {
          render();
          syncOverlays();
        });
        syncOverlays();

        // ScrollTrigger.refresh() (mis. setelah font/gambar selesai dimuat) mengembalikan posisi
        // scroll dan memutus smooth scroll yang sedang berjalan — terjadi di Safari bila tombol
        // ditekan sebelum halaman selesai dimuat. Ulangi ke posisi label yang dihitung ulang.
        let pendingRefresh: (() => void) | null = null;
        let pendingTimer = 0;
        const clearPending = () => {
          if (pendingRefresh) ScrollTrigger.removeEventListener("refresh", pendingRefresh);
          window.clearTimeout(pendingTimer);
          pendingRefresh = null;
        };
        goTo.current = (id) => {
          const st = tl.scrollTrigger;
          if (!st) return;
          const scrollToLabel = () => window.scrollTo({ top: st.labelToScroll(id), behavior: "smooth" });
          clearPending();
          pendingRefresh = scrollToLabel;
          ScrollTrigger.addEventListener("refresh", pendingRefresh);
          pendingTimer = window.setTimeout(clearPending, 4000);
          scrollToLabel();
        };
        flushPending();

        return () => {
          clearPending();
          window.removeEventListener("resize", onResize);
          goTo.current = null;
          setActiveCity(null);
        };
      });
    },
    { scope },
  );

  const onCityClick = (event: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    // Tanpa JS tautan menuju kartu alamat di bawah peta.
    event.preventDefault();
    if (goTo.current) goTo.current(id);
    else pendingCity.current = id;
  };

  const stageVars = {
    "--cam-cx": JAVA_CLUSTER.cx,
    "--cam-cy": JAVA_CLUSTER.cy,
    // Default tanpa JS = skala "meet" untuk viewBox level Jawa 16:9.
    "--cam-k": `min(calc(100cqw / ${java.width}), calc(100cqh / ${java.height}))`,
    containerType: "size",
  } as React.CSSProperties;

  return (
    <div ref={scope} data-motion-managed="" className="relative">
      <div data-stage="" className="relative h-svh overflow-hidden" style={stageVars}>
        <svg
          data-map=""
          viewBox={viewBoxAttr(java)}
          preserveAspectRatio="xMidYMid meet"
          aria-hidden="true"
          className="absolute inset-0 h-full w-full"
        >
          {/* Garis grid tipis = garis kolom halaman (GridLines) yang terlihat di balik laut */}
          {/* Daratan dari file statis yang di-cache (juga dipakai <img> di Home); tidak diinline
              agar path 52 KB tidak terkirim tiga kali (HTML, payload RSC, bundle JS). */}
          <use data-land="" href={`${MAP_SRC}#land`} />
          <ConnectorLines offices={offices} />
        </svg>

        {/* Pin, cincin, label: HTML berukuran tetap di semua level zoom */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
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
              <span data-ring="" className="invisible absolute size-10 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-pin" />
              <span data-ring="" className="invisible absolute size-16 -translate-x-1/2 -translate-y-1/2 rounded-full border border-pin" />
              <span className="absolute -translate-x-1/2 -translate-y-1/2">
                <span
                  data-pin-dot=""
                  className={`block size-3.5 rounded-full border-2 border-surface bg-pin ${active === office.id ? "outline-2 outline-offset-2 outline-pin" : ""}`}
                />
              </span>
              <span data-pin-label="" className={`absolute flex flex-col whitespace-nowrap ${labelPlacement[office.id] ?? "left-full ml-3"}`}>
                <span className="rounded-control bg-paper/90 px-1.5 font-semibold text-ink">{office.city}</span>
                <span className="label-mono hidden rounded-control bg-paper/90 px-1.5 text-charcoal sm:block">
                  {office.type}
                </span>
              </span>
            </div>
          ))}
        </div>

        {/* Judul + navigasi kota */}
        <div className="site-container pointer-events-none absolute inset-x-0 top-0 flex flex-col gap-4 pt-[calc(var(--spacing-header)+1rem)] md:flex-row md:items-start md:justify-between">
          <div className="pointer-events-auto self-start bg-paper/90 p-3 md:p-4">
            <p className="label-mono mb-3 text-charcoal">{label}</p>
            <h2 id={titleId} className="text-h1">
              {officesCopy.title}
            </h2>
            <span aria-hidden="true" className="accent-rule mt-3" />
            <a
              href="#addresses"
              className="label-mono mt-3 inline-flex min-h-touch items-center text-charcoal underline-offset-4 hover:text-ink hover:underline"
            >
              {officesCopy.skipMap}
            </a>
          </div>
          <nav aria-label={officesCopy.citiesLabel} className="pointer-events-auto">
            <ul className="flex flex-wrap gap-2">
              {offices.map((office) => (
                <li key={office.id}>
                  <a
                    href={`#${office.id}`}
                    onClick={(event) => onCityClick(event, office.id)}
                    aria-current={active === office.id ? "true" : undefined}
                    className="inline-flex min-h-touch items-center rounded-control border border-ink bg-paper px-3 font-medium text-ink hover:bg-ink hover:text-paper aria-[current=true]:bg-ink aria-[current=true]:text-paper"
                  >
                    {office.city}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        {/* Kartu mengikuti playhead (duplikat dekoratif; daftar alamat HTML ada di bawah) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-4 bottom-4 md:inset-x-auto md:bottom-8 md:left-6 md:w-[24rem] lg:left-[max(1.5rem,calc((100vw_-_1600px)_/_2_+_1.5rem))]"
        >
          {offices.map((office) => (
            <div
              key={office.id}
              data-card={office.id}
              className="invisible absolute inset-x-0 bottom-0 border-l-[6px] border-orange bg-surface p-5"
            >
              <p className="label-mono text-charcoal">{office.type}</p>
              <p className="mt-1 text-h3">{office.city}</p>
              <p className="mt-3">{office.address}</p>
              <p className="mt-2">{office.phone}</p>
              <p className="label-mono mt-3 text-muted">
                {formatCoordinate(office)}
                {office.coordinatePrecision === "approximate-area" ? ` · ${officesCopy.approximate}` : ""}
              </p>
            </div>
          ))}
          <div data-summary="" className="invisible absolute inset-x-0 bottom-0 border-l-[6px] border-orange bg-surface p-5">
            <p className="label-mono text-charcoal">{officesCopy.summaryTitle}</p>
            <ul className="mt-2">
              {offices.map((office) => (
                <li key={office.id} className="flex items-baseline justify-between gap-4 border-b border-line py-2 last:border-b-0">
                  <span className="text-h3">{office.city}</span>
                  <span className="label-mono text-charcoal">{office.type}</span>
                </li>
              ))}
            </ul>
          </div>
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
