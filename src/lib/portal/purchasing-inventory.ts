import { z } from "zod";
import {
  TAX_OPTIONS,
  UOM_OPTIONS,
  type CategoryFilter,
  type InvoiceLineDraft,
} from "./data";

export const PO_CATEGORY_OPTIONS = [
  "ICT",
  "MS",
  "FOA",
  "General",
  "Lainnya",
] as const;
export type PoCategory = (typeof PO_CATEGORY_OPTIONS)[number];

export const PO_PAYMENT_STATUS = ["paid", "unpaid"] as const;
export type PoPaymentStatus = (typeof PO_PAYMENT_STATUS)[number];

export const PO_DELIVERY_STATUS = ["pending", "partial", "received"] as const;
export type PoDeliveryStatus = (typeof PO_DELIVERY_STATUS)[number];

export const PO_ORIGIN_OPTIONS = ["manual", "mission-request"] as const;
export type PoOrigin = (typeof PO_ORIGIN_OPTIONS)[number];

export const LOT_ALLOCATION_STATUS = ["available", "reserved"] as const;
export type LotAllocationStatus = (typeof LOT_ALLOCATION_STATUS)[number];

export const PO_UOM_OPTIONS = UOM_OPTIONS;

export const purchaseLineDraftSchema = z.object({
  id: z.string(),
  itemName: z.string().trim().min(1, "Item name on purchase lines is required"),
  sku: z.string().trim().optional().default(""),
  category: z.enum(PO_CATEGORY_OPTIONS),
  quantity: z.number().min(1, "Purchase quantity must be at least 1"),
  qtyReceived: z.number().min(0).optional().default(0),
  uom: z.string().trim().min(1),
  buyUnitPrice: z
    .number()
    .positive("Buy unit price must be greater than Rp 0"),
  defaultSellPrice: z.number().nonnegative().optional(),
  taxes: z.array(z.string()).default(["PPN 11%"]),
});

export const purchaseLineRecordSchema = purchaseLineDraftSchema.extend({
  buyUnitPrice: z.number().nonnegative(),
  qtyReceived: z.number().min(0).default(0),
});

export const purchaseOrderDraftSchema = z.object({
  poNo: z.string().trim().optional().default(""),
  purchaseDate: z.string().trim().min(1, "Purchase date is required"),
  dueDate: z.string().trim().optional().default(""),
  supplier: z.string().trim().min(1, "Supplier / store name is required"),
  paymentStatus: z.enum(PO_PAYMENT_STATUS),
  category: z.enum(PO_CATEGORY_OPTIONS),
  reference: z.string().trim().optional().default(""),
  notes: z.string().trim().optional().default(""),
  poOrigin: z.enum(PO_ORIGIN_OPTIONS).optional().default("manual"),
  missionOrderId: z.string().trim().optional().default(""),
  clientPoNo: z.string().trim().optional().default(""),
  markReceivedNow: z.boolean().optional().default(true),
  lines: z
    .array(purchaseLineDraftSchema)
    .min(1, "At least 1 item line is required"),
});

export const purchaseOrderRecordSchema = purchaseOrderDraftSchema.extend({
  id: z.string(),
  poNo: z.string().min(1),
  isDraftRequest: z.boolean().default(false),
  poOrigin: z.enum(PO_ORIGIN_OPTIONS).default("manual"),
  deliveryStatus: z.enum(PO_DELIVERY_STATUS).default("received"),
  missionOrderId: z.string().trim().optional().default(""),
  clientPoNo: z.string().trim().optional().default(""),
  lines: z.array(purchaseLineRecordSchema).min(1),
  untaxedTotal: z.number().nonnegative(),
  taxTotal: z.number(),
  grandTotal: z.number().nonnegative(),
  createdAt: z.string(),
});

export const inventoryLotSchema = z.object({
  id: z.string(),
  source: z.enum(["po", "invoice-manual"]),
  poId: z.string(),
  poNo: z.string(),
  purchaseDate: z.string(),
  supplier: z.string(),
  itemName: z.string().trim().min(1),
  sku: z.string().trim().default(""),
  category: z.enum(PO_CATEGORY_OPTIONS),
  uom: z.string().trim().min(1),
  buyUnitPrice: z.number().nonnegative(),
  defaultSellPrice: z.number().nonnegative().optional(),
  initialQty: z.number().min(0),
  remainingQty: z.number().min(0),
  soldQty: z.number().min(0).default(0),
  paymentStatus: z.enum(PO_PAYMENT_STATUS).default("paid"),
  allocationStatus: z.enum(LOT_ALLOCATION_STATUS).default("available"),
  reservedForClientPoNo: z.string().trim().optional().default(""),
  reservedMissionId: z.string().trim().optional().default(""),
  reservedClientName: z.string().trim().optional().default(""),
  lastUpdatedAt: z.string(),
});

