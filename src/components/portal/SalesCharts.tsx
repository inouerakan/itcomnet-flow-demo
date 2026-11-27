"use client";

import { useId, useState } from "react";
import { CaretDown } from "@phosphor-icons/react";
import {
  formatCompactIdr,
  formatIdr,
  formatPercent,
  formatShortAxisIdr,
  type HeatmapRow,
  type MonthlyBarPoint,
} from "@/lib/portal/data";
import { PORTAL_EASE, m } from "./PortalMotion";

interface SalesActivityChartProps {
  bars: MonthlyBarPoint[];
  avgMonthlySales: number;
  totalNettSales: number;
  peakMonthLabel: string;
  selectedMonth: string | null;
  activeMonthLabel: string | null;
  onSelectMonth: (monthKey: string | null) => void;
  compact?: boolean;
}

export function SalesActivityChart({
  bars,
  avgMonthlySales,
  totalNettSales,
  peakMonthLabel,
  selectedMonth,
  activeMonthLabel,
  onSelectMonth,
  compact = false,
}: SalesActivityChartProps) {
  const patternId = useId();
  const hoverPatternId = useId();
  const [hoveredMonth, setHoveredMonth] = useState<MonthlyBarPoint | null>(null);

  const maxNett = Math.max(...bars.map((b) => b.nettSales), avgMonthlySales, 1);
  const ceiling = maxNett * 1.12;
  const ticks = [ceiling, (ceiling * 2) / 3, ceiling / 3, 0];
  const avgPercent = Math.min(100, Math.max(0, (avgMonthlySales / ceiling) * 100));

  const compactTotal = formatCompactIdr(totalNettSales);
  const selectedBar = selectedMonth
    ? bars.find((b) => b.monthKey === selectedMonth)
    : undefined;
  const activeBar = hoveredMonth ?? selectedBar ?? bars.find((b) => b.isPeak) ?? bars[0];

  return (
    <section
      aria-label="Aktivitas penjualan bulanan"
      className={`p-card flex flex-col justify-between ${
        compact ? "p-5 lg:h-[336px]" : "h-full p-5 sm:p-6"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="p-t14 p-ink font-semibold">Sales Activity</p>
          <div className="mt-2 flex items-baseline gap-2">
            <p className="p-t28 p-ink font-bold tabular-nums">
              <span>{compactTotal.prefix}</span>
              <span>{compactTotal.main}</span>
              <span className="p-muted font-semibold">{compactTotal.suffix}</span>
            </p>
          </div>
          <p className="p-t11 p-muted mt-1">
            {activeMonthLabel
              ? `Fokus ${activeMonthLabel} · Klik ulang batang untuk reset`
              : "Akumulasi setahun (FY 2026) · Klik batang untuk fokus bulan"}
          </p>
        </div>

        <div className="flex flex-col items-end gap-2.5">
          {selectedMonth ? (
            <button
              type="button"
              onClick={() => onSelectMonth(null)}
              className="p-btn-sm"
            >
              Tampilkan Semua
            </button>
          ) : (
            <div
              className="p-t12 p-ink inline-flex items-center gap-1.5 font-medium"
              style={{
                backgroundColor: "var(--p-bg)",
                borderRadius: "9999px",
                padding: "6px 12px",
              }}
            >
              <span>This Year (2026)</span>
              <CaretDown size={12} weight="bold" aria-hidden="true" />
            </div>
          )}
          <div className="p-t11 p-muted flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block h-2 w-2"
                style={{ backgroundColor: "var(--p-accent)", borderRadius: "9999px" }}
                aria-hidden="true"
              />
              Peak ({peakMonthLabel})
            </span>
            {activeMonthLabel ? (
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2 w-2"
                  style={{
                    backgroundColor: "var(--p-bar-hover-stripe)",
                    borderRadius: "9999px",
                  }}
                  aria-hidden="true"
                />
                Aktif ({activeMonthLabel})
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2 w-2"
                  style={{ backgroundColor: "var(--p-muted)", borderRadius: "9999px" }}
                  aria-hidden="true"
                />
                Monthly Nett
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Bar chart area */}
      <div className={`${compact ? "mt-3" : "mt-5"} flex gap-3`}>
        <div
          className={`p-t11 p-muted flex ${
            compact ? "h-36" : "h-52"
          } flex-col justify-between pb-6 text-right tabular-nums`}
          aria-hidden="true"
        >
          {ticks.map((t, idx) => (
            <span key={idx}>{formatShortAxisIdr(t)}</span>
          ))}
        </div>

        <div className="relative flex-1">
          <svg className="sr-only" aria-hidden="true">
            <defs>
              <pattern
                id={patternId}
                width="8"
                height="8"
                patternTransform="rotate(45 0 0)"
                patternUnits="userSpaceOnUse"
              >
                <rect width="8" height="8" fill="var(--p-bar-bg)" />
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="8"
                  stroke="var(--p-bar-stripe)"
                  strokeWidth="3"
                />
              </pattern>
              <pattern
                id={hoverPatternId}
                width="8"
                height="8"
                patternTransform="rotate(45 0 0)"
                patternUnits="userSpaceOnUse"
              >
                <rect width="8" height="8" fill="var(--p-bar-hover-bg)" />
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="8"
                  stroke="var(--p-bar-hover-stripe)"
                  strokeWidth="3"
                />
              </pattern>
            </defs>
          </svg>

          <div
            className={`relative ${compact ? "h-32" : "h-46"} border-b`}
            style={{ borderColor: "var(--p-border)" }}
          >
            {[0, 33.33, 66.66, 100].map((pct) => (
              <div
                key={pct}
                className="pointer-events-none absolute right-0 left-0 border-t"
                style={{ bottom: `${pct}%`, borderColor: "var(--p-border)", opacity: 0.65 }}
              />
            ))}

            {avgMonthlySales > 0 && (
              <div
                className="pointer-events-none absolute right-0 left-0 z-10 flex items-center"
                style={{ bottom: `${avgPercent}%` }}
              >
                <span className="p-avg-pill -translate-y-1/2 tabular-nums">
                  Avg. {formatShortAxisIdr(avgMonthlySales)}
                </span>
                <div
                  className="flex-1 -translate-y-1/2 border-t border-dashed"
                  style={{ borderColor: "var(--p-charcoal)", opacity: 0.45 }}
                />
              </div>
            )}

            <div className="relative z-0 grid h-full grid-cols-12 items-end gap-2 pt-2 sm:gap-3">
              {bars.map((bar, idx) => {
                const heightPct =
                  bar.nettSales > 0
                    ? Math.max(8, Math.min(100, (bar.nettSales / ceiling) * 100))
                    : 4;
                const isSelected = selectedMonth === bar.monthKey;
                const isPeakBar = bar.isPeak;
                const isHovered = hoveredMonth?.monthKey === bar.monthKey;
                const useHoverFill = isSelected || isHovered;

                return (
                  <button
                    key={bar.monthKey}
                    type="button"
                    onClick={() =>
                      onSelectMonth(isSelected ? null : bar.monthKey)
                    }
                    onMouseEnter={() => setHoveredMonth(bar)}
                    onMouseLeave={() => setHoveredMonth(null)}
                    onFocus={() => setHoveredMonth(bar)}
                    onBlur={() => setHoveredMonth(null)}
                    aria-pressed={isSelected}
                    aria-label={`${bar.label} 2026: ${formatIdr(bar.nettSales)} (${bar.invoiceCount} invoice)`}
                    className="group relative flex h-full w-full cursor-pointer flex-col justify-end focus:outline-none"
                  >
                    <m.div
                      initial={{ scaleY: 0.2, opacity: 0.5 }}
                      animate={{ scaleY: 1, opacity: 1 }}
                      transition={{
                        duration: 0.28,
                        delay: Math.min(idx * 0.015, 0.16),
                        ease: PORTAL_EASE,
                      }}
                      className="w-full overflow-hidden transition-all duration-150"
                      style={{
                        height: `${heightPct}%`,
                        transformOrigin: "bottom",
                        borderRadius: "8px",
                        backgroundColor: isPeakBar ? "var(--p-accent)" : undefined,
                      }}
                    >
                      {!isPeakBar && (
                        <svg
                          className="h-full w-full"
                          preserveAspectRatio="none"
                          aria-hidden="true"
                        >
                          <rect
                            width="100%"
                            height="100%"
                            fill={`url(#${useHoverFill ? hoverPatternId : patternId})`}
                          />
                        </svg>
                      )}
                    </m.div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="p-t11 p-muted mt-2 grid grid-cols-12 gap-2 text-center sm:gap-3">
            {bars.map((bar) => {
              const isLabelActive = selectedMonth
                ? selectedMonth === bar.monthKey
                : bar.isPeak;
              return (
                <span
                  key={bar.monthKey}
                  className={isLabelActive ? "p-ink font-semibold" : undefined}
                >
                  {bar.label}
                </span>
              );
            })}
          </div>
        </div>
      </div>

      {activeBar && (
        <div
          className="p-t12 p-muted mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3"
          style={{ borderColor: "var(--p-border)" }}
        >
          <span>
            Periode{" "}
            <strong className="p-ink font-semibold">
              {activeBar.label} 2026
            </strong>
          </span>
          <span className="p-ink font-semibold tabular-nums">
            {formatIdr(activeBar.nettSales)} · {activeBar.invoiceCount} invoice
          </span>
        </div>
      )}
    </section>
  );
}

