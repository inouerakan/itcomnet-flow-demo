import { z } from "zod";
import { UOM_OPTIONS } from "./data";
import {
  PO_CATEGORY_OPTIONS,
  applyPurchaseArrivalToOrdersAndLots,
  doesLotMatchItem,
  getInventoryLotsSnapshot,
  getPurchaseOrdersSnapshot,
  normalizeStockKey,
  persistInventoryLots,
  persistPurchaseOrders,
  reserveAvailableLotsForMission,
  releaseReservedLotFromList,
  type InventoryLot,
  type PoCategory,
  type PurchaseLineDraft,
  type PurchaseOrderDraft,
  type PurchaseOrderRecord,
  fulfillDraftPoRequestInStore,
} from "./purchasing-inventory";

export const MISSION_DIVISION_OPTIONS = ["ICT", "MS", "FOA", "Lainnya"] as const;
export type MissionDivision = (typeof MISSION_DIVISION_OPTIONS)[number];

export const MISSION_LINE_KIND = ["goods", "service"] as const;
export type MissionLineKind = (typeof MISSION_LINE_KIND)[number];

export const MISSION_STATUS_VALUES = [
  "draft",
  "waiting_procurement",
  "ready_to_install",
  "on_progress",
  "completed",
  "invoiced",
  "cancelled",
] as const;
export type MissionOrderStatus = (typeof MISSION_STATUS_VALUES)[number];

export const missionOrderLineSchema = z.object({
  id: z.string(),
  kind: z.enum(MISSION_LINE_KIND).default("goods"),
  itemName: z.string().trim().min(1, "Item or service name is required"),
  sku: z.string().trim().optional().default(""),
  uom: z.string().trim().min(1).default(UOM_OPTIONS[0]),
  qtyRequested: z.number().min(1, "Quantity must be at least 1"),
  unitSellPrice: z.number().nonnegative().default(0),
  qtyReserved: z.number().min(0).optional().default(0),
  qtyShortfall: z.number().min(0).optional().default(0),
  reservedLotIds: z.array(z.string()).optional().default([]),
  linkedPoId: z.string().optional().default(""),
});

export const missionOrderDraftSchema = z.object({
  clientPoNo: z.string().trim().min(1, "Client PO number is required"),
  clientPoAttachmentName: z.string().trim().optional().default(""),
  clientPoAttachmentDataUrl: z.string().optional().default(""),
  clientName: z.string().trim().min(1, "Client / Customer name is required"),
  projectName: z.string().trim().optional().default(""),
  projectSite: z.string().trim().optional().default(""),
  division: z.enum(MISSION_DIVISION_OPTIONS),
  salesPerson: z.string().trim().min(1, "Salesperson is required"),
  requestDate: z.string().trim().min(1, "Order request date is required"),
  targetDeadline: z.string().trim().optional().default(""),
  notes: z.string().trim().optional().default(""),
  lines: z
    .array(missionOrderLineSchema)
    .min(1, "At least 1 item or service line is required"),
});

