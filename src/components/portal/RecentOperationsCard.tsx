"use client";

import { useMemo, useState } from "react";
import { ArrowRight, ClockCounterClockwise } from "@phosphor-icons/react";
import type { SimulationOrderMetaMap } from "@/lib/portal/b2b-simulation";
import {
  formatIdr,
  getInvoiceStatusMeta,
  type InvoiceRecord,
} from "@/lib/portal/data";
import type { ManualCashflowEntry } from "@/lib/portal/manual-cashflow";
import type { MissionOrderRecord } from "@/lib/portal/mission-orders";
import type { PurchaseOrderRecord } from "@/lib/portal/purchasing-inventory";

export type RecentOpModule = "Sales" | "Procurement" | "Finance";

export type RecentOpTarget =
  | { kind: "order"; mission: MissionOrderRecord }
  | { kind: "po"; order: PurchaseOrderRecord }
  | { kind: "invoice"; invoice: InvoiceRecord }
  | { kind: "manual"; entry: ManualCashflowEntry };

interface RecentOpRow {
  id: string;
  referenceId: string;
  module: RecentOpModule;
  moduleBadgeClass: string;
  description: string;
  date: string;
  amount: number;
  statusLabel: string;
  statusBadgeClass: string;
  target: RecentOpTarget;
}

interface RecentOperationsCardProps {
  missions: readonly MissionOrderRecord[];
  orderMetaMap: SimulationOrderMetaMap;
  purchaseOrders: readonly PurchaseOrderRecord[];
  invoices: readonly InvoiceRecord[];
  manualEntries: readonly ManualCashflowEntry[];
  onOpenTarget: (target: RecentOpTarget) => void;
}

const FILTER_OPTIONS: ReadonlyArray<{
  id: "all" | RecentOpModule;
  label: string;
}> = [
  { id: "all", label: "All" },
  { id: "Sales", label: "Sales" },
  { id: "Procurement", label: "Procurement" },
  { id: "Finance", label: "Finance" },
];

const INITIAL_LIMIT = 10;