export type PurchaseLineDraft = z.infer<typeof purchaseLineRecordSchema>;
export type PurchaseOrderDraft = z.infer<typeof purchaseOrderDraftSchema>;
export type PurchaseOrderRecord = z.infer<typeof purchaseOrderRecordSchema>;
export type InventoryLot = z.infer<typeof inventoryLotSchema>;

export const stockAdjustmentDraftSchema = z.object({
  mode: z.enum(["in", "out"]),
  lotId: z.string().optional().default(""),
  itemName: z.string().trim().min(1, "Item name is required"),
  sku: z.string().trim().optional().default(""),
  category: z.enum(PO_CATEGORY_OPTIONS),
  uom: z.string().trim().min(1),
  quantity: z.number().min(1, "Adjustment quantity must be at least 1"),
  buyUnitPrice: z.number().nonnegative().default(0),
  defaultSellPrice: z.number().nonnegative().optional(),
  reason: z.string().trim().optional().default(""),
});

export type StockAdjustmentDraft = z.infer<typeof stockAdjustmentDraftSchema>;

export function computePurchaseLineSubtotal(
  line: Pick<PurchaseLineDraft, "quantity" | "buyUnitPrice">
): number {
  return Math.round(
    Math.max(0, line.quantity) * Math.max(0, line.buyUnitPrice)
  );
}

function computeLineTaxAmount(subtotal: number, taxes: readonly string[]): number {
  let ppnAmount = 0;
  let pphAmount = 0;
  for (const taxId of taxes) {
    const tax = TAX_OPTIONS.find((t) => t.id === taxId);
    if (!tax || tax.rate === 0) continue;
    if (tax.kind === "ppn") {
      ppnAmount += Math.round(subtotal * tax.rate);
    } else if (tax.kind === "pph") {
      pphAmount += Math.round(subtotal * tax.rate);
    }
  }
  return ppnAmount + pphAmount;
}

export function computePurchaseTotals(
  lines: readonly (Omit<PurchaseLineDraft, "qtyReceived"> & {
    qtyReceived?: number;
  })[]
): {
  untaxedTotal: number;
  taxTotal: number;
  grandTotal: number;
} {
  let untaxedTotal = 0;
  let taxTotal = 0;

  for (const line of lines) {
    const subtotal = computePurchaseLineSubtotal(line);
    untaxedTotal += subtotal;
    taxTotal += computeLineTaxAmount(subtotal, line.taxes);
  }

  return {
    untaxedTotal,
    taxTotal,
    grandTotal: Math.max(0, untaxedTotal + taxTotal),
  };
}

export function buildPurchaseOrderAndLots(
  draft: PurchaseOrderDraft,
  existingOrdersCount: number
): { order: PurchaseOrderRecord; lots: InventoryLot[] } {
  const totals = computePurchaseTotals(draft.lines);
  const seq = String(existingOrdersCount + 1).padStart(3, "0");
  const datePart = draft.purchaseDate.slice(2, 7).replace("-", "");
  const poNo =
    draft.poNo.trim() || `PO/2026/${datePart || "12"}/${seq}`;
  const nowIso = new Date().toISOString();
  const poId = `po-${Date.now()}-${seq}`;
  const receiveImmediately = draft.markReceivedNow !== false;

  const normalizedLines: PurchaseLineDraft[] = draft.lines.map((line) => ({
    ...line,
    qtyReceived: receiveImmediately ? line.quantity : 0,
  }));

  const order: PurchaseOrderRecord = {
    ...draft,
    lines: normalizedLines,
    id: poId,
    poNo,
    isDraftRequest: false,
    poOrigin: draft.poOrigin ?? (draft.missionOrderId ? "mission-request" : "manual"),
    deliveryStatus: receiveImmediately ? "received" : "pending",
    missionOrderId: draft.missionOrderId ?? "",
    clientPoNo: draft.clientPoNo ?? "",
    untaxedTotal: totals.untaxedTotal,
    taxTotal: totals.taxTotal,
    grandTotal: totals.grandTotal,
    createdAt: nowIso,
  };

  const lots: InventoryLot[] = receiveImmediately
    ? normalizedLines.map((line, index) => ({
        id: `${poId}-lot-${index + 1}-${line.id}`,
        source: "po",
        poId,
        poNo,
        purchaseDate: draft.purchaseDate,
        supplier: draft.supplier.trim(),
        itemName: line.itemName.trim(),
        sku: (line.sku ?? "").trim(),
        category: line.category,
        uom: line.uom,
        buyUnitPrice: Math.round(line.buyUnitPrice),
        defaultSellPrice: Math.round(Math.max(0, line.defaultSellPrice ?? 0)),
        initialQty: line.quantity,
        remainingQty: line.quantity,
        soldQty: 0,
        paymentStatus: draft.paymentStatus,
        allocationStatus: "available",
        reservedForClientPoNo: "",
        reservedMissionId: "",
        reservedClientName: "",
        lastUpdatedAt: nowIso,
      }))
    : [];

  return { order, lots };
}

