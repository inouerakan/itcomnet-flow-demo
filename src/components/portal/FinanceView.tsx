"use client";

import { useId, useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Check,
  CheckCircle,
  Eye,
  MagnifyingGlass,
  Receipt,
} from "@phosphor-icons/react";
import {
  DocumentPreviewModal,
  buildPoSupplierPreviewDoc,
  buildSjPreviewDoc,
  type PreviewDocPayload,
} from "./DocumentPreviewModal";
import {
  deriveB2bOrderFlowState,
  type SimulationOrderMetaMap,
} from "@/lib/portal/b2b-simulation";
import type { MissionOrderRecord } from "@/lib/portal/mission-orders";
import {
  buildCashInReceiptsLedger,
  buildUnifiedCashOutLedger,
  computeFinanceOverview,
  type CashInSettlementKind,
  type CashOutLedgerKind,
  type ScopedCashFlowPoint,
} from "@/lib/portal/finance";
import type { PurchaseOrderRecord } from "@/lib/portal/purchasing-inventory";
import { ChartExpandButton, ExpandableChartFrame } from "./ExpandableChartCard";
import {
  ResizableTh,
  TableColGroup,
  useResizableColumns,
} from "./ResizableTable";
import {
  DEFAULT_PERIOD_SCOPE,
  formatCompactIdr,
  formatIdr,
  formatPercent,
  formatShortAxisIdr,
  matchesPeriodScope,
  type InvoiceRecord,
  type PeriodScope,
  type PortalData,
} from "@/lib/portal/data";

interface FinanceViewProps {
  data: PortalData;
  purchaseOrders: PurchaseOrderRecord[];
  missions?: MissionOrderRecord[];
  orderMetaMap?: SimulationOrderMetaMap;
  hideCharts?: boolean;
  periodScope?: PeriodScope;
  onPeriodScopeChange?: (next: PeriodScope) => void;
  onSelectInvoice: (invoice: InvoiceRecord) => void;
  onTogglePurchasePaid: (poId: string) => void;
  onConfirmOrderBeres?: (missionId: string) => void;
  onIssueInvoiceFromMission?: (mission: MissionOrderRecord) => void;
}

type ChartHorizon = "full-year" | "h1";
type AllocationMode = "cash-in" | "cash-out";
type CashInStatusFilter = "received" | CashInSettlementKind;
type CashOutSourceFilter = "all" | CashOutLedgerKind | "unpaid-po";

const CASH_IN_DONUT_COLORS = [
  "var(--p-status-ok-text)",
  "var(--p-charcoal)",
  "var(--p-status-ok-border)",
] as const;

const CASH_OUT_DONUT_COLORS = [
  "var(--p-donut-1)",
  "var(--p-donut-2)",
  "var(--p-donut-5)",
] as const;

