"use client";

import { useId, useMemo, useState } from "react";
import {
  CaretLeft,
  CaretRight,
  ChartLineUp,
  Receipt,
  Target,
  Truck,
} from "@phosphor-icons/react";
import {
  computeDivisionOverview,
  formatCompactIdr,
  formatIdr,
  formatPercent,
  getInvoiceStatusMeta,
  type DivisionCode,
  type InvoiceRecord,
  type PortalData,
  type QuarterFilter,
} from "@/lib/portal/data";
import { PORTAL_EASE, m } from "./PortalMotion";
import { InvoiceStatusLegend } from "./PortalSubViews";

interface DivisionDashboardProps {
  data: PortalData;
  division: DivisionCode;
  onOpenInvoices: () => void;
  onOpenSalesTargets: () => void;
  onSelectSalesPerson: (salesPerson: string) => void;
  onSelectInvoice?: (invoice: InvoiceRecord) => void;
}

const DIVISION_DESCRIPTIONS: Record<DivisionCode, string> = {
  ICT: "Ringkasan performa divisi ICT: tim sales, proporsi proyek, tren kuartalan, dan klien utama.",
  MS: "Ringkasan performa divisi Managed Service: proyek SERPO/P3AK, tren kuartal, dan klien.",
  FOA: "Ringkasan performa divisi Fiber Optic Access: aktivasi FTTH/ICON+, tren kuartal, dan invoice.",
};

const DONUT_COLORS = [
  "var(--p-donut-1)",
  "var(--p-donut-2)",
  "var(--p-donut-3)",
  "var(--p-donut-4)",
  "var(--p-donut-5)",
] as const;

const INVOICES_PER_PAGE = 5;
const MAX_RECENT_INVOICES = 15; // 1–3 halaman × 5 baris