function inferPoCategoryFromInvoiceLine(line: InvoiceLineDraft): PoCategory {
  const hay = `${line.analyticAccount} ${line.account}`.toUpperCase();
  if (hay.includes("ICT")) return "ICT";
  if (hay.includes("MANAGED") || hay.includes("MS")) return "MS";
  if (hay.includes("FIBER") || hay.includes("FOA")) return "FOA";
  return "General";
}

export function normalizeStockKey(value: string): string {
  return value.replace(/\s+/g, " ").trim().toUpperCase();
}

export function doesLotMatchItem(
  lot: Pick<InventoryLot, "itemName" | "sku" | "uom">,
  itemName: string,
  sku?: string
): boolean {
  const cleanSku = normalizeStockKey(sku ?? "");
  const lotSku = normalizeStockKey(lot.sku ?? "");
  if (cleanSku && lotSku && cleanSku === lotSku) return true;
  return normalizeStockKey(lot.itemName) === normalizeStockKey(itemName);
}

export function reserveAvailableLotsForMission(
  currentLots: readonly InventoryLot[],
  params: {
    missionId: string;
    clientPoNo: string;
    clientName: string;
    itemName: string;
    sku?: string;
    qtyNeeded: number;
  }
): {
  nextLots: InventoryLot[];
  reservedQty: number;
  reservedLotIds: string[];
} {
  const nowIso = new Date().toISOString();
  let remainingToReserve = Math.max(0, Math.round(params.qtyNeeded));
  const nextLots: InventoryLot[] = [];
  const reservedLotIds: string[] = [];
  let reservedQty = 0;

  for (const lot of currentLots) {
    if (
      remainingToReserve > 0 &&
      lot.source === "po" &&
      lot.allocationStatus === "available" &&
      lot.remainingQty > 0 &&
      doesLotMatchItem(lot, params.itemName, params.sku)
    ) {
      const take = Math.min(lot.remainingQty, remainingToReserve);
      if (take >= lot.remainingQty) {
        const reservedLot: InventoryLot = {
          ...lot,
          allocationStatus: "reserved",
          reservedForClientPoNo: params.clientPoNo,
          reservedMissionId: params.missionId,
          reservedClientName: params.clientName,
          lastUpdatedAt: nowIso,
        };
        nextLots.push(reservedLot);
        reservedLotIds.push(reservedLot.id);
      } else {
        const reservedId = `${lot.id}-res-${params.missionId.slice(-6)}-${reservedLotIds.length + 1}`;
        const splitReservedLot: InventoryLot = {
          ...lot,
          id: reservedId,
          initialQty: take,
          remainingQty: take,
          soldQty: 0,
          allocationStatus: "reserved",
          reservedForClientPoNo: params.clientPoNo,
          reservedMissionId: params.missionId,
          reservedClientName: params.clientName,
          lastUpdatedAt: nowIso,
        };
        const updatedAvailableLot: InventoryLot = {
          ...lot,
          initialQty: Math.max(0, lot.initialQty - take),
          remainingQty: Math.max(0, lot.remainingQty - take),
          lastUpdatedAt: nowIso,
        };
        nextLots.push(splitReservedLot, updatedAvailableLot);
        reservedLotIds.push(reservedId);
      }
      reservedQty += take;
      remainingToReserve -= take;
      continue;
    }
    nextLots.push({ ...lot });
  }

  return { nextLots, reservedQty, reservedLotIds };
}

