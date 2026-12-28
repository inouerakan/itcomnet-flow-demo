import { z } from "zod";
import { getInvoiceStatusMeta, type InvoiceRecord } from "./data";
import {
  MISSION_DIVISION_OPTIONS,
  getMissionOrdersSnapshot,
  persistMissionOrders,
  type MissionDivision,
  type MissionOrderRecord,
} from "./mission-orders";
import {
  buildPurchaseOrderAndLots,
  getInventoryLotsSnapshot,
  getPurchaseOrdersSnapshot,
  persistInventoryLots,
  persistPurchaseOrders,
  purchaseOrderDraftSchema,
  type InventoryLot,
  type PurchaseOrderRecord,
} from "./purchasing-inventory";

/* ═══════════════════════════════════════════════════════════════════════
   B2B & ORDER MANAGEMENT — FRONTEND-ONLY SIMULATION STORE
   Uses localStorage + useSyncExternalStore (matching existing portal stores).
   Does not alter backend, API, DB, .env, or existing core domain schemas.
   ═══════════════════════════════════════════════════════════════════════ */

export const B2B_ROLES = ["all", "sales", "procurement", "finance"] as const;
export type B2bRole = (typeof B2B_ROLES)[number];

export const B2B_ROLE_LABELS: Record<B2bRole, string> = {
  all: "All",
  sales: "Sales",
  procurement: "Pengadaan",
  finance: "Keuangan",
};

export const PROSPECT_STATUSES = ["prospek", "client"] as const;
export type ProspectStatus = (typeof PROSPECT_STATUSES)[number];

export const prospectSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(1, "Nama client / prospek wajib diisi"),
  status: z.enum(PROSPECT_STATUSES).default("prospek"),
  picName: z.string().trim().optional().default(""),
  contact: z.string().trim().optional().default(""),
  division: z.enum(MISSION_DIVISION_OPTIONS).default("ICT"),
  notes: z.string().trim().optional().default(""),
  createdAt: z.string(),
});

export type ProspectRecord = z.infer<typeof prospectSchema>;

export const SPH_STATUSES = ["draft", "sent", "po_received"] as const;
export type SphStatus = (typeof SPH_STATUSES)[number];

export const simulationOrderMetaSchema = z.object({
  missionId: z.string(),
  sphNo: z.string().optional().default(""),
  sphStatus: z.enum(SPH_STATUSES).optional().default("draft"),
  sphSentAt: z.string().optional().default(""),
  poReceivedAt: z.string().optional().default(""),
  qcPassed: z.boolean().optional().default(false),
  qcPassedAt: z.string().optional().default(""),
  sjNo: z.string().optional().default(""),
  sjIssuedAt: z.string().optional().default(""),
  deliveryPic: z.string().optional().default(""),
  deliveredAt: z.string().optional().default(""),
  financeConfirmedAt: z.string().optional().default(""),
  isDemo: z.boolean().optional().default(false),
});

export type SimulationOrderMeta = z.infer<typeof simulationOrderMetaSchema>;
export type SimulationOrderMetaMap = Record<string, SimulationOrderMeta>;

const ROLE_STORAGE_KEY = "itcom-portal-b2b-role";
const ROLE_EVENT = "itcom-portal-b2b-role-change";
let roleMemoryFallback: B2bRole = "all";

const PROSPECTS_STORAGE_KEY = "itcom-portal-b2b-prospects";
const PROSPECTS_EVENT = "itcom-portal-b2b-prospects-change";
const EMPTY_PROSPECTS: ProspectRecord[] = [];
let prospectsMemoryFallback: ProspectRecord[] = EMPTY_PROSPECTS;
let cachedRawProspects: string | null = null;
let cachedParsedProspects: ProspectRecord[] = EMPTY_PROSPECTS;

