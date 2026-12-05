"use client";

import { useMemo, useState } from "react";
import {
  ArrowCounterClockwise,
  Check,
  CheckCircle,
  MagnifyingGlass,
  Package,
  Plus,
  SlidersHorizontal,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import { UOM_OPTIONS, formatIdr } from "@/lib/portal/data";
import {
  PO_CATEGORY_OPTIONS,
  stockAdjustmentDraftSchema,
  type InventoryLot,
  type PoCategory,
  type StockAdjustmentDraft,
} from "@/lib/portal/purchasing-inventory";
import { PORTAL_STAGGER_CONTAINER, PORTAL_STAGGER_ITEM, m } from "./PortalMotion";
import { ResizableTh, TableColGroup, useResizableColumns } from "./ResizableTable";

interface InventoryViewProps {
  lots: InventoryLot[];
  onOpenPurchasing: () => void;
  onUseLotInInvoice?: (lot: InventoryLot) => void;
  onRecordStockAdjustment?: (draft: StockAdjustmentDraft) => InventoryLot | null;
  onReleaseReservedLot?: (lot: InventoryLot) => {
    releasedLot: InventoryLot | null;
    syncedMissionNo?: string;
  };
}

export function InventoryView({
  lots,
  onOpenPurchasing,
  onUseLotInInvoice,
  onRecordStockAdjustment,
  onReleaseReservedLot,
}: InventoryViewProps) {
  const [query, setQuery] = useState("");
  const [availabilityFilter, setAvailabilityFilter] = useState<
    "all" | "available" | "reserved" | "depleted"
  >("all");
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [confirmReleaseLotId, setConfirmReleaseLotId] = useState<string | null>(
    null
  );

  // Stock Adjustment Modal State
  const [showAdjustmentModal, setShowAdjustmentModal] = useState(false);
  const [adjMode, setAdjMode] = useState<"in" | "out">("in");
  const [adjLotId, setAdjLotId] = useState("");
  const [adjItemName, setAdjItemName] = useState("");
  const [adjSku, setAdjSku] = useState("");
  const [adjCategory, setAdjCategory] = useState<PoCategory>("ICT");
  const [adjUom, setAdjUom] = useState<string>(UOM_OPTIONS[0]);
  const [adjQty, setAdjQty] = useState<number>(1);
  const [adjBuyPrice, setAdjBuyPrice] = useState<number>(0);
  const [adjReason, setAdjReason] = useState("");
  const [adjError, setAdjError] = useState<string | null>(null);

  const {
    colWidths: invCols,
    customTotalWidth: invTableWidth,
    startResize: startInvResize,
    resetColumn: resetInvCol,
  } = useResizableColumns([220, 175, 130, 76, 128, 118, 128, 144]);

  const variantCountsByName = useMemo(() => {
    const counts = new Map<string, number>();
    for (const lot of lots) {
      const key = lot.itemName.replace(/\s+/g, " ").trim().toUpperCase();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  }, [lots]);

  const catalogSuggestions = useMemo(() => {
    const map = new Map<
      string,
      { itemName: string; sku: string; category: PoCategory; uom: string; buyUnitPrice: number }
    >();
    for (const lot of lots) {
      if (lot.source !== "po") continue;
      const key = lot.itemName.replace(/\s+/g, " ").trim().toUpperCase();
      if (!map.has(key)) {
        map.set(key, {
          itemName: lot.itemName,
          sku: lot.sku,
          category: lot.category,
          uom: lot.uom,
          buyUnitPrice: lot.buyUnitPrice,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      a.itemName.localeCompare(b.itemName)
    );
  }, [lots]);

  const availableLots = useMemo(
    () =>
      lots.filter(
        (l) =>
          l.source === "po" &&
          l.allocationStatus === "available" &&
          l.remainingQty > 0
      ),
    [lots]
  );

  const selectedOutLot = useMemo(() => {
    if (availableLots.length === 0) return null;
    return availableLots.find((l) => l.id === adjLotId) ?? availableLots[0]!;
  }, [availableLots, adjLotId]);

  const summary = useMemo(() => {
    let poLotsCount = 0;
    let manualEntriesCount = 0;
    let totalAvailableUnits = 0;
    let totalReservedUnits = 0;
    let totalStockValue = 0;

    for (const lot of lots) {
      if (lot.source === "po") {
        poLotsCount += 1;
        if (lot.allocationStatus === "reserved") {
          totalReservedUnits += lot.remainingQty;
        } else {
          totalAvailableUnits += lot.remainingQty;
        }
        totalStockValue += lot.remainingQty * lot.buyUnitPrice;
      } else {
        manualEntriesCount += 1;
      }
    }

    return {
      poLotsCount,
      manualEntriesCount,
      totalAvailableUnits,
      totalReservedUnits,
      totalStockValue,
    };
  }, [lots]);

  const filteredLots = useMemo(() => {
    const q = query.trim().toLowerCase();
    return lots.filter((lot) => {
      if (
        availabilityFilter === "available" &&
        (lot.allocationStatus === "reserved" || lot.remainingQty <= 0)
      ) {
        return false;
      }
      if (
        availabilityFilter === "reserved" &&
        (lot.allocationStatus !== "reserved" || lot.remainingQty <= 0)
      ) {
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
        lot.poNo.toLowerCase().includes(q) ||
        (lot.reservedForClientPoNo ?? "").toLowerCase().includes(q) ||
        (lot.reservedClientName ?? "").toLowerCase().includes(q)
      );
    });
  }, [lots, query, availabilityFilter]);

  function openAdjustmentModal(defaultMode: "in" | "out" = "in") {
    setAdjMode(defaultMode);
    setAdjLotId(availableLots[0]?.id ?? "");
    setAdjItemName("");
    setAdjSku("");
    setAdjCategory("ICT");
    setAdjUom(UOM_OPTIONS[0]);
    setAdjQty(1);
    setAdjBuyPrice(0);
    setAdjReason("");
    setAdjError(null);
    setShowAdjustmentModal(true);
  }

  function handleSaveAdjustment(e: React.FormEvent) {
    e.preventDefault();
    if (!onRecordStockAdjustment) return;

    if (adjMode === "out") {
      if (!selectedOutLot) {
        setAdjError("No available warehouse stock lot selected to deduct.");
        return;
      }
      if (adjQty > selectedOutLot.remainingQty) {
        setAdjError(
          `Cannot deduct ${adjQty} ${selectedOutLot.uom}; only ${selectedOutLot.remainingQty} available in this batch.`
        );
        return;
      }
      const parsed = stockAdjustmentDraftSchema.safeParse({
        mode: "out",
        lotId: selectedOutLot.id,
        itemName: selectedOutLot.itemName,
        sku: selectedOutLot.sku,
        category: selectedOutLot.category,
        uom: selectedOutLot.uom,
        quantity: adjQty,
        buyUnitPrice: selectedOutLot.buyUnitPrice,
        reason: adjReason,
      });
      if (!parsed.success) {
        setAdjError(
          parsed.error.issues[0]?.message ?? "Invalid stock deduction input."
        );
        return;
      }
      const updated = onRecordStockAdjustment(parsed.data);
      if (updated) {
        setStatusBanner(
          `Stock Out recorded: deducted ${adjQty} ${selectedOutLot.uom} of ${selectedOutLot.itemName} (${selectedOutLot.poNo}).`
        );
      }
      setShowAdjustmentModal(false);
      return;
    }

    const parsed = stockAdjustmentDraftSchema.safeParse({
      mode: "in",
      lotId: "",
      itemName: adjItemName,
      sku: adjSku,
      category: adjCategory,
      uom: adjUom,
      quantity: adjQty,
      buyUnitPrice: adjBuyPrice,
      reason: adjReason,
    });
    if (!parsed.success) {
      setAdjError(
        parsed.error.issues[0]?.message ?? "Please complete item details."
      );
      return;
    }

    const created = onRecordStockAdjustment(parsed.data);
    if (created) {
      setStatusBanner(
        `Stock In recorded: added ${created.initialQty} ${created.uom} of ${created.itemName} (${created.poNo}).`
      );
    }
    setShowAdjustmentModal(false);
  }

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
            {summary.poLotsCount} from PO / Adj · {summary.manualEntriesCount} manual invoice history
          </p>
        </m.article>

        <m.article variants={PORTAL_STAGGER_ITEM} className="p-card p-4">
          <p className="p-t12 p-muted">Available vs Reserved Stock</p>
          <p className="p-t22 p-ink mt-1 font-bold tabular-nums">
            {summary.totalAvailableUnits.toLocaleString("id-ID")} Free ·{" "}
            <span style={{ color: "var(--p-accent)" }}>
              {summary.totalReservedUnits.toLocaleString("id-ID")} Reserved
            </span>
          </p>
          <p className="p-t11 p-muted mt-1">
            Reserved stock is locked to its tagged Client PO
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

      {statusBanner && (
        <div
          role="status"
          className="p-t12 flex items-center justify-between gap-3 px-4 py-3"
          style={{
            borderRadius: "12px",
            backgroundColor: "var(--p-status-ok-bg)",
            border: "1px solid var(--p-status-ok-border)",
            color: "var(--p-status-ok-text)",
          }}
        >
          <span className="inline-flex items-center gap-2 font-medium">
            <CheckCircle size={16} weight="fill" aria-hidden="true" />
            <span>{statusBanner}</span>
          </span>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            aria-label="Dismiss notification"
            className="p-muted hover:text-inherit"
          >
            <X size={14} weight="bold" aria-hidden="true" />
          </button>
        </div>
      )}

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
            aria-label="Filter stock availability"
          >
            {(
              [
                { id: "all", label: "All" },
                { id: "available", label: "Available" },
                { id: "reserved", label: "Reserved PO" },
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

          {onRecordStockAdjustment && (
            <button
              type="button"
              onClick={() => openAdjustmentModal("in")}
              className="p-t12 p-ink inline-flex cursor-pointer items-center gap-1.5 border px-3.5 py-2 font-medium transition hover:opacity-85"
              style={{
                borderRadius: "9999px",
                borderColor: "var(--p-border)",
                backgroundColor: "var(--p-surface)",
              }}
            >
              <SlidersHorizontal size={14} weight="bold" aria-hidden="true" />
              <span>Stock Adjustment</span>
            </button>
          )}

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
                const isReserved = lot.allocationStatus === "reserved";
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
                    <td className="min-w-0 px-3 py-2.5">
                      <p className="p-t12 p-ink truncate font-medium">
                        {lot.itemName}
                      </p>
                      <div className="mt-0.5 flex min-w-0 items-center gap-1.5">
                        {lot.sku && (
                          <span className="p-t10 p-muted shrink-0">
                            {lot.sku}
                          </span>
                        )}
                        {variantCount > 1 && (
                          <span className="p-pill-tag shrink-0">
                            {variantCount} lots
                          </span>
                        )}
                        {isReserved && (
                          <span
                            className="p-badge-warn max-w-full tabular-nums"
                            title={`Reserved · ${
                              lot.reservedForClientPoNo || "-"
                            }${
                              lot.reservedClientName
                                ? ` (${lot.reservedClientName})`
                                : ""
                            }`}
                          >
                            <span className="truncate">
                              Reserved · {lot.reservedForClientPoNo || "-"}
                            </span>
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
                          : lot.poNo.startsWith("ADJ/")
                            ? "Warehouse Stock Adjustment"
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
                      {isReserved && lot.remainingQty > 0 ? (
                        onReleaseReservedLot ? (
                          confirmReleaseLotId === lot.id ? (
                            <div className="inline-flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  const res = onReleaseReservedLot(lot);
                                  setConfirmReleaseLotId(null);
                                  if (res.releasedLot) {
                                    setStatusBanner(
                                      `Released ${lot.remainingQty} ${lot.uom} of ${lot.itemName} from ${
                                        lot.reservedForClientPoNo || "Client PO"
                                      } back to Available Stock${
                                        res.syncedMissionNo
                                          ? ` (${res.syncedMissionNo} updated)`
                                          : ""
                                      }.`
                                    );
                                  }
                                }}
                                className="p-btn-sm cursor-pointer font-semibold"
                                style={{
                                  borderColor: "var(--p-accent)",
                                  color: "var(--p-accent-hover)",
                                }}
                              >
                                Yes
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmReleaseLotId(null)}
                                className="p-btn-sm cursor-pointer"
                              >
                                No
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmReleaseLotId(lot.id)}
                              title={`Release reserved stock for ${lot.reservedForClientPoNo || "Client PO"}`}
                              className="p-btn-sm inline-flex cursor-pointer items-center gap-1"
                            >
                              <ArrowCounterClockwise
                                size={12}
                                aria-hidden="true"
                              />
                              <span>Release</span>
                            </button>
                          )
                        ) : (
                          <span className="p-badge-warn">Locked to PO</span>
                        )
                      ) : onUseLotInInvoice && lot.remainingQty > 0 ? (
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
                        in <strong>Purchasing</strong> or use{" "}
                        <strong>Stock Adjustment</strong> for opening stock.
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div
          className="p-t11 p-muted flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2.5"
          style={{
            borderColor: "var(--p-border)",
            backgroundColor: "var(--p-surface-subtle)",
          }}
        >
          <span className="tabular-nums">
            Showing {filteredLots.length} stock batches · Scroll to inspect all
          </span>

          <div
            className="flex flex-wrap items-center gap-3.5"
            aria-label="Row status legend"
          >
            <span className="inline-flex items-center gap-1.5">
              <span
                className="p-legend-swatch p-swatch-normal"
                aria-hidden="true"
              />
              <span>Active Stock</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="p-legend-swatch p-swatch-terbit"
                aria-hidden="true"
              />
              <span>Depleted / Empty</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="p-legend-swatch p-swatch-draft"
                aria-hidden="true"
              />
              <span>Manual Invoice History</span>
            </span>
          </div>
        </div>
      </div>

      {/* Stock Adjustment Modal */}
      {showAdjustmentModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Warehouse Stock Adjustment"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: "rgba(17, 24, 39, 0.45)" }}
          onClick={() => setShowAdjustmentModal(false)}
        >
          <form
            onSubmit={handleSaveAdjustment}
            className="p-card w-full max-w-lg space-y-4 p-5 sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="p-t15 p-ink font-semibold">
                  Warehouse Stock Adjustment
                </h2>
                <p className="p-t11 p-muted">
                  Record initial warehouse balance, stock opname surplus, or damaged/missing stock write-offs.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAdjustmentModal(false)}
                aria-label="Close stock adjustment modal"
                className="p-btn-circle"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>

            {/* Adjustment Mode Switch */}
            <div
              className="p-seg-tabs w-full"
              role="tablist"
              aria-label="Adjustment direction"
            >
              <button
                type="button"
                role="tab"
                aria-selected={adjMode === "in"}
                data-active={adjMode === "in"}
                onClick={() => {
                  setAdjMode("in");
                  setAdjError(null);
                }}
                className="p-seg-tab flex-1 cursor-pointer"
              >
                + Stock In (Opname / Initial)
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={adjMode === "out"}
                data-active={adjMode === "out"}
                onClick={() => {
                  setAdjMode("out");
                  setAdjLotId(availableLots[0]?.id ?? "");
                  setAdjQty(1);
                  setAdjError(null);
                }}
                className="p-seg-tab flex-1 cursor-pointer"
              >
                − Stock Out (Deduct / Damaged)
              </button>
            </div>

            {adjError && (
              <div
                role="alert"
                className="p-t12 flex items-center gap-2 px-3.5 py-2.5"
                style={{
                  borderRadius: "10px",
                  backgroundColor: "var(--p-heat-1)",
                  border: "1px solid var(--p-bar-hover-stripe)",
                  color: "var(--p-accent-hover)",
                }}
              >
                <WarningCircle size={15} weight="fill" aria-hidden="true" />
                <span>{adjError}</span>
              </div>
            )}

            {adjMode === "in" ? (
              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="adj-item-name"
                    className="p-t12 p-ink mb-1 block font-semibold"
                  >
                    Item Name{" "}
                    <span style={{ color: "var(--p-accent)" }}>*</span>
                  </label>
                  <input
                    id="adj-item-name"
                    type="text"
                    list="inv-adj-catalog"
                    value={adjItemName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setAdjItemName(val);
                      setAdjError(null);
                      const match = catalogSuggestions.find(
                        (c) =>
                          c.itemName.toUpperCase() === val.trim().toUpperCase()
                      );
                      if (match) {
                        setAdjSku(match.sku);
                        setAdjCategory(match.category);
                        setAdjUom(match.uom);
                        setAdjBuyPrice(match.buyUnitPrice);
                      }
                    }}
                    placeholder="Select existing item or type new..."
                    className="p-field-pill"
                  />
                  <datalist id="inv-adj-catalog">
                    {catalogSuggestions.map((c) => (
                      <option key={c.itemName} value={c.itemName} />
                    ))}
                  </datalist>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor="adj-sku"
                      className="p-t12 p-ink mb-1 block font-semibold"
                    >
                      SKU
                    </label>
                    <input
                      id="adj-sku"
                      type="text"
                      value={adjSku}
                      onChange={(e) => setAdjSku(e.target.value)}
                      placeholder="Optional"
                      className="p-field-pill"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="adj-cat"
                      className="p-t12 p-ink mb-1 block font-semibold"
                    >
                      Category
                    </label>
                    <select
                      id="adj-cat"
                      value={adjCategory}
                      onChange={(e) =>
                        setAdjCategory(e.target.value as PoCategory)
                      }
                      className="p-field-pill"
                    >
                      {PO_CATEGORY_OPTIONS.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="adj-uom"
                      className="p-t12 p-ink mb-1 block font-semibold"
                    >
                      UoM
                    </label>
                    <select
                      id="adj-uom"
                      value={adjUom}
                      onChange={(e) => setAdjUom(e.target.value)}
                      className="p-field-pill"
                    >
                      {UOM_OPTIONS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="adj-qty-in"
                      className="p-t12 p-ink mb-1 block font-semibold"
                    >
                      Quantity Added{" "}
                      <span style={{ color: "var(--p-accent)" }}>*</span>
                    </label>
                    <input
                      id="adj-qty-in"
                      type="number"
                      min={1}
                      value={adjQty}
                      onChange={(e) =>
                        setAdjQty(Math.max(1, Number(e.target.value) || 1))
                      }
                      className="p-field-pill tabular-nums"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="adj-buy-price"
                      className="p-t12 p-ink mb-1 block font-semibold"
                    >
                      Unit Cost Valuation (Rp)
                    </label>
                    <input
                      id="adj-buy-price"
                      type="number"
                      min={0}
                      value={adjBuyPrice}
                      onChange={(e) =>
                        setAdjBuyPrice(Math.max(0, Number(e.target.value) || 0))
                      }
                      className="p-field-pill text-right tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="adj-reason-in"
                    className="p-t12 p-ink mb-1 block font-semibold"
                  >
                    Reason / Opname Note
                  </label>
                  <input
                    id="adj-reason-in"
                    type="text"
                    value={adjReason}
                    onChange={(e) => setAdjReason(e.target.value)}
                    placeholder="e.g. Opening Stock / Stock Opname Surplus"
                    className="p-field-pill"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div>
                  <label
                    htmlFor="adj-lot-select"
                    className="p-t12 p-ink mb-1 block font-semibold"
                  >
                    Select Available Stock Batch{" "}
                    <span style={{ color: "var(--p-accent)" }}>*</span>
                  </label>
                  {availableLots.length === 0 ? (
                    <p
                      className="p-t12 p-muted rounded-xl border p-3"
                      style={{ borderColor: "var(--p-border)" }}
                    >
                      No available (unreserved) stock batches left to deduct.
                    </p>
                  ) : (
                    <select
                      id="adj-lot-select"
                      value={selectedOutLot?.id ?? ""}
                      onChange={(e) => {
                        setAdjLotId(e.target.value);
                        setAdjQty(1);
                        setAdjError(null);
                      }}
                      className="p-field-pill"
                    >
                      {availableLots.map((lot) => (
                        <option key={lot.id} value={lot.id}>
                          {lot.itemName} · {lot.poNo} ({lot.remainingQty}{" "}
                          {lot.uom} avail)
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {selectedOutLot && (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="adj-qty-out"
                        className="p-t12 p-ink mb-1 block font-semibold"
                      >
                        Quantity to Deduct (Max {selectedOutLot.remainingQty})
                      </label>
                      <input
                        id="adj-qty-out"
                        type="number"
                        min={1}
                        max={selectedOutLot.remainingQty}
                        value={adjQty}
                        onChange={(e) =>
                          setAdjQty(Math.max(1, Number(e.target.value) || 1))
                        }
                        className="p-field-pill tabular-nums"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="adj-reason-out"
                        className="p-t12 p-ink mb-1 block font-semibold"
                      >
                        Deduction Reason
                      </label>
                      <input
                        id="adj-reason-out"
                        type="text"
                        value={adjReason}
                        onChange={(e) => setAdjReason(e.target.value)}
                        placeholder="e.g. Damaged unit / Opname loss"
                        className="p-field-pill"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            <div
              className="flex items-center justify-end gap-2 border-t pt-4"
              style={{ borderColor: "var(--p-border)" }}
            >
              <button
                type="button"
                onClick={() => setShowAdjustmentModal(false)}
                className="p-btn-discard cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={adjMode === "out" && availableLots.length === 0}
                className="p-btn-save cursor-pointer disabled:opacity-40"
              >
                <Check size={14} weight="bold" aria-hidden="true" />
                <span>Apply Adjustment</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}