export function applyInvoiceToInventoryLots(
  currentLots: readonly InventoryLot[],
  invoiceLines: readonly InvoiceLineDraft[],
  invNo: string,
  invDate: string,
  options?: { missionOrderId?: string }
): {
  nextLots: InventoryLot[];
  deductedCount: number;
  manualRecordedCount: number;
} {
  const nowIso = new Date().toISOString();
  const nextLots = currentLots.map((lot) => ({ ...lot }));
  let deductedCount = 0;
  let manualRecordedCount = 0;

  for (const line of invoiceLines) {
    if (line.inventoryLotId) {
      const targetIdx = nextLots.findIndex(
        (lot) => lot.id === line.inventoryLotId
      );
      if (targetIdx >= 0) {
        const lot = nextLots[targetIdx]!;
        const isLockedToOtherMission =
          lot.allocationStatus === "reserved" &&
          (!options?.missionOrderId ||
            lot.reservedMissionId !== options.missionOrderId);
        if (!isLockedToOtherMission) {
          const qtyToUse = Math.max(0, line.quantity);
          nextLots[targetIdx] = {
            ...lot,
            remainingQty: Math.max(0, lot.remainingQty - qtyToUse),
            soldQty: lot.soldQty + qtyToUse,
            lastUpdatedAt: nowIso,
          };
          deductedCount += 1;
          continue;
        }
      }
    }

    // Manual / custom item entry: record directly in inventory as historical/used stock.
    const cleanName = line.product.trim();
    if (!cleanName) continue;
    const normName = normalizeStockKey(cleanName);
    const roundedPrice = Math.round(Math.max(0, line.unitPrice));

    const existingManualIdx = nextLots.findIndex(
      (lot) =>
        lot.source === "invoice-manual" &&
        normalizeStockKey(lot.itemName) === normName &&
        lot.buyUnitPrice === roundedPrice &&
        lot.uom === line.uom
    );

    if (existingManualIdx >= 0) {
      const existing = nextLots[existingManualIdx]!;
      nextLots[existingManualIdx] = {
        ...existing,
        poNo: invNo,
        purchaseDate: invDate,
        initialQty: existing.initialQty + line.quantity,
        soldQty: existing.soldQty + line.quantity,
        remainingQty: 0,
        lastUpdatedAt: nowIso,
      };
    } else {
      nextLots.unshift({
        id: `manual-${Date.now()}-${line.id}`,
        source: "invoice-manual",
        poId: invNo,
        poNo: invNo,
        purchaseDate: invDate,
        supplier: "Manual Invoice Entry",
        itemName: cleanName,
        sku: "",
        category: inferPoCategoryFromInvoiceLine(line),
        uom: line.uom,
        buyUnitPrice: roundedPrice,
        initialQty: line.quantity,
        remainingQty: 0,
        soldQty: line.quantity,
        paymentStatus: "paid",
        allocationStatus: "available",
        reservedForClientPoNo: "",
        reservedMissionId: "",
        reservedClientName: "",
        lastUpdatedAt: nowIso,
      });
    }
    manualRecordedCount += 1;
  }

  return { nextLots, deductedCount, manualRecordedCount };
}

export function computeOrderScopedTotal(
  order: PurchaseOrderRecord,
  category: CategoryFilter = "ALL"
): number {
  if (category === "ALL") return order.grandTotal;

  let scopedTotal = 0;
  for (const line of order.lines) {
    const matchesCategory =
      line.category === category ||
      (line.category === "General" && order.category === category);
    if (!matchesCategory) continue;
    const sub = computePurchaseLineSubtotal(line);
    scopedTotal += sub + computeLineTaxAmount(sub, line.taxes);
  }
  return scopedTotal;
}

export function computePurchaseCashOutSummary(
  orders: readonly PurchaseOrderRecord[],
  category: CategoryFilter = "ALL",
  monthPrefixes: readonly string[] | null = null
): {
  paidTotal: number;
  paidCount: number;
  unpaidTotal: number;
  unpaidCount: number;
  totalOrders: number;
} {
  let paidTotal = 0;
  let paidCount = 0;
  let unpaidTotal = 0;
  let unpaidCount = 0;

  for (const order of orders) {
    if (order.isDraftRequest) continue;
    if (
      monthPrefixes &&
      monthPrefixes.length > 0 &&
      !monthPrefixes.some((prefix) => order.purchaseDate.startsWith(prefix))
    ) {
      continue;
    }

    const amount = computeOrderScopedTotal(order, category);
    if (amount <= 0) continue;

    if (order.paymentStatus === "paid") {
      paidTotal += amount;
      paidCount += 1;
    } else {
      unpaidTotal += amount;
      unpaidCount += 1;
    }
  }

  return {
    paidTotal,
    paidCount,
    unpaidTotal,
    unpaidCount,
    totalOrders: paidCount + unpaidCount,
  };
}

export function extractSupplierSuggestions(
  orders: readonly PurchaseOrderRecord[],
  lots: readonly InventoryLot[]
): string[] {
  const set = new Set<string>();
  for (const order of orders) {
    if (order.supplier.trim()) set.add(order.supplier.trim());
  }
  for (const lot of lots) {
    if (lot.source === "po" && lot.supplier.trim()) {
      set.add(lot.supplier.trim());
    }
  }
  return Array.from(set).sort((a, b) => a.localeCompare(b));
}

export function formatInventoryLotPickerLabel(lot: InventoryLot): string {
  const priceText = `Rp ${lot.buyUnitPrice.toLocaleString("id-ID")}`;
  if (lot.source === "invoice-manual") {
    return `${lot.itemName} — Manual Invoice (${priceText} · ${lot.uom})`;
  }
  const stockTag =
    lot.allocationStatus === "reserved"
      ? `Reserved PO ${lot.reservedForClientPoNo || "-"}: ${lot.remainingQty} ${lot.uom}`
      : lot.remainingQty > 0
        ? `Available: ${lot.remainingQty} ${lot.uom}`
        : "Out of stock";
  return `${lot.itemName} — ${lot.supplier} · Buy ${priceText} · ${stockTag}`;
}

