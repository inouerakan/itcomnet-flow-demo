"use client";

import { useMemo, useState } from "react";
import {
  ArrowDownRight,
  ArrowUpRight,
  Bank,
  Package,
  Receipt,
  Truck,
  Wallet,
} from "@phosphor-icons/react";
import {
  DEFAULT_PERIOD_SCOPE,
  formatCompactIdr,
  formatIdr,
  formatPercent,
  formatShortAxisIdr,
  matchesPeriodScope,
  type PeriodScope,
} from "@/lib/portal/data";
import type { SimulationOrderMetaMap } from "@/lib/portal/b2b-simulation";
import type { FinanceOverview } from "@/lib/portal/finance";
import type { MissionOrderRecord } from "@/lib/portal/mission-orders";
import {
  PO_CATEGORY_OPTIONS,
  calculateVendorOnTimeDeliveryRate,
  getLowStockItems,
  getWarehouseDistribution,
  type InventoryLot,
  type PoCategory,
  type PurchaseOrderRecord,
} from "@/lib/portal/purchasing-inventory";
import { ChartExpandButton, ExpandableChartFrame } from "./ExpandableChartCard";
import { PORTAL_STAGGER_CONTAINER, PORTAL_STAGGER_ITEM, m } from "./PortalMotion";

const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/* ═══════════════════════════════════════════════════════════════════════
   1. SALES OVERVIEW (Inspired by Editorial Pixel/Block Matrix + Thin Stems)
   - Row 1: 4 compact KPI cards with mini vertical sparkline bars
   - Row 2: 8-col Stacked Pixel/Block Pipeline Matrix + 4-col Capsule Stem Chart
   ═══════════════════════════════════════════════════════════════════════ */

function MiniSparklineBars({
  values,
  highlightColor,
}: {
  values: readonly number[];
  highlightColor: string;
}) {
  const safe = values.length > 0 ? values : [1, 2, 1, 3, 2, 1];
  const max = Math.max(...safe, 1);
  return (
    <div
      className="flex h-8 shrink-0 items-end gap-[3px]"
      aria-hidden="true"
    >
      {safe.map((val, idx) => {
        const pct = Math.max(18, Math.round((val / max) * 100));
        const isMax = val === max && max > 0;
        return (
          <span
            key={idx}
            className="w-[3px] rounded-full transition-all"
            style={{
              height: `${pct}%`,
              backgroundColor: isMax ? highlightColor : "var(--p-bar-stripe)",
              opacity: isMax ? 1 : 0.65,
            }}
          />
        );
      })}
    </div>
  );
}

