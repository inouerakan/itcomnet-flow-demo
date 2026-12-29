import { z } from "zod";
import { getInvoiceStatusMeta, type InvoiceRecord } from "./data";
import {
  getManualCashflowSnapshot,
  persistManualCashflow,
  type ManualCashflowEntry,
} from "./manual-cashflow";
import {
  MISSION_DIVISION_OPTIONS,
  getMissionOrdersSnapshot,
  persistMissionOrders,
  type MissionDivision,
  type MissionOrderLine,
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
  procurement: "Procurement",
  finance: "Finance",
};

export const PROSPECT_STATUSES = ["prospek", "client"] as const;
export type ProspectStatus = (typeof PROSPECT_STATUSES)[number];

export const CLIENT_TYPES = ["regular", "contract"] as const;
export type ClientType = (typeof CLIENT_TYPES)[number];

export const HANDOVER_DOC_TYPES = ["bast", "basp", "both"] as const;
export type HandoverDocType = (typeof HANDOVER_DOC_TYPES)[number];

export const WORKFLOW_TYPES = [
  "project_survey",
  "direct_retail",
  "blanket_contract",
] as const;
export type WorkflowType = (typeof WORKFLOW_TYPES)[number];

export const WORKFLOW_TYPE_LABELS: Record<WorkflowType, string> = {
  project_survey: "Project w/ Survey",
  direct_retail: "Direct Retail",
  blanket_contract: "Blanket Contract",
};

export const MARGIN_APPROVAL_STATUSES = [
  "not_required",
  "pending_approval",
  "approved",
  "rejected",
] as const;
export type MarginApprovalStatus = (typeof MARGIN_APPROVAL_STATUSES)[number];

export const MIN_MARGIN_THRESHOLD_PCT = 20;

export const prospectSchema = z.object({
  id: z.string(),
  name: z.string().trim().min(1, "Client / prospect name is required"),
  status: z.enum(PROSPECT_STATUSES).default("prospek"),
  clientType: z.enum(CLIENT_TYPES).default("regular"),
  picName: z.string().trim().optional().default(""),
  contact: z.string().trim().optional().default(""),
  address: z.string().trim().optional().default(""),
  division: z.enum(MISSION_DIVISION_OPTIONS).default("ICT"),
  notes: z.string().trim().optional().default(""),
  createdAt: z.string(),
});

export type ProspectRecord = z.infer<typeof prospectSchema>;

export const clientOverrideSchema = z.object({
  clientType: z.enum(CLIENT_TYPES).optional(),
  address: z.string().trim().optional(),
  picName: z.string().trim().optional(),
  contact: z.string().trim().optional(),
  division: z.enum(MISSION_DIVISION_OPTIONS).optional(),
});

export type ClientOverride = z.infer<typeof clientOverrideSchema>;
export type ClientOverrideMap = Record<string, ClientOverride>;

export const SPH_STATUSES = ["draft", "sent", "po_received"] as const;
export type SphStatus = (typeof SPH_STATUSES)[number];