interface TargetGaugeProps {
  achievedNett: number;
  annualTarget: number;
  ratio: number;
  cutoffAchieved: number;
  cutoffRatio: number;
  activeMonthLabel: string | null;
}

export function TargetGauge({
  achievedNett,
  annualTarget,
  ratio,
  cutoffAchieved,
  cutoffRatio,
  activeMonthLabel,
}: TargetGaugeProps) {
  const hatchId = useId();
  const clamped = Math.min(1, Math.max(0, ratio));
  // Soft peach buffer band directly ahead of active progress (matches Salesa 3-segment gauge)
  const softBuffer = Math.min(1, clamped + 0.09);

  const radius = 86;
  const arcLength = Math.PI * radius;
  const activeOffset = arcLength * (1 - clamped);
  const bufferOffset = arcLength * (1 - softBuffer);

  return (
    <section
      aria-label="Pencapaian target tahunan"
      className="p-card flex h-full flex-col justify-between p-5 sm:p-6"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="p-t14 p-ink font-semibold">Sale Performance</p>
          <p className="p-t11 p-muted mt-0.5">
            Realisasi terhadap target {activeMonthLabel ?? "FY 2026"}
          </p>
        </div>
      </div>

      {/* Semi-circle 3-segment SVG Gauge matching Salesa */}
      <div className="my-3 flex flex-col items-center">
        <div className="relative w-full max-w-[244px]">
          <svg
            viewBox="0 0 240 132"
            className="w-full overflow-visible"
            role="img"
            aria-label={`Pencapaian target ${formatPercent(ratio)}`}
          >
            <defs>
              <pattern
                id={hatchId}
                width="8"
                height="8"
                patternTransform="rotate(45 0 0)"
                patternUnits="userSpaceOnUse"
              >
                <rect width="8" height="8" fill="var(--p-surface-subtle)" />
                <line
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="8"
                  stroke="var(--p-border-strong)"
                  strokeOpacity="0.4"
                  strokeWidth="2.5"
                />
              </pattern>
            </defs>

            {/* Remainder hatched arc */}
            <path
              d="M 34 115 A 86 86 0 0 1 206 115"
              fill="none"
              stroke={`url(#${hatchId})`}
              strokeWidth="30"
              strokeLinecap="butt"
            />

            {/* Soft peach buffer band */}
            <m.path
              d="M 34 115 A 86 86 0 0 1 206 115"
              fill="none"
              stroke="var(--p-accent-soft)"
              strokeWidth="30"
              strokeDasharray={arcLength}
              initial={{ strokeDashoffset: arcLength }}
              animate={{ strokeDashoffset: bufferOffset }}
              transition={{ duration: 0.45, ease: PORTAL_EASE }}
            />

            {/* Main vibrant orange progress arc */}
            <m.path
              d="M 34 115 A 86 86 0 0 1 206 115"
              fill="none"
              stroke="var(--p-accent)"
              strokeWidth="30"
              strokeDasharray={arcLength}
              initial={{ strokeDashoffset: arcLength }}
              animate={{ strokeDashoffset: activeOffset }}
              transition={{ duration: 0.45, ease: PORTAL_EASE }}
            />
          </svg>

          <div className="absolute inset-x-0 bottom-0 flex flex-col items-center text-center">
            <span className="p-t32 p-ink font-bold tabular-nums">
              {Math.round(ratio * 100)}%
            </span>
            <span className="p-t11 p-muted mt-0.5">
              dari {formatCompactIdr(annualTarget).prefix}
              {formatCompactIdr(annualTarget).main}
              {formatCompactIdr(annualTarget).suffix}
            </span>
          </div>
        </div>
      </div>

      {/* Compact single-line 12px bottom legend */}
      <div
        className="space-y-2 border-t pt-3.5"
        style={{ borderColor: "var(--p-border)" }}
      >
        <div className="p-t12 flex items-center justify-between gap-2">
          <span className="p-charcoal inline-flex items-center gap-2 whitespace-nowrap font-medium">
            <span
              className="inline-block shrink-0"
              style={{
                width: "14px",
                height: "4px",
                borderRadius: "9999px",
                backgroundColor: "var(--p-accent)",
              }}
              aria-hidden="true"
            />
            Nett Sales {activeMonthLabel ?? "Jan–Nov"}
          </span>
          <span className="p-ink whitespace-nowrap font-semibold tabular-nums">
            {formatIdr(achievedNett)}
          </span>
        </div>
        <div className="p-t12 flex items-center justify-between gap-2">
          <span className="p-muted inline-flex items-center gap-2 whitespace-nowrap">
            <span
              className="inline-block shrink-0"
              style={{
                width: "14px",
                height: "4px",
                borderRadius: "9999px",
                backgroundColor: "var(--p-accent-soft)",
              }}
              aria-hidden="true"
            />
            Cut-Off Mei ({formatPercent(cutoffRatio)})
          </span>
          <span className="p-muted whitespace-nowrap tabular-nums">
            {formatIdr(cutoffAchieved)}
          </span>
        </div>
      </div>
    </section>
  );
}