/* ═══════════════════════════════════════════════════════════════════════
   CLIENT PREVIEW STORAGE (localStorage + useSyncExternalStore)
   Ready to swap to PostgreSQL/Drizzle endpoints in Phase 3.
   ═══════════════════════════════════════════════════════════════════════ */

const PO_STORAGE_KEY = "itcom-portal-purchase-orders";
const PO_STORAGE_EVENT = "itcom-portal-purchase-orders-change";
const EMPTY_POS: PurchaseOrderRecord[] = [];
let poMemoryFallback: PurchaseOrderRecord[] = EMPTY_POS;
let cachedRawPos: string | null = null;
let cachedParsedPos: PurchaseOrderRecord[] = EMPTY_POS;

const INVENTORY_STORAGE_KEY = "itcom-portal-inventory-lots";
const INVENTORY_STORAGE_EVENT = "itcom-portal-inventory-lots-change";
const EMPTY_LOTS: InventoryLot[] = [];
let inventoryMemoryFallback: InventoryLot[] = EMPTY_LOTS;
let cachedRawLots: string | null = null;
let cachedParsedLots: InventoryLot[] = EMPTY_LOTS;

export function subscribePurchaseOrders(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(PO_STORAGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(PO_STORAGE_EVENT, callback);
  };
}

export function getPurchaseOrdersSnapshot(): PurchaseOrderRecord[] {
  try {
    const raw = window.localStorage.getItem(PO_STORAGE_KEY);
    if (!raw) return EMPTY_POS;
    if (raw === cachedRawPos) return cachedParsedPos;
    const parsed = z.array(purchaseOrderRecordSchema).safeParse(JSON.parse(raw));
    cachedRawPos = raw;
    cachedParsedPos = parsed.success ? parsed.data : EMPTY_POS;
    return cachedParsedPos;
  } catch {
    return poMemoryFallback;
  }
}

export function getPurchaseOrdersServerSnapshot(): PurchaseOrderRecord[] {
  return EMPTY_POS;
}

export function subscribeInventoryLots(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(INVENTORY_STORAGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(INVENTORY_STORAGE_EVENT, callback);
  };
}

export function getInventoryLotsSnapshot(): InventoryLot[] {
  try {
    const raw = window.localStorage.getItem(INVENTORY_STORAGE_KEY);
    if (!raw) return EMPTY_LOTS;
    if (raw === cachedRawLots) return cachedParsedLots;
    const parsed = z.array(inventoryLotSchema).safeParse(JSON.parse(raw));
    cachedRawLots = raw;
    cachedParsedLots = parsed.success ? parsed.data : EMPTY_LOTS;
    return cachedParsedLots;
  } catch {
    return inventoryMemoryFallback;
  }
}

export function getInventoryLotsServerSnapshot(): InventoryLot[] {
  return EMPTY_LOTS;
}

export function persistPurchaseOrders(orders: PurchaseOrderRecord[]) {
  poMemoryFallback = orders;
  const serialized = JSON.stringify(orders);
  cachedRawPos = serialized;
  cachedParsedPos = orders;
  try {
    window.localStorage.setItem(PO_STORAGE_KEY, serialized);
  } catch {
    // Fallback relies on in-memory cache
  }
  window.dispatchEvent(new Event(PO_STORAGE_EVENT));
}

export function persistInventoryLots(lots: InventoryLot[]) {
  inventoryMemoryFallback = lots;
  const serialized = JSON.stringify(lots);
  cachedRawLots = serialized;
  cachedParsedLots = lots;
  try {
    window.localStorage.setItem(INVENTORY_STORAGE_KEY, serialized);
  } catch {
    // Fallback relies on in-memory cache
  }
  window.dispatchEvent(new Event(INVENTORY_STORAGE_EVENT));
}

export function savePurchaseOrderToStore(draft: PurchaseOrderDraft): {
  order: PurchaseOrderRecord;
  addedLots: InventoryLot[];
} {
  const currentOrders = getPurchaseOrdersSnapshot();
  const currentLots = getInventoryLotsSnapshot();
  const { order, lots } = buildPurchaseOrderAndLots(draft, currentOrders.length);

  persistPurchaseOrders([order, ...currentOrders]);
  if (lots.length > 0) {
    persistInventoryLots([...lots, ...currentLots]);
  }
  return { order, addedLots: lots };
}

