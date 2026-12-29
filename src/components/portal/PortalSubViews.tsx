"use client";

import { useId, useMemo, useState } from "react";
import {
  Bank,
  CaretRight,
  MagnifyingGlass,
  PencilSimple,
  Plus,
  Receipt,
  ShieldCheck,
  Truck,
  User,
  UsersThree,
  X,
} from "@phosphor-icons/react";
import {
  CATEGORY_FILTERS,
  computeClientSummary,
  computeFleetSummary,
  computeSalesLeaderboard,
  DEFAULT_PERIOD_SCOPE,
  formatCompactIdr,
  formatIdr,
  formatPercent,
  formatPeriodScopeLabel,
  formatShortAxisIdr,
  getInvoiceStatusMeta,
  getTargetMonthsForScope,
  getUpcomingDueInvoices,
  INVOICE_STATUS_LEGEND,
  matchesPeriodScope,
  type CategoryFilter,
  type InvoiceDraft,
  type InvoiceRecord,
  type InvoiceStatusLabel,
  type PeriodScope,
  type PortalData,
} from "@/lib/portal/data";
import {
  computePurchaseCashOutSummary,
  type PurchaseOrderRecord,
} from "@/lib/portal/purchasing-inventory";
import {
  getDueStatus,
  resolveInvoiceDueDate,
} from "@/lib/portal/finance";
import {
  resolveClientMeta,
  type ClientOverride,
  type ClientOverrideMap,
  type ClientType,
  type ProspectRecord,
  type ProspectStatus,
} from "@/lib/portal/b2b-simulation";
import type { MissionDivision } from "@/lib/portal/mission-orders";
import { ChartExpandButton, ExpandableChartFrame } from "./ExpandableChartCard";
import { PORTAL_EASE, PORTAL_STAGGER_CONTAINER, PORTAL_STAGGER_ITEM, m } from "./PortalMotion";
import { ResizableTh, TableColGroup, useResizableColumns } from "./ResizableTable";

function getSalesInitials(name: string): string {
  const parts = name
    .replaceAll(",", " ")
    .split(/\s+/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0 && !p.includes("."));
  if (parts.length === 0) return "SL";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}