export const missionOrderRecordSchema = missionOrderDraftSchema.extend({
  id: z.string(),
  missionNo: z.string().min(1),
  status: z.enum(MISSION_STATUS_VALUES),
  progressNotes: z.string().optional().default(""),
  takenAt: z.string().optional().default(""),
  completedAt: z.string().optional().default(""),
  convertedInvoiceNo: z.string().optional().default(""),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type MissionOrderLine = z.infer<typeof missionOrderLineSchema>;
export type MissionOrderDraft = z.infer<typeof missionOrderDraftSchema>;
export type MissionOrderRecord = z.infer<typeof missionOrderRecordSchema>;

export function getMissionStatusMeta(status: MissionOrderStatus): {
  label: string;
  badgeClass: "p-badge-muted" | "p-badge-warn" | "p-badge-ok";
  stepIndex: number;
} {
  switch (status) {
    case "draft":
      return { label: "Draft (Pending Taken)", badgeClass: "p-badge-muted", stepIndex: 1 };
    case "waiting_procurement":
      return { label: "Waiting Procurement", badgeClass: "p-badge-warn", stepIndex: 2 };
    case "ready_to_install":
      return { label: "Ready to Install", badgeClass: "p-badge-ok", stepIndex: 3 };
    case "on_progress":
      return { label: "On Progress", badgeClass: "p-badge-ok", stepIndex: 4 };
    case "completed":
      return { label: "Completed (Ready to Invoice)", badgeClass: "p-badge-ok", stepIndex: 5 };
    case "invoiced":
      return { label: "Invoiced", badgeClass: "p-badge-muted", stepIndex: 6 };
    case "cancelled":
      return { label: "Cancelled", badgeClass: "p-badge-muted", stepIndex: 0 };
  }
}

export function createMissionOrderRecord(
  draft: MissionOrderDraft,
  existingCount: number
): MissionOrderRecord {
  const seq = String(existingCount + 1).padStart(3, "0");
  const datePart = draft.requestDate.slice(2, 7).replace("-", "");
  const nowIso = new Date().toISOString();
  const id = `sm-${Date.now()}-${seq}`;

  return {
    ...draft,
    lines: draft.lines.map((line) => ({
      ...line,
      qtyReserved: 0,
      qtyShortfall: line.kind === "goods" ? line.qtyRequested : 0,
      reservedLotIds: [],
      linkedPoId: "",
    })),
    id,
    missionNo: `SM/2026/${datePart || "12"}/${seq}`,
    status: "draft",
    progressNotes: "",
    takenAt: "",
    completedAt: "",
    convertedInvoiceNo: "",
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

function divisionToPoCategory(division: MissionDivision): PoCategory {
  if ((PO_CATEGORY_OPTIONS as readonly string[]).includes(division)) {
    return division;
  }
  return "General";
}

export function takeMissionOrderWithStockAndProcurement(params: {
  mission: MissionOrderRecord;
  currentLots: readonly InventoryLot[];
  currentOrdersCount: number;
}): {
  updatedMission: MissionOrderRecord;
  nextLots: InventoryLot[];
  createdDraftPo: PurchaseOrderRecord | null;
  reservedLineCount: number;
  shortfallLineCount: number;
} {
  const { mission, currentLots, currentOrdersCount } = params;
  if (mission.status !== "draft") {
    return {
      updatedMission: mission,
      nextLots: currentLots.map((l) => ({ ...l })),
      createdDraftPo: null,
      reservedLineCount: 0,
      shortfallLineCount: 0,
    };
  }

  let workingLots = currentLots.map((l) => ({ ...l }));
  const nowIso = new Date().toISOString();
  const shortfallPoLines: PurchaseLineDraft[] = [];
  let reservedLineCount = 0;
  let shortfallLineCount = 0;

  const nextLinesDraft: MissionOrderLine[] = mission.lines.map((line) => {
    if (line.kind === "service") {
      return {
        ...line,
        qtyReserved: 0,
        qtyShortfall: 0,
        reservedLotIds: [],
        linkedPoId: "",
      };
    }

    const res = reserveAvailableLotsForMission(workingLots, {
      missionId: mission.id,
      clientPoNo: mission.clientPoNo,
      clientName: mission.clientName,
      itemName: line.itemName,
      sku: line.sku,
      qtyNeeded: line.qtyRequested,
    });
    workingLots = res.nextLots;

    if (res.reservedQty > 0) {
      reservedLineCount += 1;
    }

    const shortfall = Math.max(0, line.qtyRequested - res.reservedQty);
    if (shortfall > 0) {
      shortfallLineCount += 1;
      shortfallPoLines.push({
        id: `req-line-${Date.now()}-${shortfallPoLines.length + 1}`,
        itemName: line.itemName.trim(),
        sku: (line.sku ?? "").trim(),
        category: divisionToPoCategory(mission.division),
        quantity: shortfall,
        qtyReceived: 0,
        uom: line.uom,
        buyUnitPrice: 0,
        taxes: ["PPN 11%"],
      });
    }

    return {
      ...line,
      qtyReserved: res.reservedQty,
      qtyShortfall: shortfall,
      reservedLotIds: res.reservedLotIds,
      linkedPoId: "",
    };
  });

  let createdDraftPo: PurchaseOrderRecord | null = null;
  let finalLines = nextLinesDraft;

  if (shortfallPoLines.length > 0) {
    const seq = String(currentOrdersCount + 1).padStart(3, "0");
    const poId = `po-req-${Date.now()}-${seq}`;
    const safeClientPo = mission.clientPoNo.replace(/\s+/g, "").slice(0, 24);
    createdDraftPo = {
      id: poId,
      poNo: `REQ-${safeClientPo || seq}`,
      purchaseDate: mission.requestDate || nowIso.slice(0, 10),
      dueDate: mission.targetDeadline || "",
      supplier: "Pending Supplier Selection",
      paymentStatus: "unpaid",
      category: divisionToPoCategory(mission.division),
      reference: mission.missionNo,
      notes: `Auto-generated Draft PO Request from ${mission.missionNo} (PO Client ${mission.clientPoNo} · ${mission.clientName})`,
      isDraftRequest: true,
      poOrigin: "mission-request",
      prApprovalStatus: "pending_approval",
      deliveryStatus: "pending",
      missionOrderId: mission.id,
      clientPoNo: mission.clientPoNo,
      markReceivedNow: false,
      lines: shortfallPoLines,
      untaxedTotal: 0,
      taxTotal: 0,
      grandTotal: 0,
      createdAt: nowIso,
    };

    finalLines = nextLinesDraft.map((line) =>
      line.kind === "goods" && line.qtyShortfall > 0
        ? { ...line, linkedPoId: poId }
        : line
    );
  }

  const nextStatus: MissionOrderStatus =
    shortfallPoLines.length > 0 ? "waiting_procurement" : "ready_to_install";

  const updatedMission: MissionOrderRecord = {
    ...mission,
    lines: finalLines,
    status: nextStatus,
    takenAt: nowIso,
    updatedAt: nowIso,
  };

  return {
    updatedMission,
    nextLots: workingLots,
    createdDraftPo,
    reservedLineCount,
    shortfallLineCount,
  };
}

function recomputeMissionAllocationFromLots(
  mission: MissionOrderRecord,
  lots: readonly InventoryLot[]
): MissionOrderRecord {
  const reservedForMission = lots.filter(
    (lot) =>
      lot.allocationStatus === "reserved" &&
      lot.reservedMissionId === mission.id &&
      lot.source === "po"
  );

  // Track total reserved units per lot by consuming across matching lines cleanly
  const lotRemainingPool = new Map(
    reservedForMission.map((lot) => [
      lot.id,
      lot.remainingQty + lot.soldQty,
    ])
  );

  let anyShortfall = false;
  const nextLines = mission.lines.map((line) => {
    if (line.kind === "service") {
      return { ...line, qtyReserved: 0, qtyShortfall: 0 };
    }

    let allocated = 0;
    const matchedLotIds: string[] = [];
    for (const lot of reservedForMission) {
      if (allocated >= line.qtyRequested) break;
      const poolLeft = lotRemainingPool.get(lot.id) ?? 0;
      if (poolLeft <= 0) continue;
      if (!doesLotMatchItem(lot, line.itemName, line.sku)) continue;

      const take = Math.min(poolLeft, line.qtyRequested - allocated);
      allocated += take;
      lotRemainingPool.set(lot.id, poolLeft - take);
      matchedLotIds.push(lot.id);
    }

    const shortfall = Math.max(0, line.qtyRequested - allocated);
    if (shortfall > 0) anyShortfall = true;

    return {
      ...line,
      qtyReserved: allocated,
      qtyShortfall: shortfall,
      reservedLotIds: matchedLotIds,
    };
  });

  const nextStatus: MissionOrderStatus =
    mission.status === "waiting_procurement" && !anyShortfall
      ? "ready_to_install"
      : mission.status;

  return {
    ...mission,
    lines: nextLines,
    status: nextStatus,
    updatedAt: new Date().toISOString(),
  };
}

export function confirmPurchaseArrivalAndSyncMission(params: {
  orders: readonly PurchaseOrderRecord[];
  lots: readonly InventoryLot[];
  missions: readonly MissionOrderRecord[];
  poId: string;
  arrivedDeltaByLineId: Record<string, number>;
  serialNumbersByLineId?: Record<string, string[]>;
}): {
  nextOrders: PurchaseOrderRecord[];
  nextLots: InventoryLot[];
  nextMissions: MissionOrderRecord[];
  updatedOrder: PurchaseOrderRecord | null;
  updatedMission: MissionOrderRecord | null;
  promotedToReady: boolean;
} {
  const {
    orders,
    lots,
    missions,
    poId,
    arrivedDeltaByLineId,
    serialNumbersByLineId,
  } = params;
  const targetOrder = orders.find((o) => o.id === poId);
  if (!targetOrder) {
    return {
      nextOrders: [...orders],
      nextLots: [...lots],
      nextMissions: [...missions],
      updatedOrder: null,
      updatedMission: null,
      promotedToReady: false,
    };
  }

  const linkedMission = targetOrder.missionOrderId
    ? missions.find((m) => m.id === targetOrder.missionOrderId)
    : undefined;

  const neededByItemKey: Record<string, number> = {};
  if (linkedMission) {
    for (const line of linkedMission.lines) {
      if (line.kind !== "goods" || line.qtyShortfall <= 0) continue;
      const key = normalizeStockKey(line.sku || line.itemName);
      neededByItemKey[key] = (neededByItemKey[key] ?? 0) + line.qtyShortfall;
      const nameKey = normalizeStockKey(line.itemName);
      if (nameKey !== key) {
        neededByItemKey[nameKey] =
          (neededByItemKey[nameKey] ?? 0) + line.qtyShortfall;
      }
    }
  }

  const arrivalRes = applyPurchaseArrivalToOrdersAndLots(
    orders,
    lots,
    poId,
    arrivedDeltaByLineId,
    linkedMission
      ? {
          missionId: linkedMission.id,
          clientPoNo: linkedMission.clientPoNo,
          clientName: linkedMission.clientName,
          neededByItemKey,
        }
      : undefined,
    serialNumbersByLineId
  );

  if (!linkedMission) {
    return {
      nextOrders: arrivalRes.nextOrders,
      nextLots: arrivalRes.nextLots,
      nextMissions: [...missions],
      updatedOrder: arrivalRes.updatedOrder,
      updatedMission: null,
      promotedToReady: false,
    };
  }

  const recomputedMission = recomputeMissionAllocationFromLots(
    linkedMission,
    arrivalRes.nextLots
  );
  const promotedToReady =
    linkedMission.status === "waiting_procurement" &&
    recomputedMission.status === "ready_to_install";

  const nextMissions = missions.map((m) =>
    m.id === linkedMission.id ? recomputedMission : m
  );

  return {
    nextOrders: arrivalRes.nextOrders,
    nextLots: arrivalRes.nextLots,
    nextMissions,
    updatedOrder: arrivalRes.updatedOrder,
    updatedMission: recomputedMission,
    promotedToReady,
  };
}

/* ═══════════════════════════════════════════════════════════════════════
   CLIENT PREVIEW STORAGE (localStorage + useSyncExternalStore)
   ═══════════════════════════════════════════════════════════════════════ */

const MISSION_STORAGE_KEY = "itcom-portal-mission-orders";
const MISSION_STORAGE_EVENT = "itcom-portal-mission-orders-change";
const EMPTY_MISSIONS: MissionOrderRecord[] = [];
let missionMemoryFallback: MissionOrderRecord[] = EMPTY_MISSIONS;
let cachedRawMissions: string | null = null;
let cachedParsedMissions: MissionOrderRecord[] = EMPTY_MISSIONS;

export function subscribeMissionOrders(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(MISSION_STORAGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(MISSION_STORAGE_EVENT, callback);
  };
}

export function getMissionOrdersSnapshot(): MissionOrderRecord[] {
  try {
    const raw = window.localStorage.getItem(MISSION_STORAGE_KEY);
    if (!raw) return EMPTY_MISSIONS;
    if (raw === cachedRawMissions) return cachedParsedMissions;
    const parsed = z.array(missionOrderRecordSchema).safeParse(JSON.parse(raw));
    cachedRawMissions = raw;
    cachedParsedMissions = parsed.success ? parsed.data : EMPTY_MISSIONS;
    return cachedParsedMissions;
  } catch {
    return missionMemoryFallback;
  }
}

export function getMissionOrdersServerSnapshot(): MissionOrderRecord[] {
  return EMPTY_MISSIONS;
}

export function persistMissionOrders(missions: MissionOrderRecord[]) {
  missionMemoryFallback = missions;
  const serialized = JSON.stringify(missions);
  cachedRawMissions = serialized;
  cachedParsedMissions = missions;
  try {
    window.localStorage.setItem(MISSION_STORAGE_KEY, serialized);
  } catch {
    // Fallback relies on in-memory cache
  }
  window.dispatchEvent(new Event(MISSION_STORAGE_EVENT));
}

export function saveMissionOrderToStore(draft: MissionOrderDraft): MissionOrderRecord {
  const current = getMissionOrdersSnapshot();
  const record = createMissionOrderRecord(draft, current.length);
  persistMissionOrders([record, ...current]);
  return record;
}

export function approveAndTakeMissionOrderInStore(missionId: string): {
  updatedMission: MissionOrderRecord | null;
  createdDraftPo: PurchaseOrderRecord | null;
  reservedLineCount: number;
  shortfallLineCount: number;
} {
  const missions = getMissionOrdersSnapshot();
  const target = missions.find((m) => m.id === missionId);
  if (!target) {
    return {
      updatedMission: null,
      createdDraftPo: null,
      reservedLineCount: 0,
      shortfallLineCount: 0,
    };
  }

  const currentOrders = getPurchaseOrdersSnapshot();
  const currentLots = getInventoryLotsSnapshot();
  const res = takeMissionOrderWithStockAndProcurement({
    mission: target,
    currentLots,
    currentOrdersCount: currentOrders.length,
  });

  const nextMissions = missions.map((m) =>
    m.id === missionId ? res.updatedMission : m
  );
  persistMissionOrders(nextMissions);
  persistInventoryLots(res.nextLots);
  if (res.createdDraftPo) {
    persistPurchaseOrders([res.createdDraftPo, ...currentOrders]);
  }

  return {
    updatedMission: res.updatedMission,
    createdDraftPo: res.createdDraftPo,
    reservedLineCount: res.reservedLineCount,
    shortfallLineCount: res.shortfallLineCount,
  };
}

export function confirmPurchaseArrivalInStore(
  poId: string,
  arrivedDeltaByLineId: Record<string, number>,
  serialNumbersByLineId?: Record<string, string[]>
): {
  updatedOrder: PurchaseOrderRecord | null;
  updatedMission: MissionOrderRecord | null;
  promotedToReady: boolean;
} {
  const orders = getPurchaseOrdersSnapshot();
  const lots = getInventoryLotsSnapshot();
  const missions = getMissionOrdersSnapshot();

  const res = confirmPurchaseArrivalAndSyncMission({
    orders,
    lots,
    missions,
    poId,
    arrivedDeltaByLineId,
    serialNumbersByLineId,
  });

  persistPurchaseOrders(res.nextOrders);
  persistInventoryLots(res.nextLots);
  if (res.updatedMission) {
    persistMissionOrders(res.nextMissions);
  }

  return {
    updatedOrder: res.updatedOrder,
    updatedMission: res.updatedMission,
    promotedToReady: res.promotedToReady,
  };
}

export function fulfillDraftRequestWithMissionSyncInStore(
  draftPoId: string,
  submittedDraft: PurchaseOrderDraft
): {
  order: PurchaseOrderRecord | null;
  addedLots: InventoryLot[];
  promotedMission: MissionOrderRecord | null;
} {
  const { order, addedLots } = fulfillDraftPoRequestInStore(
    draftPoId,
    submittedDraft
  );
  if (!order || !order.missionOrderId || !submittedDraft.markReceivedNow) {
    return { order, addedLots, promotedMission: null };
  }

  // If received immediately at warehouse during PO conversion, tag & promote linked mission
  const missions = getMissionOrdersSnapshot();
  const linked = missions.find((m) => m.id === order.missionOrderId);
  if (!linked) return { order, addedLots, promotedMission: null };

  const currentLots = getInventoryLotsSnapshot();
  let workingLots = currentLots;
  for (const line of linked.lines) {
    if (line.kind !== "goods" || line.qtyShortfall <= 0) continue;
    const res = reserveAvailableLotsForMission(workingLots, {
      missionId: linked.id,
      clientPoNo: linked.clientPoNo,
      clientName: linked.clientName,
      itemName: line.itemName,
      sku: line.sku,
      qtyNeeded: line.qtyShortfall,
    });
    workingLots = res.nextLots;
  }

  const updatedMission = recomputeMissionAllocationFromLots(linked, workingLots);
  persistInventoryLots(workingLots);
  persistMissionOrders(
    missions.map((m) => (m.id === linked.id ? updatedMission : m))
  );

  return {
    order,
    addedLots,
    promotedMission:
      updatedMission.status === "ready_to_install" ? updatedMission : null,
  };
}

export function advanceMissionStatusInStore(
  missionId: string,
  nextStatus: "on_progress" | "completed",
  progressNotes?: string
): MissionOrderRecord | null {
  const missions = getMissionOrdersSnapshot();
  const nowIso = new Date().toISOString();
  let updated: MissionOrderRecord | null = null;

  const nextMissions = missions.map((m) => {
    if (m.id !== missionId) return m;
    updated = {
      ...m,
      status: nextStatus,
      progressNotes:
        progressNotes !== undefined ? progressNotes : m.progressNotes,
      completedAt: nextStatus === "completed" ? nowIso : m.completedAt,
      updatedAt: nowIso,
    };
    return updated;
  });

  if (updated) {
    persistMissionOrders(nextMissions);
  }
  return updated;
}

export function markMissionInvoicedInStore(
  missionId: string,
  invNo: string
): MissionOrderRecord | null {
  if (!missionId) return null;
  const missions = getMissionOrdersSnapshot();
  const nowIso = new Date().toISOString();
  let updated: MissionOrderRecord | null = null;

  const nextMissions = missions.map((m) => {
    if (m.id !== missionId) return m;
    updated = {
      ...m,
      status: "invoiced",
      convertedInvoiceNo: invNo,
      updatedAt: nowIso,
    };
    return updated;
  });

  if (updated) {
    persistMissionOrders(nextMissions);
  }
  return updated;
}

function releaseAllMissionLots(
  lots: readonly InventoryLot[],
  missionId: string
): InventoryLot[] {
  let working = lots.map((l) => ({ ...l }));
  for (const lot of lots) {
    if (
      lot.allocationStatus === "reserved" &&
      lot.reservedMissionId === missionId
    ) {
      working = releaseReservedLotFromList(working, lot.id).nextLots;
    }
  }
  return working;
}

export function updateMissionOrderInStore(
  missionId: string,
  draft: MissionOrderDraft
): {
  updatedMission: MissionOrderRecord | null;
  createdDraftPo: PurchaseOrderRecord | null;
  reservedLineCount: number;
  shortfallLineCount: number;
} {
  const missions = getMissionOrdersSnapshot();
  const existing = missions.find((m) => m.id === missionId);
  if (
    !existing ||
    existing.status === "on_progress" ||
    existing.status === "completed" ||
    existing.status === "invoiced" ||
    existing.status === "cancelled"
  ) {
    return {
      updatedMission: null,
      createdDraftPo: null,
      reservedLineCount: 0,
      shortfallLineCount: 0,
    };
  }

  const nowIso = new Date().toISOString();
  const baseEdited: MissionOrderRecord = {
    ...existing,
    ...draft,
    lines: draft.lines.map((line) => ({
      ...line,
      qtyReserved: 0,
      qtyShortfall: line.kind === "goods" ? line.qtyRequested : 0,
      reservedLotIds: [],
      linkedPoId: "",
    })),
    updatedAt: nowIso,
  };

  if (existing.status === "draft") {
    persistMissionOrders(
      missions.map((m) => (m.id === missionId ? baseEdited : m))
    );
    return {
      updatedMission: baseEdited,
      createdDraftPo: null,
      reservedLineCount: 0,
      shortfallLineCount: 0,
    };
  }

  // Re-evaluate stock & draft PO requests for an already-taken Surat Misi
  const releasedLots = releaseAllMissionLots(
    getInventoryLotsSnapshot(),
    missionId
  );
  const cleanedOrders = getPurchaseOrdersSnapshot().filter(
    (po) => !(po.isDraftRequest && po.missionOrderId === missionId)
  );

  const reTaken = takeMissionOrderWithStockAndProcurement({
    mission: { ...baseEdited, status: "draft" },
    currentLots: releasedLots,
    currentOrdersCount: cleanedOrders.length,
  });

  persistInventoryLots(reTaken.nextLots);
  persistPurchaseOrders(
    reTaken.createdDraftPo
      ? [reTaken.createdDraftPo, ...cleanedOrders]
      : cleanedOrders
  );
  persistMissionOrders(
    missions.map((m) => (m.id === missionId ? reTaken.updatedMission : m))
  );

  return {
    updatedMission: reTaken.updatedMission,
    createdDraftPo: reTaken.createdDraftPo,
    reservedLineCount: reTaken.reservedLineCount,
    shortfallLineCount: reTaken.shortfallLineCount,
  };
}

export function cancelMissionOrderInStore(
  missionId: string,
  reason?: string
): MissionOrderRecord | null {
  const missions = getMissionOrdersSnapshot();
  const target = missions.find((m) => m.id === missionId);
  if (
    !target ||
    target.status === "invoiced" ||
    target.status === "cancelled"
  ) {
    return null;
  }

  const releasedLots = releaseAllMissionLots(
    getInventoryLotsSnapshot(),
    missionId
  );
  const cleanedOrders = getPurchaseOrdersSnapshot().filter(
    (po) => !(po.isDraftRequest && po.missionOrderId === missionId)
  );

  const nowIso = new Date().toISOString();
  const cancelledMission: MissionOrderRecord = {
    ...target,
    status: "cancelled",
    progressNotes: reason?.trim()
      ? `Cancelled: ${reason.trim()}`
      : target.progressNotes,
    lines: target.lines.map((l) => ({
      ...l,
      qtyReserved: 0,
      qtyShortfall: 0,
      reservedLotIds: [],
      linkedPoId: "",
    })),
    updatedAt: nowIso,
  };

  persistInventoryLots(releasedLots);
  persistPurchaseOrders(cleanedOrders);
  persistMissionOrders(
    missions.map((m) => (m.id === missionId ? cancelledMission : m))
  );
  return cancelledMission;
}

export function releaseReservedLotAndSyncMissionInStore(lotId: string): {
  releasedLot: InventoryLot | null;
  syncedMission: MissionOrderRecord | null;
} {
  const currentLots = getInventoryLotsSnapshot();
  const { nextLots, releasedLot } = releaseReservedLotFromList(
    currentLots,
    lotId
  );
  if (!releasedLot) {
    return { releasedLot: null, syncedMission: null };
  }

  persistInventoryLots(nextLots);

  if (!releasedLot.reservedMissionId) {
    return { releasedLot, syncedMission: null };
  }

  const missions = getMissionOrdersSnapshot();
  const linked = missions.find((m) => m.id === releasedLot.reservedMissionId);
  if (!linked || linked.status === "invoiced" || linked.status === "cancelled") {
    return { releasedLot, syncedMission: null };
  }

  const recomputed = recomputeMissionAllocationFromLots(linked, nextLots);
  const hasShortfall = recomputed.lines.some(
    (l) => l.kind === "goods" && (l.qtyShortfall ?? 0) > 0
  );
  const syncedMission: MissionOrderRecord =
    hasShortfall && recomputed.status === "ready_to_install"
      ? { ...recomputed, status: "waiting_procurement" }
      : recomputed;

  persistMissionOrders(
    missions.map((m) => (m.id === linked.id ? syncedMission : m))
  );
  return { releasedLot, syncedMission };
}