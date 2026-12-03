"use client";

import { useId, useMemo, useState } from "react";
import {
  CaretLeft,
  CaretRight,
  MagnifyingGlass,
  Package,
  Plus,
  ShieldCheck,
  ShoppingCartSimple,
  Truck,
  User,
} from "@phosphor-icons/react";
import {
  CATEGORY_FILTERS,
  computeClientSummary,
  computeFleetSummary,
  computeSalesLeaderboard,
  formatCompactIdr,
  formatIdr,
  formatPercent,
  formatShortAxisIdr,
  getInvoiceStatusMeta,
  INVOICE_STATUS_LEGEND,
  type CategoryFilter,
  type InvoiceRecord,
  type InvoiceStatusLabel,
  type PortalData,
} from "@/lib/portal/data";
import { PORTAL_EASE, PORTAL_STAGGER_CONTAINER, PORTAL_STAGGER_ITEM, m } from "./PortalMotion";
import { ResizableTh, TableColGroup, useResizableColumns } from "./ResizableTable";

const STATUS_DISPLAY_EN: Record<
  InvoiceStatusLabel,
  { label: string; legendLabel: string; description: string }
> = {
  Tercatat: {
    label: "Recorded",
    legendLabel: "Normal (Recorded)",
    description: "Partial / routine payment recorded",
  },
  Lunas: {
    label: "Paid",
    legendLabel: "Paid",
    description: "Payment received ≥ total receivable",
  },
  Terbit: {
    label: "Issued",
    legendLabel: "Issued",
    description: "Awaiting payment (Rp 0 received)",
  },
  Draft: {
    label: "Draft",
    legendLabel: "Draft",
    description: "Invoice draft (Rp 0 amount)",
  },
};

export function getEnglishInvoiceStatusLabel(label: InvoiceStatusLabel): string {
  return STATUS_DISPLAY_EN[label]?.label ?? label;
}

interface NumberedPaginationProps {
  currentPage: number;
  totalPages: number;
  summaryText: string;
  onPageChange: (page: number) => void;
}

export function NumberedPagination({
  currentPage,
  totalPages,
  summaryText,
  onPageChange,
}: NumberedPaginationProps) {
  const [pageDraft, setPageDraft] = useState<string | null>(null);

  const tokens = useMemo(() => {
    if (totalPages <= 5) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages: Array<number | "ellipsis-left" | "ellipsis-right"> = [1];
    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);
    if (start > 2) pages.push("ellipsis-left");
    for (let i = start; i <= end; i += 1) {
      pages.push(i);
    }
    if (end < totalPages - 1) pages.push("ellipsis-right");
    pages.push(totalPages);
    return pages;
  }, [currentPage, totalPages]);

  function commitPageInput() {
    if (pageDraft === null) return;
    const parsed = Number.parseInt(pageDraft.trim(), 10);
    setPageDraft(null);
    if (Number.isNaN(parsed)) return;
    const clamped = Math.min(totalPages, Math.max(1, parsed));
    if (clamped !== currentPage) {
      onPageChange(clamped);
    }
  }

  return (
    <div
      className="p-t12 p-muted flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2.5"
      style={{
        borderColor: "var(--p-border)",
        backgroundColor: "var(--p-surface-subtle)",
      }}
    >
      <span className="p-t11 tabular-nums">{summaryText}</span>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1" aria-label="Pagination">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => onPageChange(Math.max(1, currentPage - 1))}
            aria-label="Previous page"
            className="p-page-num"
          >
            <CaretLeft size={12} weight="bold" aria-hidden="true" />
          </button>

          {tokens.map((item) =>
            typeof item === "number" ? (
              <button
                key={item}
                type="button"
                data-active={item === currentPage}
                onClick={() => onPageChange(item)}
                className="p-page-num tabular-nums"
              >
                {item}
              </button>
            ) : (
              <span key={item} className="p-t11 p-muted px-1" aria-hidden="true">
                …
              </span>
            )
          )}

          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
            aria-label="Next page"
            className="p-page-num"
          >
            <CaretRight size={12} weight="bold" aria-hidden="true" />
          </button>
        </div>

        <label className="p-t11 p-muted inline-flex items-center gap-1.5 border-l pl-2" style={{ borderColor: "var(--p-border)" }}>
          <span>Page</span>
          <input
            type="number"
            min={1}
            max={totalPages}
            disabled={totalPages <= 1}
            aria-label="Go to page number"
            value={pageDraft ?? String(currentPage)}
            onChange={(e) => setPageDraft(e.target.value)}
            onBlur={commitPageInput}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commitPageInput();
              } else if (e.key === "Escape") {
                setPageDraft(null);
              }
            }}
            className="p-page-input"
          />
        </label>
      </div>
    </div>
  );
}