export function DivisionDashboard({
  data,
  division,
  onOpenInvoices,
  onOpenSalesTargets,
  onSelectSalesPerson,
  onSelectInvoice,
}: DivisionDashboardProps) {
  const [selectedQuarter, setSelectedQuarter] = useState<QuarterFilter>("ALL");
  const [hoveredQuarter, setHoveredQuarter] = useState<string | null>(null);
  const [invoicePage, setInvoicePage] = useState(1);

  const areaHatchId = useId();
  const isQuarterFocused = selectedQuarter !== "ALL";

  const overview = useMemo(
    () => computeDivisionOverview(data, division, selectedQuarter),
    [data, division, selectedQuarter]
  );

  const recentSubset = useMemo(
    () => overview.recentInvoices.slice(0, MAX_RECENT_INVOICES),
    [overview.recentInvoices]
  );

  const totalInvoicePages = Math.max(
    1,
    Math.ceil(recentSubset.length / INVOICES_PER_PAGE)
  );
  const safeInvoicePage = Math.min(invoicePage, totalInvoicePages);
  const visibleInvoices = recentSubset.slice(
    (safeInvoicePage - 1) * INVOICES_PER_PAGE,
    safeInvoicePage * INVOICES_PER_PAGE
  );

  const pageNumbers = useMemo(
    () => Array.from({ length: totalInvoicePages }, (_, idx) => idx + 1),
    [totalInvoicePages]
  );

  function handleToggleQuarter(q: "Q1" | "Q2" | "Q3" | "Q4") {
    setSelectedQuarter((prev) => (prev === q ? "ALL" : q));
    setInvoicePage(1);
  }

  function handleResetQuarter() {
    setSelectedQuarter("ALL");
    setInvoicePage(1);
  }

  const netCompact = formatCompactIdr(overview.totalNettSales);
  const recCompact = formatCompactIdr(overview.totalDiterima);
  const targetCompact = formatCompactIdr(overview.ytdTarget);
  const cashOutCompact = formatCompactIdr(overview.cashOutFleetTotal);

  // Donut SVG geometry
  const donutRadius = 56;
  const donutCircumference = 2 * Math.PI * donutRadius;
  const donutSlices = useMemo(() => {
    const gap = overview.projectBreakdown.length > 1 ? 5 : 0;
    const segments: Array<{
      projectName: string;
      nettSales: number;
      ratio: number;
      color: string;
      dashArray: string;
      dashOffset: number;
    }> = [];
    let accumulated = 0;

    overview.projectBreakdown.forEach((proj, idx) => {
      const sliceLen = Math.max(0, proj.ratio * donutCircumference - gap);
      segments.push({
        projectName: proj.projectName,
        nettSales: proj.nettSales,
        ratio: proj.ratio,
        color: DONUT_COLORS[idx % DONUT_COLORS.length] ?? "var(--p-donut-4)",
        dashArray: `${sliceLen} ${donutCircumference}`,
        dashOffset: -accumulated,
      });
      accumulated += proj.ratio * donutCircumference;
    });
    return segments;
  }, [overview.projectBreakdown, donutCircumference]);

  // Stepped 4-Quarter Area Chart coordinates (viewBox 0 0 600 130)
  const quarterCeiling = Math.max(
    ...overview.quarters.map((q) => q.nettSales),
    1
  );
  const quarterPolygons = useMemo(() => {
    const width = 600;
    const height = 130;
    const colW = width / 4;
    const padTop = 18;
    const usableH = height - padTop;

    const heights = overview.quarters.map((q) => {
      if (q.nettSales <= 0) return 10;
      return Math.max(14, (q.nettSales / quarterCeiling) * usableH);
    });

    return overview.quarters.map((q, idx) => {
      const x0 = idx * colW;
      const x1 = (idx + 1) * colW;
      const hCurr = heights[idx] ?? 12;
      const hPrev = idx > 0 ? (heights[idx - 1] ?? hCurr) : hCurr;
      const hNext = idx < 3 ? (heights[idx + 1] ?? hCurr) : hCurr;

      const yStart = height - (idx === 0 ? hCurr : (hPrev + hCurr) / 2);
      const yMid = height - hCurr;
      const yEnd = height - (idx === 3 ? hCurr : (hCurr + hNext) / 2);
      const xMid = (x0 + x1) / 2;

      const topLine = `M ${x0} ${yStart} C ${x0 + colW * 0.25} ${yStart}, ${xMid - colW * 0.2} ${yMid}, ${xMid} ${yMid} C ${xMid + colW * 0.2} ${yMid}, ${x1 - colW * 0.25} ${yEnd}, ${x1} ${yEnd}`;
      const areaPath = `${topLine} L ${x1} ${height} L ${x0} ${height} Z`;

      return {
        ...q,
        topLine,
        areaPath,
        x1,
      };
    });
  }, [overview.quarters, quarterCeiling]);

  return (
    <div className="space-y-4">
      {/* Top Row: Division Overview Title + 3 Compact Circular-Icon KPIs */}
      <section
        aria-label={`Ringkasan divisi ${division}`}
        className="p-card flex flex-col justify-between gap-5 p-5 lg:flex-row lg:items-center"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="p-t18 p-ink font-bold tracking-tight">
              {division} OVERVIEW
            </h2>
            <span className="p-chip">
              {overview.invoiceCount} Invoice
              {isQuarterFocused ? ` · ${selectedQuarter}` : ""}
            </span>
          </div>
          <p className="p-t12 p-muted mt-1 max-w-md">
            {DIVISION_DESCRIPTIONS[division]}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 lg:w-[560px] lg:shrink-0 lg:gap-4">
          <div className="flex items-center gap-3">
            <span
              className="p-kpi-icon-circle"
              data-focused={isQuarterFocused}
              aria-hidden="true"
            >
              <Target size={17} weight="bold" />
            </span>
            <div>
              <p className="p-t18 p-ink font-bold tabular-nums">
                {targetCompact.prefix}
                {targetCompact.main}
                <span className="p-muted font-semibold">
                  {targetCompact.suffix}
                </span>
              </p>
              <p className="p-t11 p-muted flex items-center gap-1.5 whitespace-nowrap">
                <span>{isQuarterFocused ? `Target ${selectedQuarter}` : "Target"}</span>
                <span style={{ color: "var(--p-accent)" }}>
                  Nett {netCompact.prefix}
                  {netCompact.main}
                  {netCompact.suffix}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span
              className="p-kpi-icon-circle"
              data-focused={isQuarterFocused}
              aria-hidden="true"
            >
              <ChartLineUp size={17} weight="bold" />
            </span>
            <div>
              <p className="p-t18 p-ink font-bold tabular-nums">
                {recCompact.prefix}
                {recCompact.main}
                <span className="p-muted font-semibold">{recCompact.suffix}</span>
              </p>
              <p className="p-t11 p-muted flex items-center gap-1.5 whitespace-nowrap">
                <span>Cash In</span>
                <span style={{ color: "var(--p-status-ok-text)" }}>
                  {formatPercent(overview.collectionRate)}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span
              className="p-kpi-icon-circle"
              data-focused={isQuarterFocused}
              aria-hidden="true"
            >
              <Truck size={17} weight="bold" />
            </span>
            <div>
              <p className="p-t18 p-ink font-bold tabular-nums">
                {cashOutCompact.prefix}
                {cashOutCompact.main}
                <span className="p-muted font-semibold">
                  {cashOutCompact.suffix}
                </span>
              </p>
              <p className="p-t11 p-muted flex items-center gap-1.5 whitespace-nowrap">
                <span>Cash Out</span>
                <span>Armada (All)</span>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Middle Row: Constant-height 3 Cards (Sales Team | Project Breakdown | Recent Invoices) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* 1. Sales Team */}
        <section
          aria-label="Tim sales divisi"
          className="p-card flex flex-col p-5 lg:col-span-4 lg:h-[404px]"
        >
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="p-t14 p-ink font-semibold">Sales Team</h3>
            <button
              type="button"
              onClick={onOpenSalesTargets}
              className="p-btn-sm"
            >
              Target
            </button>
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto pr-0.5">
            {overview.salesTeam.map((member) => {
              const memberCompact = formatCompactIdr(member.nettSales);
              return (
                <m.button
                  key={member.salesPerson}
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.99 }}
                  transition={{ duration: 0.14, ease: PORTAL_EASE }}
                  onClick={() => onSelectSalesPerson(member.salesPerson)}
                  className="p-subcard-mesh"
                  title={`Buka detail performa ${member.salesPerson}`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="p-t11 flex h-9 w-9 shrink-0 items-center justify-center font-semibold"
                      style={{
                        borderRadius: "9999px",
                        backgroundColor: isQuarterFocused
                          ? "var(--p-heat-1)"
                          : "var(--p-surface)",
                        border: "1px solid var(--p-border)",
                        color: isQuarterFocused
                          ? "var(--p-accent-hover)"
                          : "var(--p-ink)",
                      }}
                    >
                      {member.initials}
                    </span>
                    <div className="min-w-0">
                      <p className="p-t12 p-ink truncate font-semibold">
                        {member.salesPerson}
                      </p>
                      <p className="p-t11 p-muted truncate">
                        {member.invoiceCount} inv ·{" "}
                        {member.monthlyTarget > 0
                          ? `Target ${formatCompactIdr(member.monthlyTarget).prefix}${formatCompactIdr(member.monthlyTarget).main}${formatCompactIdr(member.monthlyTarget).suffix}/bln`
                          : "Kontributor"}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <span className="p-t12 p-ink font-semibold tabular-nums">
                      {memberCompact.prefix}
                      {memberCompact.main}
                      <span className="p-muted font-medium">
                        {memberCompact.suffix}
                      </span>
                    </span>
                    <CaretRight
                      size={13}
                      style={{ color: "var(--p-muted)" }}
                      aria-hidden="true"
                    />
                  </div>
                </m.button>
              );
            })}

            {overview.salesTeam.length <= 2 && overview.invoiceCount > 0 && (
              <>
                <div className="p-subcard">
                  <div>
                    <p className="p-t11 p-muted">
                      Bulan Puncak ({isQuarterFocused ? selectedQuarter : division})
                    </p>
                    <p className="p-t12 p-ink mt-0.5 font-semibold">
                      {overview.peakMonthLabel}
                    </p>
                  </div>
                  <span className="p-t12 p-ink font-semibold tabular-nums">
                    {formatIdr(overview.peakMonthSales)}
                  </span>
                </div>
                <div className="p-subcard">
                  <div>
                    <p className="p-t11 p-muted">Rata-rata Nilai Invoice</p>
                    <p className="p-t12 p-ink mt-0.5 font-semibold">
                      {overview.invoiceCount} Transaksi
                    </p>
                  </div>
                  <span className="p-t12 p-ink font-semibold tabular-nums">
                    {formatIdr(overview.avgInvoiceValue)}
                  </span>
                </div>
              </>
            )}

            {overview.salesTeam.length === 0 && (
              <p className="p-t12 p-muted py-10 text-center">
                Belum ada transaksi sales pada kuartal ini.
              </p>
            )}
          </div>
        </section>

        {/* 2. Project Breakdown Donut */}
        <section
          aria-label="Komposisi proyek divisi"
          className="p-card flex flex-col p-5 lg:col-span-4 lg:h-[404px]"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="p-t14 p-ink font-semibold">Project Breakdown</h3>
            <button
              type="button"
              onClick={onOpenInvoices}
              className="p-t12 p-charcoal font-medium hover:underline"
            >
              See all
            </button>
          </div>

          <div className="flex flex-1 items-center justify-center py-2">
            <div className="relative h-36 w-36">
              <svg
                viewBox="0 0 160 160"
                className="h-full w-full -rotate-90"
                role="img"
                aria-label={`Proporsi proyek divisi ${division}`}
              >
                <circle
                  cx="80"
                  cy="80"
                  r={donutRadius}
                  fill="none"
                  stroke="var(--p-bg)"
                  strokeWidth="22"
                />
                {donutSlices.map((slice) => (
                  <circle
                    key={slice.projectName}
                    cx="80"
                    cy="80"
                    r={donutRadius}
                    fill="none"
                    stroke={slice.color}
                    strokeWidth="22"
                    strokeDasharray={slice.dashArray}
                    strokeDashoffset={slice.dashOffset}
                    strokeLinecap="butt"
                  />
                ))}
              </svg>

              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div
                  className="flex h-16 w-16 flex-col items-center justify-center text-center transition-colors duration-200"
                  style={{
                    borderRadius: "9999px",
                    backgroundColor: isQuarterFocused
                      ? "var(--p-accent)"
                      : "var(--p-ink)",
                    color: "var(--p-surface)",
                  }}
                >
                  <span className="p-t12 font-bold tabular-nums">
                    {overview.invoiceCount}
                  </span>
                  <span className="p-t10 opacity-85">
                    {isQuarterFocused ? selectedQuarter : "Invoices"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-auto space-y-1.5">
            {donutSlices.map((slice) => (
              <div
                key={slice.projectName}
                className="p-t12 flex items-center justify-between gap-2"
              >
                <span className="p-charcoal flex min-w-0 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0"
                    style={{
                      backgroundColor: slice.color,
                      borderRadius: "9999px",
                    }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{slice.projectName}</span>
                </span>
                <span className="p-ink shrink-0 font-semibold tabular-nums">
                  {formatPercent(slice.ratio)}
                </span>
              </div>
            ))}
            {donutSlices.length === 0 && (
              <p className="p-t12 p-muted text-center">Tidak ada data proyek.</p>
            )}
          </div>
        </section>

        {/* 3. Recent Invoices List with constant height & numbered pagination */}
        <section
          aria-label="Daftar invoice divisi"
          className="p-card flex flex-col p-5 lg:col-span-4 lg:h-[404px]"
        >
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <h3 className="p-t14 p-ink truncate font-semibold">
              Recent Invoices
            </h3>
            <button
              type="button"
              onClick={onOpenInvoices}
              className="p-btn-sm shrink-0"
            >
              Semua ({overview.invoiceCount})
            </button>
          </div>

          <div className="flex-1 overflow-y-auto">
            <div className="space-y-1.5">
              {visibleInvoices.map((inv, idx) => {
                const statusMeta = getInvoiceStatusMeta(inv);
                return (
                  <button
                    key={`${inv.invNo}-${idx}`}
                    type="button"
                    title={`Status: ${statusMeta.label}`}
                    onClick={() => onSelectInvoice?.(inv)}
                    className={[
                      "p-list-row flex w-full items-center justify-between gap-2.5 py-2 text-left",
                      onSelectInvoice ? "cursor-pointer" : "",
                      statusMeta.rowClass,
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className="flex h-7 w-7 shrink-0 items-center justify-center"
                        style={{
                          borderRadius: "9999px",
                          backgroundColor: "var(--p-bg)",
                          color: "var(--p-charcoal)",
                        }}
                        aria-hidden="true"
                      >
                        <Receipt size={13} />
                      </span>
                      <div className="min-w-0">
                        <p className="p-t12 p-ink truncate font-medium">
                          {inv.clientName}
                        </p>
                        <p className="p-t10 p-muted truncate tabular-nums">
                          {inv.invDate} · {inv.invNo}
                        </p>
                      </div>
                    </div>

                    <p className="p-t11 p-ink shrink-0 font-semibold tabular-nums">
                      {formatIdr(inv.nettSales)}
                    </p>
                  </button>
                );
              })}

              {visibleInvoices.length === 0 && (
                <p className="p-t12 p-muted py-12 text-center">
                  Tidak ada invoice pada filter aktif.
                </p>
              )}
            </div>
          </div>

          <div
            className="border-t py-2"
            style={{ borderColor: "var(--p-border)" }}
          >
            <InvoiceStatusLegend compact />
          </div>

          {/* Fixed footer pagination (1, 2, 3...) */}
          <div
            className="flex items-center justify-between border-t pt-2.5"
            style={{ borderColor: "var(--p-border)" }}
          >
            <span className="p-t11 p-muted tabular-nums">
              Hal {safeInvoicePage} / {totalInvoicePages}
            </span>
            <div className="flex items-center gap-1" aria-label="Halaman invoice">
              <button
                type="button"
                disabled={safeInvoicePage <= 1}
                onClick={() => setInvoicePage((p) => Math.max(1, p - 1))}
                aria-label="Halaman sebelumnya"
                className="p-page-num"
              >
                <CaretLeft size={12} weight="bold" aria-hidden="true" />
              </button>
              {pageNumbers.map((num) => (
                <button
                  key={num}
                  type="button"
                  data-active={num === safeInvoicePage}
                  onClick={() => setInvoicePage(num)}
                  className="p-page-num tabular-nums"
                >
                  {num}
                </button>
              ))}
              <button
                type="button"
                disabled={safeInvoicePage >= totalInvoicePages}
                onClick={() =>
                  setInvoicePage((p) => Math.min(totalInvoicePages, p + 1))
                }
                aria-label="Halaman berikutnya"
                className="p-page-num"
              >
                <CaretRight size={12} weight="bold" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Bottom Row: Quarterly Interactive Selector Analytics (7 cols) + Top Clients (5 cols) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Bottom-Left: Analytics of Division (acts as active time-range selector) */}
        <section
          aria-label={`Analitik dan pemilih rentang waktu ${division}`}
          className="p-card flex flex-col p-5 lg:col-span-7 lg:h-[324px]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="p-t14 p-ink font-semibold">
                Analytics of {division}
              </h3>
              <p className="p-t11 p-muted mt-0.5">
                Klik kuartal untuk memfokuskan seluruh data pada rentang waktu tersebut
              </p>
            </div>

            {isQuarterFocused ? (
              <button
                type="button"
                onClick={handleResetQuarter}
                className="p-btn-sm"
              >
                Tampilkan Semua
              </button>
            ) : (
              <span className="p-chip">Q1–Q4 2026 (Setahun)</span>
            )}
          </div>

          {/* 4-column interactive time-range buttons */}
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {overview.quarters.map((q) => {
              const qCompact = formatCompactIdr(q.nettSales);
              const isSelected = selectedQuarter === q.quarter;
              const isHighlighted =
                selectedQuarter === "ALL" ? q.isPeak : isSelected;
              const isPreview = hoveredQuarter === q.quarter && !isSelected;

              return (
                <button
                  key={q.quarter}
                  type="button"
                  onClick={() => handleToggleQuarter(q.quarter)}
                  onMouseEnter={() => setHoveredQuarter(q.quarter)}
                  onMouseLeave={() => setHoveredQuarter(null)}
                  onFocus={() => setHoveredQuarter(q.quarter)}
                  onBlur={() => setHoveredQuarter(null)}
                  aria-pressed={isSelected}
                  className="cursor-pointer rounded-[10px] border p-2.5 text-left transition-colors duration-150 focus:outline-none"
                  style={{
                    borderColor: isSelected
                      ? "var(--p-accent)"
                      : isPreview
                        ? "var(--p-bar-hover-stripe)"
                        : "transparent",
                    backgroundColor: isSelected
                      ? "var(--p-heat-1)"
                      : isPreview
                        ? "var(--p-surface-subtle)"
                        : "transparent",
                  }}
                >
                  <p className="p-t11 p-muted flex items-center gap-1.5">
                    <span
                      style={{
                        color: isSelected ? "var(--p-accent-hover)" : undefined,
                        fontWeight: isSelected ? 600 : undefined,
                      }}
                    >
                      {q.quarter} ({q.rangeLabel})
                    </span>
                    {isHighlighted && (
                      <span
                        className="inline-block h-1.5 w-1.5"
                        style={{
                          backgroundColor: "var(--p-accent)",
                          borderRadius: "9999px",
                        }}
                        aria-hidden="true"
                      />
                    )}
                  </p>
                  <p className="p-t18 p-ink mt-1 font-bold tabular-nums">
                    {qCompact.prefix}
                    {qCompact.main}
                    <span className="p-muted font-semibold">
                      {qCompact.suffix}
                    </span>
                  </p>
                  <p className="p-t10 p-muted mt-0.5 tabular-nums">
                    {q.invoiceCount} Invoices
                  </p>
                </button>
              );
            })}
          </div>

          {/* 4-Quarter Clickable Stepped Area Chart */}
          <div className="mt-auto overflow-hidden pt-2" style={{ borderRadius: "10px" }}>
            <svg
              viewBox="0 0 600 130"
              className="h-[116px] w-full"
              preserveAspectRatio="none"
              role="img"
              aria-label={`Grafik area kuartalan ${division}`}
            >
              <defs>
                <pattern
                  id={areaHatchId}
                  width="8"
                  height="8"
                  patternTransform="rotate(45 0 0)"
                  patternUnits="userSpaceOnUse"
                >
                  <rect width="8" height="8" fill="var(--p-accent)" />
                  <line
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="8"
                    stroke="var(--p-bar-hover-stripe)"
                    strokeOpacity="0.45"
                    strokeWidth="2.5"
                  />
                </pattern>
              </defs>

              {quarterPolygons.map((poly, idx) => {
                const isSelected = selectedQuarter === poly.quarter;
                const isActiveSegment =
                  selectedQuarter === "ALL" ? poly.isPeak : isSelected;
                const isHoverPreview =
                  hoveredQuarter === poly.quarter && !isActiveSegment;

                return (
                  <g
                    key={poly.quarter}
                    onClick={() => handleToggleQuarter(poly.quarter)}
                    onMouseEnter={() => setHoveredQuarter(poly.quarter)}
                    onMouseLeave={() => setHoveredQuarter(null)}
                    className="cursor-pointer"
                  >
                    <path
                      d={poly.areaPath}
                      fill={
                        isActiveSegment
                          ? `url(#${areaHatchId})`
                          : isHoverPreview
                            ? "var(--p-bar-hover-bg)"
                            : "var(--p-bar-bg)"
                      }
                    />
                    <path
                      d={poly.topLine}
                      fill="none"
                      stroke={
                        isActiveSegment
                          ? "var(--p-accent-hover)"
                          : isHoverPreview
                            ? "var(--p-accent)"
                            : "var(--p-border-strong)"
                      }
                      strokeOpacity={isActiveSegment || isHoverPreview ? 0.9 : 0.35}
                      strokeWidth="2"
                    />
                    {idx < 3 && (
                      <line
                        x1={poly.x1}
                        y1="0"
                        x2={poly.x1}
                        y2="130"
                        stroke="var(--p-surface)"
                        strokeWidth="2"
                      />
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </section>

        {/* Bottom-Right: Top Clients Distribution */}
        <section
          aria-label={`Klien utama divisi ${division}`}
          className="p-card flex flex-col p-5 lg:col-span-5 lg:h-[324px]"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="p-t14 p-ink font-semibold">Top Clients</h3>
              <p className="p-t11 p-muted mt-0.5">
                Distribusi omzet klien terbesar ({division}
                {isQuarterFocused ? ` · ${selectedQuarter}` : ""})
              </p>
            </div>
            <span className="p-chip">{overview.topClients.length} Klien</span>
          </div>

          <div className="mt-3.5 flex-1 space-y-2.5 overflow-hidden">
            {overview.topClients.map((client, idx) => {
              const share =
                overview.totalNettSales > 0
                  ? client.totalNettSales / overview.totalNettSales
                  : 0;
              const pct = Math.min(100, Math.max(4, Math.round(share * 100)));
              const compact = formatCompactIdr(client.totalNettSales);

              return (
                <div key={client.clientName} className="space-y-1.5">
                  <div className="p-t12 flex items-baseline justify-between gap-2">
                    <span className="p-ink truncate font-medium">
                      {client.clientName}
                    </span>
                    <span className="p-ink shrink-0 font-semibold tabular-nums">
                      {compact.prefix}
                      {compact.main}
                      {compact.suffix}
                    </span>
                  </div>
                  <div
                    className="h-2 w-full overflow-hidden"
                    style={{
                      backgroundColor: "var(--p-bar-bg)",
                      borderRadius: "9999px",
                    }}
                  >
                    <div
                      className="h-full"
                      style={{
                        width: `${pct}%`,
                        borderRadius: "9999px",
                        backgroundColor:
                          idx === 0 ? "var(--p-accent)" : "var(--p-heat-3)",
                      }}
                    />
                  </div>
                  <div className="p-t10 p-muted flex justify-between tabular-nums">
                    <span>{client.invoiceCount} invoice</span>
                    <span>{formatPercent(share)}</span>
                  </div>
                </div>
              );
            })}

            {overview.topClients.length === 0 && (
              <p className="p-t12 p-muted py-12 text-center">
                Belum ada transaksi klien pada kuartal {selectedQuarter}.
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
