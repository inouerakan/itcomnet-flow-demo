"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  FileText,
  MagnifyingGlass,
  Package,
  Receipt,
  ShoppingCartSimple,
  X,
} from "@phosphor-icons/react";
import type { SimulationOrderMetaMap } from "@/lib/portal/b2b-simulation";
import {
  formatIdr,
  getInvoiceStatusMeta,
  type InvoiceRecord,
} from "@/lib/portal/data";
import {
  getMissionStatusMeta,
  type MissionOrderRecord,
} from "@/lib/portal/mission-orders";
import type {
  InventoryLot,
  PurchaseOrderRecord,
} from "@/lib/portal/purchasing-inventory";

/** Structural extension prepared for Prompt 5 optional lot fields */
type SearchableInventoryLot = InventoryLot & {
  warehouseLocation?: string;
  serialNumbers?: string[];
};

export type GlobalSearchResult =
  | { kind: "order"; mission: MissionOrderRecord; query: string }
  | { kind: "po"; order: PurchaseOrderRecord; query: string }
  | { kind: "invoice"; invoice: InvoiceRecord }
  | { kind: "inventory"; lot: InventoryLot; query: string };

interface GlobalSearchBarProps {
  missions: readonly MissionOrderRecord[];
  orderMetaMap: SimulationOrderMetaMap;
  purchaseOrders: readonly PurchaseOrderRecord[];
  invoices: readonly InvoiceRecord[];
  inventoryLots: readonly InventoryLot[];
  onSelectResult: (result: GlobalSearchResult) => void;
}

const WAREHOUSE_LABELS: Record<string, string> = {
  main: "Main Warehouse",
  retail: "Retail Warehouse",
  project: "Project Warehouse",
  mobile_tech: "Mobile Technician",
};

const MAX_PER_GROUP = 5;

function includesNorm(haystack: string | undefined, needle: string): boolean {
  return Boolean(haystack && haystack.toLowerCase().includes(needle));
}

function mapOrderBadge(mission: MissionOrderRecord, sphStatus?: string): {
  label: string;
  className: string;
} {
  if (mission.status === "draft") {
    if (sphStatus === "sent") {
      return { label: "Sent", className: "p-badge-info" };
    }
    return { label: "Draft", className: "p-badge-muted" };
  }
  if (mission.status === "waiting_procurement") {
    return { label: "Waiting PO", className: "p-badge-warn" };
  }
  if (mission.status === "ready_to_install") {
    return { label: "Ready", className: "p-badge-teal" };
  }
  if (mission.status === "on_progress") {
    return { label: "On Progress", className: "p-badge-info" };
  }
  if (mission.status === "completed") {
    return { label: "Completed", className: "p-badge-ok" };
  }
  if (mission.status === "invoiced") {
    return { label: "Invoiced", className: "p-badge-violet" };
  }
  if (mission.status === "cancelled") {
    return { label: "Cancelled", className: "p-badge-danger" };
  }
  return {
    label: getMissionStatusMeta(mission.status).label,
    className: "p-badge-muted",
  };
}

function mapPoBadge(order: PurchaseOrderRecord): {
  label: string;
  className: string;
} {
  if (order.isDraftRequest) {
    return { label: "Draft PR", className: "p-badge-warn" };
  }
  if (order.deliveryStatus === "received") {
    return { label: "Received", className: "p-badge-ok" };
  }
  if (order.deliveryStatus === "partial") {
    return { label: "Partial", className: "p-badge-warn" };
  }
  return { label: "PO Issued", className: "p-badge-info" };
}

function mapInvoiceBadge(invoice: InvoiceRecord): {
  label: string;
  className: string;
} {
  const meta = getInvoiceStatusMeta(invoice);
  if (meta.label === "Lunas") {
    return { label: "Paid", className: "p-badge-ok" };
  }
  if (meta.label === "Terbit") {
    return { label: "Partial", className: "p-badge-warn" };
  }
  if (meta.label === "Draft") {
    return { label: "Draft", className: "p-badge-muted" };
  }
  return { label: "Unpaid", className: "p-badge-info" };
}