const ORDER_META_STORAGE_KEY = "itcom-portal-b2b-order-meta";
const ORDER_META_EVENT = "itcom-portal-b2b-order-meta-change";
const EMPTY_ORDER_META: SimulationOrderMetaMap = {};
let orderMetaMemoryFallback: SimulationOrderMetaMap = EMPTY_ORDER_META;
let cachedRawOrderMeta: string | null = null;
let cachedParsedOrderMeta: SimulationOrderMetaMap = EMPTY_ORDER_META;

export const DEMO_IDS = {
  stockPoMikrotikId: "sim-po-stock-mikrotik",
  stockPoCiscoId: "sim-po-stock-cisco",
  missionOkId: "sim-mission-stock-ok-001",
  missionShortId: "sim-mission-stock-short-002",
  prospectIds: [
    "sim-prospect-al-ihsan",
    "sim-prospect-karya-tel",
    "sim-prospect-nusantara",
  ],
} as const;

/* ── Role Store ─────────────────────────────────────────────────────── */

export function subscribeB2bRole(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(ROLE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(ROLE_EVENT, callback);
  };
}

export function getB2bRoleSnapshot(): B2bRole {
  try {
    const raw = window.localStorage.getItem(ROLE_STORAGE_KEY);
    if (raw && (B2B_ROLES as readonly string[]).includes(raw)) {
      return raw as B2bRole;
    }
    return "all";
  } catch {
    return roleMemoryFallback;
  }
}

export function getB2bRoleServerSnapshot(): B2bRole {
  return "all";
}

export function persistB2bRole(role: B2bRole) {
  roleMemoryFallback = role;
  try {
    window.localStorage.setItem(ROLE_STORAGE_KEY, role);
  } catch {
    // Fallback relies on memory
  }
  window.dispatchEvent(new Event(ROLE_EVENT));
}

/* ── Prospects Store (Step 1) ───────────────────────────────────────── */

export function subscribeProspects(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(PROSPECTS_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(PROSPECTS_EVENT, callback);
  };
}

export function getProspectsSnapshot(): ProspectRecord[] {
  try {
    const raw = window.localStorage.getItem(PROSPECTS_STORAGE_KEY);
    if (!raw) return EMPTY_PROSPECTS;
    if (raw === cachedRawProspects) return cachedParsedProspects;
    const parsed = z.array(prospectSchema).safeParse(JSON.parse(raw));
    cachedRawProspects = raw;
    cachedParsedProspects = parsed.success ? parsed.data : EMPTY_PROSPECTS;
    return cachedParsedProspects;
  } catch {
    return prospectsMemoryFallback;
  }
}

export function getProspectsServerSnapshot(): ProspectRecord[] {
  return EMPTY_PROSPECTS;
}

export function persistProspects(next: ProspectRecord[]) {
  prospectsMemoryFallback = next;
  const serialized = JSON.stringify(next);
  cachedRawProspects = serialized;
  cachedParsedProspects = next;
  try {
    window.localStorage.setItem(PROSPECTS_STORAGE_KEY, serialized);
  } catch {
    // Fallback relies on memory
  }
  window.dispatchEvent(new Event(PROSPECTS_EVENT));
}

export function addProspectToStore(input: {
  name: string;
  status: ProspectStatus;
  picName?: string;
  contact?: string;
  division: MissionDivision;
  notes?: string;
}): ProspectRecord {
  const cleanName = input.name.replace(/\s+/g, " ").trim();
  const current = getProspectsSnapshot();
  const existing = current.find(
    (p) => p.name.trim().toUpperCase() === cleanName.toUpperCase()
  );
  if (existing) {
    const updated: ProspectRecord = {
      ...existing,
      status: input.status,
      picName: input.picName?.trim() ?? existing.picName,
      contact: input.contact?.trim() ?? existing.contact,
      division: input.division,
      notes: input.notes?.trim() ?? existing.notes,
    };
    persistProspects([
      updated,
      ...current.filter((p) => p.id !== existing.id),
    ]);
    return updated;
  }

  const record: ProspectRecord = {
    id: `prs-${Date.now()}-${current.length + 1}`,
    name: cleanName,
    status: input.status,
    picName: input.picName?.trim() ?? "",
    contact: input.contact?.trim() ?? "",
    division: input.division,
    notes: input.notes?.trim() ?? "",
    createdAt: new Date().toISOString().slice(0, 10),
  };
  persistProspects([record, ...current]);
  return record;
}