export const simulationOrderMetaSchema = z.object({
  missionId: z.string(),
  sphNo: z.string().optional().default(""),
  sphStatus: z.enum(SPH_STATUSES).optional().default("draft"),
  sphSentAt: z.string().optional().default(""),
  revisedCount: z.number().int().min(0).optional().default(0),
  revisedAt: z.string().optional().default(""),
  poReceivedAt: z.string().optional().default(""),
  qcPassed: z.boolean().optional().default(false),
  qcPassedAt: z.string().optional().default(""),
  sjNo: z.string().optional().default(""),
  sjIssuedAt: z.string().optional().default(""),
  deliveryPic: z.string().optional().default(""),
  deliveredAt: z.string().optional().default(""),
  handoverDocType: z.enum(HANDOVER_DOC_TYPES).optional(),
  bastNo: z.string().optional().default(""),
  baspNo: z.string().optional().default(""),
  handoverIssuedAt: z.string().optional().default(""),
  handoverNotes: z.string().optional().default(""),
  financeConfirmedAt: z.string().optional().default(""),
  isDemo: z.boolean().optional().default(false),
  workflowType: z.enum(WORKFLOW_TYPES).optional(),
  estimatedCogs: z.number().nonnegative().optional(),
  estimatedMarginPct: z.number().optional(),
  marginApprovalStatus: z.enum(MARGIN_APPROVAL_STATUSES).optional(),
  marginApprovedAt: z.string().optional(),
  marginRejectionNote: z.string().optional(),
  assignedSerialNumbers: z.record(z.string(), z.array(z.string())).optional(),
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

const CLIENT_OVERRIDES_STORAGE_KEY = "itcom-portal-b2b-client-overrides";
const CLIENT_OVERRIDES_EVENT = "itcom-portal-b2b-client-overrides-change";
const DEFAULT_CLIENT_OVERRIDES: ClientOverrideMap = {
  "INDONESIA COMNET PLUS, PT": {
    clientType: "contract",
    address: "Jl. PHH. Mustofa No. 39, Cibeunying Kidul, Bandung, Jawa Barat",
    division: "FOA",
  },
};
let clientOverridesMemoryFallback: ClientOverrideMap = DEFAULT_CLIENT_OVERRIDES;
let cachedRawClientOverrides: string | null = null;
let cachedParsedClientOverrides: ClientOverrideMap = DEFAULT_CLIENT_OVERRIDES;

const ORDER_META_STORAGE_KEY = "itcom-portal-b2b-order-meta";
const ORDER_META_EVENT = "itcom-portal-b2b-order-meta-change";
const EMPTY_ORDER_META: SimulationOrderMetaMap = {};
let orderMetaMemoryFallback: SimulationOrderMetaMap = EMPTY_ORDER_META;
let cachedRawOrderMeta: string | null = null;
let cachedParsedOrderMeta: SimulationOrderMetaMap = EMPTY_ORDER_META;

export const DEMO_IDS = {
  stockPoMikrotikId: "sim-po-stock-mikrotik",
  stockPoCiscoId: "sim-po-stock-cisco",
  stockPoUnifiId: "sim-po-stock-unifi",
  unpaidOverduePoId: "sim-po-unpaid-overdue",
  missionOkId: "sim-mission-stock-ok-001",
  missionShortId: "sim-mission-stock-short-002",
  missionLowMarginId: "sim-mission-low-margin-003",
  prospectIds: [
    "sim-prospect-al-ihsan",
    "sim-prospect-karya-tel",
    "sim-prospect-nusantara",
  ],
  manualCashInId: "sim-mcf-in-001",
  manualCashOutId: "sim-mcf-out-001",
  manualCashOutCogsId: "sim-mcf-out-cogs-002",
} as const;

export function normalizeClientKey(name: string): string {
  return name.replace(/\s+/g, " ").trim().toUpperCase();
}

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
  clientType?: ClientType;
  picName?: string;
  contact?: string;
  address?: string;
  division: MissionDivision;
  notes?: string;
}): ProspectRecord {
  const cleanName = input.name.replace(/\s+/g, " ").trim();
  const current = getProspectsSnapshot();
  const existing = current.find(
    (p) => normalizeClientKey(p.name) === normalizeClientKey(cleanName)
  );
  if (existing) {
    const updated: ProspectRecord = {
      ...existing,
      status: input.status,
      clientType: input.clientType ?? existing.clientType,
      picName: input.picName?.trim() ?? existing.picName,
      contact: input.contact?.trim() ?? existing.contact,
      address: input.address?.trim() ?? existing.address,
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
    clientType: input.clientType ?? "regular",
    picName: input.picName?.trim() ?? "",
    contact: input.contact?.trim() ?? "",
    address: input.address?.trim() ?? "",
    division: input.division,
    notes: input.notes?.trim() ?? "",
    createdAt: new Date().toISOString().slice(0, 10),
  };
  persistProspects([record, ...current]);
  return record;
}

export function updateProspectInStore(
  id: string,
  patch: Partial<Omit<ProspectRecord, "id" | "createdAt">>
): ProspectRecord | null {
  const current = getProspectsSnapshot();
  let updated: ProspectRecord | null = null;
  const next = current.map((p) => {
    if (p.id !== id) return p;
    updated = {
      ...p,
      ...patch,
      name: patch.name !== undefined ? patch.name.replace(/\s+/g, " ").trim() : p.name,
      address: patch.address !== undefined ? patch.address.trim() : p.address,
      picName: patch.picName !== undefined ? patch.picName.trim() : p.picName,
      contact: patch.contact !== undefined ? patch.contact.trim() : p.contact,
      notes: patch.notes !== undefined ? patch.notes.trim() : p.notes,
    };
    return updated;
  });
  if (updated) {
    persistProspects(next);
  }
  return updated;
}

export function promoteProspectToClient(name: string) {
  const normalized = normalizeClientKey(name);
  if (!normalized) return;
  const current = getProspectsSnapshot();
  let changed = false;
  const next = current.map((p) => {
    if (normalizeClientKey(p.name) === normalized && p.status !== "client") {
      changed = true;
      return { ...p, status: "client" as const };
    }
    return p;
  });
  if (changed) persistProspects(next);
}

/* ── Active Client Overrides Store (Addresses & Contract Flags) ─────── */

export function subscribeClientOverrides(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(CLIENT_OVERRIDES_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(CLIENT_OVERRIDES_EVENT, callback);
  };
}

export function getClientOverridesSnapshot(): ClientOverrideMap {
  try {
    const raw = window.localStorage.getItem(CLIENT_OVERRIDES_STORAGE_KEY);
    if (!raw) return DEFAULT_CLIENT_OVERRIDES;
    if (raw === cachedRawClientOverrides) return cachedParsedClientOverrides;
    const parsed = z
      .record(z.string(), clientOverrideSchema)
      .safeParse(JSON.parse(raw));
    cachedRawClientOverrides = raw;
    cachedParsedClientOverrides = parsed.success
      ? { ...DEFAULT_CLIENT_OVERRIDES, ...parsed.data }
      : DEFAULT_CLIENT_OVERRIDES;
    return cachedParsedClientOverrides;
  } catch {
    return clientOverridesMemoryFallback;
  }
}

export function getClientOverridesServerSnapshot(): ClientOverrideMap {
  return DEFAULT_CLIENT_OVERRIDES;
}

export function persistClientOverrides(next: ClientOverrideMap) {
  clientOverridesMemoryFallback = next;
  const serialized = JSON.stringify(next);
  cachedRawClientOverrides = serialized;
  cachedParsedClientOverrides = next;
  try {
    window.localStorage.setItem(CLIENT_OVERRIDES_STORAGE_KEY, serialized);
  } catch {
    // Fallback relies on memory
  }
  window.dispatchEvent(new Event(CLIENT_OVERRIDES_EVENT));
}

export function upsertClientOverride(
  clientName: string,
  patch: ClientOverride
): ClientOverride {
  const key = normalizeClientKey(clientName);
  const current = getClientOverridesSnapshot();
  const existing = current[key] ?? {};
  const updated: ClientOverride = {
    ...existing,
    ...patch,
    address: patch.address !== undefined ? patch.address.trim() : existing.address,
    picName: patch.picName !== undefined ? patch.picName.trim() : existing.picName,
    contact: patch.contact !== undefined ? patch.contact.trim() : existing.contact,
  };
  persistClientOverrides({
    ...current,
    [key]: updated,
  });
  return updated;
}

export function resolveClientMeta(
  clientName: string,
  prospects: readonly ProspectRecord[],
  overrides: ClientOverrideMap
): {
  address: string;
  clientType: ClientType;
  division?: MissionDivision;
  picName: string;
  contact: string;
} {
  const key = normalizeClientKey(clientName);
  const prospect = prospects.find((p) => normalizeClientKey(p.name) === key);
  const override = overrides[key];
  return {
    address: (override?.address || prospect?.address || "").trim(),
    clientType: override?.clientType ?? prospect?.clientType ?? "regular",
    division: override?.division ?? prospect?.division,
    picName: (override?.picName || prospect?.picName || "").trim(),
    contact: (override?.contact || prospect?.contact || "").trim(),
  };
}

/* ── Order Simulation Metadata Store (SPH, Revised, QC, DO, BAST/BASP) */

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
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(ORDER_META_EVENT));
  }
}