function getDueBadgeMeta(
  dateIso: string,
  hasExplicitDueDate: boolean,
  todayIso: string
): { label: string; urgent: boolean } {
  const targetMs = Date.parse(`${dateIso}T00:00:00Z`);
  const todayMs = Date.parse(`${todayIso}T00:00:00Z`);
  if (Number.isNaN(targetMs) || Number.isNaN(todayMs)) {
    return { label: hasExplicitDueDate ? `Due ${dateIso}` : dateIso, urgent: false };
  }

  if (hasExplicitDueDate) {
    const diffDays = Math.round((targetMs - todayMs) / 86_400_000);
    if (diffDays < 0) return { label: `Overdue ${Math.abs(diffDays)}d`, urgent: true };
    if (diffDays === 0) return { label: "Due today", urgent: true };
    if (diffDays <= 7) return { label: `Due in ${diffDays}d`, urgent: true };
    return { label: `Due ${dateIso}`, urgent: false };
  }

  const ageDays = Math.max(0, Math.round((todayMs - targetMs) / 86_400_000));
  return {
    label: ageDays > 0 ? `${ageDays}d old` : "Today",
    urgent: ageDays >= 30,
  };
}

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
            onChange={(e) => setQuery(e.target.value)}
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
                onClick={() => onCategoryChange(cat)}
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

      <div className="p-card flex flex-col justify-between overflow-hidden">
        <div className="h-[480px] overflow-auto">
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
                className="p-table-head sticky top-0 z-10 border-b"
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
              {filtered.map((inv, idx) => {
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
                    <td className="p-t12 p-muted px-3 py-2.5 tabular-nums">
                      <p className="truncate">{inv.invDate}</p>
                      {(() => {
                        const isSettled =
                          inv.totalPiutang > 0 &&
                          inv.totalDiterima >= inv.totalPiutang;
                        const due = getDueStatus(
                          resolveInvoiceDueDate(inv),
                          isSettled
                        );
                        if (due === "overdue") {
                          return (
                            <span className="p-status-text p-tone-danger mt-0.5 text-[10px]">
                              <span
                                className="p-status-dot"
                                aria-hidden="true"
                              />
                              <span>Overdue</span>
                            </span>
                          );
                        }
                        if (due === "due_soon") {
                          return (
                            <span className="p-status-text p-tone-warn mt-0.5 text-[10px]">
                              <span
                                className="p-status-dot"
                                aria-hidden="true"
                              />
                              <span>Due Soon</span>
                            </span>
                          );
                        }
                        return null;
                      })()}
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
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={8} className="p-t13 p-muted px-4 py-36 text-center">
                    No invoices match the current search filter.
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
            Showing {filtered.length} invoices · Scroll to inspect all
          </span>
        </div>
      </div>

      <div className="px-1">
        <InvoiceStatusLegend />
      </div>
    </div>
  );
}

export function SalesTargetsView({
  data,
  purchaseOrders = [],
  periodScope = DEFAULT_PERIOD_SCOPE,
  customDraftMap,
  onSelectSalesPerson,
  onSelectInvoice,
  onOpenPurchasing,
}: {
  data: PortalData;
  purchaseOrders?: PurchaseOrderRecord[];
  periodScope?: PeriodScope;
  customDraftMap?: ReadonlyMap<string, InvoiceDraft>;
  onSelectSalesPerson?: (salesPerson: string) => void;
  onSelectInvoice?: (invoice: InvoiceRecord) => void;
  onOpenPurchasing?: () => void;
}) {
  const leaderboard = useMemo(
    () => computeSalesLeaderboard(data, periodScope),
    [data, periodScope]
  );
  const periodLabel = formatPeriodScopeLabel(periodScope);
  const [dueTab, setDueTab] = useState<"utang" | "piutang">("utang");
  const todayIso = new Date().toISOString().slice(0, 10);

  const unpaidPurchases = useMemo(() => {
    const unpaid = purchaseOrders.filter(
      (po) => !po.isDraftRequest && po.paymentStatus === "unpaid"
    );
    const withDue = unpaid
      .filter((po) => Boolean(po.dueDate?.trim()))
      .sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""));
    const withoutDue = unpaid
      .filter((po) => !po.dueDate?.trim())
      .sort((a, b) => a.purchaseDate.localeCompare(b.purchaseDate));
    return [...withDue, ...withoutDue];
  }, [purchaseOrders]);

  const upcomingReceivables = useMemo(
    () => getUpcomingDueInvoices(data.invoices, customDraftMap, "ALL"),
    [data.invoices, customDraftMap]
  );

  const {
    colWidths: cutOffCols,
    customTotalWidth: cutOffTableWidth,
    defaultMinWidth: cutOffDefaultMinWidth,
    startResize: startCutOffResize,
    resetColumn: resetCutOffCol,
  } = useResizableColumns([92, 180, 134, 72]);

  const financeSummary = useMemo(() => {
    const isScoped = periodScope.preset !== "all";
    const scopedInvoices = isScoped
      ? data.invoices.filter((i) => matchesPeriodScope(i.invDate, periodScope))
      : data.invoices;
    const scopedFleet = isScoped
      ? data.fleetRecords.filter((f) =>
          matchesPeriodScope(f.tanggal, periodScope)
        )
      : data.fleetRecords;
    const scopedOrders = isScoped
      ? purchaseOrders.filter((po) =>
          matchesPeriodScope(po.purchaseDate, periodScope)
        )
      : purchaseOrders;

    const totalCashIn = scopedInvoices.reduce((s, i) => s + i.totalDiterima, 0);
    const totalNett = scopedInvoices.reduce((s, i) => s + i.nettSales, 0);
    const fleetCashOut = scopedFleet.reduce((s, f) => s + f.biaya, 0);
    const poCashOut = computePurchaseCashOutSummary(scopedOrders, "ALL", null);
    const totalCashOut = fleetCashOut + poCashOut.paidTotal;
    const monthlyCombinedTarget = data.salesTargets.reduce(
      (s, t) => s + t.monthlyTarget,
      0
    );
    const periodMonths = getTargetMonthsForScope(periodScope, 12);
    const targetAmount =
      periodScope.preset === "all"
        ? data.annualSummary.targetYear
        : monthlyCombinedTarget * periodMonths;
    return {
      targetYear: targetAmount,
      totalNett,
      targetRatio: targetAmount > 0 ? totalNett / targetAmount : 0,
      totalCashIn,
      totalCashOut,
      fleetCount: scopedFleet.length,
      poPaidCount: poCashOut.paidCount,
      netCashFlow: totalCashIn - totalCashOut,
    };
  }, [data, purchaseOrders, periodScope]);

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
          <p className="p-t11 p-muted">
            Target ({periodLabel ?? "FY 2026"})
          </p>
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
            {formatIdr(financeSummary.totalCashIn)} ({periodLabel ?? "Jan–Nov"})
          </p>
        </m.div>
        <m.div variants={PORTAL_STAGGER_ITEM} className="p-card p-4">
          <p className="p-t11 p-muted">Cash Out (Ops &amp; Purchasing)</p>
          <p className="p-t22 p-ink mt-1.5 font-bold tabular-nums">
            {cashOutCompact.prefix}
            {cashOutCompact.main}
            <span className="p-muted font-semibold">{cashOutCompact.suffix}</span>
          </p>
          <p className="p-t11 p-muted mt-1.5 tabular-nums">
            {financeSummary.fleetCount} ops logs + {financeSummary.poPaidCount} paid purchases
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
        {/* Left: Simplified Salesperson Performance ordered by target fulfillment % */}
        <section className="p-card flex flex-col p-5 sm:p-6">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="p-t15 p-ink font-semibold">
                Salesperson Performance ({periodLabel ?? "Jan–Nov 2026"})
              </h2>
              <p className="p-t12 p-muted mt-0.5">
                Ordered by target fulfillment · Click any rep for details
              </p>
            </div>
            <span className="p-chip">5 Reps</span>
          </div>

          <div className="mt-4 space-y-2.5">
            {leaderboard.map((row, idx) => {
              const barWidth = Math.min(100, Math.round(row.ytdProgress * 100));
              const achievedCompact = formatCompactIdr(row.achievedNettSales);
              const targetCompactRow = formatCompactIdr(row.ytdTarget);
              const rankNum = idx + 1;
              return (
                <button
                  key={row.salesPerson}
                  type="button"
                  onClick={() => onSelectSalesPerson?.(row.salesPerson)}
                  disabled={!onSelectSalesPerson}
                  aria-label={`View sales detail for ${row.salesPerson}`}
                  className={[
                    "group flex w-full items-center gap-3 rounded-2xl border px-3.5 py-2.5 text-left transition-colors",
                    onSelectSalesPerson
                      ? "cursor-pointer hover:border-[var(--p-border-strong)] hover:bg-[var(--p-surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--p-accent)]"
                      : "cursor-default",
                  ].join(" ")}
                  style={{
                    borderColor: "var(--p-border)",
                    backgroundColor: "var(--p-surface-subtle)",
                  }}
                >
                  <div className="relative shrink-0" aria-hidden="true">
                    <span
                      className="p-t12 flex h-10 w-10 items-center justify-center rounded-full font-bold"
                      style={{
                        backgroundColor: "var(--p-heat-1)",
                        color: "var(--p-accent-hover)",
                        border: "1px solid var(--p-accent-border)",
                      }}
                    >
                      {getSalesInitials(row.salesPerson)}
                    </span>
                    <span
                      className="p-t10 absolute -right-1 -bottom-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 font-bold tabular-nums"
                      style={{
                        backgroundColor:
                          rankNum === 1 ? "var(--p-ink)" : "var(--p-surface)",
                        color:
                          rankNum === 1
                            ? "var(--p-surface)"
                            : "var(--p-charcoal)",
                        border: "1px solid var(--p-border-strong)",
                      }}
                    >
                      {rankNum}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="p-t13 p-ink truncate font-semibold">
                          {row.salesPerson}
                        </span>
                        <span className="p-chip shrink-0">{row.product}</span>
                      </div>
                      <span className="p-t13 p-ink shrink-0 font-bold tabular-nums">
                        {formatPercent(row.ytdProgress)}
                      </span>
                    </div>

                    <div
                      className="h-2 w-full overflow-hidden"
                      style={{
                        backgroundColor: "var(--p-surface)",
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

                    <p className="p-t11 p-muted truncate tabular-nums">
                      {achievedCompact.prefix}
                      {achievedCompact.main}
                      {achievedCompact.suffix} / {targetCompactRow.prefix}
                      {targetCompactRow.main}
                      {targetCompactRow.suffix}
                    </p>
                  </div>

                  {onSelectSalesPerson && (
                    <CaretRight
                      size={15}
                      weight="bold"
                      className="p-muted shrink-0 transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--p-ink)]"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Right Column Split: Top Cut-Off Summary (scroll) + Bottom Payment Due Alerts */}
        <div className="flex flex-col gap-4">
          <section className="p-card flex flex-col overflow-hidden">
            <div className="flex items-start justify-between p-5 pb-3 sm:px-6 sm:pt-5 sm:pb-3">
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

            <div className="h-[244px] overflow-auto">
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
                    className="p-table-head sticky top-0 z-10 border-y"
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
                  {data.monthlySummary.map((item) => (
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
          </section>

          {/* Bottom Half: Payment Due Alerts (Utang default | Piutang toggle) */}
          <section
            aria-label="Payment due date warnings"
            className="p-card flex flex-1 flex-col overflow-hidden"
          >
            <div
              className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3.5 sm:px-6"
              style={{ borderColor: "var(--p-border)" }}
            >
              <div>
                <h2 className="p-t15 p-ink font-semibold">
                  Payment Due Alerts
                </h2>
                <p className="p-t11 p-muted mt-0.5">
                  Monitor upcoming payables &amp; receivables nearing due date
                </p>
              </div>

              <div
                className="p-seg-tabs"
                role="tablist"
                aria-label="Due alert type"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={dueTab === "utang"}
                  data-active={dueTab === "utang"}
                  onClick={() => setDueTab("utang")}
                  className="p-seg-tab cursor-pointer"
                >
                  Utang ({unpaidPurchases.length})
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={dueTab === "piutang"}
                  data-active={dueTab === "piutang"}
                  onClick={() => setDueTab("piutang")}
                  className="p-seg-tab cursor-pointer"
                >
                  Piutang ({upcomingReceivables.length})
                </button>
              </div>
            </div>

            {dueTab === "utang" ? (
              <div className="h-[224px] overflow-auto">
                <table className="w-full table-fixed border-collapse text-left">
                  <thead>
                    <tr
                      className="p-table-head sticky top-0 z-10 border-b"
                      style={{ borderColor: "var(--p-border)" }}
                    >
                      <th className="w-[44%] px-4 py-2 font-medium">
                        Supplier &amp; Order
                      </th>
                      <th className="w-[26%] px-3 py-2 text-center font-medium">
                        Due Status
                      </th>
                      <th className="w-[30%] px-4 py-2 text-right font-medium">
                        Unpaid Amount
                      </th>
                    </tr>
                  </thead>
                  <tbody className="p-table-body">
                    {unpaidPurchases.map((po) => {
                      const hasDue = Boolean(po.dueDate?.trim());
                      const meta = getDueBadgeMeta(
                        hasDue ? po.dueDate! : po.purchaseDate,
                        hasDue,
                        todayIso
                      );
                      return (
                        <tr
                          key={po.id}
                          onClick={() => onOpenPurchasing?.()}
                          className={onOpenPurchasing ? "cursor-pointer" : undefined}
                        >
                          <td className="px-4 py-2.5">
                            <p className="p-t12 p-ink truncate font-medium">
                              {po.supplier}
                            </p>
                            <p className="p-t10 p-muted truncate tabular-nums">
                              {po.poNo} · Order {po.purchaseDate}
                            </p>
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            <span
                              className={
                                meta.urgent
                                  ? "p-badge-warn tabular-nums"
                                  : "p-chip tabular-nums"
                              }
                            >
                              {meta.label}
                            </span>
                          </td>
                          <td className="p-t12 p-ink truncate px-4 py-2.5 text-right font-semibold tabular-nums">
                            {formatIdr(po.grandTotal)}
                          </td>
                        </tr>
                      );
                    })}
                    {unpaidPurchases.length === 0 && (
                      <tr>
                        <td
                          colSpan={3}
                          className="p-t12 p-muted px-4 py-14 text-center"
                        >
                          <p>All recorded purchasing obligations are paid (0 unpaid).</p>
                          {onOpenPurchasing && (
                            <button
                              type="button"
                              onClick={onOpenPurchasing}
                              className="p-btn-sm mt-2.5 inline-flex cursor-pointer"
                            >
                              Open Purchasing
                            </button>
                          )}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="h-[224px] overflow-auto">
                <table className="w-full table-fixed border-collapse text-left">
                  <thead>
                    <tr
                      className="p-table-head sticky top-0 z-10 border-b"
                      style={{ borderColor: "var(--p-border)" }}
                    >
                      <th className="w-[44%] px-4 py-2 font-medium">
                        Client &amp; Invoice
                      </th>
                      <th className="w-[26%] px-3 py-2 text-center font-medium">
                        Due Status
                      </th>
                      <th className="w-[30%] px-4 py-2 text-right font-medium">
                        Balance Due
                      </th>
                    </tr>
                  </thead>
                  <tbody className="p-table-body">
                    {upcomingReceivables.map((item, idx) => {
                      const meta = getDueBadgeMeta(
                        item.dueDate ?? item.invoice.invDate,
                        item.hasExplicitDueDate,
                        todayIso
                      );
                      return (
                        <tr
                          key={`${item.invoice.invNo}-${idx}`}
                          onClick={() => onSelectInvoice?.(item.invoice)}
                          className={onSelectInvoice ? "cursor-pointer" : undefined}
                        >
                          <td className="px-4 py-2.5">
                            <p className="p-t12 p-ink truncate font-medium">
                              {item.invoice.clientName}
                            </p>
                            <p className="p-t10 p-muted truncate tabular-nums">
                              {item.invoice.invNo} · {item.invoice.product}
                            </p>
                          </td>
                          <td className="px-3 py-2.5 text-center">
                            <span
                              className={
                                meta.urgent
                                  ? "p-badge-warn tabular-nums"
                                  : "p-chip tabular-nums"
                              }
                            >
                              {meta.label}
                            </span>
                          </td>
                          <td className="p-t12 p-ink truncate px-4 py-2.5 text-right font-semibold tabular-nums">
                            {formatIdr(item.remainingDue)}
                          </td>
                        </tr>
                      );
                    })}
                    {upcomingReceivables.length === 0 && (
                      <tr>
                        <td
                          colSpan={3}
                          className="p-t12 p-muted px-4 py-14 text-center"
                        >
                          All issued invoices are settled (Rp 0 unpaid receivable).
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

export function FleetTaxView({ data }: { data: PortalData }) {
  const fleet = useMemo(() => computeFleetSummary(data.fleetRecords), [data.fleetRecords]);
  const [catFilter, setCatFilter] = useState<string>("ALL");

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
                }}
                className="p-btn-sm"
              >
                Reset
              </button>
            )}
          </div>

          <div className="h-[360px] flex-1 overflow-auto">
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
                  className="p-table-head sticky top-0 z-10 border-b"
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
                    Location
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
                {filteredList.map((rec) => (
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

          <div
            className="p-t11 p-muted flex items-center justify-between border-t px-4 py-2.5"
            style={{
              borderColor: "var(--p-border)",
              backgroundColor: "var(--p-surface-subtle)",
            }}
          >
            <span className="tabular-nums">
              {filteredList.length} transaksi · Scroll untuk melihat semua
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}

interface ClientsViewProps {
  invoices: InvoiceRecord[];
  category: CategoryFilter;
  onCategoryChange: (cat: CategoryFilter) => void;
  hideCharts?: boolean;
  prospects?: ProspectRecord[];
  clientOverrides?: ClientOverrideMap;
  onAddProspect?: (input: {
    name: string;
    status: ProspectStatus;
    clientType: ClientType;
    picName?: string;
    contact?: string;
    address?: string;
    division: MissionDivision;
    notes?: string;
  }) => void;
  onUpdateProspect?: (
    id: string,
    patch: Partial<Omit<ProspectRecord, "id" | "createdAt">>
  ) => void;
  onSaveClientOverride?: (clientName: string, patch: ClientOverride) => void;
  onCreateSphForClient?: (
    clientName: string,
    division: MissionDivision,
    address?: string
  ) => void;
  onCreateInvoiceForClient?: (
    clientName: string,
    division: MissionDivision,
    address?: string
  ) => void;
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

export function ClientAnalyticsCharts({
  invoices,
  category,
}: {
  invoices: InvoiceRecord[];
  category: CategoryFilter;
}) {
  const areaGradientId = useId();
  const clients = useMemo(() => computeClientSummary(invoices), [invoices]);
  const [hoveredClientBar, setHoveredClientBar] = useState<string | null>(null);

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
    <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
      {/* Left 7 cols: Smooth Curved Line Chart (Nett Sales vs Cash In per Top Client) */}
      <ExpandableChartFrame
        ariaLabel="Top client revenue distribution chart"
        className="p-card flex flex-col justify-between p-4 lg:col-span-7 lg:h-[228px]"
      >
        {({ isExpanded, toggleExpanded }) => {
          const plotHeightClass = isExpanded ? "min-h-[240px] h-full" : "h-20";
          return (
            <>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="p-t14 p-ink font-semibold">
                    Top Client Revenue Distribution ({category})
                  </h2>
                  <p className="p-t11 p-muted">
                    Top 5 clients vs others · {clients.length} active clients
                  </p>
                </div>
                <div className="flex items-center gap-3">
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
                  <ChartExpandButton
                    isExpanded={isExpanded}
                    onToggle={toggleExpanded}
                    label="Top Client Revenue Distribution"
                  />
                </div>
              </div>

              <div
                className={`mt-2 grid grid-cols-[auto_1fr] grid-rows-[1fr_auto] gap-x-2.5 gap-y-1.5 ${
                  isExpanded ? "min-h-0 flex-1" : ""
                }`}
              >
                <div
                  className="p-t10 p-muted flex flex-col justify-between text-right tabular-nums"
                  aria-hidden="true"
                >
                  <span>{formatShortAxisIdr(clientStats.ceiling)}</span>
                  <span>{formatShortAxisIdr(clientStats.ceiling / 2)}</span>
                  <span>0</span>
                </div>

                <div
                  className={`relative ${plotHeightClass} min-w-0 border-b`}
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
                      <linearGradient
                        id={areaGradientId}
                        x1="0"
                        y1="0"
                        x2="0"
                        y2="1"
                      >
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
                      <path
                        d={clientAreaPath}
                        fill={`url(#${areaGradientId})`}
                      />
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

                <div aria-hidden="true" />

                <div
                  className="p-t10 p-muted grid gap-1 text-center"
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

              {activeBar && (
                <div
                  className="p-t11 p-muted mt-2 flex items-center justify-between gap-2 border-t pt-2"
                  style={{ borderColor: "var(--p-border)" }}
                >
                  <span className="p-ink truncate font-medium">
                    {activeBar.name}
                  </span>
                  <span className="p-ink shrink-0 font-semibold tabular-nums">
                    {formatIdr(activeBar.nettSales)}{" "}
                    <span className="p-muted font-normal">
                      · Cash In {formatShortAxisIdr(activeBar.cashIn)} (
                      {formatPercent(activeBar.share)})
                    </span>
                  </span>
                </div>
              )}
            </>
          );
        }}
      </ExpandableChartFrame>

      {/* Right 5 cols: Client Concentration Donut & Cash In vs Piutang */}
      <ExpandableChartFrame
        ariaLabel="Client concentration and cash collection ratio"
        className="p-card flex flex-col justify-between p-4 lg:col-span-5 lg:h-[228px]"
      >
        {({ isExpanded, toggleExpanded }) => (
          <>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="p-t14 p-ink font-semibold">
                  Concentration &amp; Cash Collection
                </h2>
                <p className="p-t11 p-muted">
                  Primary client share and Cash In vs receivable ratio
                </p>
              </div>
              <ChartExpandButton
                isExpanded={isExpanded}
                onToggle={toggleExpanded}
                label="Concentration & Cash Collection"
              />
            </div>

            <div
              className={`flex items-center gap-3.5 ${
                isExpanded ? "flex-1 justify-center gap-8" : ""
              }`}
            >
              <div
                className={`relative shrink-0 ${
                  isExpanded ? "h-44 w-44" : "h-[74px] w-[74px]"
                }`}
              >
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
                  <span
                    className={`${
                      isExpanded ? "p-t22" : "p-t12"
                    } p-ink font-bold tabular-nums`}
                  >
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
                  {topNettCompact.suffix} ·{" "}
                  {clientStats.topClient?.invoiceCount ?? 0} inv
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
          </>
        )}
      </ExpandableChartFrame>
    </div>
  );
}

export function ClientsView({
  invoices,
  category,
  onCategoryChange,
  hideCharts = false,
  prospects = [],
  clientOverrides = {},
  onAddProspect,
  onUpdateProspect,
  onSaveClientOverride,
  onCreateSphForClient,
  onCreateInvoiceForClient,
}: ClientsViewProps) {
  const clients = useMemo(() => computeClientSummary(invoices), [invoices]);
  const [showProspectForm, setShowProspectForm] = useState(false);
  const [editingProspectId, setEditingProspectId] = useState<string | null>(null);
  const [prospectName, setProspectName] = useState("");
  const [prospectPic, setProspectPic] = useState("");
  const [prospectContact, setProspectContact] = useState("");
  const [prospectAddress, setProspectAddress] = useState("");
  const [prospectDivision, setProspectDivision] = useState<MissionDivision>("ICT");
  const [prospectStatus, setProspectStatus] = useState<ProspectStatus>("prospek");
  const [prospectClientType, setProspectClientType] = useState<ClientType>("regular");
  const [prospectError, setProspectError] = useState<string | null>(null);

  const [editingActiveClient, setEditingActiveClient] = useState<{
    clientName: string;
    address: string;
    clientType: ClientType;
    division: MissionDivision;
  } | null>(null);

  function resetProspectForm() {
    setEditingProspectId(null);
    setProspectName("");
    setProspectPic("");
    setProspectContact("");
    setProspectAddress("");
    setProspectDivision("ICT");
    setProspectStatus("prospek");
    setProspectClientType("regular");
    setProspectError(null);
  }

  function handleStartEditProspect(p: ProspectRecord) {
    setEditingProspectId(p.id);
    setProspectName(p.name);
    setProspectPic(p.picName ?? "");
    setProspectContact(p.contact ?? "");
    setProspectAddress(p.address ?? "");
    setProspectDivision(p.division);
    setProspectStatus(p.status);
    setProspectClientType(p.clientType ?? "regular");
    setProspectError(null);
    setShowProspectForm(true);
  }

  function handleAddProspectSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!prospectName.trim()) {
      setProspectError("Client / prospect name is required.");
      return;
    }
    if (editingProspectId && onUpdateProspect) {
      onUpdateProspect(editingProspectId, {
        name: prospectName,
        status: prospectStatus,
        clientType: prospectClientType,
        picName: prospectPic,
        contact: prospectContact,
        address: prospectAddress,
        division: prospectDivision,
      });
    } else if (onAddProspect) {
      onAddProspect({
        name: prospectName,
        status: prospectStatus,
        clientType: prospectClientType,
        picName: prospectPic,
        contact: prospectContact,
        address: prospectAddress,
        division: prospectDivision,
      });
    }
    resetProspectForm();
    setShowProspectForm(false);
  }

  function handleSaveActiveClientEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingActiveClient || !onSaveClientOverride) return;
    onSaveClientOverride(editingActiveClient.clientName, {
      address: editingActiveClient.address,
      clientType: editingActiveClient.clientType,
      division: editingActiveClient.division,
    });
    setEditingActiveClient(null);
  }

  const {
    colWidths: clientCols,
    customTotalWidth: clientTableWidth,
    defaultMinWidth: clientDefaultMinWidth,
    startResize: startClientResize,
    resetColumn: resetClientCol,
  } = useResizableColumns([260, 128, 86, 134, 134, 108, 178]);

  return (
    <div className="space-y-3.5">
      {(onAddProspect || prospects.length > 0) && (
        <section
          aria-label="Prospects and simulation clients"
          className="p-card p-card-accent space-y-3 p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="p-t14 p-ink font-semibold">
                Prospects &amp; Clients ({prospects.length})
              </h2>
              <p className="p-t11 p-muted">
                Step 1 — Add or select a prospect/client to create a Quotation or direct Contract Invoice.
              </p>
            </div>
            {onAddProspect && (
              <button
                type="button"
                onClick={() => {
                  if (showProspectForm) {
                    resetProspectForm();
                    setShowProspectForm(false);
                  } else {
                    resetProspectForm();
                    setShowProspectForm(true);
                  }
                }}
                className="p-btn-sm inline-flex cursor-pointer items-center gap-1.5"
              >
                <Plus size={12} weight="bold" aria-hidden="true" />
                <span>{showProspectForm ? "Close Form" : "Add Prospect"}</span>
              </button>
            )}
          </div>

          {showProspectForm && (onAddProspect || onUpdateProspect) && (
            <form
              onSubmit={handleAddProspectSubmit}
              className="space-y-2.5 rounded-xl border p-3.5"
              style={{
                borderColor: "var(--p-accent-border)",
                backgroundColor: "var(--p-surface-subtle)",
              }}
            >
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label htmlFor="prs-name" className="p-t11 p-ink mb-1 block font-semibold">
                    Company / Client Name <span style={{ color: "var(--p-accent)" }}>*</span>
                  </label>
                  <input
                    id="prs-name"
                    type="text"
                    value={prospectName}
                    onChange={(e) => {
                      setProspectName(e.target.value);
                      setProspectError(null);
                    }}
                    placeholder="e.g. PT Karya Nusantara"
                    className="p-cell-pill"
                  />
                </div>
                <div>
                  <label htmlFor="prs-pic" className="p-t11 p-ink mb-1 block font-semibold">
                    PIC Name
                  </label>
                  <input
                    id="prs-pic"
                    type="text"
                    value={prospectPic}
                    onChange={(e) => setProspectPic(e.target.value)}
                    placeholder="Contact person"
                    className="p-cell-pill"
                  />
                </div>
                <div>
                  <label htmlFor="prs-contact" className="p-t11 p-ink mb-1 block font-semibold">
                    Phone / Email
                  </label>
                  <input
                    id="prs-contact"
                    type="text"
                    value={prospectContact}
                    onChange={(e) => setProspectContact(e.target.value)}
                    placeholder="08xx / email"
                    className="p-cell-pill"
                  />
                </div>
                <div>
                  <label htmlFor="prs-division" className="p-t11 p-ink mb-1 block font-semibold">
                    Division
                  </label>
                  <select
                    id="prs-division"
                    value={prospectDivision}
                    onChange={(e) => setProspectDivision(e.target.value as MissionDivision)}
                    className="p-cell-pill"
                  >
                    <option value="ICT">ICT</option>
                    <option value="MS">MS</option>
                    <option value="FOA">FOA</option>
                    <option value="Lainnya">Lainnya</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
                <div className="lg:col-span-5">
                  <label htmlFor="prs-address" className="p-t11 p-ink mb-1 block font-semibold">
                    Client Address
                  </label>
                  <input
                    id="prs-address"
                    type="text"
                    value={prospectAddress}
                    onChange={(e) => setProspectAddress(e.target.value)}
                    placeholder="Street address, city, province"
                    className="p-cell-pill"
                  />
                </div>
                <div className="lg:col-span-2">
                  <label htmlFor="prs-status" className="p-t11 p-ink mb-1 block font-semibold">
                    Status
                  </label>
                  <select
                    id="prs-status"
                    value={prospectStatus}
                    onChange={(e) => setProspectStatus(e.target.value as ProspectStatus)}
                    className="p-cell-pill"
                  >
                    <option value="prospek">Prospect</option>
                    <option value="client">Client</option>
                  </select>
                </div>
                <div className="lg:col-span-3">
                  <label htmlFor="prs-client-type" className="p-t11 p-ink mb-1 block font-semibold">
                    Client Type
                  </label>
                  <select
                    id="prs-client-type"
                    value={prospectClientType}
                    onChange={(e) => setProspectClientType(e.target.value as ClientType)}
                    className="p-cell-pill"
                  >
                    <option value="regular">Regular (via Quotation)</option>
                    <option value="contract">Contract (Direct Invoice)</option>
                  </select>
                </div>
                <div className="flex items-center gap-2 lg:col-span-2">
                  <button type="submit" className="p-btn-save w-full cursor-pointer justify-center">
                    {editingProspectId ? "Update" : "Save"}
                  </button>
                </div>
              </div>
              {prospectError && (
                <p className="p-t11" style={{ color: "var(--p-accent-hover)" }}>
                  {prospectError}
                </p>
              )}
            </form>
          )}

          {prospects.length > 0 && (
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-3">
              {prospects.map((p) => {
                const isContract = p.clientType === "contract";
                return (
                  <div
                    key={p.id}
                    className="flex flex-col justify-between gap-2.5 rounded-xl border p-3"
                    style={{
                      borderColor: isContract ? "var(--p-border-strong)" : "var(--p-border)",
                      backgroundColor: "var(--p-surface)",
                    }}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="p-t12 p-ink truncate font-semibold">{p.name}</p>
                        <span
                          className={
                            p.status === "client" ? "p-badge-ok shrink-0" : "p-badge-muted shrink-0"
                          }
                        >
                          {p.status === "client" ? "Client" : "Prospect"}
                        </span>
                        {isContract && (
                          <span className="p-badge-contract shrink-0">Contract</span>
                        )}
                      </div>
                      <p className="p-t10 p-muted truncate">
                        {p.division}
                        {p.picName ? ` · PIC ${p.picName}` : ""}
                        {p.contact ? ` · ${p.contact}` : ""}
                      </p>
                      {p.address && (
                        <p className="p-t10 p-charcoal truncate" title={p.address}>
                          {p.address}
                        </p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-1.5 border-t pt-2" style={{ borderColor: "var(--p-border)" }}>
                      {onUpdateProspect && (
                        <button
                          type="button"
                          onClick={() => handleStartEditProspect(p)}
                          className="p-btn-sm inline-flex cursor-pointer items-center gap-1"
                        >
                          <PencilSimple size={11} aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                      )}
                      {isContract && onCreateInvoiceForClient && (
                        <button
                          type="button"
                          onClick={() =>
                            onCreateInvoiceForClient(p.name, p.division, p.address)
                          }
                          className="p-btn-save cursor-pointer"
                          style={{ padding: "4px 11px", fontSize: "11px" }}
                        >
                          <Receipt size={11} weight="bold" aria-hidden="true" />
                          <span>+ Create Invoice</span>
                        </button>
                      )}
                      {onCreateSphForClient && (
                        <button
                          type="button"
                          onClick={() =>
                            onCreateSphForClient(p.name, p.division, p.address)
                          }
                          className="p-btn-sm shrink-0 cursor-pointer"
                        >
                          Create Quotation
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Header Visualization Row (moved to Sales Overview in portal) */}
      {!hideCharts && (
        <ClientAnalyticsCharts invoices={invoices} category={category} />
      )}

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
              onClick={() => onCategoryChange(cat)}
              className="p-filter-pill"
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="h-[480px] overflow-auto">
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
              className="p-table-head sticky top-0 z-10 border-b"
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
                onStartResize={startClientResize}
                onReset={resetClientCol}
                className="px-3 py-2.5 font-medium"
              >
                Last Invoice
              </ResizableTh>
              <ResizableTh
                index={6}
                resizable={false}
                onStartResize={startClientResize}
                onReset={resetClientCol}
                className="px-3 py-2.5 text-right font-medium"
              >
                Action
              </ResizableTh>
            </tr>
          </thead>
          <tbody className="p-table-body">
            {clients.map((client) => {
              const meta = resolveClientMeta(
                client.clientName,
                prospects,
                clientOverrides
              );
              const isContract = meta.clientType === "contract";
              const fallbackDivision: MissionDivision =
                meta.division ?? client.products[0] ?? "ICT";

              return (
                <tr key={client.clientName}>
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-1.5">
                      <span className="p-t12 p-ink truncate font-medium">
                        {client.clientName}
                      </span>
                      {isContract && (
                        <span className="p-badge-contract shrink-0">Contract</span>
                      )}
                    </div>
                    {meta.address ? (
                      <p className="p-t10 p-muted truncate" title={meta.address}>
                        {meta.address}
                      </p>
                    ) : (
                      <p className="p-t10 p-muted italic">No address set</p>
                    )}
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
                  <td className="px-3 py-2.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {onSaveClientOverride && (
                        <button
                          type="button"
                          onClick={() =>
                            setEditingActiveClient({
                              clientName: client.clientName,
                              address: meta.address,
                              clientType: meta.clientType,
                              division: fallbackDivision,
                            })
                          }
                          className="p-btn-sm inline-flex cursor-pointer items-center gap-1"
                        >
                          <PencilSimple size={11} aria-hidden="true" />
                          <span>Edit</span>
                        </button>
                      )}
                      {isContract && onCreateInvoiceForClient && (
                        <button
                          type="button"
                          onClick={() =>
                            onCreateInvoiceForClient(
                              client.clientName,
                              fallbackDivision,
                              meta.address
                            )
                          }
                          className="p-btn-save cursor-pointer"
                          style={{ padding: "4px 10px", fontSize: "11px" }}
                        >
                          + Invoice
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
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
          Showing {clients.length} clients · Scroll to inspect all
        </span>
      </div>
    </div>

      {editingActiveClient && onSaveClientOverride && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit client details"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: "rgba(29, 28, 26, 0.45)" }}
          onClick={() => setEditingActiveClient(null)}
        >
          <form
            onSubmit={handleSaveActiveClientEdit}
            onClick={(e) => e.stopPropagation()}
            className="p-card w-full max-w-md space-y-3 p-5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="p-t14 p-ink truncate font-semibold">
                  Edit Client Profile
                </h3>
                <p className="p-t11 p-muted truncate">
                  {editingActiveClient.clientName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingActiveClient(null)}
                aria-label="Close edit client dialog"
                className="p-btn-circle inline-flex shrink-0 cursor-pointer items-center justify-center p-0"
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>

            <div>
              <label htmlFor="ac-address" className="p-t11 p-ink mb-1 block font-semibold">
                Client Address
              </label>
              <textarea
                id="ac-address"
                rows={2}
                value={editingActiveClient.address}
                onChange={(e) =>
                  setEditingActiveClient((prev) =>
                    prev ? { ...prev, address: e.target.value } : null
                  )
                }
                placeholder="Street address, city, province"
                className="p-textarea-soft"
              />
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label htmlFor="ac-type" className="p-t11 p-ink mb-1 block font-semibold">
                  Client Type
                </label>
                <select
                  id="ac-type"
                  value={editingActiveClient.clientType}
                  onChange={(e) =>
                    setEditingActiveClient((prev) =>
                      prev
                        ? { ...prev, clientType: e.target.value as ClientType }
                        : null
                    )
                  }
                  className="p-cell-pill"
                >
                  <option value="regular">Regular (via Quotation)</option>
                  <option value="contract">Contract (Direct Invoice)</option>
                </select>
              </div>
              <div>
                <label htmlFor="ac-div" className="p-t11 p-ink mb-1 block font-semibold">
                  Default Division
                </label>
                <select
                  id="ac-div"
                  value={editingActiveClient.division}
                  onChange={(e) =>
                    setEditingActiveClient((prev) =>
                      prev
                        ? {
                            ...prev,
                            division: e.target.value as MissionDivision,
                          }
                        : null
                    )
                  }
                  className="p-cell-pill"
                >
                  <option value="ICT">ICT</option>
                  <option value="MS">MS</option>
                  <option value="FOA">FOA</option>
                  <option value="Lainnya">Lainnya</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingActiveClient(null)}
                className="p-btn-discard cursor-pointer"
              >
                Cancel
              </button>
              <button type="submit" className="p-btn-save cursor-pointer">
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function EmptyModuleView({
  moduleName,
  iconName,
}: {
  moduleName: string;
  iconName: "hr" | "finance";
}) {
  const Icon = iconName === "hr" ? UsersThree : Bank;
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
        This module is currently empty. Content and workflows for {moduleName}{" "}
        will be connected in a future update.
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