export function promoteProspectToClient(name: string) {
  const normalized = name.replace(/\s+/g, " ").trim().toUpperCase();
  if (!normalized) return;
  const current = getProspectsSnapshot();
  let changed = false;
  const next = current.map((p) => {
    if (p.name.trim().toUpperCase() === normalized && p.status !== "client") {
      changed = true;
      return { ...p, status: "client" as const };
    }
    return p;
  });
  if (changed) persistProspects(next);
}

/* ── Order Simulation Metadata Store (SPH, QC, SJ, Beres, Konfirmasi) ─ */

export function subscribeOrderMeta(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(ORDER_META_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(ORDER_META_EVENT, callback);
  };
}

export function getOrderMetaSnapshot(): SimulationOrderMetaMap {
  try {
    const raw = window.localStorage.getItem(ORDER_META_STORAGE_KEY);
    if (!raw) return EMPTY_ORDER_META;
    if (raw === cachedRawOrderMeta) return cachedParsedOrderMeta;
    const parsed = z
      .record(z.string(), simulationOrderMetaSchema)
      .safeParse(JSON.parse(raw));
    cachedRawOrderMeta = raw;
    cachedParsedOrderMeta = parsed.success ? parsed.data : EMPTY_ORDER_META;
    return cachedParsedOrderMeta;
  } catch {
    return orderMetaMemoryFallback;
  }
}

export function getOrderMetaServerSnapshot(): SimulationOrderMetaMap {
  return EMPTY_ORDER_META;
}

export function persistOrderMeta(next: SimulationOrderMetaMap) {
  orderMetaMemoryFallback = next;
  const serialized = JSON.stringify(next);
  cachedRawOrderMeta = serialized;
  cachedParsedOrderMeta = next;
  try {
    window.localStorage.setItem(ORDER_META_STORAGE_KEY, serialized);
  } catch {
    // Fallback relies on memory
  }
  window.dispatchEvent(new Event(ORDER_META_EVENT));
}

export function upsertOrderMeta(
  missionId: string,
  patch: Partial<Omit<SimulationOrderMeta, "missionId">>
): SimulationOrderMeta {
  const current = getOrderMetaSnapshot();
  const existing = current[missionId] ?? {
    missionId,
    sphNo: "",
    sphStatus: "draft" as const,
    sphSentAt: "",
    poReceivedAt: "",
    qcPassed: false,
    qcPassedAt: "",
    sjNo: "",
    sjIssuedAt: "",
    deliveryPic: "",
    deliveredAt: "",
    financeConfirmedAt: "",
    isDemo: false,
  };
  const updated: SimulationOrderMeta = {
    ...existing,
    ...patch,
    missionId,
  };
  persistOrderMeta({
    ...current,
    [missionId]: updated,
  });
  return updated;
}

export function generateSphNo(existingCount: number, dateIso?: string): string {
  const datePart = (dateIso || new Date().toISOString().slice(0, 10))
    .slice(2, 7)
    .replace("-", "");
  const seq = String(existingCount + 1).padStart(3, "0");
  return `SPH/2026/${datePart.slice(2) || "12"}/${seq}`;
}

export function generateSjNo(existingCount: number, dateIso?: string): string {
  const datePart = (dateIso || new Date().toISOString().slice(0, 10))
    .slice(2, 7)
    .replace("-", "");
  const seq = String(existingCount + 1).padStart(3, "0");
  return `SJ/2026/${datePart.slice(2) || "12"}/${seq}`;
}

/* ── Flow State Derivation (Steps 1–13 & SELESAI) ───────────────────── */

export type B2bBranchKind = "unknown" | "stock_sufficient" | "stock_shortfall";