function mapInventoryBadge(lot: InventoryLot): {
  label: string;
  className: string;
} {
  if (lot.remainingQty <= 0) {
    return { label: "Depleted", className: "p-badge-danger" };
  }
  if (lot.allocationStatus === "reserved") {
    return { label: "Reserved", className: "p-badge-warn" };
  }
  return { label: "Available", className: "p-badge-ok" };
}

export function GlobalSearchBar({
  missions,
  orderMetaMap,
  purchaseOrders,
  invoices,
  inventoryLots,
  onSelectResult,
}: GlobalSearchBarProps) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
        setOpen(true);
      } else if (e.key === "Escape") {
        if (open) {
          setOpen(false);
          if (!query.trim()) {
            inputRef.current?.blur();
          }
        }
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, query]);

  useEffect(() => {
    function handlePointerDown(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, []);

  const trimmed = query.trim();
  const normalized = trimmed.toLowerCase();
  const shouldShowDropdown = open && normalized.length >= 2;

  const grouped = useMemo(() => {
    if (normalized.length < 2) {
      return {
        orders: [] as Array<{
          mission: MissionOrderRecord;
          metaLabel: string;
          badge: { label: string; className: string };
        }>,
        pos: [] as Array<{
          order: PurchaseOrderRecord;
          badge: { label: string; className: string };
        }>,
        invoices: [] as Array<{
          invoice: InvoiceRecord;
          badge: { label: string; className: string };
        }>,
        lots: [] as Array<{
          lot: SearchableInventoryLot;
          matchedSerial?: string;
          warehouseLabel: string;
          badge: { label: string; className: string };
        }>,
      };
    }

    const matchedOrders = missions
      .filter((mission) => {
        const meta = orderMetaMap[mission.id];
        return (
          includesNorm(mission.missionNo, normalized) ||
          includesNorm(mission.clientPoNo, normalized) ||
          includesNorm(mission.clientName, normalized) ||
          includesNorm(mission.projectName, normalized) ||
          includesNorm(meta?.sphNo, normalized) ||
          includesNorm(meta?.sjNo, normalized) ||
          includesNorm(meta?.bastNo, normalized) ||
          includesNorm(meta?.baspNo, normalized)
        );
      })
      .slice(0, MAX_PER_GROUP)
      .map((mission) => {
        const meta = orderMetaMap[mission.id];
        const refs = [
          mission.missionNo,
          meta?.sphNo,
          mission.clientPoNo,
          meta?.sjNo,
          meta?.bastNo,
          meta?.baspNo,
        ].filter(Boolean);
        return {
          mission,
          metaLabel: refs.slice(0, 3).join(" · "),
          badge: mapOrderBadge(mission, meta?.sphStatus),
        };
      });

    const matchedPos = purchaseOrders
      .filter(
        (order) =>
          includesNorm(order.poNo, normalized) ||
          includesNorm(order.supplier, normalized) ||
          includesNorm(order.clientPoNo, normalized) ||
          order.lines.some((line) => includesNorm(line.itemName, normalized))
      )
      .slice(0, MAX_PER_GROUP)
      .map((order) => ({
        order,
        badge: mapPoBadge(order),
      }));

    const matchedInvoices = invoices
      .filter(
        (inv) =>
          includesNorm(inv.invNo, normalized) ||
          includesNorm(inv.clientName, normalized) ||
          includesNorm(inv.projectName, normalized)
      )
      .slice(0, MAX_PER_GROUP)
      .map((invoice) => ({
        invoice,
        badge: mapInvoiceBadge(invoice),
      }));

    const matchedLots: Array<{
      lot: SearchableInventoryLot;
      matchedSerial?: string;
      warehouseLabel: string;
      badge: { label: string; className: string };
    }> = [];

    for (const rawLot of inventoryLots) {
      if (matchedLots.length >= MAX_PER_GROUP) break;
      const lot = rawLot as SearchableInventoryLot;
      const whKey = lot.warehouseLocation || "main";
      const warehouseLabel = WAREHOUSE_LABELS[whKey] ?? whKey;
      const matchedSerial = lot.serialNumbers?.find((sn) =>
        includesNorm(sn, normalized)
      );
      if (
        includesNorm(lot.itemName, normalized) ||
        includesNorm(lot.sku, normalized) ||
        includesNorm(lot.warehouseLocation, normalized) ||
        includesNorm(warehouseLabel, normalized) ||
        Boolean(matchedSerial)
      ) {
        matchedLots.push({
          lot,
          matchedSerial,
          warehouseLabel,
          badge: mapInventoryBadge(lot),
        });
      }
    }

    return {
      orders: matchedOrders,
      pos: matchedPos,
      invoices: matchedInvoices,
      lots: matchedLots,
    };
  }, [normalized, missions, orderMetaMap, purchaseOrders, invoices, inventoryLots]);

  const totalMatches =
    grouped.orders.length +
    grouped.pos.length +
    grouped.invoices.length +
    grouped.lots.length;

  function choose(result: GlobalSearchResult) {
    setOpen(false);
    setQuery("");
    onSelectResult(result);
  }

  return (
    <div
      ref={containerRef}
      className="relative w-full min-w-0 sm:w-[240px] lg:w-[250px] xl:w-[290px]"
    >
      <div className="relative flex items-center">
        <MagnifyingGlass
          size={15}
          className="p-muted pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder="Search order, PO, invoice, SN/MAC..."
          aria-label="Search Quotation, Client PO, Vendor PO, Invoice, Client, or SN/MAC"
          className="p-input"
          style={{
            backgroundColor: "var(--p-surface)",
            paddingRight: "56px",
          }}
        />
        <div className="absolute right-2.5 flex items-center gap-1">
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="p-muted flex h-5 w-5 cursor-pointer items-center justify-center rounded-full hover:text-[var(--p-text)]"
            >
              <X size={12} weight="bold" aria-hidden="true" />
            </button>
          )}
          <kbd className="p-kbd hidden sm:inline-flex" aria-hidden="true">
            ⌘K
          </kbd>
        </div>
      </div>

      {shouldShowDropdown && (
        <div
          role="region"
          aria-label="Global search results"
          className="p-search-popover absolute top-[calc(100%+8px)] right-0 left-0 z-50 max-h-[420px] overflow-y-auto p-2"
        >
          {totalMatches === 0 ? (
            <div className="px-4 py-6 text-center">
              <p className="p-t12 p-ink font-medium">
                No matching records found
              </p>
              <p className="p-t11 p-muted mt-0.5">
                Try searching by Quotation, PO, Invoice, Client, SKU, or SN/MAC.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {grouped.orders.length > 0 && (
                <section aria-label="Sales Orders and Quotations">
                  <p className="p-t10 p-muted flex items-center gap-1.5 px-2.5 py-1 font-semibold uppercase tracking-wide">
                    <FileText size={12} aria-hidden="true" />
                    <span>Orders &amp; Quotations</span>
                  </p>
                  <ul className="space-y-0.5">
                    {grouped.orders.map(({ mission, metaLabel, badge }) => (
                      <li key={mission.id}>
                        <button
                          type="button"
                          onClick={() =>
                            choose({
                              kind: "order",
                              mission,
                              query: mission.missionNo,
                            })
                          }
                          className="flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-[var(--p-surface-tint)]"
                        >
                          <div className="min-w-0">
                            <p className="p-t12 p-ink truncate font-medium">
                              {mission.clientName}
                              {mission.projectName
                                ? ` — ${mission.projectName}`
                                : ""}
                            </p>
                            <p className="p-t10 p-muted truncate tabular-nums">
                              {metaLabel}
                            </p>
                          </div>
                          <span className={`${badge.className} shrink-0`}>
                            <span className="p-status-dot" aria-hidden="true" />
                            <span>{badge.label}</span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {grouped.pos.length > 0 && (
                <section
                  aria-label="Supplier Purchase Orders"
                  className={
                    grouped.orders.length > 0 ? "border-t pt-2" : undefined
                  }
                  style={{ borderColor: "var(--p-border)" }}
                >
                  <p className="p-t10 p-muted flex items-center gap-1.5 px-2.5 py-1 font-semibold uppercase tracking-wide">
                    <ShoppingCartSimple size={12} aria-hidden="true" />
                    <span>Supplier POs</span>
                  </p>
                  <ul className="space-y-0.5">
                    {grouped.pos.map(({ order, badge }) => (
                      <li key={order.id}>
                        <button
                          type="button"
                          onClick={() =>
                            choose({
                              kind: "po",
                              order,
                              query: order.poNo,
                            })
                          }
                          className="flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-[var(--p-surface-tint)]"
                        >
                          <div className="min-w-0">
                            <p className="p-t12 p-ink truncate font-medium tabular-nums">
                              {order.poNo} · {order.supplier}
                            </p>
                            <p className="p-t10 p-muted truncate tabular-nums">
                              {order.clientPoNo
                                ? `Client PO ${order.clientPoNo} · `
                                : ""}
                              {formatIdr(order.grandTotal)}
                            </p>
                          </div>
                          <span className={`${badge.className} shrink-0`}>
                            <span className="p-status-dot" aria-hidden="true" />
                            <span>{badge.label}</span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {grouped.invoices.length > 0 && (
                <section
                  aria-label="Invoices"
                  className={
                    grouped.orders.length > 0 || grouped.pos.length > 0
                      ? "border-t pt-2"
                      : undefined
                  }
                  style={{ borderColor: "var(--p-border)" }}
                >
                  <p className="p-t10 p-muted flex items-center gap-1.5 px-2.5 py-1 font-semibold uppercase tracking-wide">
                    <Receipt size={12} aria-hidden="true" />
                    <span>Invoices</span>
                  </p>
                  <ul className="space-y-0.5">
                    {grouped.invoices.map(({ invoice, badge }) => (
                      <li key={invoice.invNo}>
                        <button
                          type="button"
                          onClick={() => choose({ kind: "invoice", invoice })}
                          className="flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-[var(--p-surface-tint)]"
                        >
                          <div className="min-w-0">
                            <p className="p-t12 p-ink truncate font-medium tabular-nums">
                              {invoice.invNo} · {invoice.clientName}
                            </p>
                            <p className="p-t10 p-muted truncate tabular-nums">
                              {invoice.projectName || "General"} ·{" "}
                              {formatIdr(
                                invoice.totalPiutang > 0
                                  ? invoice.totalPiutang
                                  : invoice.nettSales
                              )}
                            </p>
                          </div>
                          <span className={`${badge.className} shrink-0`}>
                            <span className="p-status-dot" aria-hidden="true" />
                            <span>{badge.label}</span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {grouped.lots.length > 0 && (
                <section
                  aria-label="Inventory and Serial Numbers"
                  className={
                    grouped.orders.length > 0 ||
                    grouped.pos.length > 0 ||
                    grouped.invoices.length > 0
                      ? "border-t pt-2"
                      : undefined
                  }
                  style={{ borderColor: "var(--p-border)" }}
                >
                  <p className="p-t10 p-muted flex items-center gap-1.5 px-2.5 py-1 font-semibold uppercase tracking-wide">
                    <Package size={12} aria-hidden="true" />
                    <span>Inventory &amp; SN/MAC</span>
                  </p>
                  <ul className="space-y-0.5">
                    {grouped.lots.map(
                      ({ lot, matchedSerial, warehouseLabel, badge }) => (
                        <li key={lot.id}>
                          <button
                            type="button"
                            onClick={() =>
                              choose({
                                kind: "inventory",
                                lot,
                                query: matchedSerial || lot.sku || lot.itemName,
                              })
                            }
                            className="flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-[var(--p-surface-tint)]"
                          >
                            <div className="min-w-0">
                              <p className="p-t12 p-ink truncate font-medium">
                                {lot.itemName}
                              </p>
                              <p className="p-t10 p-muted truncate tabular-nums">
                                {[
                                  lot.sku,
                                  warehouseLabel,
                                  `${lot.remainingQty} ${lot.uom}`,
                                  matchedSerial
                                    ? `SN: ${matchedSerial}`
                                    : undefined,
                                ]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </p>
                            </div>
                            <span className={`${badge.className} shrink-0`}>
                              <span
                                className="p-status-dot"
                                aria-hidden="true"
                              />
                              <span>{badge.label}</span>
                            </span>
                          </button>
                        </li>
                      )
                    )}
                  </ul>
                </section>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