export function upsertOrderMeta(
  missionId: string,
  patch: Partial<Omit<SimulationOrderMeta, "missionId">>
): SimulationOrderMeta {
  const current = getOrderMetaSnapshot();
  const existing: SimulationOrderMeta = current[missionId] ?? {
    missionId,
    sphNo: "",
    sphStatus: "draft",
    sphSentAt: "",
    revisedCount: 0,
    revisedAt: "",
    poReceivedAt: "",
    qcPassed: false,
    qcPassedAt: "",
    sjNo: "",
    sjIssuedAt: "",
    deliveryPic: "",
    deliveredAt: "",
    bastNo: "",
    baspNo: "",
    handoverIssuedAt: "",
    handoverNotes: "",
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

export function approveOrderMargin(missionId: string): SimulationOrderMeta {
  return upsertOrderMeta(missionId, {
    marginApprovalStatus: "approved",
    marginApprovedAt: new Date().toISOString(),
    marginRejectionNote: "",
  });
}

export function rejectOrderMargin(
  missionId: string,
  reason?: string
): SimulationOrderMeta {
  return upsertOrderMeta(missionId, {
    marginApprovalStatus: "rejected",
    marginApprovedAt: "",
    marginRejectionNote:
      reason?.trim() || "Margin below 20% threshold — revise pricing or COGS.",
  });
}

export function calculateQuotationMargin(
  lines: ReadonlyArray<{
    qtyRequested: number;
    unitSellPrice: number;
    estimatedCost?: number;
  }>
): {
  estimatedValue: number;
  estimatedCogs: number;
  estimatedGrossProfit: number;
  marginPct: number | null;
  hasCogs: boolean;
} {
  let estimatedValue = 0;
  let estimatedCogs = 0;

  for (const line of lines) {
    const qty = Math.max(0, line.qtyRequested || 0);
    const sell = Math.max(0, line.unitSellPrice || 0);
    const cost = Math.max(0, line.estimatedCost ?? 0);
    estimatedValue += qty * sell;
    estimatedCogs += qty * cost;
  }

  const hasCogs = estimatedCogs > 0;
  const estimatedGrossProfit = estimatedValue - estimatedCogs;
  const marginPct = !hasCogs
    ? null
    : estimatedValue > 0
      ? (estimatedGrossProfit / estimatedValue) * 100
      : 0;

  return {
    estimatedValue,
    estimatedCogs,
    estimatedGrossProfit,
    marginPct,
    hasCogs,
  };
}

export function evaluateMarginGate(
  marginPct: number | null,
  hasCogs: boolean
): {
  requiresApproval: boolean;
  thresholdPct: number;
  status: MarginApprovalStatus;
} {
  if (!hasCogs || marginPct === null) {
    return {
      requiresApproval: false,
      thresholdPct: MIN_MARGIN_THRESHOLD_PCT,
      status: "not_required",
    };
  }
  if (marginPct < MIN_MARGIN_THRESHOLD_PCT) {
    return {
      requiresApproval: true,
      thresholdPct: MIN_MARGIN_THRESHOLD_PCT,
      status: "pending_approval",
    };
  }
  return {
    requiresApproval: false,
    thresholdPct: MIN_MARGIN_THRESHOLD_PCT,
    status: "not_required",
  };
}

export function generateReceiptNo(invNo: string): string {
  const trimmed = invNo.trim();
  if (/^INV\//i.test(trimmed)) {
    return trimmed.replace(/^INV\//i, "KW/");
  }
  if (/^INV-/i.test(trimmed)) {
    return trimmed.replace(/^INV-/i, "KW-");
  }
  return `KW/${trimmed}`;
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

export function generateBastNo(existingCount: number, dateIso?: string): string {
  const datePart = (dateIso || new Date().toISOString().slice(0, 10))
    .slice(2, 7)
    .replace("-", "");
  const seq = String(existingCount + 1).padStart(3, "0");
  return `BAST/2026/${datePart.slice(2) || "12"}/${seq}`;
}

export function generateBaspNo(existingCount: number, dateIso?: string): string {
  const datePart = (dateIso || new Date().toISOString().slice(0, 10))
    .slice(2, 7)
    .replace("-", "");
  const seq = String(existingCount + 1).padStart(3, "0");
  return `BASP/2026/${datePart.slice(2) || "12"}/${seq}`;
}

export function inferHandoverDocType(
  lines: readonly Pick<MissionOrderLine, "kind">[]
): HandoverDocType {
  const hasGoods = lines.some((l) => l.kind === "goods");
  const hasService = lines.some((l) => l.kind === "service");
  if (hasGoods && hasService) return "both";
  if (hasService) return "basp";
  return "bast";
}

/* ── Flow State Derivation (Steps 1–13 & COMPLETED) ─────────────────── */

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
  hasHandoverDocs: boolean;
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
  const hasHandoverDocs = Boolean(meta?.bastNo || meta?.baspNo);
  const isBeres = mission.status === "completed" || mission.status === "invoiced";
  const isFinanceConfirmed = Boolean(meta?.financeConfirmedAt) || clientInvoiceIssued;

  const step13Required = branch === "stock_shortfall" && linkedSupplierPos.length > 0;
  const step13Done = !step13Required || allSupplierPosPaid;
  const isFinished = isBeres && clientInvoicePaid && step13Done;

  let currentStepNumber = 3;
  let currentStepLabel = "Step 3 — Draft Quotation";

  if (mission.status === "cancelled") {
    currentStepNumber = 0;
    currentStepLabel = "Cancelled";
  } else if (isFinished) {
    currentStepNumber = 14;
    currentStepLabel = "COMPLETED (Financial Report)";
  } else if (clientInvoicePaid && step13Required && !allSupplierPosPaid) {
    currentStepNumber = 13;
    currentStepLabel = "Step 13 — Pay Supplier Bill";
  } else if (clientInvoiceIssued && !clientInvoicePaid) {
    currentStepNumber = 12;
    currentStepLabel = "Step 12 — Record Client Payment";
  } else if (mission.status === "completed" && isFinanceConfirmed) {
    currentStepNumber = 11;
    currentStepLabel = "Step 11 — Issue Invoice";
  } else if (mission.status === "completed") {
    currentStepNumber = 10;
    currentStepLabel = "Step 10 — Confirm Completion in Finance";
  } else if (mission.status === "on_progress") {
    currentStepNumber = 9;
    currentStepLabel = "Step 9 — Deliver & Mark Completed";
  } else if (mission.status === "ready_to_install") {
    currentStepNumber = 8;
    currentStepLabel = "Step 8 — Prepare & Issue DO (SJ)";
  } else if (mission.status === "waiting_procurement") {
    if (linkedDraftPo || linkedSupplierPos.length === 0) {
      currentStepNumber = 6;
      currentStepLabel = "Step 6 — Issue Supplier PO";
    } else {
      currentStepNumber = 7;
      currentStepLabel = "Step 7 — Receive & QC Check";
    }
  } else if (sphStatus === "sent") {
    currentStepNumber = 4;
    currentStepLabel = "Step 4 — Receive Client PO";
  } else {
    currentStepNumber = 3;
    currentStepLabel = "Step 3 — Send Quotation";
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
    hasHandoverDocs,
    isBeres,
    isFinanceConfirmed,
    step13Required,
    isFinished,
    currentStepNumber,
    currentStepLabel,
  };
}

/* ── Warehouse Catalog with HPP & Default Sell Price (Steps 1, 2, 6) ── */

export interface WarehouseStockHppInfo {
  itemName: string;
  sku: string;
  uom: string;
  availableQty: number;
  reservedQty: number;
  avgHpp: number;
  latestHpp: number;
  latestBuyPrice: number;
  defaultSellPrice: number;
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
      defaultSellPrice: number;
      latestSellUpdatedAt: string;
    }
  >();

  for (const lot of lots) {
    if (lot.source !== "po") continue;
    const key = lot.itemName.replace(/\s+/g, " ").trim().toUpperCase();
    const avail = lot.allocationStatus === "available" ? lot.remainingQty : 0;
    const resv = lot.allocationStatus === "reserved" ? lot.remainingQty : 0;
    const weight = Math.max(lot.remainingQty, lot.initialQty > 0 ? 1 : 0);
    const sellPrice = Math.max(0, lot.defaultSellPrice ?? 0);
    const updatedKey = lot.lastUpdatedAt || lot.purchaseDate || "";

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
        defaultSellPrice: sellPrice,
        latestSellUpdatedAt: sellPrice > 0 ? updatedKey : "",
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
      if (sellPrice > 0 && updatedKey >= existing.latestSellUpdatedAt) {
        existing.defaultSellPrice = sellPrice;
        existing.latestSellUpdatedAt = updatedKey;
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
      latestBuyPrice: entry.latestHpp,
      defaultSellPrice: entry.defaultSellPrice,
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

  // 1. Default Contract Client Override
  const currentOverrides = getClientOverridesSnapshot();
  if (!currentOverrides["INDONESIA COMNET PLUS, PT"]) {
    persistClientOverrides({
      ...DEFAULT_CLIENT_OVERRIDES,
      ...currentOverrides,
    });
  }

  // 2. Prospects with realistic addresses & client types (Step 1)
  const existingProspects = getProspectsSnapshot();
  const demoProspects: ProspectRecord[] = [
    {
      id: DEMO_IDS.prospectIds[0],
      name: "RSUD Al-Ihsan Jawa Barat",
      status: "client",
      clientType: "regular",
      picName: "Budi Santoso",
      contact: "0812-2201-4401",
      address: "Jl. Ki Astramanggala, Baleendah, Kab. Bandung, Jawa Barat",
      division: "ICT",
      notes: "Active client — In-stock scenario (BAST)",
      createdAt: today,
    },
    {
      id: DEMO_IDS.prospectIds[1],
      name: "PT Karya Telekomunikasi Bandung",
      status: "prospek",
      clientType: "regular",
      picName: "Rina Marlina",
      contact: "0813-9901-7820",
      address: "Jl. Soekarno-Hatta No. 412, Buahbatu, Bandung, Jawa Barat",
      division: "ICT",
      notes: "Prospect needing switches — Shortage scenario (BAST + BASP)",
      createdAt: today,
    },
    {
      id: DEMO_IDS.prospectIds[2],
      name: "PT Nusantara Fiber Mandiri",
      status: "prospek",
      clientType: "contract",
      picName: "Dedi Kurniawan",
      contact: "0811-2345-6709",
      address: "Jl. Asia Afrika No. 118, Sumur Bandung, Bandung, Jawa Barat",
      division: "FOA",
      notes: "Contract client — eligible for direct invoicing without quotation",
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

  // 3. Initial Warehouse Stock & Opening POs with Default Sell Prices
  const existingOrders = getPurchaseOrdersSnapshot();
  const existingLots = getInventoryLotsSnapshot();
  const newOrders: PurchaseOrderRecord[] = [];
  const newLots: InventoryLot[] = [];

  if (!existingOrders.some((o) => o.id === DEMO_IDS.stockPoMikrotikId)) {
    const dueIso = new Date(Date.now() + 7 * 86_400_000)
      .toISOString()
      .slice(0, 10);
    const built = buildPurchaseOrderAndLots(
      purchaseOrderDraftSchema.parse({
        poNo: "PO/SIM/INIT/001",
        purchaseDate: today,
        dueDate: dueIso,
        supplier: "PT Distribusi Jaringan Nusantara",
        paymentStatus: "paid",
        category: "ICT",
        reference: "OPENING-STOCK-SIM",
        notes: "Initial demo stock (MikroTik — sufficient stock scenario, Main Warehouse)",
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
            defaultSellPrice: 4_500_000,
            taxes: [],
          },
        ],
      }),
      existingOrders.length
    );
    newOrders.push({ ...built.order, id: DEMO_IDS.stockPoMikrotikId });
    newLots.push(
      ...built.lots.map((l) => ({
        ...l,
        poId: DEMO_IDS.stockPoMikrotikId,
        warehouseLocation: "main" as const,
        minStockThreshold: 3,
        serialNumbers: ["MTK-26-001", "MTK-26-002", "MTK-26-003", "MTK-26-004"],
      }))
    );
  }

  if (!existingOrders.some((o) => o.id === DEMO_IDS.stockPoCiscoId)) {
    const dueIso = new Date(Date.now() + 5 * 86_400_000)
      .toISOString()
      .slice(0, 10);
    const built = buildPurchaseOrderAndLots(
      purchaseOrderDraftSchema.parse({
        poNo: "PO/SIM/INIT/002",
        purchaseDate: today,
        dueDate: dueIso,
        supplier: "PT Mitra Hardware Bandung",
        paymentStatus: "paid",
        category: "ICT",
        reference: "OPENING-STOCK-SIM",
        notes: "Initial demo stock (Cisco Switch — only 2 units, triggers Low Stock & Shortage)",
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
            defaultSellPrice: 9_200_000,
            taxes: [],
          },
        ],
      }),
      existingOrders.length + newOrders.length
    );
    newOrders.push({ ...built.order, id: DEMO_IDS.stockPoCiscoId });
    newLots.push(
      ...built.lots.map((l) => ({
        ...l,
        poId: DEMO_IDS.stockPoCiscoId,
        warehouseLocation: "project" as const,
        minStockThreshold: 3,
        serialNumbers: ["CSC-2960-A1", "CSC-2960-A2"],
      }))
    );
  }

  if (!existingOrders.some((o) => o.id === DEMO_IDS.stockPoUnifiId)) {
    const dueIso = new Date(Date.now() + 10 * 86_400_000)
      .toISOString()
      .slice(0, 10);
    const built = buildPurchaseOrderAndLots(
      purchaseOrderDraftSchema.parse({
        poNo: "PO/SIM/INIT/003",
        purchaseDate: today,
        dueDate: dueIso,
        supplier: "PT Wireless Pratama",
        paymentStatus: "paid",
        category: "ICT",
        reference: "RETAIL-STOCK-SIM",
        notes: "Retail showroom stock (UniFi AP with SN/MAC)",
        markReceivedNow: true,
        lines: [
          {
            id: "sim-line-u6-1",
            itemName: "Ubiquiti UniFi U6 Pro",
            sku: "U6-PRO",
            category: "ICT",
            quantity: 6,
            uom: "Unit(s)",
            buyUnitPrice: 2_550_000,
            defaultSellPrice: 3_450_000,
            taxes: [],
          },
        ],
      }),
      existingOrders.length + newOrders.length
    );
    newOrders.push({ ...built.order, id: DEMO_IDS.stockPoUnifiId });
    newLots.push(
      ...built.lots.map((l) => ({
        ...l,
        poId: DEMO_IDS.stockPoUnifiId,
        warehouseLocation: "retail" as const,
        minStockThreshold: 2,
        serialNumbers: ["U6P-881", "U6P-882", "U6P-883"],
      }))
    );
  }

  if (!existingOrders.some((o) => o.id === DEMO_IDS.unpaidOverduePoId)) {
    const pastDue = new Date(Date.now() - 5 * 86_400_000)
      .toISOString()
      .slice(0, 10);
    const pastPurchase = new Date(Date.now() - 18 * 86_400_000)
      .toISOString()
      .slice(0, 10);
    const built = buildPurchaseOrderAndLots(
      purchaseOrderDraftSchema.parse({
        poNo: "PO/SIM/AP/004",
        purchaseDate: pastPurchase,
        dueDate: pastDue,
        supplier: "CV Sumber Kabel Mandiri",
        paymentStatus: "unpaid",
        category: "FOA",
        reference: "AP-OVERDUE-DEMO",
        notes: "Sample unpaid Supplier PO past due date (AP Overdue indicator)",
        markReceivedNow: true,
        lines: [
          {
            id: "sim-line-fo-1",
            itemName: "Fiber Patchcord LC-LC 3m",
            sku: "FO-PC-3M",
            category: "FOA",
            quantity: 20,
            uom: "Pcs",
            buyUnitPrice: 75_000,
            defaultSellPrice: 120_000,
            taxes: ["PPN 11%"],
          },
        ],
      }),
      existingOrders.length + newOrders.length
    );
    newOrders.push({ ...built.order, id: DEMO_IDS.unpaidOverduePoId });
    newLots.push(
      ...built.lots.map((l) => ({
        ...l,
        poId: DEMO_IDS.unpaidOverduePoId,
        warehouseLocation: "main" as const,
        minStockThreshold: 5,
      }))
    );
  }

  if (newOrders.length > 0) {
    persistPurchaseOrders([...newOrders, ...existingOrders]);
  }
  if (newLots.length > 0) {
    persistInventoryLots([...newLots, ...existingLots]);
  }

  // 4. Two Demo Orders (1 In-Stock [goods -> BAST], 1 Shortage [goods+service -> BAST+BASP])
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
      projectName: "Core Router Upgrade (In-Stock Scenario)",
      projectSite: "Jl. Ki Astramanggala, Baleendah, Kab. Bandung, Jawa Barat",
      division: "ICT",
      salesPerson: "Ardian",
      requestDate: today,
      targetDeadline: "",
      notes: "Scenario 1: Needs 4 units, 10 available in warehouse (IN STOCK -> no Supplier PO, BAST).",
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
      revisedCount: 0,
      revisedAt: "",
      poReceivedAt: "",
      qcPassed: false,
      qcPassedAt: "",
      sjNo: "",
      sjIssuedAt: "",
      deliveryPic: "",
      deliveredAt: "",
      bastNo: "",
      baspNo: "",
      handoverIssuedAt: "",
      handoverNotes: "",
      financeConfirmedAt: "",
      isDemo: true,
      workflowType: "project_survey",
      estimatedCogs: 12_400_000,
      estimatedMarginPct: 31.1,
      marginApprovalStatus: "not_required",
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
      projectName: "Distribution Switch Procurement & Installation (Shortage Scenario)",
      projectSite: "Jl. Soekarno-Hatta No. 412, Buahbatu, Bandung, Jawa Barat",
      division: "ICT",
      salesPerson: "Ronald Prakoso Putra",
      requestDate: today,
      targetDeadline: "",
      notes: "Scenario 2: Needs 5 units + installation service, only 2 in stock (SHORT 3 -> Supplier PO & Step 13, BAST+BASP).",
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
        {
          id: "sim-m2-line-2",
          kind: "service",
          itemName: "Switch Rack Installation & Configuration",
          sku: "SVC-CFG",
          uom: "Lot",
          qtyRequested: 1,
          unitSellPrice: 3_500_000,
          qtyReserved: 0,
          qtyShortfall: 0,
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
      revisedCount: 0,
      revisedAt: "",
      poReceivedAt: "",
      qcPassed: false,
      qcPassedAt: "",
      sjNo: "",
      sjIssuedAt: "",
      deliveryPic: "",
      deliveredAt: "",
      bastNo: "",
      baspNo: "",
      handoverIssuedAt: "",
      handoverNotes: "",
      financeConfirmedAt: "",
      isDemo: true,
      workflowType: "project_survey",
      estimatedCogs: 32_500_000,
      estimatedMarginPct: 34.3,
      marginApprovalStatus: "not_required",
    };
  }

  if (!existingMissions.some((m) => m.id === DEMO_IDS.missionLowMarginId)) {
    newMissions.push({
      id: DEMO_IDS.missionLowMarginId,
      missionNo: "SM/2026/12/SIM-3",
      clientPoNo: "PO-SIM-RTL-003",
      clientPoAttachmentName: "",
      clientPoAttachmentDataUrl: "",
      clientName: "PT Karya Telekomunikasi Bandung",
      projectName: "Direct Retail AP Replacement (Low Margin Demo)",
      projectSite: "Jl. Soekarno-Hatta No. 412, Buahbatu, Bandung, Jawa Barat",
      division: "ICT",
      salesPerson: "Ardian",
      requestDate: today,
      targetDeadline: "",
      notes: "Sample <20% margin quotation locked behind manager approval gate.",
      status: "draft",
      progressNotes: "",
      takenAt: "",
      completedAt: "",
      convertedInvoiceNo: "",
      createdAt: nowIso,
      updatedAt: nowIso,
      lines: [
        {
          id: "sim-m3-line-1",
          kind: "goods",
          itemName: "Ubiquiti UniFi U6 Pro",
          sku: "U6-PRO",
          uom: "Unit(s)",
          qtyRequested: 2,
          unitSellPrice: 2_950_000,
          qtyReserved: 0,
          qtyShortfall: 0,
          reservedLotIds: [],
          linkedPoId: "",
        },
      ],
    });
    nextMeta[DEMO_IDS.missionLowMarginId] = {
      missionId: DEMO_IDS.missionLowMarginId,
      sphNo: "SPH/2026/12/003",
      sphStatus: "draft",
      sphSentAt: "",
      revisedCount: 0,
      revisedAt: "",
      poReceivedAt: "",
      qcPassed: false,
      qcPassedAt: "",
      sjNo: "",
      sjIssuedAt: "",
      deliveryPic: "",
      deliveredAt: "",
      bastNo: "",
      baspNo: "",
      handoverIssuedAt: "",
      handoverNotes: "",
      financeConfirmedAt: "",
      isDemo: true,
      workflowType: "direct_retail",
      estimatedCogs: 5_100_000,
      estimatedMarginPct: 13.6,
      marginApprovalStatus: "pending_approval",
    };
  }

  if (newMissions.length > 0) {
    persistMissionOrders([...newMissions, ...existingMissions]);
    persistOrderMeta(nextMeta);
  }

  // 5. Sample Manual Cash In / Cash Out Entries for Finance Demo
  const existingManual = getManualCashflowSnapshot();
  const demoManual: ManualCashflowEntry[] = [
    {
      id: DEMO_IDS.manualCashInId,
      type: "in",
      date: today,
      category: "Other Income",
      description: "Vendor warranty rebate refund",
      amount: 1_250_000,
      referenceNo: "MCF-IN-001",
      createdAt: nowIso,
    },
    {
      id: DEMO_IDS.manualCashOutId,
      type: "out",
      date: today,
      category: "Office Operations",
      description: "Office Rent & Utilities — December",
      amount: 4_500_000,
      referenceNo: "MCF-OUT-001",
      costCenter: "office_opex",
      createdAt: nowIso,
    },
    {
      id: DEMO_IDS.manualCashOutCogsId,
      type: "out",
      date: today,
      category: "Incidental Procurement",
      description: "Emergency fiber patchcords for client site",
      amount: 850_000,
      referenceNo: "MCF-OUT-002",
      costCenter: "project_cogs",
      createdAt: nowIso,
    },
  ];
  const existingManualIds = new Set(existingManual.map((e) => e.id));
  const missingManual = demoManual.filter((e) => !existingManualIds.has(e.id));
  if (missingManual.length > 0) {
    persistManualCashflow([...missingManual, ...existingManual]);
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
    DEMO_IDS.missionLowMarginId,
  ]);
  const demoPoIds = new Set<string>([
    DEMO_IDS.stockPoMikrotikId,
    DEMO_IDS.stockPoCiscoId,
    DEMO_IDS.stockPoUnifiId,
    DEMO_IDS.unpaidOverduePoId,
  ]);
  const demoProspectIds = new Set<string>(DEMO_IDS.prospectIds);
  const demoManualIds = new Set<string>([
    DEMO_IDS.manualCashInId,
    DEMO_IDS.manualCashOutId,
    DEMO_IDS.manualCashOutCogsId,
  ]);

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
  const nextManual = getManualCashflowSnapshot().filter(
    (e) => !demoManualIds.has(e.id)
  );

  persistMissionOrders(nextMissions);
  persistPurchaseOrders(nextOrders);
  persistInventoryLots(nextLots);
  persistProspects(nextProspects);
  persistOrderMeta(nextMeta);
  persistManualCashflow(nextManual);
  return seedB2bSimulationDemoData();
}