export interface B2bOrderFlowState {
  branch: B2bBranchKind;
  hasSupplierPo: boolean;
  linkedDraftPo: PurchaseOrderRecord | null;
  linkedSupplierPos: PurchaseOrderRecord[];
  allSupplierPosPaid: boolean;
  allSupplierPosReceived: boolean;
  supplierPoTotal: number;
  linkedInvoice: InvoiceRecord | null;
  clientInvoicePaid: boolean;
  clientInvoiceIssued: boolean;
  sphStatus: SphStatus;
  hasSj: boolean;
  isBeres: boolean;
  isFinanceConfirmed: boolean;
  step13Required: boolean;
  isFinished: boolean;
  currentStepNumber: number;
  currentStepLabel: string;
}

export function deriveB2bOrderFlowState(params: {
  mission: MissionOrderRecord;
  meta?: SimulationOrderMeta;
  purchaseOrders: readonly PurchaseOrderRecord[];
  invoices: readonly InvoiceRecord[];
}): B2bOrderFlowState {
  const { mission, meta, purchaseOrders, invoices } = params;

  const relatedPos = purchaseOrders.filter(
    (po) => po.missionOrderId === mission.id
  );
  const linkedDraftPo = relatedPos.find((po) => po.isDraftRequest) ?? null;
  const linkedSupplierPos = relatedPos.filter((po) => !po.isDraftRequest);

  const hasShortfallLine = mission.lines.some(
    (line) => line.kind === "goods" && (line.qtyShortfall ?? 0) > 0
  );
  const hasSupplierPo =
    linkedSupplierPos.length > 0 || linkedDraftPo !== null || hasShortfallLine;

  let branch: B2bBranchKind = "unknown";
  if (mission.status !== "draft" && mission.status !== "cancelled") {
    branch = hasSupplierPo ? "stock_shortfall" : "stock_sufficient";
  }

  const allSupplierPosReceived =
    linkedSupplierPos.length > 0 &&
    linkedSupplierPos.every((po) => po.deliveryStatus === "received");
  const allSupplierPosPaid =
    linkedSupplierPos.length > 0 &&
    linkedSupplierPos.every((po) => po.paymentStatus === "paid");
  const supplierPoTotal = linkedSupplierPos.reduce(
    (sum, po) => sum + po.grandTotal,
    0
  );

  const linkedInvoice = mission.convertedInvoiceNo
    ? invoices.find((inv) => inv.invNo === mission.convertedInvoiceNo) ?? null
    : null;
  const clientInvoiceIssued = Boolean(linkedInvoice);
  const clientInvoicePaid = linkedInvoice
    ? getInvoiceStatusMeta(linkedInvoice).label === "Lunas"
    : false;

  const sphStatus: SphStatus =
    mission.status !== "draft"
      ? "po_received"
      : meta?.sphStatus === "sent"
        ? "sent"
        : meta?.sphStatus === "po_received"
          ? "po_received"
          : "draft";

  const hasSj =
    Boolean(meta?.sjNo) ||
    mission.status === "on_progress" ||
    mission.status === "completed" ||
    mission.status === "invoiced";
  const isBeres = mission.status === "completed" || mission.status === "invoiced";
  const isFinanceConfirmed = Boolean(meta?.financeConfirmedAt) || clientInvoiceIssued;

  const step13Required = branch === "stock_shortfall" && linkedSupplierPos.length > 0;
  const step13Done = !step13Required || allSupplierPosPaid;
  const isFinished = isBeres && clientInvoicePaid && step13Done;

  let currentStepNumber = 3;
  let currentStepLabel = "Step 3 — Draft SPH";

  if (mission.status === "cancelled") {
    currentStepNumber = 0;
    currentStepLabel = "Dibatalkan";
  } else if (isFinished) {
    currentStepNumber = 14;
    currentStepLabel = "SELESAI (Laporan Keuangan)";
  } else if (clientInvoicePaid && step13Required && !allSupplierPosPaid) {
    currentStepNumber = 13;
    currentStepLabel = "Step 13 — Bayar Tagihan Supplier";
  } else if (clientInvoiceIssued && !clientInvoicePaid) {
    currentStepNumber = 12;
    currentStepLabel = "Step 12 — Terima & Catat Pembayaran";
  } else if (mission.status === "completed" && isFinanceConfirmed) {
    currentStepNumber = 11;
    currentStepLabel = "Step 11 — Terbitkan Invoice";
  } else if (mission.status === "completed") {
    currentStepNumber = 10;
    currentStepLabel = "Step 10 — Konfirmasi 'Beres' di Keuangan";
  } else if (mission.status === "on_progress") {
    currentStepNumber = 9;
    currentStepLabel = "Step 9 — Kirim Barang & Tandai 'Beres'";
  } else if (mission.status === "ready_to_install") {
    currentStepNumber = 8;
    currentStepLabel = "Step 8 — Siapkan Barang & Buat SJ";
  } else if (mission.status === "waiting_procurement") {
    if (linkedDraftPo || linkedSupplierPos.length === 0) {
      currentStepNumber = 6;
      currentStepLabel = "Step 6 — Buat PO ke Supplier";
    } else {
      currentStepNumber = 7;
      currentStepLabel = "Step 7 — Terima & Cek Barang (QC)";
    }
  } else if (sphStatus === "sent") {
    currentStepNumber = 4;
    currentStepLabel = "Step 4 — Terima PO Client";
  } else {
    currentStepNumber = 3;
    currentStepLabel = "Step 3 — Kirim SPH";
  }

  return {
    branch,
    hasSupplierPo,
    linkedDraftPo,
    linkedSupplierPos,
    allSupplierPosPaid,
    allSupplierPosReceived,
    supplierPoTotal,
    linkedInvoice,
    clientInvoicePaid,
    clientInvoiceIssued,
    sphStatus,
    hasSj,
    isBeres,
    isFinanceConfirmed,
    step13Required,
    isFinished,
    currentStepNumber,
    currentStepLabel,
  };
}

