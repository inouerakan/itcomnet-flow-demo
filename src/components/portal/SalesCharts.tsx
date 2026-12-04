"use client";

import { useId, useState } from "react";
import { CaretDown } from "@phosphor-icons/react";
import {
  formatCompactIdr,
  formatIdr,
  formatPercent,
  formatShortAxisIdr,
  type ChartGranularity,
  type HeatmapRow,
  type ScopedBarPoint,
} from "@/lib/portal/data";
import { ChartExpandButton, ExpandableChartFrame } from "./ExpandableChartCard";
import { PORTAL_EASE, m } from "./PortalMotion";

interface SalesActivityChartProps {
  bars: ScopedBarPoint[];
  granularity?: ChartGranularity;
  avgSales: number;
  totalNettSales: number;
  peakLabel: string;
  selectedMonth: string | null;
  activeMonthLabel: string | null;
  onSelectMonth: (monthKey: string | null) => void;
  onResetScope?: () => void;
  compact?: boolean;
}

export function SalesActivityChart({
  bars,
  granularity = "month",
  avgSales,
  totalNettSales,
  peakLabel,
  selectedMonth,
  activeMonthLabel,
  onSelectMonth,
  onResetScope,
  compact = false,
}: SalesActivityChartProps) {
  const patternId = useId();
  const hoverPatternId = useId();
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [pinnedDayKey, setPinnedDayKey] = useState<string | null>(null);

  const safeBars = bars;
  const isDaily = granularity === "day";
  const maxNett = Math.max(...safeBars.map((b) => b.nettSales), avgSales, 1);
  const ceiling = maxNett * 1.12;
  const ticks = [ceiling, (ceiling * 2) / 3, ceiling / 3, 0];
  const avgPercent = Math.min(100, Math.max(0, (avgSales / ceiling) * 100));

  const compactTotal = formatCompactIdr(totalNettSales);
  const hoveredBar = hoveredKey
    ? safeBars.find((b) => b.key === hoveredKey)
    : undefined;
  const pinnedDayBar =
    isDaily && pinnedDayKey
      ? safeBars.find((b) => b.key === pinnedDayKey)
      : undefined;
  const selectedMonthBar =
    !isDaily && selectedMonth
      ? safeBars.find((b) => b.monthKey === selectedMonth)
      : undefined;
  const activeBar =
    hoveredBar ??
    pinnedDayBar ??
    selectedMonthBar ??
    safeBars.find((b) => b.isPeak) ??
    safeBars[0];

  const barCount = Math.max(1, safeBars.length);
  const isDense = barCount > 16;
  const isSparseCols = barCount <= 5;
  const hasActiveFilter = Boolean(activeMonthLabel || selectedMonth);

  function handleBarActivate(bar: ScopedBarPoint) {
    if (isDaily) {
      setPinnedDayKey((prev) => (prev === bar.key ? null : bar.key));
      return;
    }
    onSelectMonth(selectedMonth === bar.monthKey ? null : bar.monthKey);
  }

  function handleResetClick() {
    setPinnedDayKey(null);
    if (onResetScope) {
      onResetScope();
    } else {
      onSelectMonth(null);
    }
  }

  return (
    <ExpandableChartFrame
      ariaLabel={isDaily ? "Daily sales activity" : "Monthly sales activity"}
      className={`p-card flex flex-col justify-between ${
        compact ? "p-5 sm:p-6" : "h-full p-5 sm:p-6"
      }`}
    >
      {({ isExpanded, toggleExpanded }) => {
        const plotHeightClass = isExpanded
          ? "min-h-[260px] h-full"
          : compact
            ? "h-40"
            : "h-46";

        return (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="p-t14 p-ink font-semibold">Sales Activity</p>
                <div className="mt-2 flex items-baseline gap-2">
                  <p className="p-t28 p-ink font-bold tabular-nums">
                    <span>{compactTotal.prefix}</span>
                    <span>{compactTotal.main}</span>
                    <span className="p-muted font-semibold">
                      {compactTotal.suffix}
                    </span>
                  </p>
                </div>
                <p className="p-t11 p-muted mt-1">
                  {isDaily
                    ? pinnedDayBar
                      ? `Pinned day: ${pinnedDayBar.fullLabel} · Click bar again to unpin`
                      : `Daily breakdown (${activeMonthLabel ?? "Selected"}) · Click a bar to inspect day`
                    : activeMonthLabel
                      ? `Scope: ${activeMonthLabel} · Click a bar to drill down by month`
                      : "Full-year total (FY 2026) · Click a bar to filter month"}
                </p>
              </div>

              <div className="flex flex-col items-end gap-2.5">
                <div className="flex items-center gap-2">
                  {hasActiveFilter ? (
                    <button
                      type="button"
                      onClick={handleResetClick}
                      className="p-btn-sm cursor-pointer"
                    >
                      Show All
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
                  <ChartExpandButton
                    isExpanded={isExpanded}
                    onToggle={toggleExpanded}
                    label="Sales Activity"
                  />
                </div>

                <div className="p-t11 p-muted flex flex-wrap items-center gap-4">
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="inline-block h-2 w-2"
                      style={{
                        backgroundColor: "var(--p-accent)",
                        borderRadius: "9999px",
                      }}
                      aria-hidden="true"
                    />
                    Peak ({peakLabel})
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
                      {isDaily ? "Daily Nett" : `Active (${activeMonthLabel})`}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="inline-block h-2 w-2"
                        style={{
                          backgroundColor: "var(--p-muted)",
                          borderRadius: "9999px",
                        }}
                        aria-hidden="true"
                      />
                      Monthly Nett
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Bar chart area */}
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
              className={`grid grid-cols-[auto_1fr] grid-rows-[1fr_auto] gap-x-3 gap-y-2 ${
                isExpanded
                  ? "mt-5 min-h-0 flex-1"
                  : compact
                    ? "mt-4"
                    : "mt-5"
              }`}
            >
              <div
                className="p-t11 p-muted flex flex-col justify-between text-right leading-none tabular-nums"
                aria-hidden="true"
              >
                {ticks.map((t, idx) => (
                  <span key={idx}>{formatShortAxisIdr(t)}</span>
                ))}
              </div>

              <div
                className={`relative ${plotHeightClass} min-w-0 overflow-hidden border-b`}
                style={{ borderColor: "var(--p-border)" }}
              >
                  {[0, 33.33, 66.66, 100].map((pct) => (
                    <div
                      key={pct}
                      className="pointer-events-none absolute right-0 left-0 border-t"
                      style={{
                        bottom: `${pct}%`,
                        borderColor: "var(--p-border)",
                        opacity: 0.65,
                      }}
                    />
                  ))}

                  {avgSales > 0 && (
                    <div
                      className="pointer-events-none absolute right-0 left-0 z-10 flex items-center"
                      style={{ bottom: `${avgPercent}%` }}
                    >
                      <span className="p-avg-pill -translate-y-1/2 tabular-nums">
                        Avg. {formatShortAxisIdr(avgSales)}
                        {isDaily ? "/d" : ""}
                      </span>
                      <div
                        className="flex-1 -translate-y-1/2 border-t border-dashed"
                        style={{
                          borderColor: "var(--p-charcoal)",
                          opacity: 0.45,
                        }}
                      />
                    </div>
                  )}

                  <div
                    className={`relative z-0 grid h-full min-h-0 items-end pt-2 ${
                      isDense ? "gap-0.5 sm:gap-1" : "gap-1.5 sm:gap-2.5"
                    }`}
                    style={{
                      gridTemplateColumns: `repeat(${barCount}, minmax(0, 1fr))`,
                    }}
                  >
                    {safeBars.map((bar, idx) => {
                      const heightPct =
                        bar.nettSales > 0
                          ? Math.max(
                              8,
                              Math.min(100, (bar.nettSales / ceiling) * 100)
                            )
                          : 3;
                      const isSelected = isDaily
                        ? pinnedDayKey === bar.key
                        : selectedMonth === bar.monthKey;
                      const isPeakBar = bar.isPeak;
                      const isHovered = hoveredKey === bar.key;
                      const useHoverFill = isSelected || isHovered;

                      return (
                        <button
                          key={bar.key}
                          type="button"
                          onClick={() => handleBarActivate(bar)}
                          onMouseEnter={() => setHoveredKey(bar.key)}
                          onMouseLeave={() => setHoveredKey(null)}
                          onFocus={() => setHoveredKey(bar.key)}
                          onBlur={() => setHoveredKey(null)}
                          aria-pressed={isSelected}
                          aria-label={`${bar.fullLabel}: ${formatIdr(bar.nettSales)} (${bar.invoiceCount} invoice)`}
                          className="group relative flex h-full min-h-0 w-full cursor-pointer flex-col justify-end focus:outline-none"
                        >
                          <m.div
                            initial={{ scaleY: 0.2, opacity: 0.5 }}
                            animate={{ scaleY: 1, opacity: 1 }}
                            transition={{
                              duration: 0.26,
                              delay: Math.min(idx * 0.012, 0.16),
                              ease: PORTAL_EASE,
                            }}
                            className={`min-h-0 w-full overflow-hidden transition-all duration-150 ${
                              isSparseCols && !isExpanded ? "mx-auto max-w-[68px]" : ""
                            }`}
                            style={{
                              height: `${heightPct}%`,
                              transformOrigin: "bottom",
                              borderRadius: isDense ? "4px" : "8px",
                              backgroundColor: isPeakBar
                                ? "var(--p-accent)"
                                : undefined,
                            }}
                          >
                            {!isPeakBar && (
                              <svg
                                className="block h-full w-full"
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

              <div aria-hidden="true" />

              <div
                className={`p-t11 p-muted grid text-center ${
                  isDense ? "gap-0.5 sm:gap-1" : "gap-1.5 sm:gap-2.5"
                }`}
                style={{
                  gridTemplateColumns: `repeat(${barCount}, minmax(0, 1fr))`,
                }}
              >
                {safeBars.map((bar) => {
                  const isLabelActive = isDaily
                    ? pinnedDayKey === bar.key ||
                      (!pinnedDayKey && bar.isPeak)
                    : selectedMonth
                      ? selectedMonth === bar.monthKey
                      : bar.isPeak;

                  if (!bar.showTick) {
                    return (
                      <span
                        key={`tick-empty-${bar.key}`}
                        aria-hidden="true"
                        className="select-none"
                      />
                    );
                  }

                  return (
                    <button
                      key={`tick-${bar.key}`}
                      type="button"
                      onClick={() => handleBarActivate(bar)}
                      className={[
                        "cursor-pointer transition-colors focus:outline-none",
                        isDense
                          ? "overflow-visible whitespace-nowrap"
                          : "truncate",
                        isLabelActive
                          ? "p-ink font-semibold"
                          : "p-muted hover:text-[var(--p-ink)]",
                      ].join(" ")}
                    >
                      {bar.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {activeBar && (
              <div
                className="p-t12 p-muted mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3"
                style={{ borderColor: "var(--p-border)" }}
              >
                <span>
                  {isDaily ? "Date" : "Period"}{" "}
                  <strong className="p-ink font-semibold">
                    {activeBar.fullLabel}
                  </strong>
                </span>
                <span className="p-ink font-semibold tabular-nums">
                  {formatIdr(activeBar.nettSales)} · {activeBar.invoiceCount}{" "}
                  invoices
                </span>
              </div>
            )}
          </>
        );
      }}
    </ExpandableChartFrame>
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
    <ExpandableChartFrame
      ariaLabel="Annual target achievement"
      className="p-card flex h-full flex-col justify-between p-5 sm:p-6"
    >
      {({ isExpanded, toggleExpanded }) => (
        <>
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="p-t14 p-ink font-semibold">Sale Performance</p>
              <p className="p-t11 p-muted mt-0.5">
                Realization vs {activeMonthLabel ?? "FY 2026"} target
              </p>
            </div>
            <ChartExpandButton
              isExpanded={isExpanded}
              onToggle={toggleExpanded}
              label="Sale Performance"
            />
          </div>

          {/* Semi-circle 3-segment SVG Gauge matching Salesa */}
          <div className="my-3 flex flex-1 flex-col items-center justify-center">
            <div
              className={`relative w-full ${
                isExpanded ? "max-w-[380px]" : "max-w-[244px]"
              }`}
            >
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
                  of {formatCompactIdr(annualTarget).prefix}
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
                May Cut-Off ({formatPercent(cutoffRatio)})
              </span>
              <span className="p-muted whitespace-nowrap tabular-nums">
                {formatIdr(cutoffAchieved)}
              </span>
            </div>
          </div>
        </>
      )}
    </ExpandableChartFrame>
  );
}

interface SalesHeatmapProps {
  rows: HeatmapRow[];
  columns: string[];
  subtitle?: string;
}

const HEAT_CLASS: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: "p-heat-0",
  1: "p-heat-1",
  2: "p-heat-2",
  3: "p-heat-3",
  4: "p-heat-4",
};

export function SalesHeatmap({
  rows,
  columns,
  subtitle = "Bi-monthly sales revenue",
}: SalesHeatmapProps) {
  const [selectedInfo, setSelectedInfo] = useState<{
    salesPerson: string;
    bucketLabel: string;
    nettSales: number;
    invoiceCount: number;
  } | null>(null);

  const colCount = Math.max(1, columns.length);

  return (
    <ExpandableChartFrame
      ariaLabel="Sales team activity matrix"
      className="p-card flex h-full flex-col justify-between p-5 sm:p-6"
    >
      {({ isExpanded, toggleExpanded }) => (
        <>
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="p-t14 p-ink font-semibold">Active Team</p>
              <p className="p-t11 p-muted mt-0.5">{subtitle}</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="p-chip">5 Reps</span>
              <ChartExpandButton
                isExpanded={isExpanded}
                onToggle={toggleExpanded}
                label="Active Team"
              />
            </div>
          </div>

          <div
            className={`mt-4 flex flex-col justify-center space-y-2 ${
              isExpanded ? "mx-auto w-full max-w-3xl flex-1 space-y-3" : ""
            }`}
          >
            <div className="grid grid-cols-[72px_1fr] items-center gap-2">
              <span className="p-t10 p-muted font-medium">Team</span>
              <div
                className="p-t10 p-muted grid gap-1.5 text-center"
                style={{
                  gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))`,
                }}
              >
                {columns.map((col) => (
                  <span key={col} className="truncate">
                    {col}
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
                <div
                  className="grid gap-1.5"
                  style={{
                    gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))`,
                  }}
                >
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
                      className={`p-heat-cell w-full focus:outline-none ${
                        isExpanded
                          ? "h-12 sm:h-14"
                          : colCount <= 2
                            ? "mx-auto aspect-square max-h-11 max-w-[44px]"
                            : "aspect-square"
                      } ${HEAT_CLASS[cell.intensity]}`}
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
                <span className="p-muted">Hover over a cell</span>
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
        </>
      )}
    </ExpandableChartFrame>
  );
}
