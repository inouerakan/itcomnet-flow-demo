import { z } from "zod";
import {
  TAX_OPTIONS,
  UOM_OPTIONS,
  type CategoryFilter,
  type InvoiceLineDraft,
} from "./data";

export const PO_CATEGORY_OPTIONS = ["ICT", "MS", "FOA", "General"] as const;
export type PoCategory = (typeof PO_CATEGORY_OPTIONS)[number];

export const PO_PAYMENT_STATUS = ["paid", "unpaid"] as const;
export type PoPaymentStatus = (typeof PO_PAYMENT_STATUS)[number];

export const PO_UOM_OPTIONS = UOM_OPTIONS;

export const purchaseLineDraftSchema = z.object({
  id: z.string(),
  itemName: z.string().trim().min(1, "Item name on purchase lines is required"),
  sku: z.string().trim().optional().default(""),
  category: z.enum(PO_CATEGORY_OPTIONS),
  quantity: z.number().min(1, "Purchase quantity must be at least 1"),
  uom: z.string().trim().min(1),
  buyUnitPrice: z
    .number()
    .positive("Buy unit price must be greater than Rp 0"),
  taxes: z.array(z.string()).default(["PPN 11%"]),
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
  lines: z
    .array(purchaseLineDraftSchema)
    .min(1, "At least 1 item line is required"),
});

export const purchaseOrderRecordSchema = purchaseOrderDraftSchema.extend({
  id: z.string(),
  poNo: z.string().min(1),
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
  initialQty: z.number().min(0),
  remainingQty: z.number().min(0),
  soldQty: z.number().min(0).default(0),
  paymentStatus: z.enum(PO_PAYMENT_STATUS).default("paid"),
  lastUpdatedAt: z.string(),
});

export type PurchaseLineDraft = z.infer<typeof purchaseLineDraftSchema>;
export type PurchaseOrderDraft = z.infer<typeof purchaseOrderDraftSchema>;
export type PurchaseOrderRecord = z.infer<typeof purchaseOrderRecordSchema>;
export type InventoryLot = z.infer<typeof inventoryLotSchema>;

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

export function computePurchaseTotals(lines: readonly PurchaseLineDraft[]): {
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

  const order: PurchaseOrderRecord = {
    ...draft,
    id: poId,
    poNo,
    untaxedTotal: totals.untaxedTotal,
    taxTotal: totals.taxTotal,
    grandTotal: totals.grandTotal,
    createdAt: nowIso,
  };

  const lots: InventoryLot[] = draft.lines.map((line, index) => ({
    id: `${poId}-lot-${index + 1}-${line.id}`,
    source: "po",
    poId,
    poNo,
    purchaseDate: draft.purchaseDate,
    supplier: draft.supplier.trim(),
    itemName: line.itemName.trim(),
    sku: line.sku.trim(),
    category: line.category,
    uom: line.uom,
    buyUnitPrice: Math.round(line.buyUnitPrice),
    initialQty: line.quantity,
    remainingQty: line.quantity,
    soldQty: 0,
    paymentStatus: draft.paymentStatus,
    lastUpdatedAt: nowIso,
  }));

  return { order, lots };
}

function inferPoCategoryFromInvoiceLine(line: InvoiceLineDraft): PoCategory {
  const hay = `${line.analyticAccount} ${line.account}`.toUpperCase();
  if (hay.includes("ICT")) return "ICT";
  if (hay.includes("MANAGED") || hay.includes("MS")) return "MS";
  if (hay.includes("FIBER") || hay.includes("FOA")) return "FOA";
  return "General";
}

function normalizeStockKey(value: string): string {
  return value.replace(/\s+/g, " ").trim().toUpperCase();
}

export function applyInvoiceToInventoryLots(
  currentLots: readonly InventoryLot[],
  invoiceLines: readonly InvoiceLineDraft[],
  invNo: string,
  invDate: string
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
    lot.remainingQty > 0
      ? `Stock: ${lot.remainingQty} ${lot.uom}`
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

function persistPurchaseOrders(orders: PurchaseOrderRecord[]) {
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

function persistInventoryLots(lots: InventoryLot[]) {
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
  persistInventoryLots([...lots, ...currentLots]);
  return { order, addedLots: lots };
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
  invDate: string
): { deductedCount: number; manualRecordedCount: number } {
  const currentLots = getInventoryLotsSnapshot();
  const { nextLots, deductedCount, manualRecordedCount } =
    applyInvoiceToInventoryLots(currentLots, invoiceLines, invNo, invDate);
  persistInventoryLots(nextLots);
  return { deductedCount, manualRecordedCount };
}