export function fulfillDraftPoRequestInStore(
  draftPoId: string,
  submittedDraft: PurchaseOrderDraft
): {
  order: PurchaseOrderRecord | null;
  addedLots: InventoryLot[];
} {
  const currentOrders = getPurchaseOrdersSnapshot();
  const existing = currentOrders.find((o) => o.id === draftPoId);
  if (!existing) return { order: null, addedLots: [] };

  const totals = computePurchaseTotals(submittedDraft.lines);
  const nowIso = new Date().toISOString();
  const receiveImmediately = submittedDraft.markReceivedNow === true;

  const updatedLines: PurchaseLineDraft[] = submittedDraft.lines.map((line) => ({
    ...line,
    qtyReceived: receiveImmediately ? line.quantity : 0,
  }));

  const seq = String(currentOrders.length).padStart(3, "0");
  const datePart = submittedDraft.purchaseDate.slice(2, 7).replace("-", "");
  const resolvedPoNo =
    submittedDraft.poNo.trim() ||
    (existing.poNo.startsWith("REQ-")
      ? `PO/2026/${datePart || "12"}/${seq}`
      : existing.poNo);

  const updatedOrder: PurchaseOrderRecord = {
    ...existing,
    ...submittedDraft,
    poNo: resolvedPoNo,
    lines: updatedLines,
    isDraftRequest: false,
    poOrigin: existing.poOrigin,
    missionOrderId: existing.missionOrderId,
    clientPoNo: existing.clientPoNo,
    deliveryStatus: receiveImmediately ? "received" : "pending",
    untaxedTotal: totals.untaxedTotal,
    taxTotal: totals.taxTotal,
    grandTotal: totals.grandTotal,
  };

  const nextOrders = currentOrders.map((o) =>
    o.id === draftPoId ? updatedOrder : o
  );
  persistPurchaseOrders(nextOrders);

  if (!receiveImmediately) {
    return { order: updatedOrder, addedLots: [] };
  }

  const newLots: InventoryLot[] = updatedLines.map((line, idx) => ({
    id: `${updatedOrder.id}-lot-${idx + 1}-${line.id}`,
    source: "po",
    poId: updatedOrder.id,
    poNo: updatedOrder.poNo,
    purchaseDate: updatedOrder.purchaseDate,
    supplier: updatedOrder.supplier.trim(),
    itemName: line.itemName.trim(),
    sku: (line.sku ?? "").trim(),
    category: line.category,
    uom: line.uom,
    buyUnitPrice: Math.round(line.buyUnitPrice),
    defaultSellPrice: Math.round(Math.max(0, line.defaultSellPrice ?? 0)),
    initialQty: line.quantity,
    remainingQty: line.quantity,
    soldQty: 0,
    paymentStatus: updatedOrder.paymentStatus,
    allocationStatus: "available",
    reservedForClientPoNo: "",
    reservedMissionId: "",
    reservedClientName: "",
    lastUpdatedAt: nowIso,
  }));

  persistInventoryLots([...newLots, ...getInventoryLotsSnapshot()]);
  return { order: updatedOrder, addedLots: newLots };
}