/* ── Estimate HPP Helper (Step 2) ───────────────────────────────────── */

export interface WarehouseStockHppInfo {
  itemName: string;
  sku: string;
  uom: string;
  availableQty: number;
  reservedQty: number;
  avgHpp: number;
  latestHpp: number;
}

export function buildWarehouseCatalogWithHpp(
  lots: readonly InventoryLot[]
): WarehouseStockHppInfo[] {
  const map = new Map<
    string,
    {
      itemName: string;
      sku: string;
      uom: string;
      availableQty: number;
      reservedQty: number;
      weightedSum: number;
      weightedQty: number;
      latestHpp: number;
      latestDate: string;
    }
  >();

  for (const lot of lots) {
    if (lot.source !== "po") continue;
    const key = lot.itemName.replace(/\s+/g, " ").trim().toUpperCase();
    const avail = lot.allocationStatus === "available" ? lot.remainingQty : 0;
    const resv = lot.allocationStatus === "reserved" ? lot.remainingQty : 0;
    const weight = Math.max(lot.remainingQty, lot.initialQty > 0 ? 1 : 0);

    const existing = map.get(key);
    if (!existing) {
      map.set(key, {
        itemName: lot.itemName,
        sku: lot.sku,
        uom: lot.uom,
        availableQty: avail,
        reservedQty: resv,
        weightedSum: lot.buyUnitPrice * weight,
        weightedQty: weight,
        latestHpp: lot.buyUnitPrice,
        latestDate: lot.purchaseDate,
      });
    } else {
      existing.availableQty += avail;
      existing.reservedQty += resv;
      existing.weightedSum += lot.buyUnitPrice * weight;
      existing.weightedQty += weight;
      if (!existing.sku && lot.sku) existing.sku = lot.sku;
      if (lot.purchaseDate >= existing.latestDate && lot.buyUnitPrice > 0) {
        existing.latestDate = lot.purchaseDate;
        existing.latestHpp = lot.buyUnitPrice;
      }
    }
  }

  return Array.from(map.values())
    .map((entry) => ({
      itemName: entry.itemName,
      sku: entry.sku,
      uom: entry.uom,
      availableQty: entry.availableQty,
      reservedQty: entry.reservedQty,
      avgHpp:
        entry.weightedQty > 0
          ? Math.round(entry.weightedSum / entry.weightedQty)
          : entry.latestHpp,
      latestHpp: entry.latestHpp,
    }))
    .sort((a, b) => a.itemName.localeCompare(b.itemName));
}