export function SalesOverviewCharts({
  missions,
  orderMetaMap = {},
  periodScope = DEFAULT_PERIOD_SCOPE,
}: {
  missions: readonly MissionOrderRecord[];
  orderMetaMap?: SimulationOrderMetaMap;
  periodScope?: PeriodScope;
}) {
  const [hoveredStageKey, setHoveredStageKey] = useState<string | null>(null);
  const [hoveredDivKey, setHoveredDivKey] = useState<string | null>(null);

  const scoped = useMemo(
    () =>
      periodScope.preset === "all"
        ? missions
        : missions.filter((mItem) =>
            matchesPeriodScope(mItem.requestDate, periodScope)
          ),
    [missions, periodScope]
  );

  const stats = useMemo(() => {
    const stages = [
      { key: "draft", label: "Draft", count: 0, goodsVal: 0, serviceVal: 0 },
      { key: "sent", label: "Sent", count: 0, goodsVal: 0, serviceVal: 0 },
      { key: "proc", label: "Procure", count: 0, goodsVal: 0, serviceVal: 0 },
      { key: "ready", label: "Ready", count: 0, goodsVal: 0, serviceVal: 0 },
      { key: "progress", label: "Progress", count: 0, goodsVal: 0, serviceVal: 0 },
      { key: "completed", label: "Done", count: 0, goodsVal: 0, serviceVal: 0 },
      { key: "invoiced", label: "Invoiced", count: 0, goodsVal: 0, serviceVal: 0 },
    ];
    const byDiv = new Map<string, { value: number; count: number }>();

    let totalValue = 0;
    let totalOrders = 0;
    let completedCount = 0;
    let invoicedCount = 0;
    let waitingCount = 0;

    for (const mission of scoped) {
      if (mission.status === "cancelled") continue;
      totalOrders += 1;
      const goodsVal = mission.lines
        .filter((l) => l.kind === "goods")
        .reduce((s, l) => s + l.qtyRequested * l.unitSellPrice, 0);
      const serviceVal = mission.lines
        .filter((l) => l.kind === "service")
        .reduce((s, l) => s + l.qtyRequested * l.unitSellPrice, 0);
      const orderVal = goodsVal + serviceVal;
      totalValue += orderVal;

      const divCur = byDiv.get(mission.division) ?? { value: 0, count: 0 };
      byDiv.set(mission.division, {
        value: divCur.value + orderVal,
        count: divCur.count + 1,
      });

      const meta = orderMetaMap[mission.id];
      let bucketKey = "draft";
      if (mission.status === "draft") {
        bucketKey = meta?.sphStatus === "sent" ? "sent" : "draft";
      } else if (mission.status === "waiting_procurement") {
        bucketKey = "proc";
        waitingCount += 1;
      } else if (mission.status === "ready_to_install") {
        bucketKey = "ready";
      } else if (mission.status === "on_progress") {
        bucketKey = "progress";
      } else if (mission.status === "completed") {
        bucketKey = "completed";
        completedCount += 1;
      } else if (mission.status === "invoiced") {
        bucketKey = "invoiced";
        invoicedCount += 1;
      }
      const target = stages.find((s) => s.key === bucketKey);
      if (target) {
        target.count += 1;
        target.goodsVal += goodsVal;
        target.serviceVal += serviceVal;
      }
    }

    const maxStageVal = Math.max(
      ...stages.map((s) => s.goodsVal + s.serviceVal),
      1
    );
    const divisions = Array.from(byDiv.entries())
      .map(([name, info]) => ({ name, ...info }))
      .sort((a, b) => b.value - a.value);
    const maxDivVal = Math.max(...divisions.map((d) => d.value), 1);

    return {
      totalOrders,
      totalValue,
      completedCount,
      invoicedCount,
      waitingCount,
      conversionRate: totalOrders > 0 ? invoicedCount / totalOrders : 0,
      stages,
      maxStageVal,
      divisions,
      maxDivVal,
    };
  }, [scoped, orderMetaMap]);

  const totalCompact = formatCompactIdr(stats.totalValue);
  const activeStage =
    stats.stages.find((s) => s.key === hoveredStageKey) ??
    stats.stages.reduce(
      (best, cur) =>
        cur.goodsVal + cur.serviceVal > best.goodsVal + best.serviceVal
          ? cur
          : best,
      stats.stages[0]!
    );
  const activeDiv =
    stats.divisions.find((d) => d.name === hoveredDivKey) ?? stats.divisions[0];

  const BLOCK_ROWS = 10;

  return (
    <div className="space-y-4">
      {/* Row 1: 4 Editorial KPI Cards with Mini Sparkline Bars */}
      <m.div
        variants={PORTAL_STAGGER_CONTAINER}
        initial="hidden"
        animate="visible"
        className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4"
      >
        <m.article variants={PORTAL_STAGGER_ITEM} className="p-card p-card-mesh p-4">
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="p-t11 p-muted font-semibold uppercase tracking-wide">
                Pipeline Value
              </p>
              <p className="p-t22 p-ink mt-1.5 font-bold tabular-nums">
                {totalCompact.prefix}
                {totalCompact.main}
                <span className="p-muted font-semibold">{totalCompact.suffix}</span>
              </p>
            </div>
            <MiniSparklineBars
              values={stats.stages.map((s) => s.goodsVal + s.serviceVal)}
              highlightColor="var(--p-chart-1)"
            />
          </div>
          <p className="p-t11 p-muted mt-2.5 border-t pt-2 tabular-nums" style={{ borderColor: "var(--p-border)" }}>
            {stats.totalOrders} active quotation{stats.totalOrders === 1 ? "" : "s"}
          </p>
        </m.article>

        <m.article variants={PORTAL_STAGGER_ITEM} className="p-card p-4">
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="p-t11 p-muted font-semibold uppercase tracking-wide">
                Total Orders
              </p>
              <p className="p-t22 p-ink mt-1.5 font-bold tabular-nums">
                {stats.totalOrders}{" "}
                <span className="p-t12 p-muted font-medium">Orders</span>
              </p>
            </div>
            <MiniSparklineBars
              values={stats.stages.map((s) => s.count)}
              highlightColor="var(--p-chart-2)"
            />
          </div>
          <p className="p-t11 p-muted mt-2.5 border-t pt-2 tabular-nums" style={{ borderColor: "var(--p-border)" }}>
            {stats.waitingCount} awaiting Procurement PO
          </p>
        </m.article>

        <m.article variants={PORTAL_STAGGER_ITEM} className="p-card p-4">
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="p-t11 p-muted font-semibold uppercase tracking-wide">
                Ready to Invoice
              </p>
              <p
                className="p-t22 mt-1.5 font-bold tabular-nums"
                style={{
                  color:
                    stats.completedCount > 0
                      ? "var(--p-success-text)"
                      : "var(--p-ink)",
                }}
              >
                {stats.completedCount}{" "}
                <span className="p-t12 p-muted font-medium">Completed</span>
              </p>
            </div>
            <MiniSparklineBars
              values={[1, 2, 1, stats.completedCount + 1, 2, stats.invoicedCount + 1]}
              highlightColor="var(--p-chart-5)"
            />
          </div>
          <p className="p-t11 p-muted mt-2.5 border-t pt-2 tabular-nums" style={{ borderColor: "var(--p-border)" }}>
            {stats.invoicedCount} already invoiced
          </p>
        </m.article>

        <m.article variants={PORTAL_STAGGER_ITEM} className="p-card p-4">
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="p-t11 p-muted font-semibold uppercase tracking-wide">
                Conversion Rate
              </p>
              <p className="p-t22 p-ink mt-1.5 font-bold tabular-nums">
                {formatPercent(stats.conversionRate)}
              </p>
            </div>
            <MiniSparklineBars
              values={[2, 3, 2, 4, Math.max(1, stats.invoicedCount * 2), 3]}
              highlightColor="var(--p-chart-1)"
            />
          </div>
          <p className="p-t11 p-muted mt-2.5 border-t pt-2 tabular-nums" style={{ borderColor: "var(--p-border)" }}>
            Quotations converted into invoices
          </p>
        </m.article>
      </m.div>

      {/* Row 2: 8-col Pixel Block Matrix + 4-col Thin Vertical Capsule Stems */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <ExpandableChartFrame
          ariaLabel="Quotation pipeline block matrix"
          className="p-card flex flex-col justify-between p-5 lg:col-span-8"
        >
          {({ isExpanded, toggleExpanded }) => (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="p-t14 p-ink font-semibold">
                    Quotation Pipeline Matrix
                  </p>
                  <p className="p-t11 p-muted mt-0.5">
                    Stacked Goods vs Service value per workflow stage
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="p-t11 p-muted flex items-center gap-3">
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-[3px]"
                        style={{ backgroundColor: "var(--p-chart-1)" }}
                        aria-hidden="true"
                      />
                      Goods
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-[3px]"
                        style={{ backgroundColor: "var(--p-chart-2)" }}
                        aria-hidden="true"
                      />
                      Service
                    </span>
                  </div>
                  <ChartExpandButton
                    isExpanded={isExpanded}
                    onToggle={toggleExpanded}
                    label="Quotation Pipeline Matrix"
                  />
                </div>
              </div>

              {/* Hover Readout Strip */}
              <div className="mt-3 min-h-[24px]">
                {activeStage && (
                  <span
                    className="p-t11 inline-flex flex-wrap items-center gap-2 rounded-full border px-3 py-0.5 tabular-nums"
                    style={{
                      borderColor: "var(--p-accent-border)",
                      backgroundColor: "var(--p-accent-soft)",
                    }}
                  >
                    <span className="p-ink font-semibold">{activeStage.label}</span>
                    <span className="p-charcoal">
                      {activeStage.count} order{activeStage.count === 1 ? "" : "s"}
                    </span>
                    <span className="p-muted">·</span>
                    <span style={{ color: "var(--p-chart-1)" }} className="font-medium">
                      Goods {formatShortAxisIdr(activeStage.goodsVal)}
                    </span>
                    <span className="p-muted">·</span>
                    <span style={{ color: "var(--p-chart-2)" }} className="font-medium">
                      Service {formatShortAxisIdr(activeStage.serviceVal)}
                    </span>
                  </span>
                )}
              </div>

              {/* Block Matrix Grid */}
              <div
                className={`mt-3 grid grid-cols-7 items-end gap-2 sm:gap-3 ${
                  isExpanded ? "min-h-[260px] flex-1" : "h-44"
                }`}
              >
                {stats.stages.map((st) => {
                  const stageTotal = st.goodsVal + st.serviceVal;
                  const totalBlocks =
                    stageTotal > 0
                      ? Math.max(1, Math.round((stageTotal / stats.maxStageVal) * BLOCK_ROWS))
                      : 0;
                  const goodsBlocks =
                    stageTotal > 0
                      ? Math.round((st.goodsVal / stageTotal) * totalBlocks)
                      : 0;
                  const serviceBlocks = Math.max(0, totalBlocks - goodsBlocks);
                  const isFocus = hoveredStageKey === st.key;

                  return (
                    <button
                      key={st.key}
                      type="button"
                      onMouseEnter={() => setHoveredStageKey(st.key)}
                      onMouseLeave={() => setHoveredStageKey(null)}
                      onFocus={() => setHoveredStageKey(st.key)}
                      onBlur={() => setHoveredStageKey(null)}
                      aria-label={`${st.label}: ${st.count} orders, total ${formatIdr(stageTotal)}`}
                      className="flex h-full cursor-pointer flex-col justify-end gap-1 focus:outline-none"
                    >
                      <div className="flex flex-1 flex-col-reverse justify-start gap-[4px]">
                        {Array.from({ length: BLOCK_ROWS }).map((_, rowIdx) => {
                          const isService =
                            rowIdx >= goodsBlocks &&
                            rowIdx < goodsBlocks + serviceBlocks;
                          const isGoods = rowIdx < goodsBlocks;
                          return (
                            <div
                              key={rowIdx}
                              className="mx-auto flex w-full max-w-[44px] flex-1 gap-[3px]"
                            >
                              {[0, 1].map((colIdx) => (
                                <span
                                  key={colIdx}
                                  className="h-full flex-1 rounded-[3px] transition-all duration-150"
                                  style={{
                                    backgroundColor: isService
                                      ? isFocus
                                        ? "var(--p-teal-text)"
                                        : "var(--p-chart-2)"
                                      : isGoods
                                        ? isFocus
                                          ? "var(--p-accent-hover)"
                                          : "var(--p-chart-1)"
                                        : "var(--p-bar-bg)",
                                    opacity: isService || isGoods ? 1 : 0.6,
                                  }}
                                />
                              ))}
                            </div>
                          );
                        })}
                      </div>
                      <span
                        className={`p-t10 truncate pt-1 text-center ${
                          isFocus ? "p-ink font-semibold" : "p-muted"
                        }`}
                      >
                        {st.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </ExpandableChartFrame>

        {/* Right 4 cols: Thin Vertical Capsule Stems (Image 1 right card) */}
        <ExpandableChartFrame
          ariaLabel="Division revenue stems"
          className="p-card flex flex-col justify-between p-5 lg:col-span-4"
        >
          {({ isExpanded, toggleExpanded }) => (
            <>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="p-t14 p-ink font-semibold">Division Breakdown</p>
                  <p className="p-t11 p-muted mt-0.5">
                    Active quotation value per division
                  </p>
                </div>
                <ChartExpandButton
                  isExpanded={isExpanded}
                  onToggle={toggleExpanded}
                  label="Division Breakdown"
                />
              </div>

              {activeDiv && (
                <div className="mt-2">
                  <p className="p-t22 p-ink font-bold tabular-nums">
                    {formatIdr(activeDiv.value)}
                  </p>
                  <p className="p-t11 p-muted tabular-nums">
                    {activeDiv.name} Division · {activeDiv.count}{" "}
                    {activeDiv.count === 1 ? "order" : "orders"}
                  </p>
                </div>
              )}

              {stats.divisions.length === 0 ? (
                <p className="p-t12 p-muted py-8 text-center">
                  No division data in this period.
                </p>
              ) : (
                <div
                  className={`mt-4 flex items-end justify-around gap-3 border-b px-2 pb-2 ${
                    isExpanded ? "min-h-[200px] flex-1" : "h-36"
                  }`}
                  style={{ borderColor: "var(--p-border)" }}
                >
                  {stats.divisions.map((div, idx) => {
                    const pct = Math.max(
                      12,
                      Math.round((div.value / stats.maxDivVal) * 100)
                    );
                    const isActive =
                      hoveredDivKey === div.name ||
                      (!hoveredDivKey && idx === 0);
                    const divColorMap: Record<string, string> = {
                      ICT: "var(--p-chart-1)",
                      MS: "var(--p-chart-4)",
                      FOA: "var(--p-chart-2)",
                      Lainnya: "var(--p-chart-3)",
                    };
                    const stemColor =
                      divColorMap[div.name] ?? "var(--p-chart-1)";
                    return (
                      <button
                        key={div.name}
                        type="button"
                        onMouseEnter={() => setHoveredDivKey(div.name)}
                        onMouseLeave={() => setHoveredDivKey(null)}
                        onFocus={() => setHoveredDivKey(div.name)}
                        onBlur={() => setHoveredDivKey(null)}
                        aria-label={`${div.name}: ${formatIdr(div.value)}`}
                        className="flex h-full cursor-pointer flex-col items-center justify-end gap-2 focus:outline-none"
                      >
                        <div
                          className="relative flex h-full w-2.5 items-end overflow-hidden rounded-full"
                          style={{ backgroundColor: "var(--p-bar-bg)" }}
                        >
                          <span
                            className="w-full rounded-full transition-all duration-200"
                            style={{
                              height: `${pct}%`,
                              backgroundColor: stemColor,
                              opacity: isActive ? 1 : 0.58,
                            }}
                          />
                        </div>
                        <span
                          className={`p-t10 ${
                            isActive ? "p-ink font-semibold" : "p-muted"
                          }`}
                        >
                          {div.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </ExpandableChartFrame>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   2. PROCUREMENT OVERVIEW (Inspired by Image 2 & 4 — 2x2 KPI Bento +
      Clean Solid Column Trend + Hairline Supplier Bars + Recent PO Table)
   ═══════════════════════════════════════════════════════════════════════ */

export function ProcurementOverviewCharts({
  activeOrders,
  draftRequestsCount,
  stockLotCount,
  supplierCount,
}: {
  activeOrders: readonly PurchaseOrderRecord[];
  draftRequestsCount: number;
  stockLotCount: number;
  supplierCount: number;
}) {
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number | null>(null);

  const stats = useMemo(() => {
    const monthly = MONTH_SHORT.map((label, idx) => ({
      idx,
      label,
      paid: 0,
      unpaid: 0,
      count: 0,
    }));
    const supplierMap = new Map<string, { value: number; count: number }>();

    let totalSpend = 0;
    let paidTotal = 0;
    let paidCount = 0;
    let unpaidTotal = 0;
    let unpaidCount = 0;
    let receivedCount = 0;
    let partialCount = 0;
    let pendingCount = 0;

    for (const po of activeOrders) {
      totalSpend += po.grandTotal;
      if (po.paymentStatus === "paid") {
        paidTotal += po.grandTotal;
        paidCount += 1;
      } else {
        unpaidTotal += po.grandTotal;
        unpaidCount += 1;
      }
      if (po.deliveryStatus === "received") receivedCount += 1;
      else if (po.deliveryStatus === "partial") partialCount += 1;
      else pendingCount += 1;

      const mIdx = Number((po.purchaseDate || "").slice(5, 7)) - 1;
      if (mIdx >= 0 && mIdx < 12 && monthly[mIdx]) {
        if (po.paymentStatus === "paid") monthly[mIdx]!.paid += po.grandTotal;
        else monthly[mIdx]!.unpaid += po.grandTotal;
        monthly[mIdx]!.count += 1;
      }

      const supName = po.supplier.trim() || "Unknown Supplier";
      const cur = supplierMap.get(supName) ?? { value: 0, count: 0 };
      supplierMap.set(supName, {
        value: cur.value + po.grandTotal,
        count: cur.count + 1,
      });
    }

    const maxMonth = Math.max(
      ...monthly.map((mItem) => mItem.paid + mItem.unpaid),
      1
    );
    const topSuppliers = Array.from(supplierMap.entries())
      .sort((a, b) => b[1].value - a[1].value)
      .slice(0, 6)
      .map(([name, info]) => ({ name, ...info }));

    const recentOrders = [...activeOrders]
      .sort((a, b) => b.purchaseDate.localeCompare(a.purchaseDate))
      .slice(0, 5);

    const otdr = calculateVendorOnTimeDeliveryRate(activeOrders);

    return {
      monthly,
      maxMonth,
      topSuppliers,
      recentOrders,
      otdr,
      totalSpend,
      paidTotal,
      paidCount,
      unpaidTotal,
      unpaidCount,
      receivedCount,
      partialCount,
      pendingCount,
    };
  }, [activeOrders]);

  const spendCompact = formatCompactIdr(stats.totalSpend);
  const paidCompact = formatCompactIdr(stats.paidTotal);
  const unpaidCompact = formatCompactIdr(stats.unpaidTotal);
  const maxSupVal = Math.max(...stats.topSuppliers.map((s) => s.value), 1);
  const totalPos = Math.max(1, activeOrders.length);
  const activeMonth =
    hoveredMonthIdx !== null
      ? stats.monthly[hoveredMonthIdx]
      : stats.monthly.reduce(
          (best, cur) =>
            cur.paid + cur.unpaid > best.paid + best.unpaid ? cur : best,
          stats.monthly[0]!
        );

  const hairlineColors = [
    "var(--p-chart-1)",
    "var(--p-chart-2)",
    "var(--p-chart-4)",
    "var(--p-chart-5)",
    "var(--p-chart-3)",
    "var(--p-border-strong)",
  ] as const;

  return (
    <div className="space-y-4">
      {/* Row 1: Left 5-col 2x2 KPI Bento + Right 7-col Solid Column Trend (Image 4 layout!) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <m.div
          variants={PORTAL_STAGGER_CONTAINER}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-2 gap-3.5 lg:col-span-5"
        >
          <m.article variants={PORTAL_STAGGER_ITEM} className="p-card p-card-mesh flex flex-col justify-between p-4">
            <p className="p-t11 p-muted font-medium">Total Spend</p>
            <p className="p-t22 p-ink mt-2 font-bold tabular-nums">
              {spendCompact.prefix}
              {spendCompact.main}
              <span className="p-muted font-semibold">{spendCompact.suffix}</span>
            </p>
            <p className="p-t10 p-muted mt-2 tabular-nums">
              {activeOrders.length} POs · {draftRequestsCount} draft
            </p>
          </m.article>

          <m.article variants={PORTAL_STAGGER_ITEM} className="p-card flex flex-col justify-between p-4">
            <p className="p-t11 p-muted font-medium">Paid Cash Out</p>
            <p
              className="p-t22 mt-2 font-bold tabular-nums"
              style={{ color: "var(--p-success-text)" }}
            >
              {paidCompact.prefix}
              {paidCompact.main}
              <span className="p-muted font-semibold">{paidCompact.suffix}</span>
            </p>
            <p className="p-t10 p-muted mt-2 tabular-nums">
              {stats.paidCount} settled POs
            </p>
          </m.article>

          <m.article variants={PORTAL_STAGGER_ITEM} className="p-card flex flex-col justify-between p-4">
            <p className="p-t11 p-muted font-medium">Unpaid Payable</p>
            <p
              className="p-t22 mt-2 font-bold tabular-nums"
              style={{
                color:
                  stats.unpaidCount > 0 ? "var(--p-warning-text)" : "var(--p-ink)",
              }}
            >
              {unpaidCompact.prefix}
              {unpaidCompact.main}
              <span className="p-muted font-semibold">{unpaidCompact.suffix}</span>
            </p>
            <p className="p-t10 p-muted mt-2 tabular-nums">
              {stats.unpaidCount} pending settlement
            </p>
          </m.article>

          <m.article variants={PORTAL_STAGGER_ITEM} className="p-card flex flex-col justify-between p-4">
            <p className="p-t11 p-muted font-medium">Suppliers &amp; Lots</p>
            <p className="p-t22 p-ink mt-2 font-bold tabular-nums">
              {supplierCount}
            </p>
            <p className="p-t10 p-muted mt-2 tabular-nums">
              {stockLotCount} purchase stock lots
            </p>
          </m.article>
        </m.div>

        <ExpandableChartFrame
          ariaLabel="Monthly purchasing spend trend"
          className="p-card flex flex-col justify-between p-5 lg:col-span-7"
        >
          {({ isExpanded, toggleExpanded }) => (
            <>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="p-t14 p-ink font-semibold">
                    Monthly Purchasing Trend
                  </p>
                  <p className="p-t11 p-muted mt-0.5 tabular-nums">
                    {activeMonth
                      ? `${activeMonth.label}: Paid ${formatIdr(activeMonth.paid)} · Unpaid ${formatIdr(activeMonth.unpaid)} (${activeMonth.count} PO)`
                      : "Paid vs unpaid supplier spend"}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="p-t11 p-muted flex items-center gap-3">
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="inline-block h-2 w-2 rounded-full"
                        style={{ backgroundColor: "var(--p-chart-1)" }}
                        aria-hidden="true"
                      />
                      Paid
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="inline-block h-2 w-2 rounded-full"
                        style={{ backgroundColor: "var(--p-chart-3)" }}
                        aria-hidden="true"
                      />
                      Unpaid
                    </span>
                  </div>
                  <ChartExpandButton
                    isExpanded={isExpanded}
                    onToggle={toggleExpanded}
                    label="Monthly Purchasing Trend"
                  />
                </div>
              </div>

              <div
                className={`mt-4 flex items-end gap-1.5 border-b pb-1 ${
                  isExpanded ? "min-h-[220px] flex-1" : "h-36"
                }`}
                style={{ borderColor: "var(--p-border)" }}
              >
                {stats.monthly.map((mItem) => {
                  const total = mItem.paid + mItem.unpaid;
                  const totalPct =
                    total > 0 ? Math.max(8, (total / stats.maxMonth) * 100) : 0;
                  const unpaidPct =
                    total > 0 ? Math.round((mItem.unpaid / total) * 100) : 0;
                  const isFocus = hoveredMonthIdx === mItem.idx;
                  return (
                    <button
                      key={mItem.idx}
                      type="button"
                      onMouseEnter={() => setHoveredMonthIdx(mItem.idx)}
                      onMouseLeave={() => setHoveredMonthIdx(null)}
                      onFocus={() => setHoveredMonthIdx(mItem.idx)}
                      onBlur={() => setHoveredMonthIdx(null)}
                      aria-label={`${mItem.label}: ${formatIdr(total)}`}
                      className="flex h-full flex-1 cursor-pointer flex-col items-center justify-end gap-1.5 focus:outline-none"
                    >
                      <div className="flex w-full max-w-[28px] flex-1 flex-col justify-end">
                        {totalPct > 0 ? (
                          <div
                            className="flex w-full flex-col overflow-hidden rounded-t-md transition-all"
                            style={{
                              height: `${totalPct}%`,
                              opacity: isFocus ? 1 : 0.88,
                            }}
                          >
                            {unpaidPct > 0 && (
                              <span
                                style={{
                                  height: `${unpaidPct}%`,
                                  backgroundColor: isFocus
                                    ? "var(--p-warning-strong)"
                                    : "var(--p-chart-3)",
                                }}
                              />
                            )}
                            <span
                              className="flex-1"
                              style={{
                                backgroundColor: isFocus
                                  ? "var(--p-accent-hover)"
                                  : "var(--p-chart-1)",
                              }}
                            />
                          </div>
                        ) : (
                          <span
                            className="block h-[2px] w-full rounded-full"
                            style={{ backgroundColor: "var(--p-border)" }}
                          />
                        )}
                      </div>
                      <span
                        className={`p-t10 ${
                          isFocus ? "p-ink font-semibold" : "p-muted"
                        }`}
                      >
                        {mItem.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </ExpandableChartFrame>
      </div>

      {/* Row 2: Hairline Supplier Breakdown (Image 2 right card) + Fulfillment Meter & Recent POs */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="p-card flex flex-col justify-between p-5 lg:col-span-5">
          <div>
            <h3 className="p-t14 p-ink font-semibold">Volume by Supplier</h3>
            <p className="p-t11 p-muted mt-0.5">
              Ranked spend distribution across vendors
            </p>
          </div>

          {stats.topSuppliers.length === 0 ? (
            <p className="p-t12 p-muted py-8 text-center">
              No supplier orders recorded in this period.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {stats.topSuppliers.map((sup, idx) => {
                const widthPct = Math.max(
                  4,
                  Math.round((sup.value / maxSupVal) * 100)
                );
                return (
                  <div key={sup.name} className="space-y-1">
                    <div
                      className="h-[3px] w-full overflow-hidden rounded-full"
                      style={{ backgroundColor: "var(--p-bar-bg)" }}
                    >
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${widthPct}%`,
                          backgroundColor:
                            hairlineColors[idx % hairlineColors.length],
                        }}
                      />
                    </div>
                    <div className="p-t12 flex items-center justify-between gap-2">
                      <span className="p-ink min-w-0 truncate font-medium">
                        {sup.name}
                      </span>
                      <span className="p-charcoal shrink-0 font-semibold tabular-nums">
                        {formatIdr(sup.value)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="p-card flex flex-col gap-4 p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Truck size={16} style={{ color: "var(--p-accent)" }} aria-hidden="true" />
              <h3 className="p-t14 p-ink font-semibold">
                Delivery Health &amp; Recent POs
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <span
                className={`p-status-text tabular-nums ${
                  stats.otdr.ratePct === null
                    ? "p-tone-muted"
                    : stats.otdr.ratePct >= 90
                      ? "p-tone-ok"
                      : "p-tone-warn"
                }`}
                title="Vendor SLA On-Time Delivery Rate (target ≥ 90%)"
              >
                <span className="p-status-dot" aria-hidden="true" />
                <span>
                  On-Time SLA:{" "}
                  {stats.otdr.ratePct === null
                    ? "N/A"
                    : `${stats.otdr.ratePct.toFixed(1)}% (${stats.otdr.onTimeCount}/${stats.otdr.evaluatedCount})`}
                </span>
              </span>
              <span className="p-t11 p-muted tabular-nums">
                {stats.receivedCount} received · {stats.partialCount} partial ·{" "}
                {stats.pendingCount} pending
              </span>
            </div>
          </div>

          {/* Stacked Segmented Delivery Progress Bar */}
          <div className="space-y-1.5">
            <div
              className="flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full"
              style={{ backgroundColor: "var(--p-bar-bg)" }}
            >
              {stats.receivedCount > 0 && (
                <span
                  style={{
                    width: `${(stats.receivedCount / totalPos) * 100}%`,
                    backgroundColor: "var(--p-chart-5)",
                  }}
                />
              )}
              {stats.partialCount > 0 && (
                <span
                  style={{
                    width: `${(stats.partialCount / totalPos) * 100}%`,
                    backgroundColor: "var(--p-chart-3)",
                  }}
                />
              )}
              {stats.pendingCount > 0 && (
                <span
                  style={{
                    width: `${(stats.pendingCount / totalPos) * 100}%`,
                    backgroundColor: "var(--p-border-strong)",
                  }}
                />
              )}
            </div>
          </div>

          {/* Compact Recent POs Table */}
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr
                  className="p-table-head border-y"
                  style={{ borderColor: "var(--p-border)" }}
                >
                  <th className="px-2.5 py-2 font-medium">PO No.</th>
                  <th className="px-2.5 py-2 font-medium">Supplier</th>
                  <th className="px-2.5 py-2 text-center font-medium">Status</th>
                  <th className="px-2.5 py-2 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody className="p-table-body">
                {stats.recentOrders.map((po) => (
                  <tr key={po.id}>
                    <td className="p-t11 p-ink px-2.5 py-2 font-medium tabular-nums">
                      {po.poNo}
                    </td>
                    <td className="p-t11 p-charcoal max-w-[160px] truncate px-2.5 py-2">
                      {po.supplier}
                    </td>
                    <td className="px-2.5 py-2 text-center">
                      <span
                        className={
                          po.deliveryStatus === "received"
                            ? "p-badge-ok"
                            : po.deliveryStatus === "partial"
                              ? "p-badge-warn"
                              : "p-badge-muted"
                        }
                      >
                        {po.deliveryStatus === "received"
                          ? "Received"
                          : po.deliveryStatus === "partial"
                            ? "Partial"
                            : "Pending"}
                      </span>
                    </td>
                    <td className="p-t11 p-ink px-2.5 py-2 text-right font-semibold tabular-nums">
                      {formatIdr(po.grandTotal)}
                    </td>
                  </tr>
                ))}
                {stats.recentOrders.length === 0 && (
                  <tr>
                    <td colSpan={4} className="p-t12 p-muted px-3 py-6 text-center">
                      No purchase orders in this period.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   3. FINANCE OVERVIEW (Inspired by Image 3 — Dark Net Cash Hero Card +
      Bidirectional Diverging Cashflow Bars + Percentage-Pill Donut Legend)
   ═══════════════════════════════════════════════════════════════════════ */

export function FinanceOverviewCharts({
  overview,
}: {
  overview: FinanceOverview;
}) {
  const [chartHorizon, setChartHorizon] = useState<"full-year" | "h1">(
    "full-year"
  );
  const [allocationMode, setAllocationMode] = useState<"cash-in" | "cash-out">(
    "cash-in"
  );
  const [hoveredMonthKey, setHoveredMonthKey] = useState<string | null>(null);

  const cashFlowPoints = useMemo(
    () =>
      chartHorizon === "h1"
        ? overview.monthlyCashFlow.slice(0, 6)
        : overview.monthlyCashFlow,
    [overview.monthlyCashFlow, chartHorizon]
  );

  const maxMagnitude = useMemo(
    () =>
      Math.max(
        ...cashFlowPoints.map((pt) => Math.max(pt.cashIn, pt.cashOutTotal)),
        1
      ),
    [cashFlowPoints]
  );

  const activePoint =
    cashFlowPoints.find((p) => p.monthKey === hoveredMonthKey) ??
    cashFlowPoints.reduce(
      (best, cur) =>
        cur.cashIn + cur.cashOutTotal > best.cashIn + best.cashOutTotal
          ? cur
          : best,
      cashFlowPoints[0]!
    );

  const donutSlices = useMemo(() => {
    if (allocationMode === "cash-in") {
      const palette = [
        { bg: "var(--p-chart-1)", text: "var(--p-surface)" },
        { bg: "var(--p-chart-5)", text: "var(--p-surface)" },
        { bg: "var(--p-chart-2)", text: "var(--p-surface)" },
      ] as const;
      return overview.cashInByDivision.map((row, idx) => {
        const swatch = palette[idx % palette.length] ?? palette[0];
        return {
          key: row.division,
          label: `${row.division} Division`,
          amount: row.cashIn,
          ratio: row.ratio,
          color: swatch.bg,
          pillText: swatch.text,
        };
      });
    }
    const palette = [
      { bg: "var(--p-chart-1)", text: "var(--p-surface)" },
      { bg: "var(--p-chart-3)", text: "var(--p-ink)" },
      { bg: "var(--p-chart-4)", text: "var(--p-surface)" },
      { bg: "var(--p-chart-2)", text: "var(--p-surface)" },
    ] as const;
    return overview.cashOutBySource.map((src, idx) => {
      const swatch = palette[idx % palette.length] ?? palette[0];
      return {
        key: src.kind,
        label: src.label,
        amount: src.amount,
        ratio: src.ratio,
        color: swatch.bg,
        pillText: swatch.text,
      };
    });
  }, [allocationMode, overview.cashInByDivision, overview.cashOutBySource]);

  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const donutSegments = useMemo(() => {
    const nonZero = donutSlices.filter((s) => s.ratio > 0);
    const gap = nonZero.length > 1 ? 4 : 0;
    const out: Array<
      (typeof nonZero)[number] & { dashArray: string; dashOffset: number }
    > = [];
    let acc = 0;
    for (const s of nonZero) {
      const len = Math.max(0, s.ratio * circumference - gap);
      out.push({
        ...s,
        dashArray: `${len} ${circumference}`,
        dashOffset: -acc,
      });
      acc += s.ratio * circumference;
    }
    return out;
  }, [donutSlices, circumference]);

  const netCompact = formatCompactIdr(Math.abs(overview.netCash));
  const inCompact = formatCompactIdr(overview.totalCashIn);
  const outCompact = formatCompactIdr(overview.totalCashOut);
  const arCompact = formatCompactIdr(overview.remainingReceivable);

  const invoiceCountTotal = Math.max(
    1,
    overview.lunasCount + overview.partialCount + overview.unpaidInvoiceCount
  );
  const poCountTotal = Math.max(
    1,
    overview.cashOutPoPaidCount + overview.unpaidPoCount
  );

  return (
    <div className="space-y-4">
      {/* Row 1: Dark Net Cash Hero Card + 3 Clean KPI Cards (Image 3 top row!) */}
      <m.div
        variants={PORTAL_STAGGER_CONTAINER}
        initial="hidden"
        animate="visible"
        className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-12"
      >
        <m.article
          variants={PORTAL_STAGGER_ITEM}
          className="flex flex-col justify-between rounded-[20px] border p-5 lg:col-span-4"
          style={{
            background:
              "linear-gradient(135deg, var(--p-hero-bg) 0%, var(--p-hero-bg-end) 100%)",
            borderColor: "var(--p-hero-border)",
            color: "var(--p-hero-text)",
            boxShadow: "var(--p-hero-shadow)",
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p
                className="p-t11 uppercase tracking-wider"
                style={{ color: "var(--p-hero-muted)" }}
              >
                Net Cash Position
              </p>
              <p className="p-t28 mt-1.5 inline-flex items-center gap-1.5 font-bold tabular-nums">
                {overview.netCash >= 0 ? (
                  <ArrowUpRight
                    size={22}
                    weight="bold"
                    style={{ color: "var(--p-chart-5)" }}
                    aria-hidden="true"
                  />
                ) : (
                  <ArrowDownRight
                    size={22}
                    weight="bold"
                    style={{ color: "var(--p-chart-6)" }}
                    aria-hidden="true"
                  />
                )}
                <span>
                  {overview.netCash < 0 ? "-" : "+"}
                  {netCompact.prefix}
                  {netCompact.main}
                  <span style={{ color: "var(--p-hero-muted)" }}>
                    {netCompact.suffix}
                  </span>
                </span>
              </p>
            </div>
            <span
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
              style={{
                backgroundColor: "var(--p-accent)",
                color: "var(--p-hero-text)",
              }}
              aria-hidden="true"
            >
              <Wallet size={18} weight="fill" />
            </span>
          </div>

          <div
            className="mt-4 space-y-1.5 border-t pt-3"
            style={{ borderColor: "var(--p-hero-border)" }}
          >
            <div
              className="p-t11 flex items-center justify-between tabular-nums"
              style={{ color: "var(--p-hero-muted)" }}
            >
              <span>Collection Rate</span>
              <span
                className="font-semibold"
                style={{ color: "var(--p-hero-text)" }}
              >
                {formatPercent(overview.collectionRate)}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.min(100, Math.round(overview.collectionRate * 100))}%`,
                  backgroundColor: "var(--p-chart-1)",
                }}
              />
            </div>
          </div>
        </m.article>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3 lg:col-span-8">
          <m.article variants={PORTAL_STAGGER_ITEM} className="p-card flex flex-col justify-between p-5">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg"
              style={{
                backgroundColor: "var(--p-success-soft)",
                color: "var(--p-success-text)",
              }}
              aria-hidden="true"
            >
              <Bank size={16} weight="fill" />
            </span>
            <div className="mt-3">
              <p className="p-t12 p-muted">Total Cash In</p>
              <p className="p-t22 p-ink mt-1 font-bold tabular-nums">
                {inCompact.prefix}
                {inCompact.main}
                <span className="p-muted font-semibold">{inCompact.suffix}</span>
              </p>
              <p className="p-t11 p-muted mt-1 tabular-nums">
                {overview.lunasCount + overview.partialCount} inv ·{" "}
                {overview.cashInManualCount} manual
              </p>
            </div>
          </m.article>

          <m.article variants={PORTAL_STAGGER_ITEM} className="p-card flex flex-col justify-between p-5">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg"
              style={{
                backgroundColor: "var(--p-warning-soft)",
                color: "var(--p-warning-text)",
              }}
              aria-hidden="true"
            >
              <Receipt size={16} weight="fill" />
            </span>
            <div className="mt-3">
              <p className="p-t12 p-muted">Total Cash Out</p>
              <p className="p-t22 p-ink mt-1 font-bold tabular-nums">
                {outCompact.prefix}
                {outCompact.main}
                <span className="p-muted font-semibold">{outCompact.suffix}</span>
              </p>
              <p className="p-t11 p-muted mt-1 tabular-nums">
                {overview.cashOutPoPaidCount} PO · {overview.cashOutManualCount} manual
              </p>
            </div>
          </m.article>

          <m.article variants={PORTAL_STAGGER_ITEM} className="p-card flex flex-col justify-between p-5">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-lg"
              style={{
                backgroundColor: "var(--p-info-soft)",
                color: "var(--p-info-text)",
              }}
              aria-hidden="true"
            >
              <Package size={16} weight="fill" />
            </span>
            <div className="mt-3">
              <p className="p-t12 p-muted">Unpaid Receivables</p>
              <p className="p-t22 p-ink mt-1 font-bold tabular-nums">
                {arCompact.prefix}
                {arCompact.main}
                <span className="p-muted font-semibold">{arCompact.suffix}</span>
              </p>
              <p className="p-t11 p-muted mt-1 tabular-nums">
                <span
                  style={
                    overview.overdueArCount > 0
                      ? { color: "var(--p-danger-text)", fontWeight: 600 }
                      : undefined
                  }
                >
                  Overdue AR: {overview.overdueArCount}
                </span>
                {" · "}
                <span
                  style={
                    overview.overdueApCount > 0
                      ? { color: "var(--p-danger-text)", fontWeight: 600 }
                      : undefined
                  }
                >
                  AP: {overview.unpaidPoCount} pending
                  {overview.overdueApCount > 0
                    ? ` (${overview.overdueApCount} overdue)`
                    : ""}
                </span>
              </p>
            </div>
          </m.article>
        </div>
      </m.div>

      {/* Row 2: Diverging Bidirectional Cashflow Bars + Percentage-Pill Donut (Image 3 centerpiece!) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <ExpandableChartFrame
          ariaLabel="Diverging cashflow chart"
          className="p-card flex flex-col justify-between p-5 lg:col-span-8"
        >
          {({ isExpanded, toggleExpanded }) => (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="p-t14 p-ink font-semibold">
                    Cashflow (In vs Out)
                  </p>
                  <p className="p-t11 p-muted mt-0.5 tabular-nums">
                    {activePoint
                      ? `${activePoint.label} · In ${formatIdr(activePoint.cashIn)} · Out ${formatIdr(activePoint.cashOutTotal)}`
                      : "Cash In grows upward · Cash Out grows downward"}
                  </p>
                </div>

                <div className="flex items-center gap-2.5">
                  <div className="p-t11 p-muted hidden items-center gap-3 sm:flex">
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-xs"
                        style={{ backgroundColor: "var(--p-chart-5)" }}
                        aria-hidden="true"
                      />
                      Cash In
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-xs"
                        style={{ backgroundColor: "var(--p-chart-3)" }}
                        aria-hidden="true"
                      />
                      Cash Out
                    </span>
                  </div>

                  <select
                    aria-label="Select cashflow horizon"
                    value={chartHorizon}
                    onChange={(e) =>
                      setChartHorizon(e.target.value as "full-year" | "h1")
                    }
                    className="p-t11 p-ink cursor-pointer rounded-full border px-3 py-1 font-medium focus:outline-none"
                    style={{
                      borderColor: "var(--p-border)",
                      backgroundColor: "var(--p-surface-subtle)",
                    }}
                  >
                    <option value="full-year">Full Year</option>
                    <option value="h1">H1 (Jan–Jun)</option>
                  </select>

                  <ChartExpandButton
                    isExpanded={isExpanded}
                    onToggle={toggleExpanded}
                    label="Cashflow (In vs Out)"
                  />
                </div>
              </div>

              {/* Diverging bidirectional bar plot */}
              <div
                className={`mt-4 grid grid-cols-[auto_1fr] gap-x-2.5 ${
                  isExpanded ? "min-h-[260px] flex-1" : "h-52"
                }`}
              >
                <div
                  className="p-t10 p-muted flex flex-col justify-between py-1 text-right leading-none tabular-nums"
                  aria-hidden="true"
                >
                  <span>+{formatShortAxisIdr(maxMagnitude)}</span>
                  <span>0</span>
                  <span>-{formatShortAxisIdr(maxMagnitude)}</span>
                </div>

                <div className="relative flex items-stretch gap-1.5">
                  {/* Zero baseline */}
                  <div
                    className="pointer-events-none absolute right-0 left-0 top-1/2 -translate-y-1/2 border-t border-dashed"
                    style={{ borderColor: "var(--p-border-strong)" }}
                    aria-hidden="true"
                  />

                  {cashFlowPoints.map((pt) => {
                    const inPct =
                      pt.cashIn > 0
                        ? Math.max(6, (pt.cashIn / maxMagnitude) * 100)
                        : 0;
                    const outPct =
                      pt.cashOutTotal > 0
                        ? Math.max(6, (pt.cashOutTotal / maxMagnitude) * 100)
                        : 0;
                    const isFocus = hoveredMonthKey === pt.monthKey;

                    return (
                      <button
                        key={pt.monthKey}
                        type="button"
                        onMouseEnter={() => setHoveredMonthKey(pt.monthKey)}
                        onMouseLeave={() => setHoveredMonthKey(null)}
                        onFocus={() => setHoveredMonthKey(pt.monthKey)}
                        onBlur={() => setHoveredMonthKey(null)}
                        aria-label={`${pt.label}: Cash In ${formatIdr(pt.cashIn)}, Cash Out ${formatIdr(pt.cashOutTotal)}`}
                        className="relative z-10 flex h-full flex-1 cursor-pointer flex-col items-center focus:outline-none"
                      >
                        {/* Upper half: Cash In */}
                        <div className="flex h-1/2 w-full items-end justify-center pb-[2px]">
                          {inPct > 0 && (
                            <span
                              className="w-full max-w-[26px] rounded-t-md transition-all"
                              style={{
                                height: `${inPct}%`,
                                backgroundColor: isFocus
                                  ? "var(--p-success-strong)"
                                  : "var(--p-chart-5)",
                              }}
                            />
                          )}
                        </div>
                        {/* Lower half: Cash Out */}
                        <div className="flex h-1/2 w-full items-start justify-center pt-[2px]">
                          {outPct > 0 && (
                            <span
                              className="w-full max-w-[26px] rounded-b-md transition-all"
                              style={{
                                height: `${outPct}%`,
                                backgroundColor: isFocus
                                  ? "var(--p-warning-strong)"
                                  : "var(--p-chart-3)",
                              }}
                            />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* X-Axis Labels */}
              <div className="mt-1.5 flex gap-1.5 pl-12 text-center">
                {cashFlowPoints.map((pt) => (
                  <span
                    key={pt.monthKey}
                    className={`p-t10 flex-1 ${
                      hoveredMonthKey === pt.monthKey
                        ? "p-ink font-semibold"
                        : "p-muted"
                    }`}
                  >
                    {pt.label}
                  </span>
                ))}
              </div>
            </>
          )}
        </ExpandableChartFrame>

        {/* Right 4 cols: Donut with Percentage-Pill Legend (Image 3 right card!) */}
        <ExpandableChartFrame
          ariaLabel="Cash allocation donut"
          className="p-card flex flex-col justify-between p-5 lg:col-span-4"
        >
          {({ isExpanded, toggleExpanded }) => (
            <>
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="p-t14 p-ink font-semibold">Cash Allocation</p>
                    <p className="p-t11 p-muted">
                      {overview.activeMonthLabel ?? "FY 2026"}
                    </p>
                  </div>
                  <ChartExpandButton
                    isExpanded={isExpanded}
                    onToggle={toggleExpanded}
                    label="Cash Allocation"
                  />
                </div>
                <div className="p-seg-tabs w-full justify-center" role="tablist">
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

              <div className="flex flex-1 items-center justify-center py-3">
                <div className={`relative ${isExpanded ? "h-52 w-52" : "h-36 w-36"}`}>
                  <svg
                    viewBox="0 0 180 180"
                    className="h-full w-full -rotate-90"
                    role="img"
                    aria-label="Cash allocation donut chart"
                  >
                    <circle
                      cx="90"
                      cy="90"
                      r={radius}
                      fill="none"
                      stroke="var(--p-bg)"
                      strokeWidth="22"
                    />
                    {donutSegments.map((seg) => (
                      <circle
                        key={seg.key}
                        cx="90"
                        cy="90"
                        r={radius}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth="22"
                        strokeDasharray={seg.dashArray}
                        strokeDashoffset={seg.dashOffset}
                      />
                    ))}
                  </svg>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 text-center">
                    <span className="p-t11 p-muted">
                      {allocationMode === "cash-in" ? "Cash In" : "Cash Out"}
                    </span>
                    <span className="p-t16 p-ink mt-0.5 font-bold tabular-nums">
                      {allocationMode === "cash-in"
                        ? `${inCompact.prefix}${inCompact.main}${inCompact.suffix}`
                        : `${outCompact.prefix}${outCompact.main}${outCompact.suffix}`}
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-2 border-t pt-3" style={{ borderColor: "var(--p-border)" }}>
                {donutSlices.map((item) => (
                  <div
                    key={item.key}
                    className="p-t12 flex items-center justify-between gap-2"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="p-t10 shrink-0 rounded-md px-1.5 py-0.5 font-bold tabular-nums"
                        style={{
                          backgroundColor: item.color,
                          color: item.pillText,
                        }}
                      >
                        {Math.round(item.ratio * 100)}%
                      </span>
                      <span className="p-charcoal truncate">{item.label}</span>
                    </div>
                    <span className="p-ink shrink-0 font-semibold tabular-nums">
                      {formatShortAxisIdr(item.amount)}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </ExpandableChartFrame>
      </div>

      {/* Row 3: 3 Compact Settlement Progress Meters (Image 3 "Saving Plans" feel!) */}
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
        <div className="p-card space-y-2 p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="p-t12 p-ink font-semibold">Invoice Settlement</p>
            <span className="p-t11 p-muted tabular-nums">
              {overview.lunasCount} settled / {overview.partialCount} partial /{" "}
              {overview.unpaidInvoiceCount} unpaid
            </span>
          </div>
          <div
            className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full"
            style={{ backgroundColor: "var(--p-bar-bg)" }}
          >
            <span
              style={{
                width: `${(overview.lunasCount / invoiceCountTotal) * 100}%`,
                backgroundColor: "var(--p-chart-5)",
              }}
            />
            <span
              style={{
                width: `${(overview.partialCount / invoiceCountTotal) * 100}%`,
                backgroundColor: "var(--p-chart-3)",
              }}
            />
            <span
              style={{
                width: `${(overview.unpaidInvoiceCount / invoiceCountTotal) * 100}%`,
                backgroundColor: "var(--p-border-strong)",
              }}
            />
          </div>
        </div>

        <div className="p-card space-y-2 p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="p-t12 p-ink font-semibold">Supplier PO Settlement</p>
            <span className="p-t11 p-muted tabular-nums">
              {overview.cashOutPoPaidCount} paid / {overview.unpaidPoCount} unpaid
            </span>
          </div>
          <div
            className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full"
            style={{ backgroundColor: "var(--p-bar-bg)" }}
          >
            <span
              style={{
                width: `${(overview.cashOutPoPaidCount / poCountTotal) * 100}%`,
                backgroundColor: "var(--p-chart-1)",
              }}
            />
            <span
              style={{
                width: `${(overview.unpaidPoCount / poCountTotal) * 100}%`,
                backgroundColor: "var(--p-chart-3)",
              }}
            />
          </div>
        </div>

        <div className="p-card space-y-2 p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="p-t12 p-ink font-semibold">Manual Cashflow Entries</p>
            <span className="p-t11 p-muted tabular-nums">
              {overview.cashInManualCount} in · {overview.cashOutManualCount} out
            </span>
          </div>
          <p className="p-t11 p-charcoal tabular-nums">
            In <strong className="p-ink">{formatIdr(overview.cashInManual)}</strong>{" "}
            · Out <strong className="p-ink">{formatIdr(overview.cashOutManual)}</strong>
          </p>
        </div>
      </div>

      {/* Row 4: Direct Project COGS vs. Office Opex + Tax Compliance Summary */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="p-card flex flex-col justify-between gap-4 p-5 lg:col-span-6">
          <div>
            <h3 className="p-t14 p-ink font-semibold">
              Direct Project COGS vs. Office Overhead (Opex)
            </h3>
            <p className="p-t11 p-muted mt-0.5">
              Strict separation of Supplier PO &amp; project costs vs. office operations
            </p>
          </div>

          {(() => {
            const totalSplit = Math.max(
              1,
              overview.projectCogsTotal + overview.officeOpexTotal
            );
            const hasOut =
              overview.projectCogsTotal + overview.officeOpexTotal > 0;
            const cogsPct = hasOut
              ? Math.round((overview.projectCogsTotal / totalSplit) * 100)
              : 0;
            const opexPct = hasOut ? 100 - cogsPct : 0;

            return (
              <div className="space-y-3">
                <div
                  className="flex h-3 w-full gap-0.5 overflow-hidden rounded-full"
                  style={{ backgroundColor: "var(--p-bar-bg)" }}
                >
                  {cogsPct > 0 && (
                    <span
                      style={{
                        width: `${cogsPct}%`,
                        backgroundColor: "var(--p-chart-1)",
                      }}
                    />
                  )}
                  {opexPct > 0 && (
                    <span
                      style={{
                        width: `${opexPct}%`,
                        backgroundColor: "var(--p-chart-3)",
                      }}
                    />
                  )}
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <div
                    className="rounded-xl border p-3.5"
                    style={{
                      borderColor: "var(--p-info-border)",
                      backgroundColor: "var(--p-info-soft)",
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="p-t11 font-semibold"
                        style={{ color: "var(--p-info-text)" }}
                      >
                        Direct Project COGS
                      </span>
                      <span
                        className="p-t11 font-bold tabular-nums"
                        style={{ color: "var(--p-info-text)" }}
                      >
                        {cogsPct}%
                      </span>
                    </div>
                    <p className="p-t18 p-ink mt-1 font-bold tabular-nums">
                      {formatIdr(overview.projectCogsTotal)}
                    </p>
                  </div>

                  <div
                    className="rounded-xl border p-3.5"
                    style={{
                      borderColor: "var(--p-warning-border)",
                      backgroundColor: "var(--p-warning-soft)",
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="p-t11 font-semibold"
                        style={{ color: "var(--p-warning-text)" }}
                      >
                        Office Overhead (Opex)
                      </span>
                      <span
                        className="p-t11 font-bold tabular-nums"
                        style={{ color: "var(--p-warning-text)" }}
                      >
                        {opexPct}%
                      </span>
                    </div>
                    <p className="p-t18 p-ink mt-1 font-bold tabular-nums">
                      {formatIdr(overview.officeOpexTotal)}
                    </p>
                  </div>
                </div>
              </div>
            );
          })()}
        </section>

        <section className="p-card flex flex-col justify-between gap-3 p-5 lg:col-span-6">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="p-t14 p-ink font-semibold">
                Tax Compliance Summary
              </h3>
              <p className="p-t11 p-muted mt-0.5">
                {overview.activeMonthLabel ?? "All recorded periods"}
              </p>
            </div>
            <span className="p-badge-muted">Non-Ledger Est.</span>
          </div>

          <div className="space-y-2">
            <div
              className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5"
              style={{
                borderColor: "var(--p-border)",
                backgroundColor: "var(--p-surface-subtle)",
              }}
            >
              <div>
                <p className="p-t12 p-ink font-medium">Output VAT / PPN (11%)</p>
                <p className="p-t10 p-muted">From issued client invoices</p>
              </div>
              <span className="p-t13 p-ink font-bold tabular-nums">
                {formatIdr(overview.taxSummary.outputVatPpn)}
              </span>
            </div>

            <div
              className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5"
              style={{
                borderColor: "var(--p-border)",
                backgroundColor: "var(--p-surface-subtle)",
              }}
            >
              <div>
                <p className="p-t12 p-ink font-medium">Input VAT / PPN (Est.)</p>
                <p className="p-t10 p-muted">From confirmed Supplier POs</p>
              </div>
              <span className="p-t13 p-ink font-bold tabular-nums">
                {formatIdr(overview.taxSummary.inputVatPpn)}
              </span>
            </div>

            <div
              className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5"
              style={{
                borderColor: "var(--p-info-border)",
                backgroundColor: "var(--p-info-soft)",
              }}
            >
              <div>
                <p
                  className="p-t12 font-medium"
                  style={{ color: "var(--p-info-text)" }}
                >
                  Withholding Tax — PPh 23 (Est. 2% Service)
                </p>
                <p className="p-t10 p-muted">Estimated on service lines</p>
              </div>
              <span
                className="p-t13 font-bold tabular-nums"
                style={{ color: "var(--p-info-text)" }}
              >
                {formatIdr(overview.taxSummary.withholdingPph23)}
              </span>
            </div>
          </div>

          <p className="p-t10 p-muted italic">
            Estimated operational tax summary for POS tracking (non-ledger).
          </p>
        </section>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════
   4. INVENTORY OVERVIEW (Capsule Column Chart + Health Gauge + Top Lots Table)
   ═══════════════════════════════════════════════════════════════════════ */

export function InventoryOverviewCharts({
  lots,
}: {
  lots: readonly InventoryLot[];
}) {
  const [hoveredCat, setHoveredCat] = useState<string | null>(null);

  const stats = useMemo(() => {
    const byCat = new Map<
      PoCategory,
      { category: PoCategory; value: number; free: number; reserved: number; lots: number }
    >();
    for (const cat of PO_CATEGORY_OPTIONS) {
      byCat.set(cat, { category: cat, value: 0, free: 0, reserved: 0, lots: 0 });
    }

    let poLotsCount = 0;
    let manualHistoryCount = 0;
    let totalFree = 0;
    let totalReserved = 0;
    let depletedLots = 0;
    let totalValue = 0;
    let marginSum = 0;
    let marginCount = 0;

    for (const lot of lots) {
      if (lot.source !== "po") {
        manualHistoryCount += 1;
        continue;
      }
      poLotsCount += 1;
      const val = lot.remainingQty * lot.buyUnitPrice;
      totalValue += val;
      if (lot.remainingQty <= 0) depletedLots += 1;
      if ((lot.defaultSellPrice ?? 0) > 0 && lot.buyUnitPrice > 0) {
        marginSum += ((lot.defaultSellPrice ?? 0) - lot.buyUnitPrice) / (lot.defaultSellPrice ?? 1);
        marginCount += 1;
      }
      const bucket = byCat.get(lot.category);
      if (bucket) {
        bucket.value += val;
        bucket.lots += 1;
        if (lot.allocationStatus === "reserved") {
          bucket.reserved += lot.remainingQty;
          totalReserved += lot.remainingQty;
        } else {
          bucket.free += lot.remainingQty;
          totalFree += lot.remainingQty;
        }
      }
    }

    const categories = Array.from(byCat.values()).filter(
      (b) => b.lots > 0 || b.value > 0
    );
    const maxCatVal = Math.max(...categories.map((c) => c.value), 1);

    const topLots = lots
      .filter((l) => l.source === "po" && l.remainingQty > 0)
      .map((l) => ({ lot: l, value: l.remainingQty * l.buyUnitPrice }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);

    const lowStockCount = getLowStockItems(lots).length;
    const warehouseDist = getWarehouseDistribution(lots);

    return {
      poLotsCount,
      manualHistoryCount,
      totalFree,
      totalReserved,
      depletedLots,
      lowStockCount,
      warehouseDist,
      totalValue,
      avgMargin: marginCount > 0 ? marginSum / marginCount : null,
      categories,
      maxCatVal,
      topLots,
    };
  }, [lots]);

  const totalUnits = stats.totalFree + stats.totalReserved;
  const freeRatio = totalUnits > 0 ? stats.totalFree / totalUnits : 0;
  const valCompact = formatCompactIdr(stats.totalValue);
  const ringRadius = 46;
  const ringCirc = 2 * Math.PI * ringRadius;
  const activeCat =
    stats.categories.find((c) => c.category === hoveredCat) ??
    stats.categories[0];

  return (
    <div className="space-y-4">
      {/* Row 1: 7-col Capsule Column Chart + 5-col Warehouse Allocation Ring */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <ExpandableChartFrame
          ariaLabel="Stock valuation by category"
          className="p-card flex flex-col justify-between p-5 lg:col-span-7"
        >
          {({ isExpanded, toggleExpanded }) => (
            <>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="p-t14 p-ink font-semibold">
                    Stock Cost Valuation by Category
                  </p>
                  <p className="p-t28 p-ink mt-1 font-bold tabular-nums">
                    {valCompact.prefix}
                    {valCompact.main}
                    <span className="p-muted font-semibold">
                      {valCompact.suffix}
                    </span>
                  </p>
                  <p className="p-t11 p-muted mt-0.5 tabular-nums">
                    {activeCat
                      ? `${activeCat.category}: ${formatIdr(activeCat.value)} (${activeCat.free + activeCat.reserved} units · ${activeCat.lots} lots)`
                      : "Calculated per batch cost × remaining qty"}
                  </p>
                </div>
                <ChartExpandButton
                  isExpanded={isExpanded}
                  onToggle={toggleExpanded}
                  label="Stock Cost Valuation by Category"
                />
              </div>

              {stats.categories.length === 0 ? (
                <p className="p-t12 p-muted py-10 text-center">
                  No warehouse stock recorded yet.
                </p>
              ) : (
                <div
                  className={`mt-4 flex items-end justify-around gap-4 border-b px-4 pb-2 ${
                    isExpanded ? "min-h-[240px] flex-1" : "h-40"
                  }`}
                  style={{ borderColor: "var(--p-border)" }}
                >
                  {stats.categories.map((cat, idx) => {
                    const pct = Math.max(
                      12,
                      Math.round((cat.value / stats.maxCatVal) * 100)
                    );
                    const isFocus =
                      hoveredCat === cat.category ||
                      (!hoveredCat && idx === 0);
                    const catColorMap: Record<PoCategory, string> = {
                      ICT: "var(--p-chart-1)",
                      MS: "var(--p-chart-4)",
                      FOA: "var(--p-chart-2)",
                      General: "var(--p-chart-3)",
                      Lainnya: "var(--p-chart-5)",
                    };
                    const barColor =
                      catColorMap[cat.category] ?? "var(--p-chart-1)";
                    return (
                      <button
                        key={cat.category}
                        type="button"
                        onMouseEnter={() => setHoveredCat(cat.category)}
                        onMouseLeave={() => setHoveredCat(null)}
                        onFocus={() => setHoveredCat(cat.category)}
                        onBlur={() => setHoveredCat(null)}
                        aria-label={`${cat.category}: ${formatIdr(cat.value)}`}
                        className="flex h-full flex-1 cursor-pointer flex-col items-center justify-end gap-2 focus:outline-none"
                      >
                        <div
                          className="relative flex h-full w-full max-w-[34px] items-end overflow-hidden rounded-full"
                          style={{ backgroundColor: "var(--p-bar-bg)" }}
                        >
                          <span
                            className="w-full rounded-full transition-all duration-200"
                            style={{
                              height: `${pct}%`,
                              backgroundColor: barColor,
                              opacity: isFocus ? 1 : 0.72,
                            }}
                          />
                        </div>
                        <span
                          className={`p-t11 ${
                            isFocus ? "p-ink font-semibold" : "p-muted"
                          }`}
                        >
                          {cat.category}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </ExpandableChartFrame>

        <section className="p-card flex flex-col justify-between p-5 lg:col-span-5">
          <div>
            <p className="p-t14 p-ink font-semibold">
              Warehouse Allocation Health
            </p>
            <p className="p-t11 p-muted mt-0.5">
              Share of unreserved stock ready for new quotations
            </p>
          </div>

          <div className="my-3 flex items-center gap-5">
            <div className="relative h-28 w-28 shrink-0">
              <svg viewBox="0 0 112 112" className="h-full w-full -rotate-90" aria-hidden="true">
                <circle
                  cx="56"
                  cy="56"
                  r={ringRadius}
                  fill="none"
                  stroke={
                    totalUnits > 0 ? "var(--p-chart-1)" : "var(--p-border)"
                  }
                  strokeWidth="12"
                />
                {freeRatio > 0 && (
                  <circle
                    cx="56"
                    cy="56"
                    r={ringRadius}
                    fill="none"
                    stroke="var(--p-chart-5)"
                    strokeWidth="12"
                    strokeDasharray={`${freeRatio * ringCirc} ${ringCirc}`}
                    strokeLinecap="round"
                  />
                )}
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="p-t20 p-ink font-bold tabular-nums">
                  {Math.round(freeRatio * 100)}%
                </span>
                <span className="p-t10 p-muted">Free</span>
              </div>
            </div>

            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="p-t12 p-charcoal">Available Units</span>
                <span className="p-t13 font-bold tabular-nums" style={{ color: "var(--p-success-text)" }}>
                  {stats.totalFree.toLocaleString("id-ID")}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="p-t12 p-charcoal">Reserved (PO)</span>
                <span className="p-t13 font-bold tabular-nums" style={{ color: "var(--p-chart-1)" }}>
                  {stats.totalReserved.toLocaleString("id-ID")}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="p-t12 p-charcoal">Low Stock Alerts</span>
                <span
                  className="p-t13 font-bold tabular-nums"
                  style={{
                    color:
                      stats.lowStockCount > 0
                        ? "var(--p-warning-text)"
                        : "var(--p-ink)",
                  }}
                >
                  {stats.lowStockCount} SKU{stats.lowStockCount === 1 ? "" : "s"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="p-t12 p-charcoal">Depleted Lots</span>
                <span className="p-t13 p-ink font-bold tabular-nums">
                  {stats.depletedLots}
                </span>
              </div>
            </div>
          </div>

          <div
            className="flex items-center justify-between border-t pt-3"
            style={{ borderColor: "var(--p-border)" }}
          >
            <span className="p-t11 p-muted">
              Avg Default Sell Margin ({stats.poLotsCount} PO lots)
            </span>
            <span className="p-badge-ok tabular-nums">
              {stats.avgMargin !== null
                ? `${(stats.avgMargin * 100).toFixed(1)}%`
                : "—"}
            </span>
          </div>
        </section>
      </div>

      {/* Row 2: Top Active Lots Mini-Table + Dual-Tone Category Bars */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="p-card overflow-hidden p-5 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h3 className="p-t14 p-ink font-semibold">
                Top Active Stock Lots
              </h3>
              <p className="p-t11 p-muted">
                Highest cost value items with default sell price
              </p>
            </div>
            <span className="p-badge-muted tabular-nums">
              {lots.length} total entries
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr
                  className="p-table-head border-y"
                  style={{ borderColor: "var(--p-border)" }}
                >
                  <th className="px-2.5 py-2 font-medium">Item</th>
                  <th className="px-2.5 py-2 text-center font-medium">Status</th>
                  <th className="px-2.5 py-2 text-right font-medium">Qty</th>
                  <th className="px-2.5 py-2 text-right font-medium">Cost Val</th>
                  <th className="px-2.5 py-2 text-right font-medium">Default Sell</th>
                </tr>
              </thead>
              <tbody className="p-table-body">
                {stats.topLots.map(({ lot, value }) => (
                  <tr key={lot.id}>
                    <td className="px-2.5 py-2">
                      <p className="p-t12 p-ink max-w-[200px] truncate font-medium">
                        {lot.itemName}
                      </p>
                      {lot.sku && (
                        <p className="p-t10 p-muted truncate">{lot.sku}</p>
                      )}
                    </td>
                    <td className="px-2.5 py-2 text-center">
                      <span
                        className={
                          lot.allocationStatus === "reserved"
                            ? "p-badge-warn"
                            : "p-badge-ok"
                        }
                      >
                        {lot.allocationStatus === "reserved" ? "Reserved" : "Free"}
                      </span>
                    </td>
                    <td className="p-t11 p-charcoal px-2.5 py-2 text-right tabular-nums">
                      {lot.remainingQty} {lot.uom}
                    </td>
                    <td className="p-t11 p-ink px-2.5 py-2 text-right font-semibold tabular-nums">
                      {formatIdr(value)}
                    </td>
                    <td className="p-t11 px-2.5 py-2 text-right font-medium tabular-nums" style={{ color: (lot.defaultSellPrice ?? 0) > 0 ? "var(--p-accent-text)" : "var(--p-muted)" }}>
                      {(lot.defaultSellPrice ?? 0) > 0
                        ? formatIdr(lot.defaultSellPrice ?? 0)
                        : "—"}
                    </td>
                  </tr>
                ))}
                {stats.topLots.length === 0 && (
                  <tr>
                    <td colSpan={5} className="p-t12 p-muted px-3 py-6 text-center">
                      No active stock lots in warehouse yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="p-card flex flex-col justify-between p-5 lg:col-span-5">
          <div>
            <h3 className="p-t14 p-ink font-semibold">
              Free vs Reserved by Category
            </h3>
            <p className="p-t11 p-muted mt-0.5">
              Unit balance across warehouse categories
            </p>
          </div>

          {stats.categories.length === 0 ? (
            <p className="p-t12 p-muted py-8 text-center">
              No stock categories recorded yet.
            </p>
          ) : (
            <div className="mt-4 space-y-3.5">
              {stats.categories.map((cat) => {
                const catUnits = Math.max(1, cat.free + cat.reserved);
                const freePct = Math.round((cat.free / catUnits) * 100);
                const resvPct = Math.round((cat.reserved / catUnits) * 100);
                return (
                  <div key={cat.category} className="space-y-1.5">
                    <div className="p-t12 flex items-center justify-between gap-2">
                      <span className="p-ink font-semibold">{cat.category}</span>
                      <span className="p-t11 p-muted tabular-nums">
                        {cat.free} free · {cat.reserved} reserved
                      </span>
                    </div>
                    <div
                      className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full"
                      style={{ backgroundColor: "var(--p-bar-bg)" }}
                    >
                      {cat.free > 0 && (
                        <span
                          style={{
                            width: `${freePct}%`,
                            backgroundColor: "var(--p-chart-5)",
                          }}
                        />
                      )}
                      {cat.reserved > 0 && (
                        <span
                          style={{
                            width: `${resvPct}%`,
                            backgroundColor: "var(--p-chart-1)",
                          }}
                        />
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Row 3: 4-Warehouse Location Distribution Strip */}
      <section className="p-card p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="p-t14 p-ink font-semibold">
              4-Warehouse Location Distribution
            </h3>
            <p className="p-t11 p-muted">
              Active unit and cost valuation split across storage locations
            </p>
          </div>
          <span className="p-badge-muted tabular-nums">
            {totalUnits.toLocaleString("id-ID")} total units
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {stats.warehouseDist.map((wh) => {
            const sharePct =
              totalUnits > 0 ? Math.round((wh.totalUnits / totalUnits) * 100) : 0;
            const colorMap = {
              main: "var(--p-chart-1)",
              retail: "var(--p-chart-2)",
              project: "var(--p-chart-3)",
              mobile_tech: "var(--p-chart-4)",
            } as const;
            const barColor = colorMap[wh.location];
            const whCompact = formatCompactIdr(wh.valuation);
            return (
              <div
                key={wh.location}
                className="rounded-xl border p-3.5"
                style={{
                  borderColor: "var(--p-border)",
                  backgroundColor: "var(--p-surface-subtle)",
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="p-t12 p-ink font-semibold">{wh.label}</span>
                  <span className="p-t10 p-muted font-semibold tabular-nums">
                    {sharePct}%
                  </span>
                </div>
                <p className="p-t18 p-ink mt-1.5 font-bold tabular-nums">
                  {whCompact.prefix}
                  {whCompact.main}
                  <span className="p-muted font-semibold">
                    {whCompact.suffix}
                  </span>
                </p>
                <div
                  className="mt-2 h-1.5 w-full overflow-hidden rounded-full"
                  style={{ backgroundColor: "var(--p-bar-bg)" }}
                >
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${sharePct}%`,
                      backgroundColor: barColor,
                    }}
                  />
                </div>
                <p className="p-t10 p-muted mt-1.5 tabular-nums">
                  {wh.availableUnits} free · {wh.reservedUnits} reserved ·{" "}
                  {wh.lotCount} lot{wh.lotCount === 1 ? "" : "s"}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