export function applyPurchaseArrivalToOrdersAndLots(
  orders: readonly PurchaseOrderRecord[],
  lots: readonly InventoryLot[],
  poId: string,
  arrivedDeltaByLineId: Record<string, number>,
  reservationMeta?: {
    missionId: string;
    clientPoNo: string;
    clientName: string;
    neededByItemKey: Record<string, number>;
  }
): {
  nextOrders: PurchaseOrderRecord[];
  nextLots: InventoryLot[];
  updatedOrder: PurchaseOrderRecord | null;
  addedLots: InventoryLot[];
  reservedByArrivalCount: number;
} {
  const target = orders.find((o) => o.id === poId);
  if (!target || target.isDraftRequest) {
    return {
      nextOrders: [...orders],
      nextLots: [...lots],
      updatedOrder: null,
      addedLots: [],
      reservedByArrivalCount: 0,
    };
  }

  const nowIso = new Date().toISOString();
  const arrivedLots: InventoryLot[] = [];
  let reservedByArrivalCount = 0;

  const nextLines = target.lines.map((line, index) => {
    const prevReceived = line.qtyReceived ?? 0;
    const maxRemaining = Math.max(0, line.quantity - prevReceived);
    const requestedDelta = Math.max(
      0,
      Math.round(arrivedDeltaByLineId[line.id] ?? 0)
    );
    const delta = Math.min(maxRemaining, requestedDelta);
    const nextReceived = prevReceived + delta;

    if (delta > 0) {
      const itemKey = normalizeStockKey(line.sku || line.itemName);
      const neededForMission = reservationMeta
        ? Math.max(
            0,
            reservationMeta.neededByItemKey[itemKey] ??
              reservationMeta.neededByItemKey[normalizeStockKey(line.itemName)] ??
              0
          )
        : 0;
      const reserveTake = reservationMeta
        ? Math.min(delta, neededForMission)
        : 0;
      const freeSurplus = delta - reserveTake;

      if (reserveTake > 0 && reservationMeta) {
        if (neededForMission === (reservationMeta.neededByItemKey[itemKey] ?? 0)) {
          reservationMeta.neededByItemKey[itemKey] = Math.max(
            0,
            neededForMission - reserveTake
          );
        } else {
          const fallbackKey = normalizeStockKey(line.itemName);
          reservationMeta.neededByItemKey[fallbackKey] = Math.max(
            0,
            (reservationMeta.neededByItemKey[fallbackKey] ?? 0) - reserveTake
          );
        }
        reservedByArrivalCount += reserveTake;
        arrivedLots.push({
          id: `${target.id}-arr-${Date.now()}-${index + 1}-res`,
          source: "po",
          poId: target.id,
          poNo: target.poNo,
          purchaseDate: nowIso.slice(0, 10),
          supplier: target.supplier.trim(),
          itemName: line.itemName.trim(),
          sku: (line.sku ?? "").trim(),
          category: line.category,
          uom: line.uom,
          buyUnitPrice: Math.round(line.buyUnitPrice),
          defaultSellPrice: Math.round(Math.max(0, line.defaultSellPrice ?? 0)),
          initialQty: reserveTake,
          remainingQty: reserveTake,
          soldQty: 0,
          paymentStatus: target.paymentStatus,
          allocationStatus: "reserved",
          reservedForClientPoNo: reservationMeta.clientPoNo,
          reservedMissionId: reservationMeta.missionId,
          reservedClientName: reservationMeta.clientName,
          lastUpdatedAt: nowIso,
        });
      }

      if (freeSurplus > 0) {
        arrivedLots.push({
          id: `${target.id}-arr-${Date.now()}-${index + 1}`,
          source: "po",
          poId: target.id,
          poNo: target.poNo,
          purchaseDate: nowIso.slice(0, 10),
          supplier: target.supplier.trim(),
          itemName: line.itemName.trim(),
          sku: (line.sku ?? "").trim(),
          category: line.category,
          uom: line.uom,
          buyUnitPrice: Math.round(line.buyUnitPrice),
          defaultSellPrice: Math.round(Math.max(0, line.defaultSellPrice ?? 0)),
          initialQty: freeSurplus,
          remainingQty: freeSurplus,
          soldQty: 0,
          paymentStatus: target.paymentStatus,
          allocationStatus: "available",
          reservedForClientPoNo: "",
          reservedMissionId: "",
          reservedClientName: "",
          lastUpdatedAt: nowIso,
        });
      }
    }

    return {
      ...line,
      qtyReceived: nextReceived,
    };
  });

  const allReceived = nextLines.every((l) => (l.qtyReceived ?? 0) >= l.quantity);
  const anyReceived = nextLines.some((l) => (l.qtyReceived ?? 0) > 0);
  const nextStatus: PoDeliveryStatus = allReceived
    ? "received"
    : anyReceived
      ? "partial"
      : "pending";

  const updatedOrder: PurchaseOrderRecord = {
    ...target,
    lines: nextLines,
    deliveryStatus: nextStatus,
  };

  return {
    nextOrders: orders.map((o) => (o.id === poId ? updatedOrder : o)),
    nextLots: [...arrivedLots, ...lots],
    updatedOrder,
    addedLots: arrivedLots,
    reservedByArrivalCount,
  };
}

export function togglePurchasePaymentStatusInStore(poId: string): PurchaseOrderRecord | null {
  const currentOrders = getPurchaseOrdersSnapshot();
  let updatedOrder: PurchaseOrderRecord | null = null;
  const nextOrders = currentOrders.map((order) => {
    if (order.id !== poId) return order;
    const nextStatus: PoPaymentStatus =
      order.paymentStatus === "paid" ? "unpaid" : "paid";
    updatedOrder = { ...order, paymentStatus: nextStatus };
    return updatedOrder;
  });

  if (!updatedOrder) return null;

  const targetStatus = (updatedOrder as PurchaseOrderRecord).paymentStatus;
  const nextLots = getInventoryLotsSnapshot().map((lot) =>
    lot.poId === poId ? { ...lot, paymentStatus: targetStatus } : lot
  );

  persistPurchaseOrders(nextOrders);
  persistInventoryLots(nextLots);
  return updatedOrder;
}

export function recordInvoiceInventoryImpactInStore(
  invoiceLines: readonly InvoiceLineDraft[],
  invNo: string,
  invDate: string,
  options?: { missionOrderId?: string }
): { deductedCount: number; manualRecordedCount: number } {
  const currentLots = getInventoryLotsSnapshot();
  const { nextLots, deductedCount, manualRecordedCount } =
    applyInvoiceToInventoryLots(
      currentLots,
      invoiceLines,
      invNo,
      invDate,
      options
    );
  persistInventoryLots(nextLots);
  return { deductedCount, manualRecordedCount };
}