export function RecentOperationsCard({
  missions,
  orderMetaMap,
  purchaseOrders,
  invoices,
  manualEntries,
  onOpenTarget,
}: RecentOperationsCardProps) {
  const [moduleFilter, setModuleFilter] = useState<"all" | RecentOpModule>(
    "all"
  );
  const [showAll, setShowAll] = useState(false);

  const allRows = useMemo<RecentOpRow[]>(() => {
    const rows: RecentOpRow[] = [];

    for (const mission of missions) {
      const meta = orderMetaMap[mission.id];
      const totalValue = mission.lines.reduce(
        (sum, line) => sum + Math.max(0, line.qtyRequested) * Math.max(0, line.unitSellPrice),
        0
      );
      let statusLabel = "Draft";
      let statusBadgeClass = "p-badge-muted";
      if (mission.status === "draft") {
        if (meta?.sphStatus === "sent") {
          statusLabel = "Sent";
          statusBadgeClass = "p-badge-info";
        }
      } else if (mission.status === "waiting_procurement") {
        statusLabel = "Waiting PO";
        statusBadgeClass = "p-badge-warn";
      } else if (mission.status === "ready_to_install") {
        statusLabel = "Ready";
        statusBadgeClass = "p-badge-teal";
      } else if (mission.status === "on_progress") {
        statusLabel = "On Progress";
        statusBadgeClass = "p-badge-info";
      } else if (mission.status === "completed") {
        statusLabel = "Completed";
        statusBadgeClass = "p-badge-ok";
      } else if (mission.status === "invoiced") {
        statusLabel = "Invoiced";
        statusBadgeClass = "p-badge-violet";
      } else if (mission.status === "cancelled") {
        statusLabel = "Cancelled";
        statusBadgeClass = "p-badge-danger";
      }

      rows.push({
        id: `op-order-${mission.id}`,
        referenceId: meta?.sphNo || mission.missionNo,
        module: "Sales",
        moduleBadgeClass: "p-tone-info",
        description: mission.projectName
          ? `${mission.clientName} — ${mission.projectName}`
          : mission.clientName,
        date: mission.requestDate || mission.createdAt.slice(0, 10),
        amount: totalValue,
        statusLabel,
        statusBadgeClass,
        target: { kind: "order", mission },
      });
    }

    for (const order of purchaseOrders) {
      const firstItem = order.lines[0]?.itemName;
      let statusLabel = "PO Issued";
      let statusBadgeClass = "p-badge-info";
      if (order.isDraftRequest) {
        statusLabel = "Draft PR";
        statusBadgeClass = "p-badge-warn";
      } else if (order.deliveryStatus === "received") {
        statusLabel = "Received";
        statusBadgeClass = "p-badge-ok";
      } else if (order.deliveryStatus === "partial") {
        statusLabel = "Partial";
        statusBadgeClass = "p-badge-warn";
      }

      rows.push({
        id: `op-po-${order.id}`,
        referenceId: order.poNo,
        module: "Procurement",
        moduleBadgeClass: "p-tone-teal",
        description: firstItem
          ? `${order.supplier} — ${firstItem}`
          : order.supplier,
        date: order.purchaseDate || order.createdAt.slice(0, 10),
        amount: order.grandTotal,
        statusLabel,
        statusBadgeClass,
        target: { kind: "po", order },
      });
    }

    for (const invoice of invoices) {
      const statusMeta = getInvoiceStatusMeta(invoice);
      let statusLabel = "Unpaid";
      let statusBadgeClass = "p-badge-info";
      if (statusMeta.label === "Lunas") {
        statusLabel = "Paid";
        statusBadgeClass = "p-badge-ok";
      } else if (statusMeta.label === "Terbit") {
        statusLabel = "Partial";
        statusBadgeClass = "p-badge-warn";
      } else if (statusMeta.label === "Draft") {
        statusLabel = "Draft";
        statusBadgeClass = "p-badge-muted";
      }

      rows.push({
        id: `op-inv-${invoice.invNo}`,
        referenceId: invoice.invNo,
        module: "Finance",
        moduleBadgeClass: "p-tone-violet",
        description: invoice.projectName
          ? `${invoice.clientName} — ${invoice.projectName}`
          : invoice.clientName,
        date: invoice.invDate,
        amount:
          invoice.totalPiutang > 0 ? invoice.totalPiutang : invoice.nettSales,
        statusLabel,
        statusBadgeClass,
        target: { kind: "invoice", invoice },
      });
    }

    for (const entry of manualEntries) {
      const isIn = entry.type === "in";
      rows.push({
        id: `op-mcf-${entry.id}`,
        referenceId: entry.referenceNo || entry.id.toUpperCase(),
        module: "Finance",
        moduleBadgeClass: "p-tone-violet",
        description: `${entry.category} — ${entry.description}`,
        date: entry.date,
        amount: entry.amount,
        statusLabel: isIn ? "Cash In" : "Cash Out",
        statusBadgeClass: isIn ? "p-badge-ok" : "p-badge-warn",
        target: { kind: "manual", entry },
      });
    }

    return rows.sort((a, b) => b.date.localeCompare(a.date));
  }, [missions, orderMetaMap, purchaseOrders, invoices, manualEntries]);

  const filtered = useMemo(
    () =>
      moduleFilter === "all"
        ? allRows
        : allRows.filter((row) => row.module === moduleFilter),
    [allRows, moduleFilter]
  );

  const visibleRows = showAll ? filtered : filtered.slice(0, INITIAL_LIMIT);
  const hasMore = filtered.length > INITIAL_LIMIT;

  return (
    <section
      aria-label="Recent operations and activity"
      className="p-card overflow-hidden"
      style={{ borderRadius: "16px" }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5 pb-3.5">
        <div className="flex items-center gap-2.5">
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
            style={{
              backgroundColor: "var(--p-accent-soft)",
              color: "var(--p-accent-text)",
            }}
            aria-hidden="true"
          >
            <ClockCounterClockwise size={16} weight="bold" />
          </span>
          <div>
            <h2 className="p-t14 p-ink font-semibold">
              Recent Operations &amp; Activity
            </h2>
            <p className="p-t11 p-muted">
              Latest updates across Sales, Procurement, and Finance
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            className="p-filter-group"
            role="group"
            aria-label="Filter operations by module"
          >
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                data-active={moduleFilter === opt.id}
                onClick={() => {
                  setModuleFilter(opt.id);
                  setShowAll(false);
                }}
                className="p-filter-pill cursor-pointer"
              >
                {opt.label}
              </button>
            ))}
          </div>

          {hasMore && (
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="p-btn-sm cursor-pointer"
            >
              {showAll ? "Show Less" : "Show All"}
            </button>
          )}
        </div>
      </div>

      <div className="overflow-x-auto px-2 pb-2">
        <table className="w-full min-w-[780px] border-collapse text-left">
          <thead>
            <tr
              className="p-table-head border-y"
              style={{ borderColor: "var(--p-border)" }}
            >
              <th className="px-3.5 py-2.5 font-medium">Reference ID</th>
              <th className="px-3.5 py-2.5 font-medium">Module</th>
              <th className="px-3.5 py-2.5 font-medium">Description</th>
              <th className="px-3.5 py-2.5 font-medium">Date</th>
              <th className="px-3.5 py-2.5 text-right font-medium">Amount</th>
              <th className="px-3.5 py-2.5 text-center font-medium">Status</th>
              <th className="px-3.5 py-2.5 text-right font-medium">Action</th>
            </tr>
          </thead>
          <tbody className="p-table-body">
            {visibleRows.map((row) => (
              <tr key={row.id}>
                <td className="p-t12 p-ink whitespace-nowrap px-3.5 py-3 font-medium tabular-nums">
                  {row.referenceId}
                </td>
                <td className="whitespace-nowrap px-3.5 py-3">
                  <span className={`p-status-text ${row.moduleBadgeClass}`}>
                    <span className="p-status-dot" aria-hidden="true" />
                    <span>{row.module}</span>
                  </span>
                </td>
                <td className="p-t12 p-charcoal max-w-[280px] truncate px-3.5 py-3">
                  {row.description}
                </td>
                <td className="p-t11 p-muted whitespace-nowrap px-3.5 py-3 tabular-nums">
                  {row.date}
                </td>
                <td className="p-t12 p-ink whitespace-nowrap px-3.5 py-3 text-right font-semibold tabular-nums">
                  {formatIdr(row.amount)}
                </td>
                <td className="whitespace-nowrap px-3.5 py-3 text-center">
                  <span className={row.statusBadgeClass}>
                    <span className="p-status-dot" aria-hidden="true" />
                    <span>{row.statusLabel}</span>
                  </span>
                </td>
                <td className="whitespace-nowrap px-3.5 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => onOpenTarget(row.target)}
                    className="p-btn-sm inline-flex cursor-pointer items-center gap-1"
                  >
                    <span>Open</span>
                    <ArrowRight size={11} weight="bold" aria-hidden="true" />
                  </button>
                </td>
              </tr>
            ))}
            {visibleRows.length === 0 && (
              <tr>
                <td
                  colSpan={7}
                  className="p-t12 p-muted px-4 py-10 text-center"
                >
                  No operational activity matches this filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div
        className="p-t11 p-muted flex flex-wrap items-center justify-between gap-2 border-t px-5 py-2.5 tabular-nums"
        style={{
          borderColor: "var(--p-border)",
          backgroundColor: "var(--p-surface-subtle)",
        }}
      >
        <span>
          Showing {visibleRows.length} of {filtered.length} activities
        </span>
        {hasMore && (
          <button
            type="button"
            onClick={() => setShowAll((prev) => !prev)}
            className="p-t11 cursor-pointer font-semibold hover:underline"
            style={{ color: "var(--p-accent-text)" }}
          >
            {showAll
              ? `Collapse to latest ${INITIAL_LIMIT}`
              : `View all ${filtered.length} rows`}
          </button>
        )}
      </div>
    </section>
  );
}