export function InvoiceStatusLegend({
  compact = false,
}: {
  compact?: boolean;
}) {
  return (
    <div
      className={`flex flex-wrap items-center ${
        compact ? "gap-x-3.5 gap-y-1.5" : "gap-x-5 gap-y-2"
      }`}
      aria-label="Invoice status legend"
    >
      {!compact && (
        <span className="p-t11 p-muted font-medium">Status key:</span>
      )}
      {INVOICE_STATUS_LEGEND.map((item) => {
        const display = STATUS_DISPLAY_EN[item.status];
        return (
          <span
            key={item.status}
            title={display.description}
            className={`inline-flex items-center gap-1.5 ${
              compact ? "p-t10" : "p-t11"
            }`}
          >
            <span
              className={`p-legend-swatch ${item.swatchClass}`}
              aria-hidden="true"
            />
            <span className="p-ink font-medium">{display.legendLabel}</span>
            {!compact && (
              <span className="p-muted hidden sm:inline">
                — {display.description}
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
}

interface InvoicesViewProps {
  invoices: InvoiceRecord[];
  category: CategoryFilter;
  initialQuery?: string;
  onCategoryChange: (cat: CategoryFilter) => void;
  onCreateInvoice?: () => void;
  onSelectInvoice?: (invoice: InvoiceRecord) => void;
}

export function InvoicesView({
  invoices,
  category,
  initialQuery = "",
  onCategoryChange,
  onCreateInvoice,
  onSelectInvoice,
}: InvoicesViewProps) {
  const [query, setQuery] = useState(initialQuery);
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const {
    colWidths: invCols,
    customTotalWidth: invTableWidth,
    defaultMinWidth: invDefaultMinWidth,
    startResize: startInvResize,
    resetColumn: resetInvCol,
  } = useResizableColumns([136, 102, 206, 128, 84, 168, 122, 124]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const sorted = [...invoices].sort((a, b) => b.invDate.localeCompare(a.invDate));
    if (!q) return sorted;
    return sorted.filter(
      (inv) =>
        inv.invNo.toLowerCase().includes(q) ||
        inv.clientName.toLowerCase().includes(q) ||
        inv.projectName.toLowerCase().includes(q) ||
        inv.salesPerson.toLowerCase().includes(q)
    );
  }, [invoices, query]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="space-y-3.5">
      <div className="p-card flex flex-wrap items-center justify-between gap-3 p-3.5">
        <div className="relative min-w-[240px] max-w-md flex-1">
          <MagnifyingGlass
            size={15}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
            style={{ color: "var(--p-muted)" }}
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search invoice no., client, project, or sales..."
            className="p-input"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className="p-filter-group"
            role="group"
            aria-label="Filter by product category"
          >
            {CATEGORY_FILTERS.map((cat) => (
              <button
                key={cat}
                type="button"
                data-active={category === cat}
                onClick={() => {
                  onCategoryChange(cat);
                  setPage(1);
                }}
                className="p-filter-pill"
              >
                {cat}
              </button>
            ))}
          </div>

          {onCreateInvoice && (
            <button
              type="button"
              onClick={onCreateInvoice}
              className="p-btn-save"
            >
              <Plus size={13} weight="bold" aria-hidden="true" />
              <span>Create Invoice</span>
            </button>
          )}
        </div>
      </div>

      <div className="p-card overflow-hidden">
        <div className="overflow-x-auto">
          <table
            className="w-full table-fixed border-collapse text-left"
            style={{
              width: invTableWidth ? `${invTableWidth}px` : "100%",
              minWidth: `${invTableWidth ?? invDefaultMinWidth}px`,
            }}
          >
            <TableColGroup widths={invCols} />
            <thead>
              <tr
                className="p-table-head border-b"
                style={{ borderColor: "var(--p-border)" }}
              >
                <ResizableTh
                  index={0}
                  onStartResize={startInvResize}
                  onReset={resetInvCol}
                  className="px-3 py-2.5 font-medium"
                >
                  Invoice No.
                </ResizableTh>
                <ResizableTh
                  index={1}
                  onStartResize={startInvResize}
                  onReset={resetInvCol}
                  className="px-3 py-2.5 font-medium"
                >
                  Date
                </ResizableTh>
                <ResizableTh
                  index={2}
                  onStartResize={startInvResize}
                  onReset={resetInvCol}
                  className="px-3 py-2.5 font-medium"
                >
                  Client
                </ResizableTh>
                <ResizableTh
                  index={3}
                  onStartResize={startInvResize}
                  onReset={resetInvCol}
                  className="px-3 py-2.5 font-medium"
                >
                  Project
                </ResizableTh>
                <ResizableTh
                  index={4}
                  onStartResize={startInvResize}
                  onReset={resetInvCol}
                  className="px-3 py-2.5 font-medium"
                >
                  Category
                </ResizableTh>
                <ResizableTh
                  index={5}
                  onStartResize={startInvResize}
                  onReset={resetInvCol}
                  className="px-3 py-2.5 font-medium"
                >
                  Sales
                </ResizableTh>
                <ResizableTh
                  index={6}
                  onStartResize={startInvResize}
                  onReset={resetInvCol}
                  className="px-3 py-2.5 text-right font-medium"
                >
                  Nett Sales
                </ResizableTh>
                <ResizableTh
                  index={7}
                  resizable={false}
                  onStartResize={startInvResize}
                  onReset={resetInvCol}
                  className="px-3 py-2.5 text-right font-medium"
                >
                  Total Receivable
                </ResizableTh>
              </tr>
            </thead>
            <tbody className="p-table-body">
              {pageItems.map((inv, idx) => {
                const statusMeta = getInvoiceStatusMeta(inv);
                const statusLabelEn = getEnglishInvoiceStatusLabel(statusMeta.label);

                return (
                  <tr
                    key={`${inv.invNo}-${idx}`}
                    title={`Status: ${statusLabelEn}`}
                    onClick={onSelectInvoice ? () => onSelectInvoice(inv) : undefined}
                    onKeyDown={
                      onSelectInvoice
                        ? (e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              onSelectInvoice(inv);
                            }
                          }
                        : undefined
                    }
                    tabIndex={onSelectInvoice ? 0 : undefined}
                    className={[
                      onSelectInvoice ? "cursor-pointer" : "",
                      statusMeta.rowClass,
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  >
                    <td className="p-t12 p-ink truncate px-3 py-2.5 font-medium tabular-nums">
                      {inv.invNo}
                    </td>
                    <td className="p-t12 p-muted truncate px-3 py-2.5 tabular-nums">
                      {inv.invDate}
                    </td>
                    <td className="p-t12 p-ink truncate px-3 py-2.5 font-medium">
                      {inv.clientName}
                    </td>
                    <td className="p-t12 p-charcoal truncate px-3 py-2.5">
                      {inv.projectName || "—"}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="p-chip">{inv.product}</span>
                    </td>
                    <td className="p-t12 p-charcoal truncate px-3 py-2.5">
                      {inv.salesPerson}
                    </td>
                    <td className="p-t12 p-ink truncate px-3 py-2.5 text-right font-semibold tabular-nums">
                      {formatIdr(inv.nettSales)}
                    </td>
                    <td className="p-t12 p-muted truncate px-3 py-2.5 text-right tabular-nums">
                      {formatIdr(inv.totalPiutang)}
                    </td>
                  </tr>
                );
              })}
              {pageItems.length === 0 && (
                <tr>
                  <td colSpan={8} className="p-t13 p-muted px-4 py-10 text-center">
                    No invoices match the current search filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <NumberedPagination
          currentPage={safePage}
          totalPages={totalPages}
          summaryText={`Page ${safePage} / ${totalPages} · ${filtered.length} invoices`}
          onPageChange={setPage}
        />
      </div>

      <div className="px-1">
        <InvoiceStatusLegend />
      </div>
    </div>
  );
}

export function SalesTargetsView({ data }: { data: PortalData }) {
  const leaderboard = useMemo(() => computeSalesLeaderboard(data), [data]);
  const [cutOffPage, setCutOffPage] = useState(1);
  const cutOffPageSize = 6;

  const {
    colWidths: cutOffCols,
    customTotalWidth: cutOffTableWidth,
    defaultMinWidth: cutOffDefaultMinWidth,
    startResize: startCutOffResize,
    resetColumn: resetCutOffCol,
  } = useResizableColumns([92, 180, 134, 72]);

  const cutOffTotalPages = Math.max(
    1,
    Math.ceil(data.monthlySummary.length / cutOffPageSize)
  );
  const safeCutOffPage = Math.min(cutOffPage, cutOffTotalPages);
  const cutOffPageItems = data.monthlySummary.slice(
    (safeCutOffPage - 1) * cutOffPageSize,
    safeCutOffPage * cutOffPageSize
  );

  const financeSummary = useMemo(() => {
    const totalCashIn = data.invoices.reduce((s, i) => s + i.totalDiterima, 0);
    const totalNett = data.invoices.reduce((s, i) => s + i.nettSales, 0);
    const totalCashOut = data.fleetRecords.reduce((s, f) => s + f.biaya, 0);
    const targetYear = data.annualSummary.targetYear;
    return {
      targetYear,
      totalNett,
      targetRatio: targetYear > 0 ? totalNett / targetYear : 0,
      totalCashIn,
      totalCashOut,
      netCashFlow: totalCashIn - totalCashOut,
    };
  }, [data]);

  const targetCompact = formatCompactIdr(financeSummary.targetYear);
  const cashInCompact = formatCompactIdr(financeSummary.totalCashIn);
  const cashOutCompact = formatCompactIdr(financeSummary.totalCashOut);
  const netCashCompact = formatCompactIdr(financeSummary.netCashFlow);

  return (
    <div className="space-y-4">
      {/* Target / Cash In / Cash Out Financial Summary Strip */}
      <m.div
        variants={PORTAL_STAGGER_CONTAINER}
        initial="hidden"
        animate="visible"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      >
        <m.div variants={PORTAL_STAGGER_ITEM} className="p-card p-4">
          <p className="p-t11 p-muted">Annual Target (FY 2026)</p>
          <p className="p-t22 p-ink mt-1.5 font-bold tabular-nums">
            {targetCompact.prefix}
            {targetCompact.main}
            <span className="p-muted font-semibold">{targetCompact.suffix}</span>
          </p>
          <p className="p-t11 p-muted mt-1.5 tabular-nums">
            Nett Realization {formatPercent(financeSummary.targetRatio)} (Rp 1B/mo)
          </p>
        </m.div>
        <m.div variants={PORTAL_STAGGER_ITEM} className="p-card p-4">
          <p className="p-t11 p-muted">Cash In (Total Received)</p>
          <p className="p-t22 p-ink mt-1.5 font-bold tabular-nums">
            {cashInCompact.prefix}
            {cashInCompact.main}
            <span className="p-muted font-semibold">{cashInCompact.suffix}</span>
          </p>
          <p className="p-t11 p-muted mt-1.5 tabular-nums">
            {formatIdr(financeSummary.totalCashIn)} (Jan–Nov)
          </p>
        </m.div>
        <m.div variants={PORTAL_STAGGER_ITEM} className="p-card p-4">
          <p className="p-t11 p-muted">Cash Out (Operational)</p>
          <p className="p-t22 p-ink mt-1.5 font-bold tabular-nums">
            {cashOutCompact.prefix}
            {cashOutCompact.main}
            <span className="p-muted font-semibold">{cashOutCompact.suffix}</span>
          </p>
          <p className="p-t11 p-muted mt-1.5 tabular-nums">
            {data.fleetRecords.length} recorded entries
          </p>
        </m.div>
        <m.div variants={PORTAL_STAGGER_ITEM} className="p-card p-4">
          <p className="p-t11 p-muted">Recorded Net Cash</p>
          <p className="p-t22 p-ink mt-1.5 font-bold tabular-nums">
            {netCashCompact.prefix}
            {netCashCompact.main}
            <span className="p-muted font-semibold">{netCashCompact.suffix}</span>
          </p>
          <p className="p-t11 p-muted mt-1.5 tabular-nums">
            Cash In minus recorded Cash Out
          </p>
        </m.div>
      </m.div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="p-card p-5 sm:p-6">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="p-t15 p-ink font-semibold">
                Salesperson Performance (Jan–Nov 2026)
              </h2>
              <p className="p-t12 p-muted mt-0.5">
                Nett Sales realization vs 11-month YTD target
              </p>
            </div>
            <span className="p-chip">5 Reps</span>
          </div>

          <div className="mt-5 space-y-4">
            {leaderboard.map((row) => {
              const barWidth = Math.min(100, Math.round(row.ytdProgress * 100));
              return (
                <div key={row.salesPerson} className="space-y-1.5">
                  <div className="p-t12 flex items-baseline justify-between gap-2">
                    <div>
                      <span className="p-ink font-semibold">{row.salesPerson}</span>
                      <span className="p-chip ml-2">{row.product}</span>
                    </div>
                    <span className="p-ink font-semibold tabular-nums">
                      {formatIdr(row.achievedNettSales)} (
                      {formatPercent(row.ytdProgress)})
                    </span>
                  </div>
                  <div
                    className="h-2.5 w-full overflow-hidden"
                    style={{
                      backgroundColor: "var(--p-bg)",
                      borderRadius: "9999px",
                    }}
                  >
                    <div
                      className="h-full transition-all duration-200"
                      style={{
                        width: `${barWidth}%`,
                        backgroundColor: "var(--p-accent)",
                        borderRadius: "9999px",
                      }}
                    />
                  </div>
                  <div className="p-t11 p-muted flex justify-between tabular-nums">
                    <span>{row.invoiceCount} invoices</span>
                    <span>Monthly target: {formatIdr(row.monthlyTarget)}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="p-card flex flex-col overflow-hidden">
          <div className="flex items-start justify-between p-5 pb-3 sm:p-6 sm:pb-4">
            <div>
              <h2 className="p-t15 p-ink font-semibold">
                Cut-Off Period Summary
              </h2>
              <p className="p-t12 p-muted mt-0.5">
                Monthly target Rp 1.00B · Cut-off date 25th–24th
              </p>
            </div>
            <span className="p-chip">{data.monthlySummary.length} Periods</span>
          </div>

          <div className="flex-1 overflow-x-auto">
            <table
              className="w-full table-fixed border-collapse text-left"
              style={{
                width: cutOffTableWidth ? `${cutOffTableWidth}px` : "100%",
                minWidth: `${cutOffTableWidth ?? cutOffDefaultMinWidth}px`,
              }}
            >
              <TableColGroup widths={cutOffCols} />
              <thead>
                <tr
                  className="p-table-head border-y"
                  style={{ borderColor: "var(--p-border)" }}
                >
                  <ResizableTh
                    index={0}
                    onStartResize={startCutOffResize}
                    onReset={resetCutOffCol}
                    className="px-3 py-2.5 font-medium"
                  >
                    Period
                  </ResizableTh>
                  <ResizableTh
                    index={1}
                    onStartResize={startCutOffResize}
                    onReset={resetCutOffCol}
                    className="px-3 py-2.5 font-medium"
                  >
                    Date Range
                  </ResizableTh>
                  <ResizableTh
                    index={2}
                    onStartResize={startCutOffResize}
                    onReset={resetCutOffCol}
                    className="px-3 py-2.5 text-right font-medium"
                  >
                    Achieved
                  </ResizableTh>
                  <ResizableTh
                    index={3}
                    resizable={false}
                    onStartResize={startCutOffResize}
                    onReset={resetCutOffCol}
                    className="px-3 py-2.5 text-right font-medium"
                  >
                    %
                  </ResizableTh>
                </tr>
              </thead>
              <tbody className="p-table-body">
                {cutOffPageItems.map((item) => (
                  <tr key={item.period}>
                    <td className="p-t12 p-ink truncate px-3 py-2.5 font-semibold">
                      {item.period}
                    </td>
                    <td className="p-t11 p-muted truncate px-3 py-2.5 tabular-nums">
                      {item.startDate} → {item.endDate}
                    </td>
                    <td className="p-t12 p-ink truncate px-3 py-2.5 text-right tabular-nums">
                      {item.achieved > 0 ? formatIdr(item.achieved) : "—"}
                    </td>
                    <td className="p-t12 truncate px-3 py-2.5 text-right tabular-nums">
                      <span
                        className={
                          item.achieved > 0 ? "p-ink font-semibold" : "p-muted"
                        }
                      >
                        {item.achieved > 0 ? formatPercent(item.percent) : "0.0%"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <NumberedPagination
            currentPage={safeCutOffPage}
            totalPages={cutOffTotalPages}
            summaryText={`Page ${safeCutOffPage} / ${cutOffTotalPages} · ${data.monthlySummary.length} periods`}
            onPageChange={setCutOffPage}
          />
        </section>
      </div>
    </div>
  );
}

export function FleetTaxView({ data }: { data: PortalData }) {
  const fleet = useMemo(() => computeFleetSummary(data.fleetRecords), [data.fleetRecords]);
  const [catFilter, setCatFilter] = useState<string>("ALL");
  const [page, setPage] = useState(1);
  const pageSize = 7;

  const {
    colWidths: fleetCols,
    customTotalWidth: fleetTableWidth,
    startResize: startFleetResize,
    resetColumn: resetFleetCol,
  } = useResizableColumns([96, 165, 145, 92, 128, 96]);

  const filteredList = useMemo(() => {
    return catFilter === "ALL"
      ? data.fleetRecords
      : data.fleetRecords.filter((r) => r.kategori === catFilter);
  }, [data.fleetRecords, catFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredList.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageItems = filteredList.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  return (
    <div className="space-y-4">
      <m.div
        variants={PORTAL_STAGGER_CONTAINER}
        initial="hidden"
        animate="visible"
        className="grid grid-cols-1 gap-4 md:grid-cols-3"
      >
        <m.div variants={PORTAL_STAGGER_ITEM} className="p-card p-4">
          <p className="p-t12 p-muted">Total Cash Out Operasional Armada</p>
          <p className="p-t22 p-ink mt-1.5 font-bold tabular-nums">
            {formatIdr(fleet.totalBiaya)}
          </p>
          <p className="p-t11 p-muted mt-1.5">{fleet.recordCount} transaksi tercatat</p>
        </m.div>
        <m.div variants={PORTAL_STAGGER_ITEM} className="p-card p-4">
          <p className="p-t12 p-muted">Unit Kendaraan Aktif</p>
          <p className="p-t22 p-ink mt-1.5 font-bold tabular-nums">
            {fleet.uniqueVehicles} Unit
          </p>
          <p className="p-t11 p-muted mt-1.5">Mobil &amp; Motor operasional regional</p>
        </m.div>
        <m.div variants={PORTAL_STAGGER_ITEM} className="p-card p-4">
          <p className="p-t12 p-muted">Pos Biaya Terbesar</p>
          <p className="p-t22 p-ink mt-1.5 font-bold">
            {fleet.byCategory[0]?.kategori ?? "—"}
          </p>
          <p className="p-t11 p-muted mt-1.5 tabular-nums">
            {fleet.byCategory[0] ? formatIdr(fleet.byCategory[0].totalBiaya) : "—"}
          </p>
        </m.div>
      </m.div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="p-card p-5 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h2 className="p-t14 p-ink font-semibold">Per Kategori Biaya</h2>
            <Truck size={17} className="p-muted" aria-hidden="true" />
          </div>
          <div className="mt-4 space-y-2">
            {fleet.byCategory.map((cat) => {
              const isSelected = catFilter === cat.kategori;
              return (
                <button
                  key={cat.kategori}
                  type="button"
                  onClick={() => {
                    setCatFilter((prev) =>
                      prev === cat.kategori ? "ALL" : cat.kategori
                    );
                    setPage(1);
                  }}
                  className="p-t12 flex w-full items-center justify-between px-3 py-2 text-left transition-colors"
                  style={{
                    borderRadius: "10px",
                    border: "1px solid",
                    borderColor: isSelected ? "var(--p-accent)" : "var(--p-border)",
                    backgroundColor: isSelected
                      ? "var(--p-heat-1)"
                      : "var(--p-surface-subtle)",
                    color: "var(--p-ink)",
                  }}
                >
                  <span className="font-medium">
                    {cat.kategori}{" "}
                    <span className="p-muted font-normal">({cat.count})</span>
                  </span>
                  <span className="font-semibold tabular-nums">
                    {formatIdr(cat.totalBiaya)}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="p-card flex flex-col overflow-hidden lg:col-span-8">
          <div
            className="flex items-center justify-between border-b px-5 py-3.5"
            style={{ borderColor: "var(--p-border)" }}
          >
            <div>
              <h2 className="p-t14 p-ink font-semibold">
                Log Servis, BBM, E-Toll &amp; Pajak
              </h2>
              <p className="p-t11 p-muted">
                Filter aktif: {catFilter} · {filteredList.length} entri
              </p>
            </div>
            {catFilter !== "ALL" && (
              <button
                type="button"
                onClick={() => {
                  setCatFilter("ALL");
                  setPage(1);
                }}
                className="p-btn-sm"
              >
                Reset
              </button>
            )}
          </div>

          <div className="flex-1 overflow-x-auto">
            <table
              className="w-full table-fixed border-collapse text-left max-sm:min-w-[540px]"
              style={
                fleetTableWidth
                  ? {
                      width: `${fleetTableWidth}px`,
                      minWidth: `${fleetTableWidth}px`,
                    }
                  : undefined
              }
            >
              <TableColGroup widths={fleetCols} />
              <thead>
                <tr
                  className="p-table-head border-b"
                  style={{ borderColor: "var(--p-border)" }}
                >
                  <ResizableTh
                    index={0}
                    onStartResize={startFleetResize}
                    onReset={resetFleetCol}
                    className="px-3 py-2.5 font-medium"
                  >
                    No. Polisi
                  </ResizableTh>
                  <ResizableTh
                    index={1}
                    onStartResize={startFleetResize}
                    onReset={resetFleetCol}
                    className="px-3 py-2.5 font-medium"
                  >
                    Unit / Pengguna
                  </ResizableTh>
                  <ResizableTh
                    index={2}
                    onStartResize={startFleetResize}
                    onReset={resetFleetCol}
                    className="px-3 py-2.5 font-medium"
                  >
                    Kategori
                  </ResizableTh>
                  <ResizableTh
                    index={3}
                    onStartResize={startFleetResize}
                    onReset={resetFleetCol}
                    className="px-3 py-2.5 font-medium"
                  >
                    Tanggal
                  </ResizableTh>
                  <ResizableTh
                    index={4}
                    onStartResize={startFleetResize}
                    onReset={resetFleetCol}
                    className="px-3 py-2.5 font-medium"
                  >
                    Lokasi
                  </ResizableTh>
                  <ResizableTh
                    index={5}
                    resizable={false}
                    onStartResize={startFleetResize}
                    onReset={resetFleetCol}
                    className="px-3 py-2.5 text-right font-medium"
                  >
                    Biaya
                  </ResizableTh>
                </tr>
              </thead>
              <tbody className="p-table-body">
                {pageItems.map((rec) => (
                  <tr key={rec.no}>
                    <td className="p-t12 p-ink truncate px-3 py-2 font-semibold">
                      {rec.noPolisi}
                    </td>
                    <td className="px-3 py-2">
                      <p className="p-t12 p-ink truncate font-medium">
                        {rec.merkType}
                      </p>
                      <p className="p-t11 p-muted truncate">{rec.pengguna}</p>
                    </td>
                    <td className="px-3 py-2">
                      <span className="p-chip">{rec.kategori}</span>
                    </td>
                    <td className="p-t11 p-muted truncate px-3 py-2 tabular-nums">
                      {rec.tanggal}
                    </td>
                    <td className="p-t12 p-charcoal truncate px-3 py-2">
                      {rec.lokasi}
                    </td>
                    <td className="p-t12 p-ink truncate px-3 py-2 text-right font-semibold tabular-nums">
                      {formatIdr(rec.biaya)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <NumberedPagination
            currentPage={safePage}
            totalPages={totalPages}
            summaryText={`Hal ${safePage} / ${totalPages} · ${filteredList.length} transaksi`}
            onPageChange={setPage}
          />
        </section>
      </div>
    </div>
  );
}

interface ClientsViewProps {
  invoices: InvoiceRecord[];
  category: CategoryFilter;
  onCategoryChange: (cat: CategoryFilter) => void;
}

function shortenClientLabel(name: string): string {
  const upper = name.toUpperCase();
  if (upper.includes("INDONESIA COMNET PLUS")) return "ICON+";
  if (upper.startsWith("LAINNYA")) return "Lainnya";
  const cleaned = name
    .replace(/\b(PT|CV|TBK)\.?\b/gi, "")
    .replace(/[.,]/g, " ")
    .trim();
  const firstWord = cleaned.split(/\s+/)[0] ?? name;
  return firstWord.length > 9 ? `${firstWord.slice(0, 8)}…` : firstWord;
}

function clampChartY(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function buildClientLinePath(
  pts: ReadonlyArray<{ x: number; y: number }>,
  minY: number,
  maxY: number
): string {
  const first = pts[0];
  if (!first) return "";
  if (pts.length === 1) return `M ${first.x.toFixed(2)} ${first.y.toFixed(2)}`;

  let d = `M ${first.x.toFixed(2)} ${first.y.toFixed(2)}`;
  const tension = 0.2;

  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[i + 2] ?? p2;
    if (!p0 || !p1 || !p2 || !p3) continue;

    const cp1x = p1.x + (p2.x - p0.x) * tension;
    const cp1y = clampChartY(p1.y + (p2.y - p0.y) * tension, minY, maxY);
    const cp2x = p2.x - (p3.x - p1.x) * tension;
    const cp2y = clampChartY(p2.y - (p3.y - p1.y) * tension, minY, maxY);

    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }

  return d;
}

const CLIENT_VB_W = 500;
const CLIENT_VB_H = 120;
const CLIENT_PLOT_TOP = 10;
const CLIENT_PLOT_BOTTOM = 112;

export function ClientsView({
  invoices,
  category,
  onCategoryChange,
}: ClientsViewProps) {
  const areaGradientId = useId();
  const clients = useMemo(() => computeClientSummary(invoices), [invoices]);
  const [page, setPage] = useState(1);
  const [hoveredClientBar, setHoveredClientBar] = useState<string | null>(null);
  const pageSize = 5;

  const {
    colWidths: clientCols,
    customTotalWidth: clientTableWidth,
    defaultMinWidth: clientDefaultMinWidth,
    startResize: startClientResize,
    resetColumn: resetClientCol,
  } = useResizableColumns([245, 145, 110, 148, 148, 124]);

  const clientStats = useMemo(() => {
    const totalNett = clients.reduce((s, c) => s + c.totalNettSales, 0);
    const totalPiutang = clients.reduce((s, c) => s + c.totalPiutang, 0);
    const totalDiterima = clients.reduce((s, c) => s + c.totalDiterima, 0);
    const topClient = clients[0];
    const topShare =
      totalNett > 0 && topClient ? topClient.totalNettSales / totalNett : 0;
    const cashInRatio = totalPiutang > 0 ? totalDiterima / totalPiutang : 0;

    const top5 = clients.slice(0, 5);
    const rest = clients.slice(5);
    const bars = top5.map((c, idx) => ({
      name: c.clientName,
      shortName: shortenClientLabel(c.clientName),
      nettSales: c.totalNettSales,
      cashIn: c.totalDiterima,
      invoiceCount: c.invoiceCount,
      share: totalNett > 0 ? c.totalNettSales / totalNett : 0,
      isTop: idx === 0,
    }));
    if (rest.length > 0) {
      const restNett = rest.reduce((s, c) => s + c.totalNettSales, 0);
      const restCashIn = rest.reduce((s, c) => s + c.totalDiterima, 0);
      const restInv = rest.reduce((s, c) => s + c.invoiceCount, 0);
      bars.push({
        name: `Others (${rest.length} clients)`,
        shortName: "Others",
        nettSales: restNett,
        cashIn: restCashIn,
        invoiceCount: restInv,
        share: totalNett > 0 ? restNett / totalNett : 0,
        isTop: false,
      });
    }

    const maxSeries = Math.max(
      ...bars.map((b) => Math.max(b.nettSales, b.cashIn)),
      1
    );

    return {
      totalNett,
      totalPiutang,
      totalDiterima,
      topClient,
      topShare,
      cashInRatio,
      bars,
      ceiling: maxSeries * 1.14,
    };
  }, [clients]);

  const totalPages = Math.max(1, Math.ceil(clients.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageItems = clients.slice((safePage - 1) * pageSize, safePage * pageSize);

  const activeBar =
    clientStats.bars.find((b) => b.name === hoveredClientBar) ??
    clientStats.bars[0];

  const clientCount = Math.max(1, clientStats.bars.length);
  const yForClientVal = (val: number) =>
    CLIENT_PLOT_BOTTOM -
    (clampChartY(val, 0, clientStats.ceiling) / clientStats.ceiling) *
      (CLIENT_PLOT_BOTTOM - CLIENT_PLOT_TOP);

  const clientNettPts = clientStats.bars.map((b, idx) => ({
    x: ((idx + 0.5) / clientCount) * CLIENT_VB_W,
    y: yForClientVal(b.nettSales),
  }));
  const clientCashPts = clientStats.bars.map((b, idx) => ({
    x: ((idx + 0.5) / clientCount) * CLIENT_VB_W,
    y: yForClientVal(b.cashIn),
  }));
  const clientNettPath = buildClientLinePath(
    clientNettPts,
    CLIENT_PLOT_TOP,
    CLIENT_PLOT_BOTTOM
  );
  const clientCashPath = buildClientLinePath(
    clientCashPts,
    CLIENT_PLOT_TOP,
    CLIENT_PLOT_BOTTOM
  );
  const firstClientPt = clientNettPts[0];
  const lastClientPt = clientNettPts[clientNettPts.length - 1];
  const clientAreaPath =
    firstClientPt && lastClientPt
      ? `${clientNettPath} L ${lastClientPt.x.toFixed(2)} ${CLIENT_PLOT_BOTTOM.toFixed(2)} L ${firstClientPt.x.toFixed(2)} ${CLIENT_PLOT_BOTTOM.toFixed(2)} Z`
      : "";

  const activeIdx = activeBar
    ? clientStats.bars.findIndex((b) => b.name === activeBar.name)
    : -1;
  const activeNettPt = activeIdx >= 0 ? clientNettPts[activeIdx] : undefined;
  const activeCashPt = activeIdx >= 0 ? clientCashPts[activeIdx] : undefined;
  const tooltipAlignClass =
    activeIdx <= 0
      ? "-translate-x-[10%]"
      : activeIdx >= clientStats.bars.length - 1
        ? "-translate-x-[90%]"
        : "-translate-x-1/2";
  const placeTooltipBelow =
    activeNettPt !== undefined && activeNettPt.y < CLIENT_PLOT_TOP + 26;

  const donutRadius = 30;
  const donutCirc = 2 * Math.PI * donutRadius;
  const topStroke = clientStats.topShare * donutCirc;

  const cashInCompact = formatCompactIdr(clientStats.totalDiterima);
  const piutangCompact = formatCompactIdr(clientStats.totalPiutang);
  const topNettCompact = formatCompactIdr(
    clientStats.topClient?.totalNettSales ?? 0
  );

  return (
    <div className="space-y-3.5">
      {/* Header Visualization Row (constant compact height so page fits 1 viewport) */}
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
        {/* Left 7 cols: Smooth Curved Line Chart (Nett Sales vs Cash In per Top Client) */}
        <section
          aria-label="Top client revenue distribution chart"
          className="p-card flex flex-col justify-between p-4 lg:col-span-7 lg:h-[228px]"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="p-t14 p-ink font-semibold">
                Top Client Revenue Distribution ({category})
              </h2>
              <p className="p-t11 p-muted">
                Top 5 clients vs others · {clients.length} active clients
              </p>
            </div>
            <div className="p-t11 p-muted hidden items-center gap-3 sm:flex">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2 w-2"
                  style={{
                    backgroundColor: "var(--p-accent)",
                    borderRadius: "9999px",
                  }}
                  aria-hidden="true"
                />
                Nett Sales
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2 w-2"
                  style={{
                    backgroundColor: "var(--p-muted)",
                    borderRadius: "9999px",
                  }}
                  aria-hidden="true"
                />
                Cash In
              </span>
            </div>
          </div>

          <div className="mt-2 flex items-start gap-2.5">
            <div
              className="p-t10 p-muted flex h-20 flex-col justify-between text-right tabular-nums"
              aria-hidden="true"
            >
              <span>{formatShortAxisIdr(clientStats.ceiling)}</span>
              <span>{formatShortAxisIdr(clientStats.ceiling / 2)}</span>
              <span>0</span>
            </div>

            <div className="relative min-w-0 flex-1">
              <div
                className="relative h-20 border-b"
                style={{ borderColor: "var(--p-border)" }}
              >
                <div
                  className="pointer-events-none absolute inset-0 overflow-hidden"
                  style={{
                    backgroundImage:
                      "radial-gradient(var(--p-border) 1px, transparent 1px)",
                    backgroundSize: "12px 12px",
                    borderRadius: "8px",
                  }}
                  aria-hidden="true"
                />

                {[0, 50, 100].map((pct) => (
                  <div
                    key={pct}
                    className="pointer-events-none absolute right-0 left-0 border-t"
                    style={{
                      bottom: `${pct}%`,
                      borderColor: "var(--p-border)",
                      opacity: 0.55,
                    }}
                  />
                ))}

                <svg
                  viewBox={`0 0 ${CLIENT_VB_W} ${CLIENT_VB_H}`}
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id={areaGradientId} x1="0" y1="0" x2="0" y2="1">
                      <stop
                        offset="0%"
                        stopColor="var(--p-accent)"
                        stopOpacity="0.14"
                      />
                      <stop
                        offset="100%"
                        stopColor="var(--p-accent)"
                        stopOpacity="0"
                      />
                    </linearGradient>
                  </defs>

                  {clientAreaPath && (
                    <path d={clientAreaPath} fill={`url(#${areaGradientId})`} />
                  )}

                  {clientCashPath && (
                    <path
                      d={clientCashPath}
                      fill="none"
                      stroke="var(--p-muted)"
                      strokeOpacity="0.55"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  )}

                  {clientNettPath && (
                    <path
                      d={clientNettPath}
                      fill="none"
                      stroke="var(--p-accent)"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      vectorEffect="non-scaling-stroke"
                    />
                  )}
                </svg>

                {activeBar && activeNettPt && (
                  <>
                    <div
                      className="pointer-events-none absolute top-1 bottom-0 z-10 border-l border-dashed"
                      style={{
                        left: `${(activeNettPt.x / CLIENT_VB_W) * 100}%`,
                        borderColor: "var(--p-accent)",
                        opacity: 0.35,
                      }}
                    />
                    {activeCashPt && (
                      <span
                        className="pointer-events-none absolute z-10 h-2 w-2 -translate-x-1/2 translate-y-1/2"
                        style={{
                          left: `${(activeCashPt.x / CLIENT_VB_W) * 100}%`,
                          bottom: `${((CLIENT_VB_H - activeCashPt.y) / CLIENT_VB_H) * 100}%`,
                          backgroundColor: "var(--p-surface)",
                          border: "2px solid var(--p-muted)",
                          borderRadius: "9999px",
                        }}
                        aria-hidden="true"
                      />
                    )}
                    <span
                      className="pointer-events-none absolute z-20 h-3 w-3 -translate-x-1/2 translate-y-1/2"
                      style={{
                        left: `${(activeNettPt.x / CLIENT_VB_W) * 100}%`,
                        bottom: `${((CLIENT_VB_H - activeNettPt.y) / CLIENT_VB_H) * 100}%`,
                        backgroundColor: "var(--p-surface)",
                        border: "2.5px solid var(--p-accent)",
                        borderRadius: "9999px",
                        boxShadow: "0 2px 6px rgba(13, 18, 28, 0.14)",
                      }}
                      aria-hidden="true"
                    />
                    <div
                      className={`pointer-events-none absolute z-20 ${tooltipAlignClass} ${
                        placeTooltipBelow
                          ? "translate-y-2.5"
                          : "-translate-y-[calc(100%+8px)]"
                      }`}
                      style={{
                        left: `${(activeNettPt.x / CLIENT_VB_W) * 100}%`,
                        top: `${(activeNettPt.y / CLIENT_VB_H) * 100}%`,
                      }}
                    >
                      <m.div
                        key={activeBar.shortName}
                        initial={{ opacity: 0, scale: 0.94 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.14, ease: PORTAL_EASE }}
                        className="whitespace-nowrap"
                        style={{
                          backgroundColor: "var(--p-surface)",
                          border: "1px solid var(--p-border)",
                          borderRadius: "9999px",
                          padding: "3px 9px",
                          boxShadow: "0 4px 12px rgba(13, 18, 28, 0.08)",
                        }}
                      >
                        <span className="p-t10 p-ink font-semibold">
                          {activeBar.shortName}
                        </span>
                        <span className="p-t10 p-muted mx-1">·</span>
                        <span className="p-t10 p-ink font-medium tabular-nums">
                          {formatShortAxisIdr(activeBar.nettSales)}
                        </span>
                      </m.div>
                    </div>
                  </>
                )}

                <div
                  className="relative z-30 grid h-full"
                  style={{
                    gridTemplateColumns: `repeat(${clientCount}, minmax(0, 1fr))`,
                  }}
                >
                  {clientStats.bars.map((bar) => (
                    <button
                      key={bar.name}
                      type="button"
                      onMouseEnter={() => setHoveredClientBar(bar.name)}
                      onMouseLeave={() => setHoveredClientBar(null)}
                      onFocus={() => setHoveredClientBar(bar.name)}
                      onBlur={() => setHoveredClientBar(null)}
                      aria-label={`${bar.name}: Nett ${formatIdr(bar.nettSales)}, Cash In ${formatIdr(bar.cashIn)} (${formatPercent(bar.share)})`}
                      className="h-full w-full cursor-pointer bg-transparent focus:outline-none"
                    />
                  ))}
                </div>
              </div>

              <div
                className="p-t10 p-muted mt-1.5 grid gap-1 text-center"
                style={{
                  gridTemplateColumns: `repeat(${clientCount}, minmax(0, 1fr))`,
                }}
              >
                {clientStats.bars.map((bar) => {
                  const isActiveLabel = activeBar?.name === bar.name;
                  return (
                    <span
                      key={bar.name}
                      className={`truncate ${isActiveLabel ? "p-ink font-semibold" : ""}`}
                      title={bar.name}
                    >
                      {bar.shortName}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          {activeBar && (
            <div
              className="p-t11 p-muted mt-2 flex items-center justify-between gap-2 border-t pt-2"
              style={{ borderColor: "var(--p-border)" }}
            >
              <span className="p-ink truncate font-medium">{activeBar.name}</span>
              <span className="p-ink shrink-0 font-semibold tabular-nums">
                {formatIdr(activeBar.nettSales)}{" "}
                <span className="p-muted font-normal">
                  · Cash In {formatShortAxisIdr(activeBar.cashIn)} (
                  {formatPercent(activeBar.share)})
                </span>
              </span>
            </div>
          )}
        </section>

        {/* Right 5 cols: Client Concentration Donut & Cash In vs Piutang */}
        <section
          aria-label="Client concentration and cash collection ratio"
          className="p-card flex flex-col justify-between p-4 lg:col-span-5 lg:h-[228px]"
        >
          <div>
            <h2 className="p-t14 p-ink font-semibold">
              Concentration &amp; Cash Collection
            </h2>
            <p className="p-t11 p-muted">
              Primary client share and Cash In vs receivable ratio
            </p>
          </div>

          <div className="flex items-center gap-3.5">
            <div className="relative h-[74px] w-[74px] shrink-0">
              <svg
                viewBox="0 0 84 84"
                className="h-full w-full -rotate-90"
                role="img"
                aria-label={`Top client share ${formatPercent(clientStats.topShare)}`}
              >
                <circle
                  cx="42"
                  cy="42"
                  r={donutRadius}
                  fill="none"
                  stroke="var(--p-bar-bg)"
                  strokeWidth="10"
                />
                <circle
                  cx="42"
                  cy="42"
                  r={donutRadius}
                  fill="none"
                  stroke="var(--p-accent)"
                  strokeWidth="10"
                  strokeDasharray={`${topStroke} ${donutCirc}`}
                  strokeLinecap="round"
                />
              </svg>
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <span className="p-t12 p-ink font-bold tabular-nums">
                  {Math.round(clientStats.topShare * 100)}%
                </span>
              </div>
            </div>

            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="p-t11 p-muted">Largest Client ({category})</p>
              <p className="p-t13 p-ink truncate font-semibold">
                {clientStats.topClient?.clientName ?? "—"}
              </p>
              <p className="p-t11 p-muted tabular-nums">
                {topNettCompact.prefix}
                {topNettCompact.main}
                {topNettCompact.suffix} · {clientStats.topClient?.invoiceCount ?? 0} inv
              </p>
            </div>
          </div>

          <div
            className="space-y-1.5 border-t pt-2.5"
            style={{ borderColor: "var(--p-border)" }}
          >
            <div className="p-t11 flex items-center justify-between gap-2">
              <span className="p-charcoal font-medium">
                Cash In vs Receivable ({formatPercent(clientStats.cashInRatio)})
              </span>
              <span className="p-ink font-semibold tabular-nums">
                {cashInCompact.prefix}
                {cashInCompact.main}
                {cashInCompact.suffix} / {piutangCompact.prefix}
                {piutangCompact.main}
                {piutangCompact.suffix}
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
                  width: `${Math.min(100, Math.round(clientStats.cashInRatio * 100))}%`,
                  borderRadius: "9999px",
                  backgroundColor: "var(--p-status-ok-text)",
                }}
              />
            </div>
          </div>
        </section>
      </div>

      {/* Table Card */}
      <div className="p-card overflow-hidden">
      <div
        className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-2.5"
        style={{ borderColor: "var(--p-border)" }}
      >
        <div>
          <h2 className="p-t14 p-ink font-semibold">
            Active Clients ({clients.length} entities)
          </h2>
        </div>

        <div
          className="p-filter-group"
          role="group"
          aria-label="Filter client category"
        >
          {CATEGORY_FILTERS.map((cat) => (
            <button
              key={cat}
              type="button"
              data-active={category === cat}
              onClick={() => {
                onCategoryChange(cat);
                setPage(1);
              }}
              className="p-filter-pill"
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table
          className="w-full table-fixed border-collapse text-left"
          style={{
            width: clientTableWidth ? `${clientTableWidth}px` : "100%",
            minWidth: `${clientTableWidth ?? clientDefaultMinWidth}px`,
          }}
        >
          <TableColGroup widths={clientCols} />
          <thead>
            <tr
              className="p-table-head border-b"
              style={{ borderColor: "var(--p-border)" }}
            >
              <ResizableTh
                index={0}
                onStartResize={startClientResize}
                onReset={resetClientCol}
                className="px-3 py-2.5 font-medium"
              >
                Client Name
              </ResizableTh>
              <ResizableTh
                index={1}
                onStartResize={startClientResize}
                onReset={resetClientCol}
                className="px-3 py-2.5 font-medium"
              >
                Service Category
              </ResizableTh>
              <ResizableTh
                index={2}
                onStartResize={startClientResize}
                onReset={resetClientCol}
                className="px-3 py-2.5 text-right font-medium"
              >
                Invoices
              </ResizableTh>
              <ResizableTh
                index={3}
                onStartResize={startClientResize}
                onReset={resetClientCol}
                className="px-3 py-2.5 text-right font-medium"
              >
                Total Nett Sales
              </ResizableTh>
              <ResizableTh
                index={4}
                onStartResize={startClientResize}
                onReset={resetClientCol}
                className="px-3 py-2.5 text-right font-medium"
              >
                Total Receivable
              </ResizableTh>
              <ResizableTh
                index={5}
                resizable={false}
                onStartResize={startClientResize}
                onReset={resetClientCol}
                className="px-3 py-2.5 font-medium"
              >
                Last Invoice
              </ResizableTh>
            </tr>
          </thead>
          <tbody className="p-table-body">
            {pageItems.map((client) => (
              <tr key={client.clientName}>
                <td className="p-t12 p-ink truncate px-3 py-2.5 font-medium">
                  {client.clientName}
                </td>
                <td className="overflow-hidden px-3 py-2.5">
                  <div className="flex flex-wrap gap-1">
                    {client.products.map((prod) => (
                      <span key={prod} className="p-chip">
                        {prod}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="p-t12 p-ink truncate px-3 py-2.5 text-right tabular-nums">
                  {client.invoiceCount}
                </td>
                <td className="p-t12 p-ink truncate px-3 py-2.5 text-right font-semibold tabular-nums">
                  {formatIdr(client.totalNettSales)}
                </td>
                <td className="p-t12 p-muted truncate px-3 py-2.5 text-right tabular-nums">
                  {formatIdr(client.totalPiutang)}
                </td>
                <td className="p-t11 p-muted truncate px-3 py-2.5 tabular-nums">
                  {client.lastInvoiceDate}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <NumberedPagination
        currentPage={safePage}
        totalPages={totalPages}
        summaryText={`Page ${safePage} / ${totalPages} · ${clients.length} clients`}
        onPageChange={setPage}
      />
    </div>
    </div>
  );
}

export function EmptyModuleView({
  moduleName,
  iconName,
}: {
  moduleName: string;
  iconName: "purchasing" | "inventory";
}) {
  const Icon = iconName === "purchasing" ? ShoppingCartSimple : Package;
  return (
    <section
      aria-label={moduleName}
      className="p-card flex min-h-[320px] flex-col items-center justify-center p-8 text-center"
    >
      <div
        className="flex h-12 w-12 items-center justify-center rounded-full border"
        style={{
          borderColor: "var(--p-border)",
          backgroundColor: "var(--p-bg)",
          borderRadius: "9999px",
        }}
      >
        <Icon size={22} style={{ color: "var(--p-muted)" }} aria-hidden="true" />
      </div>
      <h2 className="p-t18 p-ink mt-4 font-semibold">{moduleName}</h2>
      <p className="p-t12 p-muted mt-1.5 max-w-sm">
        This module is currently empty. Content and workflows for {moduleName} will be connected in a future update.
      </p>
    </section>
  );
}

export function AccountView() {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
      <section className="p-card p-6">
        <div className="flex items-center gap-3">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-full border"
            style={{
              borderColor: "var(--p-border)",
              backgroundColor: "var(--p-bg)",
              borderRadius: "9999px",
            }}
          >
            <User size={18} className="p-ink" aria-hidden="true" />
          </div>
          <div>
            <h2 className="p-t15 p-ink font-semibold">Staff Session Profile</h2>
            <p className="p-t12 p-muted">Frontend Preview Mode (Static)</p>
          </div>
        </div>
        <dl
          className="p-t12 mt-5 space-y-3 border-t pt-4"
          style={{ borderColor: "var(--p-border)" }}
        >
          <div className="flex justify-between">
            <dt className="p-muted">Role</dt>
            <dd className="p-ink font-semibold">STAFF / PREVIEW</dd>
          </div>
          <div className="flex justify-between">
            <dt className="p-muted">Data Source</dt>
            <dd className="p-ink">ITCOM - SALES RECAP (Nov 2026)</dd>
          </div>
          <div className="flex justify-between">
            <dt className="p-muted">Privacy</dt>
            <dd className="p-ink">noindex, no-store</dd>
          </div>
        </dl>
      </section>

      <section className="p-card p-6">
        <div className="flex items-center gap-3">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-full border"
            style={{
              borderColor: "var(--p-border)",
              backgroundColor: "var(--p-bg)",
              borderRadius: "9999px",
            }}
          >
            <ShieldCheck
              size={18}
              style={{ color: "var(--p-accent)" }}
              aria-hidden="true"
            />
          </div>
          <div>
            <h2 className="p-t15 p-ink font-semibold">Backend Auth Integration</h2>
            <p className="p-t12 p-muted">
              Awaiting PostgreSQL &amp; Better Auth setup
            </p>
          </div>
        </div>
        <p className="p-t12 p-charcoal mt-4 leading-relaxed">
          Once PostgreSQL, Drizzle ORM, and Better Auth (with TOTP 2FA policy
          and database rate limiting) are active, this page will display the
          verified user session, 2FA settings, and role-based access controls
          (ADMIN / STAFF).
        </p>
      </section>
    </div>
  );
}