export function FinanceView({
  data,
  purchaseOrders,
  missions = [],
  orderMetaMap = {},
  hideCharts = false,
  periodScope: controlledPeriodScope,
  onPeriodScopeChange,
  onSelectInvoice,
  onTogglePurchasePaid,
  onConfirmOrderBeres,
  onIssueInvoiceFromMission,
}: FinanceViewProps) {
  const areaGradientId = useId();

  const [internalPeriodScope, setInternalPeriodScope] =
    useState<PeriodScope>(DEFAULT_PERIOD_SCOPE);
  const periodScope = controlledPeriodScope ?? internalPeriodScope;
  const setPeriodScope = onPeriodScopeChange ?? setInternalPeriodScope;
  const selectedMonth =
    periodScope.preset === "month" ? (periodScope.monthKey ?? null) : null;

  const [hoveredPointKey, setHoveredPointKey] = useState<string | null>(null);
  const [pinnedDayKey, setPinnedDayKey] = useState<string | null>(null);
  const [chartHorizon, setChartHorizon] = useState<ChartHorizon>("full-year");
  const [allocationMode, setAllocationMode] =
    useState<AllocationMode>("cash-in");

  const financeQueueMissions = useMemo(
    () =>
      missions.filter(
        (mItem) => mItem.status === "completed" || mItem.status === "invoiced"
      ),
    [missions]
  );

  const [activePanel, setActivePanel] = useState<
    "cash-in" | "cash-out" | "order-queue"
  >(financeQueueMissions.length > 0 ? "order-queue" : "cash-in");
  const [previewDoc, setPreviewDoc] = useState<PreviewDocPayload | null>(null);

  // Cash In filters (defaults to received funds only)
  const [cashInQuery, setCashInQuery] = useState("");
  const [cashInStatus, setCashInStatus] =
    useState<CashInStatusFilter>("received");

  // Cash Out filters
  const [cashOutQuery, setCashOutQuery] = useState("");
  const [cashOutFilter, setCashOutFilter] = useState<CashOutSourceFilter>("all");

  const overview = useMemo(
    () => computeFinanceOverview(data, purchaseOrders, periodScope),
    [data, purchaseOrders, periodScope]
  );

  const cashInLedger = useMemo(
    () => buildCashInReceiptsLedger(data.invoices),
    [data.invoices]
  );

  const cashOutLedger = useMemo(
    () => buildUnifiedCashOutLedger(data.fleetRecords, purchaseOrders),
    [data.fleetRecords, purchaseOrders]
  );

  // Visible points based on active PeriodScope (and optional H1 split when viewing Full Year)
  const isDaily = overview.scopedGranularity === "day";
  const visibleCashFlowPoints = useMemo(() => {
    if (periodScope.preset === "all" && chartHorizon === "h1") {
      return overview.scopedCashFlow.slice(0, 6);
    }
    return overview.scopedCashFlow;
  }, [overview.scopedCashFlow, periodScope.preset, chartHorizon]);

  const effectivePinnedDayKey = useMemo(() => {
    if (!isDaily || !pinnedDayKey) return null;
    return visibleCashFlowPoints.some((pt) => pt.key === pinnedDayKey)
      ? pinnedDayKey
      : null;
  }, [isDaily, pinnedDayKey, visibleCashFlowPoints]);

  function handleCashFlowPointClick(point: ScopedCashFlowPoint) {
    if (isDaily) {
      setPinnedDayKey((prev) => (prev === point.key ? null : point.key));
      return;
    }
    setPeriodScope(
      selectedMonth === point.monthKey
        ? DEFAULT_PERIOD_SCOPE
        : { preset: "month", monthKey: point.monthKey }
    );
  }

  // Filtered Cash In receipts
  const filteredCashInReceipts = useMemo(() => {
    const q = cashInQuery.trim().toLowerCase();
    return cashInLedger.filter((entry) => {
      if (
        periodScope.preset !== "all" &&
        !matchesPeriodScope(entry.date, periodScope)
      ) {
        return false;
      }
      if (cashInStatus === "received") {
        if (entry.cashInAmount <= 0) return false;
      } else if (entry.settlementKind !== cashInStatus) {
        return false;
      }
      if (!q) return true;
      return (
        entry.reference.toLowerCase().includes(q) ||
        entry.receivedFrom.toLowerCase().includes(q) ||
        entry.projectContext.toLowerCase().includes(q)
      );
    });
  }, [cashInLedger, periodScope, cashInStatus, cashInQuery]);

  // Count strictly Cash In entries (> 0) for tab pill label
  const receivedCashInTabCount = useMemo(() => {
    return cashInLedger.filter((entry) => {
      if (entry.cashInAmount <= 0) return false;
      if (
        periodScope.preset !== "all" &&
        !matchesPeriodScope(entry.date, periodScope)
      ) {
        return false;
      }
      return true;
    }).length;
  }, [cashInLedger, periodScope]);

  // Filtered Cash Out entries
  const filteredCashOutEntries = useMemo(() => {
    const q = cashOutQuery.trim().toLowerCase();
    return cashOutLedger.filter((entry) => {
      if (
        periodScope.preset !== "all" &&
        !matchesPeriodScope(entry.date, periodScope)
      ) {
        return false;
      }
      if (cashOutFilter === "unpaid-po") {
        if (entry.kind !== "purchasing-po" || entry.status !== "unpaid") {
          return false;
        }
      } else if (cashOutFilter !== "all" && entry.kind !== cashOutFilter) {
        return false;
      }
      if (!q) return true;
      return (
        entry.reference.toLowerCase().includes(q) ||
        entry.title.toLowerCase().includes(q) ||
        entry.subtitle.toLowerCase().includes(q) ||
        entry.category.toLowerCase().includes(q) ||
        entry.pic.toLowerCase().includes(q)
      );
    });
  }, [cashOutLedger, periodScope, cashOutFilter, cashOutQuery]);

  // Streamlined 5-column layout for Cash In
  const {
    colWidths: cashInCols,
    customTotalWidth: cashInTableWidth,
    startResize: startCashInResize,
    resetColumn: resetCashInCol,
  } = useResizableColumns([108, 168, 300, 150, 160]);

  const {
    colWidths: cashOutCols,
    customTotalWidth: cashOutTableWidth,
    startResize: startCashOutResize,
    resetColumn: resetCashOutCol,
  } = useResizableColumns([96, 130, 235, 130, 130, 120, 96, 108]);

  // SVG Area + Line chart geometry (viewBox 0 0 680 190)
  const chartGeom = useMemo(() => {
    const svgWidth = 680;
    const svgHeight = 190;
    const padTop = 14;
    const padBottom = 14;
    const usableH = svgHeight - padTop - padBottom;

    const maxVal = Math.max(
      ...visibleCashFlowPoints.map((pt) =>
        Math.max(pt.cashIn, pt.cashOutTotal)
      ),
      1
    );
    const ceiling = maxVal * 1.14;
    const count = Math.max(1, visibleCashFlowPoints.length);

    const coords = visibleCashFlowPoints.map((point, idx) => {
      const x = ((idx + 0.5) / count) * svgWidth;
      const yIn =
        padTop + usableH - (Math.max(0, point.cashIn) / ceiling) * usableH;
      const yOut =
        padTop +
        usableH -
        (Math.max(0, point.cashOutTotal) / ceiling) * usableH;
      return {
        point,
        x,
        yIn,
        yOut,
        xPct: (x / svgWidth) * 100,
        yInPct: (yIn / svgHeight) * 100,
        yOutPct: (yOut / svgHeight) * 100,
      };
    });

    const cashInLine = coords
      .map((c, idx) => `${idx === 0 ? "M" : "L"}${c.x.toFixed(1)},${c.yIn.toFixed(1)}`)
      .join(" ");
    const cashOutLine = coords
      .map((c, idx) => `${idx === 0 ? "M" : "L"}${c.x.toFixed(1)},${c.yOut.toFixed(1)}`)
      .join(" ");

    const baselineY = (padTop + usableH).toFixed(1);
    const cashInArea =
      coords.length > 0
        ? `${cashInLine} L${coords[coords.length - 1]!.x.toFixed(1)},${baselineY} L${coords[0]!.x.toFixed(1)},${baselineY} Z`
        : "";

    const ticks = [ceiling, (ceiling * 2) / 3, ceiling / 3, 0];

    return {
      svgWidth,
      svgHeight,
      padTop,
      usableH,
      coords,
      cashInLine,
      cashOutLine,
      cashInArea,
      ticks,
    };
  }, [visibleCashFlowPoints]);

  const activePoint: ScopedCashFlowPoint | undefined = useMemo(() => {
    const targetKey =
      hoveredPointKey ??
      effectivePinnedDayKey ??
      (!isDaily ? selectedMonth : null);
    if (!targetKey) return undefined;
    return visibleCashFlowPoints.find((p) => p.key === targetKey);
  }, [
    hoveredPointKey,
    effectivePinnedDayKey,
    isDaily,
    selectedMonth,
    visibleCashFlowPoints,
  ]);

  // Donut Chart geometry (viewBox 0 0 180 180)
  const donutRadius = 60;
  const donutCircumference = 2 * Math.PI * donutRadius;

  const allocationItems = useMemo(() => {
    if (allocationMode === "cash-in") {
      return overview.cashInByDivision.map((row, idx) => ({
        key: row.division,
        label: `${row.division} Division`,
        amount: row.cashIn,
        ratio: row.ratio,
        color:
          CASH_IN_DONUT_COLORS[idx % CASH_IN_DONUT_COLORS.length] ??
          "var(--p-charcoal)",
      }));
    }
    return overview.cashOutBySource.map((src, idx) => ({
      key: src.kind,
      label: src.label,
      amount: src.amount,
      ratio: src.ratio,
      color:
        CASH_OUT_DONUT_COLORS[idx % CASH_OUT_DONUT_COLORS.length] ??
        "var(--p-donut-5)",
    }));
  }, [allocationMode, overview.cashInByDivision, overview.cashOutBySource]);

  const donutSegments = useMemo(() => {
    const nonZero = allocationItems.filter((item) => item.ratio > 0);
    const gap = nonZero.length > 1 ? 4 : 0;
    const segments: Array<
      (typeof nonZero)[number] & { dashArray: string; dashOffset: number }
    > = [];
    let accumulated = 0;

    for (const item of nonZero) {
      const length = Math.max(0, item.ratio * donutCircumference - gap);
      segments.push({
        ...item,
        dashArray: `${length} ${donutCircumference}`,
        dashOffset: -accumulated,
      });
      accumulated += item.ratio * donutCircumference;
    }

    return segments;
  }, [allocationItems, donutCircumference]);

  const cashInCompact = formatCompactIdr(overview.totalCashIn);
  const cashOutCompact = formatCompactIdr(overview.totalCashOut);
  const netCompact = formatCompactIdr(Math.abs(overview.netCash));
  const arCompact = formatCompactIdr(overview.remainingReceivable);
  const apCompact = formatCompactIdr(overview.unpaidPoTotal);
  const allocCompact =
    allocationMode === "cash-in" ? cashInCompact : cashOutCompact;
  const netRatio =
    overview.totalCashIn > 0
      ? (overview.netCash / overview.totalCashIn) * 100
      : 0;

  return (
    <div className="min-w-0 space-y-5">
      {/* ═══════════════════════════════════════════════════════════
          TOP OVERVIEW ROW (8-col Line+Area Performance · 4-col Donut)
          ═══════════════════════════════════════════════════════════ */}
      {!hideCharts && (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* LEFT CARD: Cash Flow Performance (Line + Soft Area SVG) */}
        <ExpandableChartFrame
          ariaLabel="Cash flow performance chart"
          className="p-card flex flex-col justify-between p-5 sm:p-6 lg:col-span-8"
        >
          {({ isExpanded, toggleExpanded }) => {
            const pointCount = Math.max(1, visibleCashFlowPoints.length);
            const plotHeightClass = isExpanded ? "min-h-[260px] h-full" : "h-48";

            return (
              <>
                {/* Card Header */}
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="p-t14 p-ink font-semibold">
                      Cash Flow Performance
                    </p>

                    <div className="mt-2 flex flex-wrap items-baseline gap-2.5">
                      <span
                        className="p-t28 inline-flex items-center gap-1 font-bold tabular-nums"
                        style={{
                          color:
                            overview.netCash >= 0
                              ? "var(--p-status-ok-text)"
                              : "var(--p-accent)",
                        }}
                      >
                        {overview.netCash >= 0 ? (
                          <ArrowUpRight size={22} weight="bold" aria-hidden="true" />
                        ) : (
                          <ArrowDownRight size={22} weight="bold" aria-hidden="true" />
                        )}
                        <span>
                          {overview.netCash < 0 ? "-" : "+"}
                          {netCompact.prefix}
                          {netCompact.main}
                          <span className="font-semibold opacity-80">
                            {netCompact.suffix}
                          </span>
                        </span>
                      </span>

                      <span
                        className={
                          overview.netCash >= 0 ? "p-badge-ok" : "p-badge-warn"
                        }
                      >
                        {overview.netCash >= 0 ? "Net Surplus" : "Net Deficit"} (
                        {netRatio >= 0 ? "+" : ""}
                        {netRatio.toFixed(1)}%)
                      </span>
                    </div>

                    <p className="p-t11 p-muted mt-1.5 tabular-nums">
                      {overview.activeMonthLabel ? (
                        <span>
                          Focus:{" "}
                          <strong className="p-ink font-medium">
                            {overview.activeMonthLabel}
                          </strong>
                          {isDaily
                            ? " · Daily breakdown"
                            : " · Click point to drill down"}
                        </span>
                      ) : (
                        <span>
                          In{" "}
                          <strong className="p-ink font-medium">
                            {formatIdr(overview.totalCashIn)}
                          </strong>{" "}
                          vs Out{" "}
                          <strong className="p-ink font-medium">
                            {formatIdr(overview.totalCashOut)}
                          </strong>
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="flex flex-col items-end gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {periodScope.preset !== "all" && (
                        <button
                          type="button"
                          onClick={() => {
                            setPinnedDayKey(null);
                            setPeriodScope(DEFAULT_PERIOD_SCOPE);
                          }}
                          className="p-btn-sm cursor-pointer"
                        >
                          Show All
                        </button>
                      )}

                      {periodScope.preset === "all" && (
                        <>
                          <label className="sr-only" htmlFor="finance-chart-horizon">
                            Select chart period
                          </label>
                          <select
                            id="finance-chart-horizon"
                            value={chartHorizon}
                            onChange={(e) => {
                              setChartHorizon(e.target.value as ChartHorizon);
                            }}
                            className="p-t11 p-ink cursor-pointer rounded-full border px-3 py-1.5 font-medium focus:outline-none"
                            style={{
                              borderColor: "var(--p-border)",
                              backgroundColor: "var(--p-surface-subtle)",
                            }}
                          >
                            <option value="full-year">Full Year (2026)</option>
                            <option value="h1">H1 (Jan–Jun 2026)</option>
                          </select>
                        </>
                      )}

                      <ChartExpandButton
                        isExpanded={isExpanded}
                        onToggle={toggleExpanded}
                        label="Cash Flow Performance"
                      />
                    </div>

                    <div className="p-t11 p-muted flex flex-wrap items-center gap-3.5">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="inline-block h-2 w-2 rounded-xs"
                          style={{ backgroundColor: "var(--p-status-ok-text)" }}
                          aria-hidden="true"
                        />
                        Cash In
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="inline-block h-2 w-2 rounded-xs"
                          style={{ backgroundColor: "var(--p-accent)" }}
                          aria-hidden="true"
                        />
                        Cash Out
                      </span>
                    </div>
                  </div>
                </div>

                {/* Interactive SVG Area + Line Chart */}
                <div
                  className={`relative mt-3 pt-8 ${
                    isExpanded ? "flex min-h-0 flex-1 flex-col" : ""
                  }`}
                >
                  <div
                    className="pointer-events-none absolute top-0 right-0 left-0 flex h-7 items-center"
                    aria-live="polite"
                  >
                    {activePoint ? (
                      <div
                        className="p-t11 inline-flex max-w-full items-center gap-2.5 truncate rounded-full border px-3 py-1 tabular-nums"
                        style={{
                          borderColor: "var(--p-border)",
                          backgroundColor: "var(--p-surface-subtle)",
                        }}
                      >
                        <span className="p-ink font-semibold">
                          {activePoint.fullLabel}:
                        </span>
                        <span style={{ color: "var(--p-status-ok-text)" }}>
                          In {formatIdr(activePoint.cashIn)}
                        </span>
                        <span style={{ color: "var(--p-accent)" }}>
                          Out {formatIdr(activePoint.cashOutTotal)}
                        </span>
                        <span className="p-muted hidden sm:inline">
                          Net {activePoint.netCash >= 0 ? "+" : ""}
                          {formatIdr(activePoint.netCash)}
                        </span>
                      </div>
                    ) : (
                      <p className="p-t11 p-muted truncate">
                        {isDaily
                          ? "Hover or click any day to pin flow details"
                          : "Hover any point to inspect flow · Click to filter month"}
                      </p>
                    )}
                  </div>

                  <div
                    className={`grid grid-cols-[auto_1fr] grid-rows-[1fr_auto] gap-x-2.5 gap-y-1.5 ${
                      isExpanded ? "min-h-0 flex-1" : ""
                    }`}
                  >
                    {/* Y-Axis Labels */}
                    <div
                      className="p-t10 p-muted flex w-11 flex-col justify-between py-2 text-right leading-none tabular-nums"
                      aria-hidden="true"
                    >
                      {chartGeom.ticks.map((tick, idx) => (
                        <span key={idx}>{formatShortAxisIdr(tick)}</span>
                      ))}
                    </div>

                    {/* Plot Area */}
                    <div className={`relative ${plotHeightClass} min-w-0 w-full`}>
                        <svg
                          viewBox={`0 0 ${chartGeom.svgWidth} ${chartGeom.svgHeight}`}
                          preserveAspectRatio="none"
                          className="h-full w-full overflow-visible"
                          role="img"
                          aria-label={
                            isDaily
                              ? "Daily Cash In and Cash Out line and area chart"
                              : "Monthly Cash In and Cash Out line and area chart"
                          }
                        >
                          <defs>
                            <linearGradient
                              id={areaGradientId}
                              x1="0"
                              y1="0"
                              x2="0"
                              y2="1"
                            >
                              <stop
                                offset="0%"
                                stopColor="var(--p-status-ok-text)"
                                stopOpacity="0.22"
                              />
                              <stop
                                offset="100%"
                                stopColor="var(--p-status-ok-text)"
                                stopOpacity="0.01"
                              />
                            </linearGradient>
                          </defs>

                          {/* Horizontal Gridlines */}
                          {[0, 1, 2, 3].map((step) => {
                            const y =
                              chartGeom.padTop + (chartGeom.usableH * step) / 3;
                            return (
                              <line
                                key={step}
                                x1={0}
                                y1={y}
                                x2={chartGeom.svgWidth}
                                y2={y}
                                stroke="var(--p-border)"
                                strokeWidth="1"
                                strokeDasharray={step < 3 ? "3 3" : undefined}
                                vectorEffect="non-scaling-stroke"
                              />
                            );
                          })}

                          {/* Active/Hovered vertical guide */}
                          {chartGeom.coords.map(({ point, x }) => {
                            const isFocus =
                              hoveredPointKey === point.key ||
                              effectivePinnedDayKey === point.key ||
                              (!isDaily && selectedMonth === point.monthKey);
                            if (!isFocus) return null;
                            return (
                              <line
                                key={`guide-${point.key}`}
                                x1={x}
                                y1={chartGeom.padTop}
                                x2={x}
                                y2={chartGeom.padTop + chartGeom.usableH}
                                stroke="var(--p-border-strong)"
                                strokeWidth="1"
                                strokeDasharray="3 3"
                                vectorEffect="non-scaling-stroke"
                              />
                            );
                          })}

                          {/* Soft translucent gradient under Cash In */}
                          {chartGeom.cashInArea && (
                            <path
                              d={chartGeom.cashInArea}
                              fill={`url(#${areaGradientId})`}
                            />
                          )}

                          {/* Cash Out Line */}
                          {chartGeom.cashOutLine && (
                            <path
                              d={chartGeom.cashOutLine}
                              fill="none"
                              stroke="var(--p-accent)"
                              strokeWidth="2"
                              strokeLinejoin="round"
                              strokeLinecap="round"
                              vectorEffect="non-scaling-stroke"
                            />
                          )}

                          {/* Cash In Line */}
                          {chartGeom.cashInLine && (
                            <path
                              d={chartGeom.cashInLine}
                              fill="none"
                              stroke="var(--p-status-ok-text)"
                              strokeWidth="2.5"
                              strokeLinejoin="round"
                              strokeLinecap="round"
                              vectorEffect="non-scaling-stroke"
                            />
                          )}
                        </svg>

                        {/* Crisp circular HTML point markers (never stretched vertically at tall fullscreen ratios) */}
                        <div
                          className="pointer-events-none absolute inset-0"
                          aria-hidden="true"
                        >
                          {chartGeom.coords.map(({ point, xPct, yInPct, yOutPct }) => {
                            const isFocus =
                              hoveredPointKey === point.key ||
                              effectivePinnedDayKey === point.key ||
                              (!isDaily && selectedMonth === point.monthKey);
                            const outSizeClass = isFocus
                              ? "h-2.5 w-2.5"
                              : isDaily
                                ? "h-1.5 w-1.5"
                                : "h-2 w-2";
                            const inSizeClass = isFocus
                              ? "h-3 w-3"
                              : isDaily
                                ? "h-2 w-2"
                                : "h-2.5 w-2.5";

                            return (
                              <div key={`dots-${point.key}`}>
                                <span
                                  className={`absolute -translate-x-1/2 -translate-y-1/2 transition-transform ${outSizeClass}`}
                                  style={{
                                    left: `${xPct}%`,
                                    top: `${yOutPct}%`,
                                    borderRadius: "9999px",
                                    backgroundColor: "var(--p-surface)",
                                    border: "2px solid var(--p-accent)",
                                  }}
                                />
                                <span
                                  className={`absolute -translate-x-1/2 -translate-y-1/2 transition-transform ${inSizeClass}`}
                                  style={{
                                    left: `${xPct}%`,
                                    top: `${yInPct}%`,
                                    borderRadius: "9999px",
                                    backgroundColor: "var(--p-status-ok-text)",
                                    border: "1.5px solid var(--p-surface)",
                                  }}
                                />
                              </div>
                            );
                          })}
                        </div>

                        {/* Invisible column overlay for hover/click */}
                        <div
                          className="absolute inset-0 grid"
                          style={{
                            gridTemplateColumns: `repeat(${pointCount}, minmax(0, 1fr))`,
                          }}
                        >
                          {visibleCashFlowPoints.map((point) => {
                            const isSelected = isDaily
                              ? effectivePinnedDayKey === point.key
                              : selectedMonth === point.monthKey;
                            return (
                              <button
                                key={point.key}
                                type="button"
                                onClick={() => handleCashFlowPointClick(point)}
                                onMouseEnter={() => setHoveredPointKey(point.key)}
                                onMouseLeave={() => setHoveredPointKey(null)}
                                onFocus={() => setHoveredPointKey(point.key)}
                                onBlur={() => setHoveredPointKey(null)}
                                aria-pressed={isSelected}
                                aria-label={`${point.fullLabel}: Cash In ${formatIdr(point.cashIn)}, Cash Out ${formatIdr(point.cashOutTotal)}`}
                                className="h-full w-full cursor-pointer bg-transparent focus:outline-none"
                              />
                            );
                          })}
                        </div>
                      </div>

                      <div aria-hidden="true" />

                      {/* X-Axis Labels */}
                      <div
                        className="grid gap-1 text-center"
                        style={{
                          gridTemplateColumns: `repeat(${pointCount}, minmax(0, 1fr))`,
                        }}
                      >
                        {visibleCashFlowPoints.map((point) => {
                          if (!point.showTick) {
                            return (
                              <span
                                key={`lbl-empty-${point.key}`}
                                aria-hidden="true"
                                className="select-none"
                              />
                            );
                          }
                          const isSelected = isDaily
                            ? effectivePinnedDayKey === point.key
                            : selectedMonth === point.monthKey;
                          const isHovered = hoveredPointKey === point.key;
                          return (
                            <button
                              key={`lbl-${point.key}`}
                              type="button"
                              onClick={() => handleCashFlowPointClick(point)}
                              className={`p-t10 cursor-pointer rounded-full py-0.5 transition-colors ${
                                isDaily ? "overflow-visible whitespace-nowrap" : ""
                              }`}
                              style={{
                                backgroundColor: isSelected
                                  ? "var(--p-ink)"
                                  : isHovered
                                    ? "var(--p-surface-subtle)"
                                    : "transparent",
                                color: isSelected
                                  ? "var(--p-surface)"
                                  : "var(--p-muted)",
                                fontWeight: isSelected ? 600 : 400,
                              }}
                            >
                              {point.label}
                            </button>
                          );
                        })}
                      </div>
                  </div>
                </div>

                {/* Slim integrated summary strip */}
                <div
                  className="mt-4 grid grid-cols-2 gap-3 border-t pt-3.5 sm:grid-cols-4"
                  style={{ borderColor: "var(--p-border)" }}
                >
                  <div>
                    <p className="p-t10 p-muted uppercase tracking-wide">Cash In</p>
                    <p className="p-t13 p-ink mt-0.5 font-semibold tabular-nums">
                      {cashInCompact.prefix}
                      {cashInCompact.main}
                      <span className="p-muted font-normal">
                        {cashInCompact.suffix}
                      </span>
                    </p>
                  </div>
                  <div>
                    <p className="p-t10 p-muted uppercase tracking-wide">Cash Out</p>
                    <p className="p-t13 p-ink mt-0.5 font-semibold tabular-nums">
                      {cashOutCompact.prefix}
                      {cashOutCompact.main}
                      <span className="p-muted font-normal">
                        {cashOutCompact.suffix}
                      </span>
                    </p>
                  </div>
                  <div>
                    <p className="p-t10 p-muted uppercase tracking-wide">
                      Unpaid AR
                    </p>
                    <p className="p-t13 p-ink mt-0.5 font-semibold tabular-nums">
                      {arCompact.prefix}
                      {arCompact.main}
                      <span className="p-muted font-normal">{arCompact.suffix}</span>
                    </p>
                  </div>
                  <div>
                    <p className="p-t10 p-muted uppercase tracking-wide">
                      Unpaid Purchases ({overview.unpaidPoCount})
                    </p>
                    <p className="p-t13 p-ink mt-0.5 font-semibold tabular-nums">
                      {apCompact.prefix}
                      {apCompact.main}
                      <span className="p-muted font-normal">{apCompact.suffix}</span>
                    </p>
                  </div>
                </div>
              </>
            );
          }}
        </ExpandableChartFrame>

        {/* RIGHT CARD: Cash Allocation Donut + Internal Mode Switch */}
        <ExpandableChartFrame
          ariaLabel="Cash allocation donut breakdown"
          className="p-card flex flex-col justify-between p-5 sm:p-6 lg:col-span-4"
        >
          {({ isExpanded, toggleExpanded }) => (
            <>
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-baseline gap-2">
                    <h2 className="p-t14 p-ink font-semibold">Cash Allocation</h2>
                    <span className="p-t11 p-muted">
                      {overview.activeMonthLabel ?? "FY 2026"}
                    </span>
                  </div>
                  <ChartExpandButton
                    isExpanded={isExpanded}
                    onToggle={toggleExpanded}
                    label="Cash Allocation"
                  />
                </div>

                <div
                  className="p-seg-tabs w-full justify-center"
                  role="tablist"
                  aria-label="Allocation breakdown mode"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={allocationMode === "cash-in"}
                    data-active={allocationMode === "cash-in"}
                    onClick={() => setAllocationMode("cash-in")}
                    className="p-seg-tab flex-1 cursor-pointer text-center"
                  >
                    Cash In
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={allocationMode === "cash-out"}
                    data-active={allocationMode === "cash-out"}
                    onClick={() => setAllocationMode("cash-out")}
                    className="p-seg-tab flex-1 cursor-pointer text-center"
                  >
                    Cash Out
                  </button>
                </div>
              </div>

              {/* Center SVG Donut */}
              <div className="flex flex-1 items-center justify-center py-4">
                <div className={`relative ${isExpanded ? "h-64 w-64" : "h-44 w-44"}`}>
                  <svg
                    viewBox="0 0 180 180"
                    className="h-full w-full -rotate-90"
                    role="img"
                    aria-label={
                      allocationMode === "cash-in"
                        ? "Cash In breakdown by division"
                        : "Cash Out breakdown by source"
                    }
                  >
                    <circle
                      cx="90"
                      cy="90"
                      r={donutRadius}
                      fill="none"
                      stroke="var(--p-bg)"
                      strokeWidth="22"
                    />
                    {donutSegments.map((seg) => (
                      <circle
                        key={seg.key}
                        cx="90"
                        cy="90"
                        r={donutRadius}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth="22"
                        strokeDasharray={seg.dashArray}
                        strokeDashoffset={seg.dashOffset}
                        strokeLinecap="butt"
                      />
                    ))}
                  </svg>

                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-5 text-center">
                    <span className="p-t22 p-ink font-bold tabular-nums">
                      {donutSegments.length > 0 ? "100%" : "0%"}
                    </span>
                    <span className="p-t11 p-muted mt-0.5 tabular-nums">
                      {allocCompact.prefix}
                      {allocCompact.main}
                      {allocCompact.suffix}
                    </span>
                  </div>
                </div>
              </div>

              {/* Breakdown Legend Rows */}
              <div
                className="space-y-2 border-t pt-3"
                style={{ borderColor: "var(--p-border)" }}
              >
                {allocationItems.map((item) => (
                  <div
                    key={item.key}
                    className="p-t12 flex items-center justify-between gap-2"
                  >
                    <span className="p-charcoal flex min-w-0 items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-xs"
                        style={{ backgroundColor: item.color }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    <span className="p-ink shrink-0 font-semibold tabular-nums">
                      {formatPercent(item.ratio)}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </ExpandableChartFrame>
      </div>
      )}

      {/* ═══════════════════════════════════════════════════════════
          SEGMENTED PILL SWITCHER (Strict Focus: Cash In OR Cash Out)
          ═══════════════════════════════════════════════════════════ */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="p-seg-tabs"
          role="tablist"
          aria-label="Finance ledger focus"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activePanel === "order-queue"}
            data-active={activePanel === "order-queue"}
            onClick={() => setActivePanel("order-queue")}
            className="p-seg-tab cursor-pointer"
          >
            Order Queue ({financeQueueMissions.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activePanel === "cash-in"}
            data-active={activePanel === "cash-in"}
            onClick={() => setActivePanel("cash-in")}
            className="p-seg-tab cursor-pointer"
          >
            Cash In ({receivedCashInTabCount})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activePanel === "cash-out"}
            data-active={activePanel === "cash-out"}
            onClick={() => setActivePanel("cash-out")}
            className="p-seg-tab cursor-pointer"
          >
            Cash Out ({filteredCashOutEntries.length})
          </button>
        </div>

        {/* Active Panel Filters */}
        {activePanel === "order-queue" ? (
          <p className="p-t11 p-muted">
            Step 10–13 &amp; SELESAI — Step 13 hanya aktif jika ada PO Supplier.
          </p>
        ) : activePanel === "cash-in" ? (
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[220px]">
              <MagnifyingGlass
                size={15}
                className="p-muted pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={cashInQuery}
                onChange={(e) => setCashInQuery(e.target.value)}
                placeholder="Search payment ref, client, project..."
                aria-label="Search cash in receipts"
                className="p-t12 p-ink w-full border py-1.5 pr-3 pl-9 focus:outline-none"
                style={{
                  borderRadius: "9999px",
                  borderColor: "var(--p-border)",
                  backgroundColor: "var(--p-surface)",
                }}
              />
            </div>

            <div
              className="p-filter-group"
              role="group"
              aria-label="Filter Cash In settlement"
            >
              {(
                [
                  { id: "received", label: "All Received" },
                  { id: "settled", label: "Settled" },
                  { id: "partial", label: "Partial" },
                  { id: "unpaid", label: "Unpaid (Rp 0)" },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  data-active={cashInStatus === st.id}
                  onClick={() => setCashInStatus(st.id)}
                  className="p-filter-pill cursor-pointer"
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative min-w-[220px]">
              <MagnifyingGlass
                size={15}
                className="p-muted pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={cashOutQuery}
                onChange={(e) => setCashOutQuery(e.target.value)}
                placeholder="Search PO, vendor, plate, expense..."
                aria-label="Search cash out records"
                className="p-t12 p-ink w-full border py-1.5 pr-3 pl-9 focus:outline-none"
                style={{
                  borderRadius: "9999px",
                  borderColor: "var(--p-border)",
                  backgroundColor: "var(--p-surface)",
                }}
              />
            </div>

            <div
              className="p-filter-group"
              role="group"
              aria-label="Filter Cash Out source"
            >
              {(
                [
                  { id: "all", label: "All Sources" },
                  { id: "fleet-service", label: "Service" },
                  { id: "fleet-tax", label: "Tax" },
                  { id: "purchasing-po", label: "Purchasing PO" },
                  { id: "unpaid-po", label: "Unpaid PO" },
                ] as const
              ).map((src) => (
                <button
                  key={src.id}
                  type="button"
                  data-active={cashOutFilter === src.id}
                  onClick={() => setCashOutFilter(src.id)}
                  className="p-filter-pill cursor-pointer"
                >
                  {src.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ═══════════════════════════════════════════════════════════
          FOCUSED PANEL: STRICTLY CASH IN OR CASH OUT
          ═══════════════════════════════════════════════════════════ */}
      {activePanel === "order-queue" ? (
        <div className="space-y-3">
          {financeQueueMissions.length === 0 ? (
            <div className="p-card p-8 text-center">
              <Receipt size={26} className="p-muted mx-auto" aria-hidden="true" />
              <p className="p-t14 p-ink mt-3 font-semibold">
                Belum ada order berstatus &apos;Beres&apos; dari Pengadaan
              </p>
              <p className="p-t12 p-muted mt-1">
                Setelah Pengadaan &amp; Gudang menyelesaikan Step 9 (Kirim &amp; Tandai &apos;Beres&apos;), order otomatis muncul di antrean ini untuk diproses Step 10–13.
              </p>
            </div>
          ) : (
            financeQueueMissions.map((mission) => {
              const simMeta = orderMetaMap[mission.id];
              const flow = deriveB2bOrderFlowState({
                mission,
                meta: simMeta,
                purchaseOrders,
                invoices: data.invoices,
              });
              const poTotalSell = mission.lines.reduce(
                (s, l) => s + l.qtyRequested * l.unitSellPrice,
                0
              );

              return (
                <article
                  key={mission.id}
                  className="p-card space-y-3 p-5"
                  aria-label={`Antrean Keuangan ${mission.missionNo}`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="p-t14 p-ink font-semibold tabular-nums">
                          {mission.missionNo}
                        </span>
                        <span className="p-chip tabular-nums">
                          PO Client: {mission.clientPoNo}
                        </span>
                        {simMeta?.sjNo && (
                          <span className="p-chip tabular-nums">
                            {simMeta.sjNo}
                          </span>
                        )}
                        <span
                          className={
                            flow.step13Required ? "p-badge-warn" : "p-badge-ok"
                          }
                        >
                          {flow.step13Required
                            ? "Ada PO Supplier"
                            : "Stok Cukup (Tanpa PO Supplier)"}
                        </span>
                        {flow.isFinished ? (
                          <span className="p-badge-ok">SELESAI</span>
                        ) : (
                          <span className="p-badge-muted">
                            {flow.currentStepLabel}
                          </span>
                        )}
                      </div>

                      <p className="p-t13 p-ink font-medium">
                        {mission.clientName}
                        {mission.projectName ? (
                          <span className="p-muted font-normal">
                            {" "}
                            · {mission.projectName}
                          </span>
                        ) : null}
                      </p>
                      <p className="p-t11 p-muted tabular-nums">
                        Nilai PO Client (sebelum PPN):{" "}
                        <span className="p-ink font-semibold">
                          {formatIdr(poTotalSell)}
                        </span>
                        {flow.step13Required && (
                          <>
                            {" "}
                            · Total Tagihan Supplier:{" "}
                            <span className="p-ink font-semibold">
                              {formatIdr(flow.supplierPoTotal)}
                            </span>
                          </>
                        )}
                      </p>
                    </div>

                    {/* Step 10–13 Action Controls */}
                    <div className="flex flex-wrap items-center gap-2">
                      {simMeta?.sjNo && (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewDoc(buildSjPreviewDoc(mission, simMeta))
                          }
                          className="p-btn-sm inline-flex cursor-pointer items-center gap-1.5"
                        >
                          <Eye size={13} aria-hidden="true" />
                          <span>Preview SJ</span>
                        </button>
                      )}
                      {flow.linkedSupplierPos[0] && (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewDoc(
                              buildPoSupplierPreviewDoc(
                                flow.linkedSupplierPos[0]!
                              )
                            )
                          }
                          className="p-btn-sm inline-flex cursor-pointer items-center gap-1.5"
                        >
                          <Eye size={13} aria-hidden="true" />
                          <span>Preview PO</span>
                        </button>
                      )}
                      {/* Step 10: Confirm Beres */}
                      {!flow.isFinanceConfirmed && onConfirmOrderBeres && (
                        <button
                          type="button"
                          onClick={() => onConfirmOrderBeres(mission.id)}
                          className="p-btn-save cursor-pointer"
                        >
                          <Check size={14} weight="bold" aria-hidden="true" />
                          <span>Step 10: Konfirmasi &apos;Beres&apos;</span>
                        </button>
                      )}

                      {/* Step 11: Issue Invoice */}
                      {flow.isFinanceConfirmed &&
                        !flow.clientInvoiceIssued &&
                        onIssueInvoiceFromMission && (
                          <button
                            type="button"
                            onClick={() => onIssueInvoiceFromMission(mission)}
                            className="p-btn-save cursor-pointer"
                          >
                            <Receipt size={14} weight="bold" aria-hidden="true" />
                            <span>Step 11: Terbitkan Invoice</span>
                          </button>
                        )}

                      {/* Step 12: Record Client Payment */}
                      {flow.linkedInvoice && !flow.clientInvoicePaid && (
                        <button
                          type="button"
                          onClick={() => onSelectInvoice(flow.linkedInvoice!)}
                          className="p-btn-save cursor-pointer"
                        >
                          <span>Step 12: Catat Pembayaran Client</span>
                          <ArrowUpRight size={13} aria-hidden="true" />
                        </button>
                      )}

                      {flow.linkedInvoice && flow.clientInvoicePaid && (
                        <button
                          type="button"
                          onClick={() => onSelectInvoice(flow.linkedInvoice!)}
                          className="p-btn-sm inline-flex cursor-pointer items-center gap-1"
                        >
                          <CheckCircle size={13} weight="fill" aria-hidden="true" />
                          <span>Invoice Lunas ({flow.linkedInvoice.invNo})</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Step 13 Conditional Supplier Payment Row */}
                  <div
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5"
                    style={{
                      borderColor: "var(--p-border)",
                      backgroundColor: "var(--p-surface-subtle)",
                    }}
                  >
                    <div className="p-t11 flex flex-wrap items-center gap-2">
                      <span className="p-ink font-semibold">
                        Step 13 — Tagihan Supplier:
                      </span>
                      {!flow.step13Required ? (
                        <span className="p-badge-muted">
                          Tidak Diperlukan (Stok Cukup)
                        </span>
                      ) : flow.allSupplierPosPaid ? (
                        <span className="p-badge-ok">
                          Lunas ({flow.linkedSupplierPos.length} PO Supplier)
                        </span>
                      ) : (
                        <span className="p-badge-warn">
                          Aktif — Belum Dibayar
                        </span>
                      )}
                    </div>

                    {flow.step13Required && (
                      <div className="flex flex-wrap items-center gap-2">
                        {flow.linkedSupplierPos.map((po) => (
                          <button
                            key={po.id}
                            type="button"
                            onClick={() => onTogglePurchasePaid(po.id)}
                            className={
                              po.paymentStatus === "paid"
                                ? "p-btn-sm cursor-pointer"
                                : "p-btn-save cursor-pointer"
                            }
                          >
                            {po.paymentStatus === "paid"
                              ? `${po.poNo} (Paid)`
                              : `Bayar ${po.poNo} (${formatIdr(po.grandTotal)})`}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>
      ) : activePanel === "cash-in" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="p-card p-4">
              <p className="p-t11 p-muted">Total Cash Received</p>
              <p className="p-t18 p-ink mt-1 font-bold tabular-nums">
                {formatIdr(overview.totalCashIn)}
              </p>
              <p className="p-t11 p-muted mt-0.5 tabular-nums">
                {overview.lunasCount + overview.partialCount} cash-in receipts (
                {formatPercent(overview.collectionRate)} collection rate)
              </p>
            </div>
            <div className="p-card p-4">
              <p className="p-t11 p-muted">Settled Payments</p>
              <p className="p-t18 p-ink mt-1 font-bold tabular-nums">
                {formatIdr(overview.lunasTotal)}
              </p>
              <p className="p-t11 p-muted mt-0.5 tabular-nums">
                {overview.lunasCount} fully settled receipts
              </p>
            </div>
            <div className="p-card p-4">
              <p className="p-t11 p-muted">Partial Collections</p>
              <p className="p-t18 p-ink mt-1 font-bold tabular-nums">
                {formatIdr(overview.partialTotal)}
              </p>
              <p className="p-t11 p-muted mt-0.5 tabular-nums">
                {overview.partialCount} partial receipts ·{" "}
                {overview.unpaidInvoiceCount} unpaid ({formatIdr(overview.remainingReceivable)} AR)
              </p>
            </div>
          </div>

          <div className="p-card flex flex-col justify-between overflow-hidden">
            <div className="h-[452px] overflow-auto">
              <table
                className="w-full table-fixed border-collapse text-left max-sm:min-w-[640px]"
                style={
                  cashInTableWidth
                    ? {
                        width: `${cashInTableWidth}px`,
                        minWidth: `${cashInTableWidth}px`,
                      }
                    : undefined
                }
              >
                <TableColGroup widths={cashInCols} />
                <thead>
                  <tr
                    className="p-table-head sticky top-0 z-10 border-b"
                    style={{ borderColor: "var(--p-border)" }}
                  >
                    <ResizableTh
                      index={0}
                      onStartResize={startCashInResize}
                      onReset={resetCashInCol}
                      className="px-3.5 py-2.5 font-medium"
                    >
                      Date
                    </ResizableTh>
                    <ResizableTh
                      index={1}
                      onStartResize={startCashInResize}
                      onReset={resetCashInCol}
                      className="px-3.5 py-2.5 font-medium"
                    >
                      Payment Ref
                    </ResizableTh>
                    <ResizableTh
                      index={2}
                      onStartResize={startCashInResize}
                      onReset={resetCashInCol}
                      className="px-3.5 py-2.5 font-medium"
                    >
                      Received From
                    </ResizableTh>
                    <ResizableTh
                      index={3}
                      onStartResize={startCashInResize}
                      onReset={resetCashInCol}
                      className="px-3.5 py-2.5 text-center font-medium"
                    >
                      Settlement
                    </ResizableTh>
                    <ResizableTh
                      index={4}
                      resizable={false}
                      onStartResize={startCashInResize}
                      onReset={resetCashInCol}
                      className="px-3.5 py-2.5 text-right font-medium"
                    >
                      Cash In
                    </ResizableTh>
                  </tr>
                </thead>
                <tbody className="p-table-body">
                  {filteredCashInReceipts.map((entry) => (
                    <tr
                      key={entry.id}
                      title="Click to inspect source invoice breakdown"
                      onClick={() => onSelectInvoice(entry.sourceInvoice)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onSelectInvoice(entry.sourceInvoice);
                        }
                      }}
                      tabIndex={0}
                      className="cursor-pointer transition-colors hover:bg-[var(--p-surface-hover)]"
                    >
                      <td className="p-t12 p-muted truncate px-3.5 py-2.5 tabular-nums">
                        {entry.date}
                      </td>
                      <td className="px-3.5 py-2.5">
                        <div className="flex items-center gap-2">
                          <span className="p-t12 p-ink truncate font-medium tabular-nums">
                            {entry.reference}
                          </span>
                          <span className="p-chip shrink-0">
                            {entry.division}
                          </span>
                        </div>
                      </td>
                      <td className="px-3.5 py-2.5">
                        <p className="p-t12 p-ink truncate font-medium">
                          {entry.receivedFrom}
                        </p>
                        <p className="p-t10 p-muted truncate">
                          {entry.projectContext}
                        </p>
                      </td>
                      <td className="px-3.5 py-2.5 text-center">
                        {entry.settlementKind === "settled" ? (
                          <span className="p-badge-ok">Settled</span>
                        ) : entry.settlementKind === "partial" ? (
                          <span className="p-chip tabular-nums">
                            Partial · {entry.collectionPercent}%
                          </span>
                        ) : (
                          <span className="p-badge-warn">Unpaid (Rp 0)</span>
                        )}
                      </td>
                      <td
                        className="p-t12 truncate px-3.5 py-2.5 text-right font-semibold tabular-nums"
                        style={{
                          color:
                            entry.cashInAmount > 0
                              ? "var(--p-status-ok-text)"
                              : "var(--p-muted)",
                        }}
                      >
                        {entry.cashInAmount > 0
                          ? `+${formatIdr(entry.cashInAmount)}`
                          : formatIdr(0)}
                      </td>
                    </tr>
                  ))}
                  {filteredCashInReceipts.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="p-t13 p-muted px-4 py-36 text-center"
                      >
                        No Cash In receipts match the selected filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div
              className="p-t11 p-muted flex items-center justify-between border-t px-4 py-2.5"
              style={{
                borderColor: "var(--p-border)",
                backgroundColor: "var(--p-surface-subtle)",
              }}
            >
              <span className="tabular-nums">
                Showing {filteredCashInReceipts.length} receipts · Scroll to inspect all
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="p-card p-4">
              <p className="p-t11 p-muted">Operational &amp; Fleet Service</p>
              <p className="p-t18 p-ink mt-1 font-bold tabular-nums">
                {formatIdr(overview.cashOutService)}
              </p>
              <p className="p-t11 p-muted mt-0.5 tabular-nums">
                {overview.cashOutServiceCount} service, fuel &amp; toll logs
              </p>
            </div>
            <div className="p-card p-4">
              <p className="p-t11 p-muted">Vehicle &amp; Operational Tax</p>
              <p className="p-t18 p-ink mt-1 font-bold tabular-nums">
                {formatIdr(overview.cashOutTax)}
              </p>
              <p className="p-t11 p-muted mt-0.5 tabular-nums">
                {overview.cashOutTaxCount} tax entries
              </p>
            </div>
            <div className="p-card p-4">
              <p className="p-t11 p-muted">Purchasing (Paid)</p>
              <p className="p-t18 p-ink mt-1 font-bold tabular-nums">
                {formatIdr(overview.cashOutPoPaid)}
              </p>
              <p className="p-t11 p-muted mt-0.5 tabular-nums">
                {overview.cashOutPoPaidCount} paid ·{" "}
                {overview.unpaidPoCount} unpaid ({formatIdr(overview.unpaidPoTotal)})
              </p>
            </div>
          </div>

          <div className="p-card flex flex-col justify-between overflow-hidden">
            <div className="h-[452px] overflow-auto">
              <table
                className="w-full table-fixed border-collapse text-left max-sm:min-w-[740px]"
                style={
                  cashOutTableWidth
                    ? {
                        width: `${cashOutTableWidth}px`,
                        minWidth: `${cashOutTableWidth}px`,
                      }
                    : undefined
                }
              >
                <TableColGroup widths={cashOutCols} />
                <thead>
                  <tr
                    className="p-table-head sticky top-0 z-10 border-b"
                    style={{ borderColor: "var(--p-border)" }}
                  >
                    <ResizableTh
                      index={0}
                      onStartResize={startCashOutResize}
                      onReset={resetCashOutCol}
                      className="px-3 py-2.5 font-medium"
                    >
                      Date
                    </ResizableTh>
                    <ResizableTh
                      index={1}
                      onStartResize={startCashOutResize}
                      onReset={resetCashOutCol}
                      className="px-3 py-2.5 font-medium"
                    >
                      Ref / PO / Plate
                    </ResizableTh>
                    <ResizableTh
                      index={2}
                      onStartResize={startCashOutResize}
                      onReset={resetCashOutCol}
                      className="px-3 py-2.5 font-medium"
                    >
                      Description / Vendor
                    </ResizableTh>
                    <ResizableTh
                      index={3}
                      onStartResize={startCashOutResize}
                      onReset={resetCashOutCol}
                      className="px-3 py-2.5 font-medium"
                    >
                      Category
                    </ResizableTh>
                    <ResizableTh
                      index={4}
                      onStartResize={startCashOutResize}
                      onReset={resetCashOutCol}
                      className="px-3 py-2.5 font-medium"
                    >
                      PIC / Unit
                    </ResizableTh>
                    <ResizableTh
                      index={5}
                      onStartResize={startCashOutResize}
                      onReset={resetCashOutCol}
                      className="px-3 py-2.5 text-right font-medium"
                    >
                      Amount
                    </ResizableTh>
                    <ResizableTh
                      index={6}
                      onStartResize={startCashOutResize}
                      onReset={resetCashOutCol}
                      className="px-3 py-2.5 text-center font-medium"
                    >
                      Status
                    </ResizableTh>
                    <ResizableTh
                      index={7}
                      resizable={false}
                      onStartResize={startCashOutResize}
                      onReset={resetCashOutCol}
                      className="px-3 py-2.5 text-right font-medium"
                    >
                      Action
                    </ResizableTh>
                  </tr>
                </thead>
                <tbody className="p-table-body">
                  {filteredCashOutEntries.map((entry) => (
                    <tr
                      key={entry.id}
                      className={
                        entry.status === "unpaid" ? "p-row-terbit" : undefined
                      }
                    >
                      <td className="p-t12 p-muted truncate px-3 py-2.5 tabular-nums">
                        {entry.date}
                      </td>
                      <td className="p-t12 p-ink truncate px-3 py-2.5 font-medium tabular-nums">
                        {entry.reference}
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="p-t12 p-ink truncate font-medium">
                          {entry.title}
                        </p>
                        <p className="p-t10 p-muted truncate">
                          {entry.subtitle}
                        </p>
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="p-chip">{entry.category}</span>
                      </td>
                      <td className="p-t12 p-charcoal truncate px-3 py-2.5">
                        {entry.pic}
                      </td>
                      <td className="p-t12 p-ink truncate px-3 py-2.5 text-right font-semibold tabular-nums">
                        {formatIdr(entry.amount)}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <span
                          className={
                            entry.status === "paid"
                              ? "p-badge-ok"
                              : "p-badge-warn"
                          }
                        >
                          {entry.status === "paid" ? "Paid" : "Unpaid"}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {entry.poId ? (
                          <button
                            type="button"
                            onClick={() => onTogglePurchasePaid(entry.poId!)}
                            className="p-btn-sm cursor-pointer"
                          >
                            {entry.status === "paid"
                              ? "Set Unpaid"
                              : "Mark Paid"}
                          </button>
                        ) : (
                          <span className="p-t11 p-muted">Recorded</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {filteredCashOutEntries.length === 0 && (
                    <tr>
                      <td
                        colSpan={8}
                        className="p-t13 p-muted px-4 py-36 text-center"
                      >
                        No Cash Out records match the selected filters.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            <div
              className="p-t11 p-muted flex items-center justify-between border-t px-4 py-2.5"
              style={{
                borderColor: "var(--p-border)",
                backgroundColor: "var(--p-surface-subtle)",
              }}
            >
              <span className="tabular-nums">
                Showing {filteredCashOutEntries.length} entries · Scroll to inspect all
              </span>
            </div>
          </div>
        </div>
      )}

      <DocumentPreviewModal
        doc={previewDoc}
        onClose={() => setPreviewDoc(null)}
      />
    </div>
  );
}
