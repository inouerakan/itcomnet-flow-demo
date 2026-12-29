"use client";

import { useMemo, useState } from "react";
import {
  ArrowCounterClockwise,
  ArrowsLeftRight,
  Check,
  CheckCircle,
  MagnifyingGlass,
  Package,
  Plus,
  ShoppingCartSimple,
  SlidersHorizontal,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import { UOM_OPTIONS, formatIdr } from "@/lib/portal/data";
import {
  DEFAULT_LOW_STOCK_THRESHOLD,
  PO_CATEGORY_OPTIONS,
  WAREHOUSE_LOCATIONS,
  WAREHOUSE_LOCATION_LABELS,
  createRestockDraftPurchaseRequest,
  getLowStockItems,
  normalizeStockKey,
  parseSerialNumbersInput,
  resolveWarehouseLocation,
  stockAdjustmentDraftSchema,
  transferInventoryLotLocation,
  type InventoryLot,
  type PoCategory,
  type StockAdjustmentDraft,
  type WarehouseLocation,
} from "@/lib/portal/purchasing-inventory";
import { CurrencyInput } from "./CurrencyInput";
import { InventoryOverviewCharts } from "./ModuleOverviewCharts";
import { SearchableCombobox } from "./SearchableCombobox";
import { ResizableTh, TableColGroup, useResizableColumns } from "./ResizableTable";

interface InventoryViewProps {
  lots: InventoryLot[];
  initialQuery?: string;
  onOpenPurchasing: () => void;
  onUseLotInInvoice?: (lot: InventoryLot) => void;
  onRecordStockAdjustment?: (draft: StockAdjustmentDraft) => InventoryLot | null;
  onUpdateLotSellPrice?: (lotId: string, defaultSellPrice: number) => void;
  onReleaseReservedLot?: (lot: InventoryLot) => {
    releasedLot: InventoryLot | null;
    syncedMissionNo?: string;
  };
}

export function InventoryView({
  lots,
  initialQuery = "",
  onOpenPurchasing,
  onUseLotInInvoice,
  onRecordStockAdjustment,
  onUpdateLotSellPrice,
  onReleaseReservedLot,
}: InventoryViewProps) {
  const [invTab, setInvTab] = useState<"stock" | "overview">("stock");
  const [query, setQuery] = useState(initialQuery);
  const [availabilityFilter, setAvailabilityFilter] = useState<
    "all" | "available" | "low_stock" | "reserved" | "depleted"
  >("all");
  const [warehouseFilter, setWarehouseFilter] = useState<
    "all" | WarehouseLocation
  >("all");
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [confirmReleaseLotId, setConfirmReleaseLotId] = useState<string | null>(
    null
  );
  const [expandedSnLotId, setExpandedSnLotId] = useState<string | null>(null);

  // Transfer Modal State
  const [transferLot, setTransferLot] = useState<InventoryLot | null>(null);
  const [transferTarget, setTransferTarget] =
    useState<WarehouseLocation>("retail");
  const [transferQty, setTransferQty] = useState<number>(1);
  const [transferSelectedSerials, setTransferSelectedSerials] = useState<
    string[]
  >([]);
  const [transferNotes, setTransferNotes] = useState("");
  const [transferError, setTransferError] = useState<string | null>(null);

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
  const [adjDefaultSellPrice, setAdjDefaultSellPrice] = useState<number>(0);
  const [adjWarehouse, setAdjWarehouse] = useState<WarehouseLocation>("main");
  const [adjMinThreshold, setAdjMinThreshold] = useState<number>(
    DEFAULT_LOW_STOCK_THRESHOLD
  );
  const [adjSerialsRaw, setAdjSerialsRaw] = useState("");
  const [adjReason, setAdjReason] = useState("");
  const [adjError, setAdjError] = useState<string | null>(null);

  // Inline Default Sell Price Edit State
  const [editingPriceLotId, setEditingPriceLotId] = useState<string | null>(null);
  const [editingPriceValue, setEditingPriceValue] = useState<number>(0);

  const {
    colWidths: invCols,
    customTotalWidth: invTableWidth,
    startResize: startInvResize,
    resetColumn: resetInvCol,
  } = useResizableColumns([235, 155, 120, 72, 118, 138, 108, 118, 138]);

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
      {
        itemName: string;
        sku: string;
        category: PoCategory;
        uom: string;
        buyUnitPrice: number;
        defaultSellPrice: number;
      }
    >();
    for (const lot of lots) {
      if (lot.source !== "po") continue;
      const key = lot.itemName.replace(/\s+/g, " ").trim().toUpperCase();
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          itemName: lot.itemName,
          sku: lot.sku,
          category: lot.category,
          uom: lot.uom,
          buyUnitPrice: lot.buyUnitPrice,
          defaultSellPrice: lot.defaultSellPrice ?? 0,
        });
      } else if (existing.defaultSellPrice <= 0 && (lot.defaultSellPrice ?? 0) > 0) {
        existing.defaultSellPrice = lot.defaultSellPrice ?? 0;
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

  const catalogComboboxOptions = useMemo(
    () =>
      catalogSuggestions.map((c) => ({
        value: c.itemName,
        subtitle: `${c.uom} · Cost ${formatIdr(c.buyUnitPrice)}${c.defaultSellPrice > 0 ? ` · Sell ${formatIdr(c.defaultSellPrice)}` : ""}`,
        badge: c.sku || undefined,
        badgeTone: "muted" as const,
      })),
    [catalogSuggestions]
  );

  const selectedOutLot = useMemo(() => {
    if (availableLots.length === 0) return null;
    return availableLots.find((l) => l.id === adjLotId) ?? availableLots[0]!;
  }, [availableLots, adjLotId]);

  const lowStockMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof getLowStockItems>[number]>();
    for (const item of getLowStockItems(lots)) {
      map.set(item.key, item);
    }
    return map;
  }, [lots]);

  const filteredLots = useMemo(() => {
    const q = query.trim().toLowerCase();
    return lots.filter((lot) => {
      const loc = resolveWarehouseLocation(lot);
      if (warehouseFilter !== "all" && loc !== warehouseFilter) {
        return false;
      }
      if (
        availabilityFilter === "available" &&
        (lot.allocationStatus === "reserved" || lot.remainingQty <= 0)
      ) {
        return false;
      }
      if (availabilityFilter === "low_stock") {
        const key = normalizeStockKey(lot.sku || lot.itemName);
        if (lot.source !== "po" || !lowStockMap.has(key)) {
          return false;
        }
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
      const whLabel = WAREHOUSE_LOCATION_LABELS[loc].toLowerCase();
      const snMatch = (lot.serialNumbers ?? []).some((sn) =>
        sn.toLowerCase().includes(q)
      );
      return (
        lot.itemName.toLowerCase().includes(q) ||
        lot.sku.toLowerCase().includes(q) ||
        lot.supplier.toLowerCase().includes(q) ||
        lot.poNo.toLowerCase().includes(q) ||
        loc.toLowerCase().includes(q) ||
        whLabel.includes(q) ||
        snMatch ||
        (lot.reservedForClientPoNo ?? "").toLowerCase().includes(q) ||
        (lot.reservedClientName ?? "").toLowerCase().includes(q)
      );
    });
  }, [lots, query, availabilityFilter, warehouseFilter, lowStockMap]);

  function openTransferModal(lot: InventoryLot) {
    const curLoc = resolveWarehouseLocation(lot);
    const firstAlt =
      WAREHOUSE_LOCATIONS.find((loc) => loc !== curLoc) ?? "main";
    setTransferLot(lot);
    setTransferTarget(firstAlt);
    setTransferQty(1);
    setTransferSelectedSerials([]);
    setTransferNotes("");
    setTransferError(null);
  }

  function handleSaveTransfer(e: React.FormEvent) {
    e.preventDefault();
    if (!transferLot) return;
    const curLoc = resolveWarehouseLocation(transferLot);
    if (transferTarget === curLoc) {
      setTransferError("Select a different destination warehouse.");
      return;
    }
    if (transferQty < 1 || transferQty > transferLot.remainingQty) {
      setTransferError(
        `Transfer quantity must be between 1 and ${transferLot.remainingQty}.`
      );
      return;
    }
    const res = transferInventoryLotLocation(
      transferLot.id,
      transferTarget,
      transferQty,
      transferSelectedSerials.length > 0 ? transferSelectedSerials : undefined,
      transferNotes
    );
    if (!res.movedLot) {
      setTransferError("Unable to transfer this stock lot.");
      return;
    }
    setStatusBanner(
      `Transferred ${transferQty} ${transferLot.uom} of ${transferLot.itemName} to ${WAREHOUSE_LOCATION_LABELS[transferTarget]}${
        res.sourceLot
          ? ` (${res.sourceLot.remainingQty} remaining in ${WAREHOUSE_LOCATION_LABELS[curLoc]}).`
          : " (full lot moved)."
      }`
    );
    setTransferLot(null);
  }

  function handleRequestRestock(lot: InventoryLot) {
    const key = normalizeStockKey(lot.sku || lot.itemName);
    const lowInfo = lowStockMap.get(key);
    const threshold = lowInfo?.threshold ?? DEFAULT_LOW_STOCK_THRESHOLD;
    const avail = lowInfo?.availableQty ?? 0;
    const suggestedQty = Math.max(1, threshold * 2 - avail);
    const createdPr = createRestockDraftPurchaseRequest(
      lot.itemName,
      lot.sku,
      suggestedQty,
      lot.category,
      lot.buyUnitPrice,
      lot.uom
    );
    setStatusBanner(
      `Restock Draft PR ${createdPr.poNo} (${suggestedQty} ${lot.uom} of ${lot.itemName}) sent to Procurement → Draft Requests for approval.`
    );
  }

  function openAdjustmentModal(defaultMode: "in" | "out" = "in") {
    setAdjMode(defaultMode);
    setAdjLotId(availableLots[0]?.id ?? "");
    setAdjItemName("");
    setAdjSku("");
    setAdjCategory("ICT");
    setAdjUom(UOM_OPTIONS[0]);
    setAdjQty(1);
    setAdjBuyPrice(0);
    setAdjDefaultSellPrice(0);
    setAdjWarehouse("main");
    setAdjMinThreshold(DEFAULT_LOW_STOCK_THRESHOLD);
    setAdjSerialsRaw("");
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

    const parsedSerials = parseSerialNumbersInput(adjSerialsRaw);
    const parsed = stockAdjustmentDraftSchema.safeParse({
      mode: "in",
      lotId: "",
      itemName: adjItemName,
      sku: adjSku,
      category: adjCategory,
      uom: adjUom,
      quantity: adjQty,
      buyUnitPrice: adjBuyPrice,
      defaultSellPrice: adjDefaultSellPrice,
      warehouseLocation: adjWarehouse,
      minStockThreshold: adjMinThreshold,
      serialNumbers: parsedSerials.length > 0 ? parsedSerials : undefined,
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
      {/* Inventory Tab Switcher (Stock List | Overview) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="p-seg-tabs"
          role="tablist"
          aria-label="Inventory workspace sections"
        >
          <button
            type="button"
            role="tab"
            aria-selected={invTab === "stock"}
            data-active={invTab === "stock"}
            onClick={() => setInvTab("stock")}
            className="p-seg-tab cursor-pointer"
          >
            Stock List ({lots.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={invTab === "overview"}
            data-active={invTab === "overview"}
            onClick={() => setInvTab("overview")}
            className="p-seg-tab cursor-pointer"
          >
            Overview
          </button>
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

      {invTab === "overview" ? (
        <InventoryOverviewCharts lots={lots} />
      ) : (
        <>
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
            placeholder="Search item, SKU, warehouse, SN/MAC, or PO..."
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
                { id: "low_stock", label: `Low Stock (${lowStockMap.size})` },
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

          <select
            aria-label="Filter by warehouse location"
            value={warehouseFilter}
            onChange={(e) =>
              setWarehouseFilter(e.target.value as "all" | WarehouseLocation)
            }
            className="p-field-pill"
            style={{ width: "auto", height: "32px", fontSize: "11px" }}
          >
            <option value="all">All Warehouses</option>
            {WAREHOUSE_LOCATIONS.map((loc) => (
              <option key={loc} value={loc}>
                {WAREHOUSE_LOCATION_LABELS[loc]}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => openAdjustmentModal("in")}
            className={
              onRecordStockAdjustment
                ? "p-t12 p-ink inline-flex cursor-pointer items-center gap-1.5 border px-3.5 py-2 font-medium transition hover:opacity-85"
                : "hidden"
            }
            style={{
              borderRadius: "9999px",
              borderColor: "var(--p-border)",
              backgroundColor: "var(--p-surface)",
            }}
          >
            <SlidersHorizontal size={14} weight="bold" aria-hidden="true" />
            <span>Stock Adjustment</span>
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
                  Buy / Cost
                </ResizableTh>
                <ResizableTh
                  index={5}
                  onStartResize={startInvResize}
                  onReset={resetInvCol}
                  className="px-3 py-2.5 text-right font-medium"
                >
                  Default Sell Price
                </ResizableTh>
                <ResizableTh
                  index={6}
                  onStartResize={startInvResize}
                  onReset={resetInvCol}
                  className="px-3 py-2.5 text-right font-medium"
                >
                  Stock Qty
                </ResizableTh>
                <ResizableTh
                  index={7}
                  onStartResize={startInvResize}
                  onReset={resetInvCol}
                  className="px-3 py-2.5 text-right font-medium"
                >
                  Remaining Value
                </ResizableTh>
                <ResizableTh
                  index={8}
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

                const lotLoc = resolveWarehouseLocation(lot);
                const locDotColor =
                  lotLoc === "retail"
                    ? "var(--p-teal)"
                    : lotLoc === "project"
                      ? "var(--p-warning)"
                      : lotLoc === "mobile_tech"
                        ? "var(--p-violet)"
                        : "var(--p-info)";
                const locShortLabel =
                  lotLoc === "retail"
                    ? "Retail"
                    : lotLoc === "project"
                      ? "Project"
                      : lotLoc === "mobile_tech"
                        ? "Mobile"
                        : "Main";
                const lowItemInfo = lowStockMap.get(
                  normalizeStockKey(lot.sku || lot.itemName)
                );
                const isLowStockItem =
                  lot.source === "po" &&
                  !isReserved &&
                  Boolean(lowItemInfo) &&
                  lowItemInfo?.status === "low_stock";
                const canRestock =
                  lot.source === "po" &&
                  !isReserved &&
                  Boolean(lowItemInfo);
                const serials = lot.serialNumbers ?? [];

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

                      {/* Quiet single-line metadata (no stacked pill soup) */}
                      <div className="p-t10 p-muted mt-0.5 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5">
                        {lot.sku && <span className="truncate">{lot.sku}</span>}
                        {lot.sku && <span aria-hidden="true">·</span>}
                        <span
                          className="inline-flex shrink-0 items-center gap-1"
                          title={WAREHOUSE_LOCATION_LABELS[lotLoc]}
                        >
                          <span
                            className="p-meta-dot"
                            style={{ backgroundColor: locDotColor }}
                            aria-hidden="true"
                          />
                          <span>{locShortLabel}</span>
                        </span>
                        {variantCount > 1 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="shrink-0 tabular-nums">
                              {variantCount} lots
                            </span>
                          </>
                        )}
                        {serials.length > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedSnLotId((prev) =>
                                  prev === lot.id ? null : lot.id
                                )
                              }
                              title={serials.join(", ")}
                              className="cursor-pointer font-medium tabular-nums underline decoration-dotted underline-offset-2 hover:opacity-80"
                              style={{ color: "var(--p-accent-text)" }}
                            >
                              {serials.length} SN/MAC
                            </button>
                          </>
                        )}
                      </div>

                      {/* At most one quiet status line for Reserved / Low Stock */}
                      {(isReserved || isLowStockItem) && (
                        <div className="mt-1 flex min-w-0 items-center gap-1.5">
                          <span className="p-status-text p-tone-warn shrink-0 text-[10.5px]">
                            <span className="p-status-dot" aria-hidden="true" />
                            <span>{isReserved ? "Reserved" : "Low Stock"}</span>
                          </span>
                          {isReserved && (
                            <span
                              className="p-t10 p-muted truncate tabular-nums"
                              title={`Client PO: ${lot.reservedForClientPoNo || "-"}${
                                lot.reservedClientName
                                  ? ` (${lot.reservedClientName})`
                                  : ""
                              }`}
                            >
                              · {lot.reservedForClientPoNo || "—"}
                            </span>
                          )}
                        </div>
                      )}
                      {expandedSnLotId === lot.id && serials.length > 0 && (
                        <div
                          className="p-t10 p-charcoal mt-1.5 rounded-lg border px-2 py-1 font-mono"
                          style={{
                            borderColor: "var(--p-border)",
                            backgroundColor: "var(--p-surface-subtle)",
                          }}
                        >
                          {serials.join(", ")}
                        </div>
                      )}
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
                    <td className="px-2 py-2 text-right">
                      {lot.source !== "po" ? (
                        <span className="p-t11 p-muted">—</span>
                      ) : editingPriceLotId === lot.id ? (
                        <div className="inline-flex items-center justify-end gap-1">
                          <CurrencyInput
                            aria-label="Edit default sell price"
                            value={editingPriceValue}
                            onValueChange={setEditingPriceValue}
                            placeholder="0"
                            className="p-cell-pill w-24 text-right tabular-nums"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateLotSellPrice?.(lot.id, editingPriceValue);
                              setStatusBanner(
                                `Updated Default Sell Price for ${lot.itemName} to ${formatIdr(editingPriceValue)}.`
                              );
                              setEditingPriceLotId(null);
                            }}
                            aria-label="Save default sell price"
                            className="p-btn-sm cursor-pointer px-1.5"
                          >
                            <Check size={12} weight="bold" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingPriceLotId(null)}
                            aria-label="Cancel price edit"
                            className="p-btn-sm cursor-pointer px-1.5"
                          >
                            <X size={12} aria-hidden="true" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={!onUpdateLotSellPrice}
                          onClick={() => {
                            setEditingPriceLotId(lot.id);
                            setEditingPriceValue(lot.defaultSellPrice ?? 0);
                          }}
                          title="Click to set or edit default sell price"
                          className="p-t12 p-ink cursor-pointer rounded-md px-1.5 py-0.5 font-semibold tabular-nums transition hover:bg-[var(--p-accent-wash)] disabled:cursor-default"
                          style={{
                            color:
                              (lot.defaultSellPrice ?? 0) > 0
                                ? "var(--p-accent-hover)"
                                : "var(--p-muted)",
                          }}
                        >
                          {(lot.defaultSellPrice ?? 0) > 0
                            ? formatIdr(lot.defaultSellPrice ?? 0)
                            : "+ Set Price"}
                        </button>
                      )}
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
                      ) : lot.source === "po" && lot.remainingQty > 0 ? (
                        <div className="inline-flex flex-wrap items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openTransferModal(lot)}
                            title="Transfer stock to another warehouse location"
                            className="p-btn-sm inline-flex cursor-pointer items-center gap-1 px-2"
                          >
                            <ArrowsLeftRight size={11} aria-hidden="true" />
                            <span>Transfer</span>
                          </button>
                          {canRestock && (
                            <button
                              type="button"
                              onClick={() => handleRequestRestock(lot)}
                              title="Create Restock Draft PR in Procurement"
                              className="p-btn-sm inline-flex cursor-pointer items-center gap-1 px-2"
                              style={{
                                borderColor: "var(--p-warning-border)",
                                backgroundColor: "var(--p-warning-soft)",
                                color: "var(--p-warning-text)",
                              }}
                            >
                              <ShoppingCartSimple size={11} aria-hidden="true" />
                              <span>Restock</span>
                            </button>
                          )}
                          {onUseLotInInvoice && (
                            <button
                              type="button"
                              onClick={() => onUseLotInInvoice(lot)}
                              className="p-btn-sm cursor-pointer px-2"
                            >
                              Invoice
                            </button>
                          )}
                        </div>
                      ) : canRestock ? (
                        <button
                          type="button"
                          onClick={() => handleRequestRestock(lot)}
                          className="p-btn-sm inline-flex cursor-pointer items-center gap-1 px-2"
                          style={{
                            borderColor: "var(--p-warning-border)",
                            backgroundColor: "var(--p-warning-soft)",
                            color: "var(--p-warning-text)",
                          }}
                        >
                          <ShoppingCartSimple size={11} aria-hidden="true" />
                          <span>Request Restock</span>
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
                    colSpan={9}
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
        </>
      )}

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
                className="p-btn-circle inline-flex shrink-0 cursor-pointer items-center justify-center p-0"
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
                  <SearchableCombobox
                    id="adj-item-name"
                    value={adjItemName}
                    onChange={(val) => {
                      setAdjItemName(val);
                      setAdjError(null);
                    }}
                    onSelectOption={(opt) => {
                      setAdjItemName(opt.value);
                      setAdjError(null);
                      const match = catalogSuggestions.find(
                        (c) =>
                          c.itemName.toUpperCase() ===
                          opt.value.trim().toUpperCase()
                      );
                      if (match) {
                        setAdjSku(match.sku);
                        setAdjCategory(match.category);
                        setAdjUom(match.uom);
                        setAdjBuyPrice(match.buyUnitPrice);
                        setAdjDefaultSellPrice(match.defaultSellPrice);
                      }
                    }}
                    options={catalogComboboxOptions}
                    placeholder="Select existing item or type new..."
                    searchPlaceholder="Search inventory items..."
                    emptyText="No matching item — keep typing as new item."
                  />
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

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor="adj-qty-in"
                      className="p-t12 p-ink mb-1 block font-semibold"
                    >
                      Qty Added{" "}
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
                      Unit Cost (Rp)
                    </label>
                    <CurrencyInput
                      id="adj-buy-price"
                      value={adjBuyPrice}
                      onValueChange={setAdjBuyPrice}
                      placeholder="0"
                      className="p-field-pill text-right tabular-nums"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="adj-sell-price"
                      className="p-t12 p-ink mb-1 block font-semibold"
                    >
                      Default Sell (Opt.)
                    </label>
                    <CurrencyInput
                      id="adj-sell-price"
                      value={adjDefaultSellPrice}
                      onValueChange={setAdjDefaultSellPrice}
                      placeholder="Optional"
                      className="p-field-pill text-right tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="adj-warehouse"
                      className="p-t12 p-ink mb-1 block font-semibold"
                    >
                      Warehouse Location
                    </label>
                    <select
                      id="adj-warehouse"
                      value={adjWarehouse}
                      onChange={(e) =>
                        setAdjWarehouse(e.target.value as WarehouseLocation)
                      }
                      className="p-field-pill"
                    >
                      {WAREHOUSE_LOCATIONS.map((loc) => (
                        <option key={loc} value={loc}>
                          {WAREHOUSE_LOCATION_LABELS[loc]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="adj-min-threshold"
                      className="p-t12 p-ink mb-1 block font-semibold"
                    >
                      Min Stock Threshold
                    </label>
                    <input
                      id="adj-min-threshold"
                      type="number"
                      min={0}
                      value={adjMinThreshold}
                      onChange={(e) =>
                        setAdjMinThreshold(
                          Math.max(0, Number(e.target.value) || 0)
                        )
                      }
                      className="p-field-pill tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="adj-serials"
                    className="p-t12 p-ink mb-1 block font-semibold"
                  >
                    Serial Numbers / MAC{" "}
                    <span className="p-t10 p-muted font-normal">(Optional)</span>
                  </label>
                  <textarea
                    id="adj-serials"
                    rows={2}
                    value={adjSerialsRaw}
                    onChange={(e) => setAdjSerialsRaw(e.target.value)}
                    placeholder="Comma or newline separated, e.g. MTK-001, MTK-002"
                    className="p-textarea-soft font-mono"
                  />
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

      {transferLot && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Transfer Inventory Lot"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: "var(--p-backdrop)" }}
          onClick={() => setTransferLot(null)}
        >
          <form
            onSubmit={handleSaveTransfer}
            className="p-card w-full max-w-md space-y-4 p-5 sm:p-6"
            style={{ borderRadius: "16px" }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="p-t15 p-ink font-semibold">
                  Transfer Warehouse Location
                </h2>
                <p className="p-t11 p-muted mt-0.5">
                  {transferLot.itemName} · Currently at{" "}
                  <strong>
                    {WAREHOUSE_LOCATION_LABELS[resolveWarehouseLocation(transferLot)]}
                  </strong>{" "}
                  ({transferLot.remainingQty} {transferLot.uom} available)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTransferLot(null)}
                aria-label="Close transfer modal"
                className="p-btn-circle inline-flex shrink-0 cursor-pointer items-center justify-center p-0"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>

            {transferError && (
              <div
                role="alert"
                className="p-t12 flex items-center gap-2 rounded-xl border px-3 py-2"
                style={{
                  borderColor: "var(--p-danger-border)",
                  backgroundColor: "var(--p-danger-soft)",
                  color: "var(--p-danger-text)",
                }}
              >
                <WarningCircle size={15} weight="fill" aria-hidden="true" />
                <span>{transferError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="tr-target"
                  className="p-t12 p-ink mb-1 block font-semibold"
                >
                  Target Warehouse
                </label>
                <select
                  id="tr-target"
                  value={transferTarget}
                  onChange={(e) => {
                    setTransferTarget(e.target.value as WarehouseLocation);
                    setTransferError(null);
                  }}
                  className="p-field-pill"
                >
                  {WAREHOUSE_LOCATIONS.filter(
                    (loc) => loc !== resolveWarehouseLocation(transferLot)
                  ).map((loc) => (
                    <option key={loc} value={loc}>
                      {WAREHOUSE_LOCATION_LABELS[loc]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="tr-qty"
                  className="p-t12 p-ink mb-1 block font-semibold"
                >
                  Qty to Move (Max {transferLot.remainingQty})
                </label>
                <input
                  id="tr-qty"
                  type="number"
                  min={1}
                  max={transferLot.remainingQty}
                  value={transferQty}
                  onChange={(e) => {
                    setTransferQty(Math.max(1, Number(e.target.value) || 1));
                    setTransferError(null);
                  }}
                  className="p-field-pill tabular-nums"
                />
              </div>
            </div>

            {(transferLot.serialNumbers ?? []).length > 0 && (
              <div className="space-y-1.5">
                <p className="p-t11 p-ink font-semibold">
                  Select SN/MAC to Move (Optional)
                </p>
                <div
                  className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto rounded-xl border p-2.5"
                  style={{
                    borderColor: "var(--p-border)",
                    backgroundColor: "var(--p-surface-subtle)",
                  }}
                >
                  {(transferLot.serialNumbers ?? []).map((sn) => {
                    const checked = transferSelectedSerials.includes(sn);
                    return (
                      <label
                        key={sn}
                        className="p-t11 inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono"
                        style={{
                          borderColor: checked
                            ? "var(--p-accent)"
                            : "var(--p-border)",
                          backgroundColor: checked
                            ? "var(--p-accent-soft)"
                            : "var(--p-surface)",
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setTransferSelectedSerials((prev) =>
                              e.target.checked
                                ? [...prev, sn]
                                : prev.filter((item) => item !== sn)
                            )
                          }
                          className="h-3.5 w-3.5 accent-[var(--p-accent)]"
                        />
                        <span>{sn}</span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="tr-notes"
                className="p-t12 p-ink mb-1 block font-semibold"
              >
                Transfer Notes{" "}
                <span className="p-t10 p-muted font-normal">(Optional)</span>
              </label>
              <input
                id="tr-notes"
                type="text"
                value={transferNotes}
                onChange={(e) => setTransferNotes(e.target.value)}
                placeholder="e.g. Allocation for Bandung branch"
                className="p-field-pill"
              />
            </div>

            <div
              className="flex items-center justify-end gap-2 border-t pt-4"
              style={{ borderColor: "var(--p-border)" }}
            >
              <button
                type="button"
                onClick={() => setTransferLot(null)}
                className="p-btn-discard cursor-pointer"
              >
                Cancel
              </button>
              <button type="submit" className="p-btn-save cursor-pointer">
                <ArrowsLeftRight size={14} weight="bold" aria-hidden="true" />
                <span>Confirm Transfer</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}