export function releaseReservedLotFromList(
  currentLots: readonly InventoryLot[],
  lotId: string
): {
  nextLots: InventoryLot[];
  releasedLot: InventoryLot | null;
} {
  const target = currentLots.find((l) => l.id === lotId);
  if (!target || target.allocationStatus !== "reserved") {
    return { nextLots: currentLots.map((l) => ({ ...l })), releasedLot: null };
  }

  const nowIso = new Date().toISOString();
  const siblingIdx = currentLots.findIndex(
    (l) =>
      l.id !== target.id &&
      l.source === "po" &&
      l.poId === target.poId &&
      l.allocationStatus === "available" &&
      l.buyUnitPrice === target.buyUnitPrice &&
      l.uom === target.uom &&
      normalizeStockKey(l.itemName) === normalizeStockKey(target.itemName)
  );

  if (siblingIdx >= 0) {
    const nextLots = currentLots
      .filter((l) => l.id !== target.id)
      .map((l) =>
        l.id === currentLots[siblingIdx]!.id
          ? {
              ...l,
              initialQty: l.initialQty + target.initialQty,
              remainingQty: l.remainingQty + target.remainingQty,
              soldQty: l.soldQty + target.soldQty,
              lastUpdatedAt: nowIso,
            }
          : { ...l }
      );
    return { nextLots, releasedLot: target };
  }

  const nextLots = currentLots.map((l) =>
    l.id === target.id
      ? {
          ...l,
          allocationStatus: "available" as const,
          reservedForClientPoNo: "",
          reservedMissionId: "",
          reservedClientName: "",
          lastUpdatedAt: nowIso,
        }
      : { ...l }
  );
  return { nextLots, releasedLot: target };
}

export function releaseReservedStockInStore(lotId: string): InventoryLot | null {
  const currentLots = getInventoryLotsSnapshot();
  const { nextLots, releasedLot } = releaseReservedLotFromList(currentLots, lotId);
  if (releasedLot) {
    persistInventoryLots(nextLots);
  }
  return releasedLot;
}

export function recordStockAdjustmentInStore(
  draft: StockAdjustmentDraft
): InventoryLot | null {
  const currentLots = getInventoryLotsSnapshot();
  const nowIso = new Date().toISOString();
  const today = nowIso.slice(0, 10);

  if (draft.mode === "out") {
    const target = currentLots.find((l) => l.id === draft.lotId);
    if (!target || target.allocationStatus !== "available" || target.remainingQty <= 0) {
      return null;
    }
    const deduct = Math.min(target.remainingQty, Math.round(draft.quantity));
    let updatedLot: InventoryLot | null = null;
    const nextLots = currentLots.map((l) => {
      if (l.id !== target.id) return { ...l };
      updatedLot = {
        ...l,
        initialQty: Math.max(l.soldQty, l.initialQty - deduct),
        remainingQty: Math.max(0, l.remainingQty - deduct),
        lastUpdatedAt: nowIso,
      };
      return updatedLot;
    });
    persistInventoryLots(nextLots);
    return updatedLot;
  }

  const seq = String(currentLots.length + 1).padStart(3, "0");
  const adjId = `adj-${Date.now()}-${seq}`;
  const newLot: InventoryLot = {
    id: adjId,
    source: "po",
    poId: adjId,
    poNo: `ADJ/2026/${today.slice(5, 7)}/${seq}`,
    purchaseDate: today,
    supplier: draft.reason.trim()
      ? `Adjustment · ${draft.reason.trim()}`
      : "Stock Opname / Opening Balance",
    itemName: draft.itemName.trim(),
    sku: (draft.sku ?? "").trim(),
    category: draft.category,
    uom: draft.uom,
    buyUnitPrice: Math.round(Math.max(0, draft.buyUnitPrice)),
    defaultSellPrice: Math.round(Math.max(0, draft.defaultSellPrice ?? 0)),
    initialQty: Math.round(draft.quantity),
    remainingQty: Math.round(draft.quantity),
    soldQty: 0,
    paymentStatus: "paid",
    allocationStatus: "available",
    reservedForClientPoNo: "",
    reservedMissionId: "",
    reservedClientName: "",
    lastUpdatedAt: nowIso,
  };

  persistInventoryLots([newLot, ...currentLots]);
  return newLot;
}

export function updateInventoryLotSellPriceInStore(
  lotId: string,
  defaultSellPrice: number
): InventoryLot | null {
  const currentLots = getInventoryLotsSnapshot();
  const cleanPrice = Math.round(Math.max(0, defaultSellPrice));
  const nowIso = new Date().toISOString();
  let updated: InventoryLot | null = null;
  const nextLots = currentLots.map((lot) => {
    if (lot.id !== lotId) return lot;
    updated = {
      ...lot,
      defaultSellPrice: cleanPrice,
      lastUpdatedAt: nowIso,
    };
    return updated;
  });
  if (updated) {
    persistInventoryLots(nextLots);
  }
  return updated;
}