/* ── Demo Data Seeder (Button-only, safe & idempotent) ──────────────── */

export function hasB2bDemoData(
  missions: readonly MissionOrderRecord[],
  metaMap: SimulationOrderMetaMap
): boolean {
  return missions.some(
    (m) =>
      m.id === DEMO_IDS.missionOkId ||
      m.id === DEMO_IDS.missionShortId ||
      Boolean(metaMap[m.id]?.isDemo)
  );
}

export function seedB2bSimulationDemoData(): {
  prospectsAdded: number;
  stockLotsAdded: number;
  missionsAdded: number;
} {
  const nowIso = new Date().toISOString();
  const today = nowIso.slice(0, 10);

  // 1. Prospects (Step 1)
  const existingProspects = getProspectsSnapshot();
  const demoProspects: ProspectRecord[] = [
    {
      id: DEMO_IDS.prospectIds[0],
      name: "RSUD Al-Ihsan Jawa Barat",
      status: "client",
      picName: "Budi Santoso",
      contact: "0812-2201-4401",
      division: "ICT",
      notes: "Client aktif — skenario Stok Cukup",
      createdAt: today,
    },
    {
      id: DEMO_IDS.prospectIds[1],
      name: "PT Karya Telekomunikasi Bandung",
      status: "prospek",
      picName: "Rina Marlina",
      contact: "0813-9901-7820",
      division: "ICT",
      notes: "Prospek kebutuhan switch — skenario Stok Tidak Cukup",
      createdAt: today,
    },
    {
      id: DEMO_IDS.prospectIds[2],
      name: "PT Nusantara Fiber Mandiri",
      status: "prospek",
      picName: "Dedi Kurniawan",
      contact: "0811-2345-6709",
      division: "FOA",
      notes: "Prospek baru untuk simulasi tambah SPH dari nol",
      createdAt: today,
    },
  ];
  const existingProspectIds = new Set(existingProspects.map((p) => p.id));
  const missingProspects = demoProspects.filter(
    (p) => !existingProspectIds.has(p.id)
  );
  if (missingProspects.length > 0) {
    persistProspects([...missingProspects, ...existingProspects]);
  }

  // 2. Initial Warehouse Stock & Opening POs (Step 2 & Step 5)
  const existingOrders = getPurchaseOrdersSnapshot();
  const existingLots = getInventoryLotsSnapshot();
  const newOrders: PurchaseOrderRecord[] = [];
  const newLots: InventoryLot[] = [];

  if (!existingOrders.some((o) => o.id === DEMO_IDS.stockPoMikrotikId)) {
    const built = buildPurchaseOrderAndLots(
      purchaseOrderDraftSchema.parse({
        poNo: "PO/SIM/AWAL/001",
        purchaseDate: today,
        supplier: "PT Distribusi Jaringan Nusantara",
        paymentStatus: "paid",
        category: "ICT",
        reference: "OPENING-STOCK-SIM",
        notes: "Stok awal simulasi (MikroTik — skenario stok cukup)",
        markReceivedNow: true,
        lines: [
          {
            id: "sim-line-mt-1",
            itemName: "MikroTik RB4011iGS+RM",
            sku: "MT-RB4011",
            category: "ICT",
            quantity: 10,
            uom: "Unit(s)",
            buyUnitPrice: 3_100_000,
            taxes: [],
          },
        ],
      }),
      existingOrders.length
    );
    newOrders.push({ ...built.order, id: DEMO_IDS.stockPoMikrotikId });
    newLots.push(
      ...built.lots.map((l) => ({ ...l, poId: DEMO_IDS.stockPoMikrotikId }))
    );
  }

  if (!existingOrders.some((o) => o.id === DEMO_IDS.stockPoCiscoId)) {
    const built = buildPurchaseOrderAndLots(
      purchaseOrderDraftSchema.parse({
        poNo: "PO/SIM/AWAL/002",
        purchaseDate: today,
        supplier: "PT Mitra Hardware Bandung",
        paymentStatus: "paid",
        category: "ICT",
        reference: "OPENING-STOCK-SIM",
        notes: "Stok awal simulasi (Switch Cisco — hanya 2 unit, skenario kurang)",
        markReceivedNow: true,
        lines: [
          {
            id: "sim-line-cs-1",
            itemName: "Switch Cisco Catalyst 2960-X 24P",
            sku: "C2960X-24P",
            category: "ICT",
            quantity: 2,
            uom: "Unit(s)",
            buyUnitPrice: 6_500_000,
            taxes: [],
          },
        ],
      }),
      existingOrders.length + newOrders.length
    );
    newOrders.push({ ...built.order, id: DEMO_IDS.stockPoCiscoId });
    newLots.push(
      ...built.lots.map((l) => ({ ...l, poId: DEMO_IDS.stockPoCiscoId }))
    );
  }

  if (newOrders.length > 0) {
    persistPurchaseOrders([...newOrders, ...existingOrders]);
  }
  if (newLots.length > 0) {
    persistInventoryLots([...newLots, ...existingLots]);
  }

  // 3. Two Demo Orders (1 Stok Cukup, 1 Stok Tidak Cukup)
  const existingMissions = getMissionOrdersSnapshot();
  const existingMeta = getOrderMetaSnapshot();
  const newMissions: MissionOrderRecord[] = [];
  const nextMeta: SimulationOrderMetaMap = { ...existingMeta };

  if (!existingMissions.some((m) => m.id === DEMO_IDS.missionOkId)) {
    newMissions.push({
      id: DEMO_IDS.missionOkId,
      missionNo: "SM/2026/12/SIM-1",
      clientPoNo: "PO-SIM-OK-001",
      clientPoAttachmentName: "",
      clientPoAttachmentDataUrl: "",
      clientName: "RSUD Al-Ihsan Jawa Barat",
      projectName: "Upgrade Router Core (Simulasi Stok Cukup)",
      projectSite: "Baleendah, Bandung",
      division: "ICT",
      salesPerson: "Ardian",
      requestDate: today,
      targetDeadline: "",
      notes: "Skenario 1: Butuh 4 unit, stok gudang 10 unit (CUKUP → tanpa PO Supplier).",
      status: "draft",
      progressNotes: "",
      takenAt: "",
      completedAt: "",
      convertedInvoiceNo: "",
      createdAt: nowIso,
      updatedAt: nowIso,
      lines: [
        {
          id: "sim-m1-line-1",
          kind: "goods",
          itemName: "MikroTik RB4011iGS+RM",
          sku: "MT-RB4011",
          uom: "Unit(s)",
          qtyRequested: 4,
          unitSellPrice: 4_500_000,
          qtyReserved: 0,
          qtyShortfall: 4,
          reservedLotIds: [],
          linkedPoId: "",
        },
      ],
    });
    nextMeta[DEMO_IDS.missionOkId] = {
      missionId: DEMO_IDS.missionOkId,
      sphNo: "SPH/2026/12/001",
      sphStatus: "draft",
      sphSentAt: "",
      poReceivedAt: "",
      qcPassed: false,
      qcPassedAt: "",
      sjNo: "",
      sjIssuedAt: "",
      deliveryPic: "",
      deliveredAt: "",
      financeConfirmedAt: "",
      isDemo: true,
    };
  }

  if (!existingMissions.some((m) => m.id === DEMO_IDS.missionShortId)) {
    newMissions.push({
      id: DEMO_IDS.missionShortId,
      missionNo: "SM/2026/12/SIM-2",
      clientPoNo: "PO-SIM-PO-002",
      clientPoAttachmentName: "",
      clientPoAttachmentDataUrl: "",
      clientName: "PT Karya Telekomunikasi Bandung",
      projectName: "Pengadaan Switch Distribusi (Simulasi Stok Kurang)",
      projectSite: "Soekarno-Hatta, Bandung",
      division: "ICT",
      salesPerson: "Ronald Prakoso Putra",
      requestDate: today,
      targetDeadline: "",
      notes: "Skenario 2: Butuh 5 unit, stok gudang 2 unit (KURANG 3 → memicu PO Supplier & Step 13).",
      status: "draft",
      progressNotes: "",
      takenAt: "",
      completedAt: "",
      convertedInvoiceNo: "",
      createdAt: nowIso,
      updatedAt: nowIso,
      lines: [
        {
          id: "sim-m2-line-1",
          kind: "goods",
          itemName: "Switch Cisco Catalyst 2960-X 24P",
          sku: "C2960X-24P",
          uom: "Unit(s)",
          qtyRequested: 5,
          unitSellPrice: 9_200_000,
          qtyReserved: 0,
          qtyShortfall: 5,
          reservedLotIds: [],
          linkedPoId: "",
        },
      ],
    });
    nextMeta[DEMO_IDS.missionShortId] = {
      missionId: DEMO_IDS.missionShortId,
      sphNo: "SPH/2026/12/002",
      sphStatus: "sent",
      sphSentAt: nowIso,
      poReceivedAt: "",
      qcPassed: false,
      qcPassedAt: "",
      sjNo: "",
      sjIssuedAt: "",
      deliveryPic: "",
      deliveredAt: "",
      financeConfirmedAt: "",
      isDemo: true,
    };
  }

  if (newMissions.length > 0) {
    persistMissionOrders([...newMissions, ...existingMissions]);
    persistOrderMeta(nextMeta);
  }

  return {
    prospectsAdded: missingProspects.length,
    stockLotsAdded: newLots.length,
    missionsAdded: newMissions.length,
  };
}