interface SalesHeatmapProps {
  rows: HeatmapRow[];
  columns: string[];
}

const HEAT_CLASS: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: "p-heat-0",
  1: "p-heat-1",
  2: "p-heat-2",
  3: "p-heat-3",
  4: "p-heat-4",
};

export function SalesHeatmap({ rows, columns }: SalesHeatmapProps) {
  const [selectedInfo, setSelectedInfo] = useState<{
    salesPerson: string;
    bucketLabel: string;
    nettSales: number;
    invoiceCount: number;
  } | null>(null);

  return (
    <section
      aria-label="Matriks aktivitas tim sales"
      className="p-card flex h-full flex-col justify-between p-5 sm:p-6"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="p-t14 p-ink font-semibold">Active Team</p>
          <p className="p-t11 p-muted mt-0.5">Omzet tim per 2 bulan</p>
        </div>
        <span className="p-chip">5 Sales</span>
      </div>

      <div className="mt-4 space-y-2">
        <div className="grid grid-cols-[72px_1fr] items-center gap-2">
          <span className="p-t10 p-muted font-medium">Tim</span>
          <div className="p-t10 p-muted grid grid-cols-6 gap-1.5 text-center">
            {columns.map((col) => (
              <span key={col} className="truncate">
                {col.split("-")[0]}
              </span>
            ))}
          </div>
        </div>

        {rows.map((row) => (
          <div
            key={row.salesPerson}
            className="grid grid-cols-[72px_1fr] items-center gap-2"
          >
            <div
              className="p-t12 p-ink truncate font-medium"
              title={row.salesPerson}
            >
              {row.shortName}
            </div>
            <div className="grid grid-cols-6 gap-1.5">
              {row.cells.map((cell) => (
                <button
                  key={`${row.salesPerson}-${cell.bucketLabel}`}
                  type="button"
                  onMouseEnter={() =>
                    setSelectedInfo({
                      salesPerson: row.shortName,
                      bucketLabel: cell.bucketLabel,
                      nettSales: cell.nettSales,
                      invoiceCount: cell.invoiceCount,
                    })
                  }
                  onFocus={() =>
                    setSelectedInfo({
                      salesPerson: row.shortName,
                      bucketLabel: cell.bucketLabel,
                      nettSales: cell.nettSales,
                      invoiceCount: cell.invoiceCount,
                    })
                  }
                  aria-label={`${row.salesPerson} ${cell.bucketLabel}: ${formatIdr(cell.nettSales)}`}
                  className={`p-heat-cell aspect-square w-full focus:outline-none ${HEAT_CLASS[cell.intensity]}`}
                />
              ))}
            </div>
          </div>
        ))}
      </div>

      <div
        className="p-t11 mt-4 flex items-center justify-between gap-2 border-t pt-3"
        style={{ borderColor: "var(--p-border)" }}
      >
        {selectedInfo ? (
          <>
            <span className="p-ink truncate font-medium">
              {selectedInfo.salesPerson} · {selectedInfo.bucketLabel}
            </span>
            <span className="p-ink shrink-0 font-semibold tabular-nums">
              {formatIdr(selectedInfo.nettSales)} ({selectedInfo.invoiceCount})
            </span>
          </>
        ) : (
          <>
            <span className="p-muted">Arahkan kursor ke kotak</span>
            <div className="flex items-center gap-1" aria-hidden="true">
              <span className="p-heat-cell p-heat-0 h-2.5 w-2.5" />
              <span className="p-heat-cell p-heat-1 h-2.5 w-2.5" />
              <span className="p-heat-cell p-heat-2 h-2.5 w-2.5" />
              <span className="p-heat-cell p-heat-3 h-2.5 w-2.5" />
              <span className="p-heat-cell p-heat-4 h-2.5 w-2.5" />
            </div>
          </>
        )}
      </div>
    </section>
  );
}
