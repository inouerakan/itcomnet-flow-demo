"use client";

import { useMemo, useState } from "react";
import {
  MagnifyingGlass,
  Package,
  Plus,
} from "@phosphor-icons/react";
import { formatIdr } from "@/lib/portal/data";
import {
  PO_CATEGORY_OPTIONS,
  type InventoryLot,
  type PoCategory,
} from "@/lib/portal/purchasing-inventory";
import { PORTAL_STAGGER_CONTAINER, PORTAL_STAGGER_ITEM, m } from "./PortalMotion";
import { ResizableTh, TableColGroup, useResizableColumns } from "./ResizableTable";

interface InventoryViewProps {
  lots: InventoryLot[];
  onOpenPurchasing: () => void;
  onUseLotInInvoice?: (lot: InventoryLot) => void;
}

export function InventoryView({
  lots,
  onOpenPurchasing,
  onUseLotInInvoice,
}: InventoryViewProps) {
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"ALL" | PoCategory>(
    "ALL"
  );
  const [availabilityFilter, setAvailabilityFilter] = useState<
    "all" | "in-stock" | "depleted"
  >("all");

  const {
    colWidths: invCols,
    customTotalWidth: invTableWidth,
    startResize: startInvResize,
    resetColumn: resetInvCol,
  } = useResizableColumns([220, 175, 130, 76, 128, 118, 128, 112]);

  const variantCountsByName = useMemo(() => {
    const counts = new Map<string, number>();
    for (const lot of lots) {
      const key = lot.itemName.replace(/\s+/g, " ").trim().toUpperCase();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  }, [lots]);

  const summary = useMemo(() => {
    let poLotsCount = 0;
    let manualEntriesCount = 0;
    let totalRemainingUnits = 0;
    let totalStockValue = 0;

    for (const lot of lots) {
      if (lot.source === "po") {
        poLotsCount += 1;
        totalRemainingUnits += lot.remainingQty;
        totalStockValue += lot.remainingQty * lot.buyUnitPrice;
      } else {
        manualEntriesCount += 1;
      }
    }

    return {
      poLotsCount,
      manualEntriesCount,
      totalRemainingUnits,
      totalStockValue,
    };
  }, [lots]);

  const filteredLots = useMemo(() => {
    const q = query.trim().toLowerCase();
    return lots.filter((lot) => {
      if (categoryFilter !== "ALL" && lot.category !== categoryFilter) {
        return false;
      }
      if (availabilityFilter === "in-stock" && lot.remainingQty <= 0) {
        return false;
      }
      if (availabilityFilter === "depleted" && lot.remainingQty > 0) {
        return false;
      }
      if (!q) return true;
      return (
        lot.itemName.toLowerCase().includes(q) ||
        lot.sku.toLowerCase().includes(q) ||
        lot.supplier.toLowerCase().includes(q) ||
        lot.poNo.toLowerCase().includes(q)
      );
    });
  }, [lots, query, categoryFilter, availabilityFilter]);

  return (
    <div className="min-w-0 space-y-4">
      {/* Top 3 KPI Summary Cards */}
      <m.div
        variants={PORTAL_STAGGER_CONTAINER}
        initial="hidden"
        animate="visible"
        className="grid grid-cols-1 gap-4 md:grid-cols-3"
      >
        <m.article variants={PORTAL_STAGGER_ITEM} className="p-card p-4">
          <p className="p-t12 p-muted">Tracked Stock Lots</p>
          <p className="p-t22 p-ink mt-1 font-bold tabular-nums">
            {lots.length} Entries
          </p>
          <p className="p-t11 p-muted mt-1 tabular-nums">
            {summary.poLotsCount} from PO · {summary.manualEntriesCount} manual invoice history
          </p>
        </m.article>

        <m.article variants={PORTAL_STAGGER_ITEM} className="p-card p-4">
          <p className="p-t12 p-muted">Available Stock Units</p>
          <p className="p-t22 p-ink mt-1 font-bold tabular-nums">
            {summary.totalRemainingUnits.toLocaleString("id-ID")} Units
          </p>
          <p className="p-t11 p-muted mt-1">
            Automatically deducted when selected in Create Invoice
          </p>
        </m.article>

        <m.article variants={PORTAL_STAGGER_ITEM} className="p-card p-4">
          <p className="p-t12 p-muted">Remaining Inventory Cost Value</p>
          <p className="p-t22 p-ink mt-1 font-bold tabular-nums">
            {formatIdr(summary.totalStockValue)}
          </p>
          <p className="p-t11 p-muted mt-1">
            Calculated per batch buy price &times; remaining stock
          </p>
        </m.article>
      </m.div>

      {/* Filters Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-[240px] flex-1 sm:max-w-sm">
          <MagnifyingGlass
            size={15}
            className="p-muted pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search item, SKU, supplier, or PO..."
            aria-label="Search inventory stock"
            className="p-t13 p-ink w-full border py-2 pr-3 pl-9 focus:outline-none"
            style={{
              borderRadius: "9999px",
              borderColor: "var(--p-border)",
              backgroundColor: "var(--p-surface)",
            }}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div
            className="p-filter-group"
            role="group"
            aria-label="Filter inventory category"
          >
            {(["ALL", ...PO_CATEGORY_OPTIONS] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                data-active={categoryFilter === cat}
                onClick={() => setCategoryFilter(cat)}
                className="p-filter-pill cursor-pointer"
              >
                {cat}
              </button>
            ))}
          </div>

          <div
            className="p-filter-group"
            role="group"
            aria-label="Filter stock availability"
          >
            {(
              [
                { id: "all", label: "All" },
                { id: "in-stock", label: "In Stock" },
                { id: "depleted", label: "Depleted / History" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                data-active={availabilityFilter === opt.id}
                onClick={() => setAvailabilityFilter(opt.id)}
                className="p-filter-pill cursor-pointer"
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onOpenPurchasing}
            className="p-btn-export cursor-pointer"
          >
            <Plus size={14} weight="bold" aria-hidden="true" />
            <span>Add Stock via PO</span>
          </button>
        </div>
      </div>

      {/* Inventory Stock Lots Table */}
      <div className="p-card flex flex-col justify-between overflow-hidden">
        <div className="h-[420px] overflow-auto">
          <table
            className="w-full table-fixed border-collapse text-left max-sm:min-w-[740px]"
            style={
              invTableWidth
                ? {
                    width: `${invTableWidth}px`,
                    minWidth: `${invTableWidth}px`,
                  }
                : undefined
            }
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
                  Item &amp; Variant
                </ResizableTh>
                <ResizableTh
                  index={1}
                  onStartResize={startInvResize}
                  onReset={resetInvCol}
                  className="px-3 py-2.5 font-medium"
                >
                  Supplier / Source
                </ResizableTh>
                <ResizableTh
                  index={2}
                  onStartResize={startInvResize}
                  onReset={resetInvCol}
                  className="px-3 py-2.5 font-medium"
                >
                  PO / Ref
                </ResizableTh>
                <ResizableTh
                  index={3}
                  onStartResize={startInvResize}
                  onReset={resetInvCol}
                  className="px-3 py-2.5 font-medium"
                >
                  Cat.
                </ResizableTh>
                <ResizableTh
                  index={4}
                  onStartResize={startInvResize}
                  onReset={resetInvCol}
                  className="px-3 py-2.5 text-right font-medium"
                >
                  Buy / Ref Price
                </ResizableTh>
                <ResizableTh
                  index={5}
                  onStartResize={startInvResize}
                  onReset={resetInvCol}
                  className="px-3 py-2.5 text-right font-medium"
                >
                  Stock Qty
                </ResizableTh>
                <ResizableTh
                  index={6}
                  onStartResize={startInvResize}
                  onReset={resetInvCol}
                  className="px-3 py-2.5 text-right font-medium"
                >
                  Remaining Value
                </ResizableTh>
                <ResizableTh
                  index={7}
                  resizable={false}
                  onStartResize={startInvResize}
                  onReset={resetInvCol}
                  className="px-3 py-2.5 text-right font-medium"
                >
                  Action
                </ResizableTh>
              </tr>
            </thead>
            <tbody className="p-table-body">
              {filteredLots.map((lot) => {
                const normName = lot.itemName
                  .replace(/\s+/g, " ")
                  .trim()
                  .toUpperCase();
                const variantCount = variantCountsByName.get(normName) ?? 1;
                const isDepleted = lot.remainingQty <= 0;
                const isManualHistory = lot.source === "invoice-manual";

                return (
                  <tr
                    key={lot.id}
                    className={
                      isManualHistory
                        ? "p-row-draft"
                        : isDepleted
                          ? "p-row-terbit"
                          : undefined
                    }
                  >
                    <td className="px-3 py-2.5">
                      <p className="p-t12 p-ink truncate font-medium">
                        {lot.itemName}
                      </p>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                        {lot.sku && (
                          <span className="p-t10 p-muted">{lot.sku}</span>
                        )}
                        {variantCount > 1 && (
                          <span className="p-pill-tag">
                            {variantCount} supplier/price lots
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <p className="p-t12 p-ink truncate font-medium">
                        {lot.supplier}
                      </p>
                      <p className="p-t10 p-muted truncate">
                        {isManualHistory
                          ? "Recorded via Create Invoice"
                          : lot.paymentStatus === "paid"
                            ? "PO Paid (Cash Out)"
                            : "PO Unpaid"}
                      </p>
                    </td>
                    <td className="px-3 py-2.5">
                      <p className="p-t12 p-ink truncate font-medium tabular-nums">
                        {lot.poNo}
                      </p>
                      <p className="p-t10 p-muted truncate tabular-nums">
                        {lot.purchaseDate}
                      </p>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="p-chip">{lot.category}</span>
                    </td>
                    <td className="p-t12 p-ink truncate px-3 py-2.5 text-right font-semibold tabular-nums">
                      {formatIdr(lot.buyUnitPrice)}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <p className="p-t12 p-ink font-semibold tabular-nums">
                        {lot.remainingQty} {lot.uom}
                      </p>
                      <p className="p-t10 p-muted tabular-nums">
                        {isManualHistory
                          ? `Sold ${lot.soldQty} ${lot.uom}`
                          : `Init ${lot.initialQty} · Out ${lot.soldQty}`}
                      </p>
                    </td>
                    <td className="p-t12 p-ink truncate px-3 py-2.5 text-right font-semibold tabular-nums">
                      {formatIdr(lot.remainingQty * lot.buyUnitPrice)}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {onUseLotInInvoice && lot.remainingQty > 0 ? (
                        <button
                          type="button"
                          onClick={() => onUseLotInInvoice(lot)}
                          className="p-btn-sm cursor-pointer"
                        >
                          Invoice
                        </button>
                      ) : (
                        <span
                          className={
                            isManualHistory ? "p-badge-muted" : "p-badge-warn"
                          }
                        >
                          {isManualHistory ? "History" : "Empty"}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}

              {filteredLots.length === 0 && (
                <tr>
                  <td
                    colSpan={8}
                    className="p-t13 p-muted px-4 py-12 text-center"
                  >
                    <div className="flex flex-col items-center gap-2">
                      <Package size={24} className="p-muted" aria-hidden="true" />
                      <p>
                        No inventory stock lots recorded yet. Record purchases
                        in <strong>Purchasing</strong> or save a manual
                        invoice line.
                      </p>
                    </div>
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
            Showing {filteredLots.length} stock batches · Scroll to inspect all
          </span>
        </div>
      </div>
    </div>
  );
}