export function resetB2bSimulationDemoData() {
  const demoMissionIds = new Set<string>([
    DEMO_IDS.missionOkId,
    DEMO_IDS.missionShortId,
  ]);
  const demoPoIds = new Set<string>([
    DEMO_IDS.stockPoMikrotikId,
    DEMO_IDS.stockPoCiscoId,
  ]);
  const demoProspectIds = new Set<string>(DEMO_IDS.prospectIds);

  const currentMissions = getMissionOrdersSnapshot();
  const currentMeta = getOrderMetaSnapshot();
  for (const [id, meta] of Object.entries(currentMeta)) {
    if (meta.isDemo) demoMissionIds.add(id);
  }

  const nextMissions = currentMissions.filter((m) => !demoMissionIds.has(m.id));
  const currentOrders = getPurchaseOrdersSnapshot();
  const removedPoIds = new Set<string>(demoPoIds);
  for (const po of currentOrders) {
    if (po.missionOrderId && demoMissionIds.has(po.missionOrderId)) {
      removedPoIds.add(po.id);
    }
  }
  const nextOrders = currentOrders.filter((po) => !removedPoIds.has(po.id));
  const nextLots = getInventoryLotsSnapshot().filter(
    (lot) =>
      !removedPoIds.has(lot.poId) &&
      !(lot.reservedMissionId && demoMissionIds.has(lot.reservedMissionId))
  );
  const nextProspects = getProspectsSnapshot().filter(
    (p) => !demoProspectIds.has(p.id)
  );
  const nextMeta: SimulationOrderMetaMap = {};
  for (const [id, meta] of Object.entries(currentMeta)) {
    if (!demoMissionIds.has(id)) nextMeta[id] = meta;
  }

  persistMissionOrders(nextMissions);
  persistPurchaseOrders(nextOrders);
  persistInventoryLots(nextLots);
  persistProspects(nextProspects);
  persistOrderMeta(nextMeta);
  return seedB2bSimulationDemoData();
}
