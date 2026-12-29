"use client";

import { useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  CheckCircle,
  ClipboardText,
  Eye,
  FileText,
  MagnifyingGlass,
  Package,
  PencilSimple,
  Plus,
  Tag,
  Trash,
  UploadSimple,
  WarningCircle,
  Wrench,
  X,
} from "@phosphor-icons/react";
import {
  DEFAULT_PERIOD_SCOPE,
  UOM_OPTIONS,
  extractInvoiceFormOptions,
  formatIdr,
  matchesPeriodScope,
  type PeriodScope,
  type PortalData,
} from "@/lib/portal/data";
import {
  DocumentPreviewModal,
  buildBaspPreviewDoc,
  buildBastPreviewDoc,
  buildSjPreviewDoc,
  buildSphPreviewDoc,
  type PreviewDocPayload,
} from "./DocumentPreviewModal";
import { CurrencyInput } from "./CurrencyInput";
import { SearchableCombobox } from "./SearchableCombobox";
import {
  MISSION_LINE_KIND,
  getMissionStatusMeta,
  missionOrderDraftSchema,
  type MissionDivision,
  type MissionLineKind,
  type MissionOrderDraft,
  type MissionOrderLine,
  type MissionOrderRecord,
  type MissionOrderStatus,
} from "@/lib/portal/mission-orders";
import {
  doesLotMatchItem,
  type InventoryLot,
} from "@/lib/portal/purchasing-inventory";
import {
  MIN_MARGIN_THRESHOLD_PCT,
  WORKFLOW_TYPES,
  WORKFLOW_TYPE_LABELS,
  buildWarehouseCatalogWithHpp,
  calculateQuotationMargin,
  evaluateMarginGate,
  resolveClientMeta,
  type ClientOverrideMap,
  type MarginApprovalStatus,
  type ProspectRecord,
  type SimulationOrderMetaMap,
  type WorkflowType,
} from "@/lib/portal/b2b-simulation";
import {
  PORTAL_STAGGER_CONTAINER,
  PORTAL_STAGGER_ITEM,
  m,
} from "./PortalMotion";
import { useFormAutoAdvance } from "./useFormAutoAdvance";

interface OrderRequestsViewProps {
  data: PortalData;
  missions: MissionOrderRecord[];
  inventoryLots: InventoryLot[];
  prospects?: ProspectRecord[];
  clientOverrides?: ClientOverrideMap;
  orderMetaMap?: SimulationOrderMetaMap;
  initialClientPreset?: {
    name: string;
    division: MissionDivision;
    address?: string;
  } | null;
  onClearInitialClientPreset?: () => void;
  initialQuery?: string;
  periodScope?: PeriodScope;
  onPeriodScopeChange?: (next: PeriodScope) => void;
  onSaveMission: (
    draft: MissionOrderDraft,
    takeImmediately: boolean,
    metaPatch?: {
      workflowType: WorkflowType;
      estimatedCogs: number;
      estimatedMarginPct?: number;
      marginApprovalStatus: MarginApprovalStatus;
    }
  ) => {
    mission: MissionOrderRecord;
    createdDraftPoNo?: string;
    reservedLineCount: number;
    shortfallLineCount: number;
  };
  onUpdateMission: (
    missionId: string,
    draft: MissionOrderDraft,
    metaPatch?: {
      workflowType: WorkflowType;
      estimatedCogs: number;
      estimatedMarginPct?: number;
      marginApprovalStatus: MarginApprovalStatus;
    }
  ) => {
    mission: MissionOrderRecord | null;
    createdDraftPoNo?: string;
    reservedLineCount: number;
    shortfallLineCount: number;
  };
  onApproveMargin?: (missionId: string) => void;
  onRejectMargin?: (missionId: string, reason?: string) => void;
  onCancelMission: (missionId: string) => void;
  onTakeMission: (missionId: string) => {
    createdDraftPoNo?: string;
    reservedLineCount: number;
    shortfallLineCount: number;
  };
  onSendSph?: (missionId: string) => void;
  onReceiveClientPo?: (missionId: string, clientPoNo: string) => void;
  onOpenPurchasing: () => void;
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const mIdx = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${mIdx}-${d}`;
}

function createEmptyMissionLine(
  index: number,
  kind: MissionLineKind = "goods"
): MissionOrderLine {
  return {
    id: `sm-line-${Date.now()}-${index}`,
    kind,
    itemName: "",
    sku: "",
    uom: kind === "service" ? "Service" : UOM_OPTIONS[0],
    qtyRequested: 1,
    unitSellPrice: 0,
    qtyReserved: 0,
    qtyShortfall: 0,
    reservedLotIds: [],
    linkedPoId: "",
  };
}

function createInitialMissionDraft(
  defaultSalesperson: string
): MissionOrderDraft {
  return {
    clientPoNo: "",
    clientPoAttachmentName: "",
    clientPoAttachmentDataUrl: "",
    clientName: "",
    projectName: "",
    projectSite: "",
    division: "ICT",
    salesPerson: defaultSalesperson,
    requestDate: getTodayIso(),
    targetDeadline: "",
    notes: "",
    lines: [createEmptyMissionLine(1, "goods")],
  };
}

const PROGRESS_STEPS: ReadonlyArray<{
  key: MissionOrderStatus;
  short: string;
}> = [
  { key: "draft", short: "Draft" },
  { key: "waiting_procurement", short: "Procurement" },
  { key: "ready_to_install", short: "Ready" },
  { key: "on_progress", short: "Progress" },
  { key: "completed", short: "Completed" },
  { key: "invoiced", short: "Invoiced" },
];

export function QuotationKpiStrip({
  missions,
  periodScope = DEFAULT_PERIOD_SCOPE,
}: {
  missions: readonly MissionOrderRecord[];
  periodScope?: PeriodScope;
}) {
  const kpiCounts = useMemo(() => {
    const scoped =
      periodScope.preset === "all"
        ? missions
        : missions.filter((mItem) =>
            matchesPeriodScope(mItem.requestDate, periodScope)
          );
    let draftCount = 0;
    let waitingCount = 0;
    let readyOrProgress = 0;
    let completedCount = 0;
    for (const mItem of scoped) {
      if (mItem.status === "draft") draftCount += 1;
      else if (mItem.status === "waiting_procurement") waitingCount += 1;
      else if (
        mItem.status === "ready_to_install" ||
        mItem.status === "on_progress"
      ) {
        readyOrProgress += 1;
      } else if (mItem.status === "completed") {
        completedCount += 1;
      }
    }
    return {
      total: scoped.length,
      draftCount,
      waitingCount,
      readyOrProgress,
      completedCount,
    };
  }, [missions, periodScope]);

  return (
    <m.div
      variants={PORTAL_STAGGER_CONTAINER}
      initial="hidden"
      animate="visible"
      className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4"
    >
      <m.article variants={PORTAL_STAGGER_ITEM} className="p-card p-4">
        <p className="p-t12 p-muted">Total Quotations</p>
        <p className="p-t22 p-ink mt-1 font-bold tabular-nums">
          {kpiCounts.total} Orders
        </p>
        <p className="p-t11 p-muted mt-1">
          {kpiCounts.draftCount} draft awaiting Client PO
        </p>
      </m.article>

      <m.article variants={PORTAL_STAGGER_ITEM} className="p-card p-4">
        <p className="p-t12 p-muted">Waiting Procurement</p>
        <p className="p-t22 p-ink mt-1 font-bold tabular-nums">
          {kpiCounts.waitingCount} Orders
        </p>
        <p className="p-t11 p-muted mt-1">
          Stock shortfall routed to Procurement
        </p>
      </m.article>

      <m.article variants={PORTAL_STAGGER_ITEM} className="p-card p-4">
        <p className="p-t12 p-muted">Ready / In Progress</p>
        <p className="p-t22 p-ink mt-1 font-bold tabular-nums">
          {kpiCounts.readyOrProgress} Active
        </p>
        <p className="p-t11 p-muted mt-1">
          Reserved stock tagged · Fulfillment stage
        </p>
      </m.article>

      <m.article variants={PORTAL_STAGGER_ITEM} className="p-card p-4">
        <p className="p-t12 p-muted">Ready to Invoice</p>
        <p
          className="p-t22 mt-1 font-bold tabular-nums"
          style={{
            color:
              kpiCounts.completedCount > 0
                ? "var(--p-status-ok-text)"
                : "var(--p-ink)",
          }}
        >
          {kpiCounts.completedCount} Completed
        </p>
        <p className="p-t11 p-muted mt-1">
          Ready for Finance verification &amp; invoicing
        </p>
      </m.article>
    </m.div>
  );
}

export function OrderRequestsView({
  data,
  missions,
  inventoryLots,
  prospects = [],
  clientOverrides = {},
  orderMetaMap = {},
  initialClientPreset = null,
  onClearInitialClientPreset,
  initialQuery = "",
  periodScope = DEFAULT_PERIOD_SCOPE,
  onPeriodScopeChange,
  onSaveMission,
  onUpdateMission,
  onCancelMission,
  onTakeMission,
  onSendSph,
  onReceiveClientPo,
  onApproveMargin,
  onRejectMargin,
  onOpenPurchasing,
}: OrderRequestsViewProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const { handleKeyDown, handlePointerDown, handleChange } =
    useFormAutoAdvance(formRef);

  const formOptions = useMemo(() => extractInvoiceFormOptions(data), [data]);
  const salesChoices = useMemo(() => {
    const set = new Set([...formOptions.salespersons, "Bono"]);
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [formOptions.salespersons]);

  const [subMode, setSubMode] = useState<"queue" | "new">(
    initialClientPreset ? "new" : missions.length > 0 ? "queue" : "new"
  );
  const [draft, setDraft] = useState<MissionOrderDraft>(() => {
    const base = createInitialMissionDraft(salesChoices[0] ?? "Bono");
    if (initialClientPreset) {
      return {
        ...base,
        clientName: initialClientPreset.name,
        division: initialClientPreset.division,
        projectSite: initialClientPreset.address ?? "",
      };
    }
    return base;
  });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<{
    text: string;
    showPurchasingShortcut?: boolean;
  } | null>(null);
  const [query, setQuery] = useState(initialQuery);
  const [statusFilter, setStatusFilter] = useState<"all" | MissionOrderStatus>(
    "all"
  );
  const [workflowFilter, setWorkflowFilter] = useState<"all" | WorkflowType>(
    "all"
  );
  const [workflowType, setWorkflowType] = useState<WorkflowType>(() => {
    if (initialClientPreset) {
      const meta = resolveClientMeta(
        initialClientPreset.name,
        prospects,
        clientOverrides
      );
      if (meta.clientType === "contract") return "blanket_contract";
    }
    return "project_survey";
  });
  const [estCostMap, setEstCostMap] = useState<Record<string, number>>({});
  const [rejectingMissionId, setRejectingMissionId] = useState<string | null>(
    null
  );
  const [rejectReasonInput, setRejectReasonInput] = useState("");
  const [editingMission, setEditingMission] =
    useState<MissionOrderRecord | null>(null);
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [previewAttachmentMission, setPreviewAttachmentMission] =
    useState<MissionOrderRecord | null>(null);
  const [previewDoc, setPreviewDoc] = useState<PreviewDocPayload | null>(null);

  function openSphPreviewFromMission(mission: MissionOrderRecord) {
    const simMeta = orderMetaMap[mission.id];
    const effectiveSphStatus =
      mission.status !== "draft"
        ? "po_received"
        : simMeta?.sphStatus === "sent"
          ? "sent"
          : "draft";
    const sphNo =
      simMeta?.sphNo ||
      `SPH/DRAFT/${mission.missionNo.split("/").pop() ?? "001"}`;

    const resolvedClient = resolveClientMeta(
      mission.clientName,
      prospects,
      clientOverrides
    );
    setPreviewDoc(
      buildSphPreviewDoc({
        sphNo,
        sphStatus: effectiveSphStatus,
        revisedCount: simMeta?.revisedCount,
        requestDate: mission.requestDate,
        clientName: mission.clientName,
        clientAddress: resolvedClient.address || mission.projectSite,
        clientPoNo: mission.clientPoNo,
        projectName: mission.projectName,
        projectSite: mission.projectSite,
        division: mission.division,
        salesPerson: mission.salesPerson,
        notes: mission.notes,
        lines: mission.lines,
        primaryAction:
          effectiveSphStatus === "draft" &&
          onSendSph &&
          simMeta?.marginApprovalStatus !== "pending_approval" &&
          simMeta?.marginApprovalStatus !== "rejected"
            ? {
                label: "Send Quotation",
                onClick: () => {
                  handleSendSphClick(mission);
                  setPreviewDoc(null);
                },
              }
            : undefined,
      })
    );
  }

  function openSphPreviewFromDraft() {
    const resolvedClient = resolveClientMeta(
      draft.clientName,
      prospects,
      clientOverrides
    );
    setPreviewDoc(
      buildSphPreviewDoc({
        sphNo: "SPH/DRAFT/PREVIEW",
        sphStatus: "draft",
        requestDate: draft.requestDate,
        clientName: draft.clientName.trim() || "(Not specified)",
        clientAddress: resolvedClient.address || draft.projectSite.trim(),
        clientPoNo: draft.clientPoNo.trim(),
        projectName: draft.projectName.trim(),
        projectSite: draft.projectSite.trim(),
        division: draft.division,
        salesPerson: draft.salesPerson,
        notes: draft.notes.trim(),
        lines: draft.lines,
      })
    );
  }

  // Combined client & prospect options (Step 1)
  const clientSuggestions = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of prospects) {
      const label = p.status === "prospek" ? "Prospect" : "Client";
      const contractTag = p.clientType === "contract" ? " · Contract" : "";
      map.set(p.name, `${label}${contractTag} · ${p.division}`);
    }
    for (const c of formOptions.customers) {
      if (!map.has(c)) {
        const meta = resolveClientMeta(c, prospects, clientOverrides);
        map.set(
          c,
          meta.clientType === "contract"
            ? "Active Client · Contract"
            : "Active Client"
        );
      }
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [prospects, clientOverrides, formOptions.customers]);

  // Catalog suggestions aggregated from available warehouse PO lots + HPP (Step 2)
  const catalogItems = useMemo(
    () => buildWarehouseCatalogWithHpp(inventoryLots),
    [inventoryLots]
  );

  const clientComboboxOptions = useMemo(
    () =>
      clientSuggestions.map(([name, subtitle]) => {
        const meta = resolveClientMeta(name, prospects, clientOverrides);
        return {
          value: name,
          subtitle: meta.address ? `${subtitle} · ${meta.address}` : subtitle,
          badge: meta.clientType === "contract" ? "Contract" : undefined,
          badgeTone: meta.clientType === "contract" ? ("contract" as const) : undefined,
        };
      }),
    [clientSuggestions, prospects, clientOverrides]
  );

  const catalogComboboxOptions = useMemo(
    () =>
      catalogItems.map((c) => ({
        value: c.itemName,
        subtitle: `${c.availableQty} ${c.uom} · COGS ${formatIdr(c.avgHpp)}${c.defaultSellPrice > 0 ? ` · Sell ${formatIdr(c.defaultSellPrice)}` : ""}`,
        badge: c.sku || undefined,
        badgeTone: "muted" as const,
      })),
    [catalogItems]
  );

  const scopedMissions = useMemo(() => {
    if (periodScope.preset === "all") return missions;
    return missions.filter((mItem) =>
      matchesPeriodScope(mItem.requestDate, periodScope)
    );
  }, [missions, periodScope]);

  const liveMargin = useMemo(
    () =>
      calculateQuotationMargin(
        draft.lines.map((line) => ({
          qtyRequested: line.qtyRequested,
          unitSellPrice: line.unitSellPrice,
          estimatedCost: estCostMap[line.id] ?? 0,
        }))
      ),
    [draft.lines, estCostMap]
  );

  const liveMarginGate = useMemo(
    () => evaluateMarginGate(liveMargin.marginPct, liveMargin.hasCogs),
    [liveMargin.marginPct, liveMargin.hasCogs]
  );

  const filteredMissions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scopedMissions.filter((mItem) => {
      if (statusFilter !== "all" && mItem.status !== statusFilter) {
        return false;
      }
      if (workflowFilter !== "all") {
        const wf = orderMetaMap[mItem.id]?.workflowType ?? "project_survey";
        if (wf !== workflowFilter) return false;
      }
      if (!q) return true;
      const linesHay = mItem.lines
        .map((l) => `${l.itemName} ${l.sku}`)
        .join(" ")
        .toLowerCase();
      return (
        mItem.missionNo.toLowerCase().includes(q) ||
        mItem.clientPoNo.toLowerCase().includes(q) ||
        mItem.clientName.toLowerCase().includes(q) ||
        mItem.projectName.toLowerCase().includes(q) ||
        linesHay.includes(q)
      );
    });
  }, [scopedMissions, statusFilter, workflowFilter, orderMetaMap, query]);

  function getAvailableWarehouseQty(itemName: string, sku: string): number {
    if (!itemName.trim() && !sku.trim()) return 0;
    let total = 0;
    for (const lot of inventoryLots) {
      if (
        lot.source === "po" &&
        lot.allocationStatus === "available" &&
        lot.remainingQty > 0 &&
        doesLotMatchItem(lot, itemName, sku)
      ) {
        total += lot.remainingQty;
      }
    }
    return total;
  }

  function updateHeader<K extends keyof MissionOrderDraft>(
    field: K,
    value: MissionOrderDraft[K]
  ) {
    setErrorMessage(null);
    setDraft((prev) => ({ ...prev, [field]: value }));
  }

  function updateLine(lineId: string, patch: Partial<MissionOrderLine>) {
    setErrorMessage(null);
    setDraft((prev) => ({
      ...prev,
      lines: prev.lines.map((l) => (l.id === lineId ? { ...l, ...patch } : l)),
    }));
  }

  function handleAddLine(kind: MissionLineKind) {
    setErrorMessage(null);
    setDraft((prev) => ({
      ...prev,
      lines: [
        ...prev.lines,
        createEmptyMissionLine(prev.lines.length + 1, kind),
      ],
    }));
  }

  function handleRemoveLine(lineId: string) {
    if (draft.lines.length <= 1) return;
    setErrorMessage(null);
    setDraft((prev) => ({
      ...prev,
      lines: prev.lines.filter((l) => l.id !== lineId),
    }));
  }

  function handleAttachmentChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const kb = Math.max(1, Math.round(file.size / 1024));
    const label = `${file.name} (${kb} KB)`;
    updateHeader("clientPoAttachmentName", label);

    if (file.size <= 1_500_000) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          updateHeader("clientPoAttachmentDataUrl", reader.result);
        }
      };
      reader.readAsDataURL(file);
    } else {
      updateHeader("clientPoAttachmentDataUrl", "");
    }
  }

  function handleStartEditMission(mission: MissionOrderRecord) {
    setErrorMessage(null);
    setEditingMission(mission);
    setWorkflowType(orderMetaMap[mission.id]?.workflowType ?? "project_survey");
    const seededCosts: Record<string, number> = {};
    for (const line of mission.lines) {
      if (line.kind === "goods") {
        const match = catalogItems.find(
          (c) =>
            c.itemName.toUpperCase() === line.itemName.trim().toUpperCase()
        );
        seededCosts[line.id] = match?.avgHpp ?? 0;
      } else {
        seededCosts[line.id] = 0;
      }
    }
    setEstCostMap(seededCosts);
    setDraft({
      clientPoNo: mission.clientPoNo,
      clientPoAttachmentName: mission.clientPoAttachmentName ?? "",
      clientPoAttachmentDataUrl: mission.clientPoAttachmentDataUrl ?? "",
      clientName: mission.clientName,
      projectName: mission.projectName ?? "",
      projectSite: mission.projectSite ?? "",
      division: mission.division,
      salesPerson: mission.salesPerson,
      requestDate: mission.requestDate,
      targetDeadline: mission.targetDeadline ?? "",
      notes: mission.notes ?? "",
      lines: mission.lines.map((l) => ({ ...l })),
    });
    setSubMode("new");
  }

  function handleCancelEditForm() {
    setEditingMission(null);
    setErrorMessage(null);
    setWorkflowType("project_survey");
    setEstCostMap({});
    setDraft(createInitialMissionDraft(salesChoices[0] ?? "Bono"));
    onClearInitialClientPreset?.();
    setSubMode("queue");
  }

  function handleSubmit(takeImmediately: boolean) {
    const parsed = missionOrderDraftSchema.safeParse(draft);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      setErrorMessage(
        firstIssue?.message ??
          "Please fill in Client PO number, Customer, Salesperson, and requested items."
      );
      return;
    }

    const metaPatch = {
      workflowType,
      estimatedCogs: liveMargin.estimatedCogs,
      estimatedMarginPct: liveMargin.marginPct ?? undefined,
      marginApprovalStatus: liveMarginGate.status,
    };

    const effectiveTake = takeImmediately && !liveMarginGate.requiresApproval;

    if (editingMission) {
      const wasSent = orderMetaMap[editingMission.id]?.sphStatus === "sent";
      const updated = onUpdateMission(editingMission.id, parsed.data, metaPatch);
      if (updated.mission) {
        setStatusNotice({
          text: updated.createdDraftPoNo
            ? `${updated.mission.missionNo} updated & stock re-checked. Draft PO Request ${updated.createdDraftPoNo} generated for shortfall items.`
            : liveMarginGate.requiresApproval
              ? `${updated.mission.missionNo} saved — margin below ${MIN_MARGIN_THRESHOLD_PCT}% requires manager approval before sending.`
              : wasSent
                ? `${updated.mission.missionNo} revised & saved (marked as Revised). Ready to receive Client PO.`
                : `${updated.mission.missionNo} (Client PO ${updated.mission.clientPoNo}) updated successfully.`,
          showPurchasingShortcut: Boolean(updated.createdDraftPoNo),
        });
      }
      setEditingMission(null);
      setErrorMessage(null);
      setWorkflowType("project_survey");
      setEstCostMap({});
      setDraft(createInitialMissionDraft(salesChoices[0] ?? "Bono"));
      setSubMode("queue");
      return;
    }

    const result = onSaveMission(parsed.data, effectiveTake, metaPatch);
    if (effectiveTake) {
      if (result.createdDraftPoNo) {
        setStatusNotice({
          text: `${result.mission.missionNo} (Client PO ${result.mission.clientPoNo}) approved & forwarded. Reserved ${result.reservedLineCount} in-stock line(s) and auto-created Draft PO Request ${result.createdDraftPoNo} for Procurement.`,
          showPurchasingShortcut: true,
        });
      } else {
        setStatusNotice({
          text: `${result.mission.missionNo} (Client PO ${result.mission.clientPoNo}) approved & forwarded. All items reserved — ready for DO (SJ).`,
        });
      }
    } else if (liveMarginGate.requiresApproval) {
      setStatusNotice({
        text: `${result.mission.missionNo} saved as Draft (Pending Margin Approval). Margin is below ${MIN_MARGIN_THRESHOLD_PCT}%.`,
      });
    } else {
      setStatusNotice({
        text: `${result.mission.missionNo} saved as Draft Quotation. Preview or click "Send Quotation" when ready.`,
      });
    }

    if (periodScope.preset !== "all") {
      onPeriodScopeChange?.(DEFAULT_PERIOD_SCOPE);
    }
    setErrorMessage(null);
    setWorkflowType("project_survey");
    setEstCostMap({});
    setDraft(createInitialMissionDraft(salesChoices[0] ?? "Bono"));
    onClearInitialClientPreset?.();
    setSubMode("queue");
  }

  function handleSendSphClick(mission: MissionOrderRecord) {
    if (onSendSph) {
      onSendSph(mission.id);
    }
    const existingSph = orderMetaMap[mission.id]?.sphNo;
    setStatusNotice({
      text: `Quotation ${existingSph || ""} for ${mission.clientName} marked as Sent (Step 3 complete). Click "Receive Client PO" when confirmed.`,
    });
  }

  function handleConfirmReceiveClientPo(mission: MissionOrderRecord) {
    if (onReceiveClientPo) {
      onReceiveClientPo(mission.id, mission.clientPoNo);
    }
    handleTakeExisting(mission);
  }

  function handleTakeExisting(mission: MissionOrderRecord) {
    const res = onTakeMission(mission.id);
    if (res.createdDraftPoNo) {
      setStatusNotice({
        text: `${mission.missionNo} (PO Client ${mission.clientPoNo}) taken: reserved available stock and created Draft PO Request ${res.createdDraftPoNo} in Purchasing.`,
        showPurchasingShortcut: true,
      });
    } else {
      setStatusNotice({
        text: `${mission.missionNo} (PO Client ${mission.clientPoNo}) taken: all requested goods reserved in Inventory. Ready to Install!`,
      });
    }
  }

  return (
    <div className="min-w-0 space-y-4">
      {/* Single-row toolbar anchored above KPIs so tab position never shifts */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-1 flex-wrap items-center justify-start gap-2.5">
          {subMode === "queue" && (
            <div className="relative min-w-[220px] flex-1 sm:max-w-sm">
              <MagnifyingGlass
                size={15}
                className="p-muted pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search Quotation, Client PO, customer, or item..."
                aria-label="Search quotation orders"
                className="p-t13 p-ink w-full border py-1.5 pr-3 pl-9 focus:outline-none"
                style={{
                  borderRadius: "9999px",
                  borderColor: "var(--p-border-strong)",
                  backgroundColor: "var(--p-surface)",
                }}
              />
            </div>
          )}

          <button
            type="button"
            onClick={onOpenPurchasing}
            className="p-btn-sm inline-flex shrink-0 cursor-pointer items-center gap-1.5"
          >
            <span>Open Procurement</span>
            <ArrowRight size={12} weight="bold" aria-hidden="true" />
          </button>
        </div>

        <div
          className="p-seg-tabs shrink-0"
          role="tablist"
          aria-label="Order Request panel mode"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subMode === "queue"}
            data-active={subMode === "queue"}
            onClick={() => setSubMode("queue")}
            className="p-seg-tab cursor-pointer"
          >
            Quotation Queue ({scopedMissions.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subMode === "new"}
            data-active={subMode === "new"}
            onClick={() => setSubMode("new")}
            className="p-seg-tab cursor-pointer"
          >
            + New Quotation
          </button>
        </div>
      </div>

      {statusNotice && (
        <div
          role="status"
          className="p-t12 flex flex-wrap items-center justify-between gap-3 px-4 py-3"
          style={{
            borderRadius: "12px",
            backgroundColor: "var(--p-status-ok-bg)",
            border: "1px solid var(--p-status-ok-border)",
            color: "var(--p-status-ok-text)",
          }}
        >
          <span className="inline-flex items-center gap-2 font-medium">
            <CheckCircle size={16} weight="fill" aria-hidden="true" />
            <span>{statusNotice.text}</span>
          </span>
          <div className="flex items-center gap-2">
            {statusNotice.showPurchasingShortcut && (
              <button
                type="button"
                onClick={onOpenPurchasing}
                className="p-btn-sm cursor-pointer"
              >
                Go to Purchasing
              </button>
            )}
            <button
              type="button"
              onClick={() => setStatusNotice(null)}
              aria-label="Dismiss notification"
              className="p-muted hover:text-inherit"
            >
              <X size={14} weight="bold" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {subMode === "new" ? (
        <form
          ref={formRef}
          onSubmit={(e) => {
            e.preventDefault();
            handleSubmit(false);
          }}
          onKeyDown={handleKeyDown}
          onPointerDown={handlePointerDown}
          onChange={handleChange}
          className="min-w-0 space-y-4"
        >
          {/* Top Action Bar */}
          <div className="p-card p-card-accent flex min-w-0 flex-wrap items-center justify-between gap-2.5 px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <ClipboardText
                size={17}
                style={{ color: "var(--p-accent)" }}
                aria-hidden="true"
              />
              <span className="p-t14 p-ink font-semibold">
                {editingMission
                  ? `Edit Quotation · ${editingMission.missionNo}`
                  : "Draft Quotation"}
              </span>
              <span className="p-badge-muted">
                {editingMission
                  ? orderMetaMap[editingMission.id]?.sphStatus === "sent"
                    ? "Revision Mode"
                    : "Editing Mode"
                  : "Step 2–3 · Sales"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {editingMission ? (
                <>
                  <button
                    type="button"
                    onClick={openSphPreviewFromDraft}
                    className="p-btn-sm inline-flex cursor-pointer items-center gap-1.5"
                  >
                    <Eye size={13} aria-hidden="true" />
                    <span>Preview Quotation</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCancelEditForm}
                    className="p-btn-discard cursor-pointer"
                  >
                    Cancel Edit
                  </button>
                  <m.button
                    type="submit"
                    whileTap={{ scale: 0.97 }}
                    className="p-btn-save cursor-pointer"
                  >
                    <Check size={14} weight="bold" aria-hidden="true" />
                    <span>Save Changes</span>
                  </m.button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={openSphPreviewFromDraft}
                    className="p-btn-sm inline-flex cursor-pointer items-center gap-1.5"
                  >
                    <Eye size={13} aria-hidden="true" />
                    <span>Preview Quotation</span>
                  </button>
                  <m.button
                    type="submit"
                    whileTap={{ scale: 0.97 }}
                    className="p-btn-save cursor-pointer"
                  >
                    <Check size={14} weight="bold" aria-hidden="true" />
                    <span>Save Draft Quotation</span>
                  </m.button>
                </>
              )}
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="p-t12 flex items-center gap-2.5 px-4 py-2.5"
              style={{
                borderRadius: "12px",
                backgroundColor: "var(--p-heat-1)",
                border: "1px solid var(--p-bar-hover-stripe)",
                color: "var(--p-accent-hover)",
              }}
            >
              <WarningCircle size={17} weight="fill" aria-hidden="true" />
              <span className="font-medium">{errorMessage}</span>
            </div>
          )}

          {/* Compact Header Metadata (3–4 cols on desktop) */}
          <section
            aria-label="Quotation header details"
            className="p-card space-y-3 p-4"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label
                  htmlFor="sm-customer"
                  className="p-t11 p-ink mb-1 block font-semibold"
                >
                  Client / Customer <span style={{ color: "var(--p-accent)" }}>*</span>
                </label>
                <SearchableCombobox
                  id="sm-customer"
                  dataRequiredField
                  value={draft.clientName}
                  onChange={(nextName) => {
                    setErrorMessage(null);
                    setDraft((prev) => ({
                      ...prev,
                      clientName: nextName,
                    }));
                  }}
                  onSelectOption={(opt) => {
                    const meta = resolveClientMeta(
                      opt.value,
                      prospects,
                      clientOverrides
                    );
                    setErrorMessage(null);
                    setDraft((prev) => ({
                      ...prev,
                      clientName: opt.value,
                      projectSite: meta.address || prev.projectSite,
                      division: meta.division || prev.division,
                    }));
                    if (meta.clientType === "contract") {
                      setWorkflowType("blanket_contract");
                    } else if (workflowType === "blanket_contract") {
                      setWorkflowType("project_survey");
                    }
                  }}
                  options={clientComboboxOptions}
                  placeholder="Select prospect/client or type..."
                  searchPlaceholder="Search client or prospect..."
                  emptyText="No matching client — keep typing for a new client."
                />
              </div>

              <div>
                <label
                  htmlFor="sm-client-po"
                  className="p-t11 p-ink mb-1 block font-semibold"
                >
                  Client PO Reference <span style={{ color: "var(--p-accent)" }}>*</span>
                </label>
                <input
                  id="sm-client-po"
                  type="text"
                  data-required-field="true"
                  value={draft.clientPoNo}
                  onChange={(e) => updateHeader("clientPoNo", e.target.value)}
                  placeholder="e.g. PO-CLIENT-2026-089"
                  className="p-field-pill tabular-nums"
                />
              </div>

              <div>
                <label
                  htmlFor="sm-salesperson"
                  className="p-t11 p-ink mb-1 block font-semibold"
                >
                  Salesperson <span style={{ color: "var(--p-accent)" }}>*</span>
                </label>
                <select
                  id="sm-salesperson"
                  data-required-field="true"
                  value={draft.salesPerson}
                  onChange={(e) => updateHeader("salesPerson", e.target.value)}
                  className="p-field-pill"
                >
                  {salesChoices.map((rep) => (
                    <option key={rep} value={rep}>
                      {rep}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="sm-division"
                  className="p-t11 p-ink mb-1 block font-semibold"
                >
                  Division
                </label>
                <select
                  id="sm-division"
                  value={draft.division}
                  onChange={(e) =>
                    updateHeader("division", e.target.value as MissionDivision)
                  }
                  className="p-field-pill"
                >
                  <option value="ICT">ICT</option>
                  <option value="MS">MS (Managed Service)</option>
                  <option value="FOA">FOA</option>
                  <option value="Lainnya">Lainnya</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="sm-date"
                  className="p-t11 p-ink mb-1 block font-semibold"
                >
                  Quotation Date
                </label>
                <input
                  id="sm-date"
                  type="date"
                  value={draft.requestDate}
                  onChange={(e) => updateHeader("requestDate", e.target.value)}
                  className="p-field-pill tabular-nums"
                />
              </div>

              <div>
                <label
                  htmlFor="sm-deadline"
                  className="p-t11 p-ink mb-1 block font-semibold"
                >
                  Target Deadline
                </label>
                <input
                  id="sm-deadline"
                  type="date"
                  value={draft.targetDeadline}
                  onChange={(e) => updateHeader("targetDeadline", e.target.value)}
                  className="p-field-pill tabular-nums"
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-1">
                <label
                  htmlFor="sm-workflow"
                  className="p-t11 p-ink mb-1 block font-semibold"
                >
                  Workflow Type
                </label>
                <select
                  id="sm-workflow"
                  value={workflowType}
                  onChange={(e) =>
                    setWorkflowType(e.target.value as WorkflowType)
                  }
                  className="p-field-pill"
                >
                  <option value="project_survey">Project w/ Survey</option>
                  <option value="direct_retail">Direct Retail (No Survey)</option>
                  <option value="blanket_contract">Blanket Contract</option>
                </select>
              </div>

              <div className="sm:col-span-2 lg:col-span-1">
                <label
                  htmlFor="sm-project"
                  className="p-t11 p-ink mb-1 block font-semibold"
                >
                  Project Name
                </label>
                <input
                  id="sm-project"
                  type="text"
                  value={draft.projectName}
                  onChange={(e) => updateHeader("projectName", e.target.value)}
                  placeholder="e.g. Network Switch Upgrade"
                  className="p-field-pill"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <label
                  htmlFor="sm-site"
                  className="p-t11 p-ink mb-1 block font-semibold"
                >
                  Client Address / Project Site
                </label>
                <input
                  id="sm-site"
                  type="text"
                  value={draft.projectSite}
                  onChange={(e) => updateHeader("projectSite", e.target.value)}
                  placeholder="Auto-filled from client profile or enter site..."
                  className="p-field-pill"
                />
              </div>

              <div className="lg:col-span-4">
                <label
                  htmlFor="sm-notes"
                  className="p-t11 p-ink mb-1 block font-semibold"
                >
                  Notes / Terms
                </label>
                <input
                  id="sm-notes"
                  type="text"
                  value={draft.notes}
                  onChange={(e) => updateHeader("notes", e.target.value)}
                  placeholder="Scope notes, delivery terms..."
                  className="p-field-pill"
                />
              </div>

              <div className="lg:col-span-3">
                <label
                  htmlFor="sm-po-file"
                  className="p-t11 p-ink mb-1 block font-semibold"
                >
                  Client PO File <span className="p-t10 p-muted font-normal">(Optional)</span>
                </label>
                <div className="flex h-[36px] items-center gap-2">
                  <label
                    htmlFor="sm-po-file"
                    className="p-btn-sm inline-flex shrink-0 cursor-pointer items-center gap-1.5"
                  >
                    <UploadSimple size={12} weight="bold" aria-hidden="true" />
                    <span>Attach</span>
                  </label>
                  <input
                    id="sm-po-file"
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp"
                    onChange={handleAttachmentChange}
                    className="sr-only"
                  />
                  <span className="p-t10 p-muted truncate">
                    {draft.clientPoAttachmentName || "PDF / Image"}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Goods & Service Lines */}
          <section
            aria-label="Requested goods and services"
            className="p-card min-w-0 overflow-hidden p-5 sm:p-6"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="p-t14 p-ink font-semibold">
                  Requested Goods &amp; Services ({draft.lines.length})
                </h2>
                <p className="p-t11 p-muted mt-0.5">
                  When Taken, available Goods are reserved exclusively for this PO Client; missing qty auto-triggers a Draft PO Request in Purchasing.
                </p>
              </div>
            </div>

            <div className="w-full overflow-x-auto">
              <table className="w-full min-w-[960px] table-fixed border-collapse text-left">
                <thead>
                  <tr
                    className="p-table-head border-b"
                    style={{ borderColor: "var(--p-border)" }}
                  >
                    <th className="w-[100px] px-2.5 py-2.5 font-medium">Type</th>
                    <th className="w-[225px] px-2.5 py-2.5 font-medium">
                      Item / Service Name
                    </th>
                    <th className="w-[110px] px-2.5 py-2.5 font-medium">SKU</th>
                    <th className="w-[78px] px-2.5 py-2.5 font-medium">Qty</th>
                    <th className="w-[95px] px-2.5 py-2.5 font-medium">UoM</th>
                    <th className="w-[138px] px-2.5 py-2.5 text-right font-medium">
                      Sell Unit Price
                    </th>
                    <th className="w-[138px] px-2.5 py-2.5 text-right font-medium">
                      Est. Cost / HPP
                    </th>
                    <th className="w-[148px] px-2.5 py-2.5 font-medium">
                      Warehouse Check
                    </th>
                    <th className="w-[44px] px-1 py-2.5 text-center font-medium">
                      <span className="sr-only">Delete</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="p-table-body">
                  {draft.lines.map((line) => {
                    const availQty =
                      line.kind === "goods"
                        ? getAvailableWarehouseQty(line.itemName, line.sku ?? "")
                        : 0;
                    const catalogMatch = catalogItems.find(
                      (c) =>
                        c.itemName.toUpperCase() ===
                        line.itemName.trim().toUpperCase()
                    );
                    const shortfall =
                      line.kind === "goods"
                        ? Math.max(0, line.qtyRequested - availQty)
                        : 0;

                    return (
                      <tr key={line.id}>
                        <td className="px-2 py-2.5 align-top">
                          <select
                            aria-label="Line item type"
                            value={line.kind}
                            onChange={(e) => {
                              const nextKind = e.target.value as MissionLineKind;
                              updateLine(line.id, {
                                kind: nextKind,
                                uom:
                                  nextKind === "service" &&
                                  line.uom === UOM_OPTIONS[0]
                                    ? "Service"
                                    : nextKind === "goods" &&
                                        line.uom === "Service"
                                      ? UOM_OPTIONS[0]
                                      : line.uom,
                              });
                            }}
                            className="p-cell-pill"
                          >
                            {MISSION_LINE_KIND.map((k) => (
                              <option key={k} value={k}>
                                {k === "goods" ? "Goods" : "Service"}
                              </option>
                            ))}
                          </select>
                        </td>

                        <td className="px-2 py-2.5 align-top">
                          {line.kind === "goods" ? (
                            <SearchableCombobox
                              ariaLabel="Requested item or service name"
                              dataRequiredField
                              value={line.itemName}
                              onChange={(nextName) => {
                                updateLine(line.id, { itemName: nextName });
                              }}
                              onSelectOption={(opt) => {
                                const match = catalogItems.find(
                                  (c) =>
                                    c.itemName.toUpperCase() ===
                                    opt.value.trim().toUpperCase()
                                );
                                updateLine(line.id, {
                                  itemName: opt.value,
                                  sku: match?.sku || line.sku,
                                  uom: match?.uom || line.uom,
                                  unitSellPrice:
                                    match && match.defaultSellPrice > 0
                                      ? match.defaultSellPrice
                                      : line.unitSellPrice,
                                });
                                if (match && match.avgHpp > 0) {
                                  setEstCostMap((prev) => ({
                                    ...prev,
                                    [line.id]: match.avgHpp,
                                  }));
                                }
                              }}
                              options={catalogComboboxOptions}
                              placeholder="Pick warehouse item or type..."
                              searchPlaceholder="Search inventory items..."
                              emptyText="No matching item — keep typing as custom item."
                              className="p-cell-pill"
                            />
                          ) : (
                            <input
                              type="text"
                              aria-label="Requested item or service name"
                              data-required-field="true"
                              value={line.itemName}
                              onChange={(e) =>
                                updateLine(line.id, { itemName: e.target.value })
                              }
                              placeholder="e.g. Installation & Configuration Service"
                              className="p-cell-pill"
                            />
                          )}
                          {catalogMatch && line.kind === "goods" && (
                            <span className="p-t10 p-muted mt-0.5 block tabular-nums">
                              SKU {catalogMatch.sku || "—"} · COGS {formatIdr(catalogMatch.avgHpp)}
                              {catalogMatch.defaultSellPrice > 0
                                ? ` · Default Sell ${formatIdr(catalogMatch.defaultSellPrice)}`
                                : ""}
                            </span>
                          )}
                        </td>

                        <td className="px-2 py-2.5 align-top">
                          <input
                            type="text"
                            aria-label="SKU"
                            value={line.sku ?? ""}
                            onChange={(e) =>
                              updateLine(line.id, { sku: e.target.value })
                            }
                            placeholder={
                              line.kind === "service" ? "SVC" : "Optional SKU"
                            }
                            className="p-cell-pill"
                          />
                        </td>

                        <td className="px-2 py-2.5 align-top">
                          <input
                            type="number"
                            min={1}
                            aria-label="Requested quantity"
                            value={line.qtyRequested}
                            onChange={(e) =>
                              updateLine(line.id, {
                                qtyRequested: Math.max(
                                  1,
                                  Number(e.target.value) || 1
                                ),
                              })
                            }
                            className="p-cell-pill tabular-nums"
                          />
                        </td>

                        <td className="px-2 py-2.5 align-top">
                          <select
                            aria-label="Unit of Measure"
                            value={line.uom}
                            onChange={(e) =>
                              updateLine(line.id, { uom: e.target.value })
                            }
                            className="p-cell-pill"
                          >
                            {UOM_OPTIONS.map((u) => (
                              <option key={u} value={u}>
                                {u}
                              </option>
                            ))}
                          </select>
                        </td>

                        <td className="px-2 py-2.5 align-top">
                          <CurrencyInput
                            aria-label="Unit sell price"
                            value={line.unitSellPrice}
                            onValueChange={(nextVal) =>
                              updateLine(line.id, { unitSellPrice: nextVal })
                            }
                            placeholder=""
                            className="p-cell-pill text-right tabular-nums"
                          />
                        </td>

                        <td className="px-2 py-2.5 align-top">
                          <CurrencyInput
                            aria-label="Estimated cost per unit (HPP)"
                            value={estCostMap[line.id] ?? 0}
                            onValueChange={(nextVal) =>
                              setEstCostMap((prev) => ({
                                ...prev,
                                [line.id]: nextVal,
                              }))
                            }
                            placeholder="Optional"
                            className="p-cell-pill text-right tabular-nums"
                          />
                        </td>

                        <td className="px-2 py-3 align-top">
                          {line.kind === "service" ? (
                            <span className="p-badge-muted">No stock needed</span>
                          ) : !line.itemName.trim() ? (
                            <span className="p-t11 p-muted">Enter item</span>
                          ) : (
                            <div className="space-y-1">
                              {shortfall === 0 ? (
                                <span className="p-badge-ok">
                                  In Stock ({availQty} avail)
                                </span>
                              ) : availQty > 0 ? (
                                <span className="p-badge-warn">
                                  {availQty} avail · Shortage {shortfall}
                                </span>
                              ) : (
                                <span className="p-badge-warn">
                                  0 stock · Shortage {shortfall}
                                </span>
                              )}
                              {catalogMatch && catalogMatch.avgHpp > 0 && (
                                <p className="p-t10 p-muted tabular-nums">
                                  COGS: {formatIdr(catalogMatch.avgHpp)}
                                </p>
                              )}
                            </div>
                          )}
                        </td>

                        <td className="px-1 py-2.5 text-center align-top">
                          <button
                            type="button"
                            disabled={draft.lines.length <= 1}
                            onClick={() => handleRemoveLine(line.id)}
                            aria-label="Remove line"
                            className="p-muted inline-flex h-8 w-8 items-center justify-center rounded-full transition hover:text-inherit disabled:opacity-30"
                          >
                            <Trash size={14} aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div
              className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4"
              style={{ borderColor: "var(--p-border)" }}
            >
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleAddLine("goods")}
                  className="p-btn-sm inline-flex cursor-pointer items-center gap-1.5"
                >
                  <Plus size={12} weight="bold" aria-hidden="true" />
                  <span>Add Goods</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleAddLine("service")}
                  className="p-btn-sm inline-flex cursor-pointer items-center gap-1.5"
                >
                  <Wrench size={12} weight="bold" aria-hidden="true" />
                  <span>Add Service</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-4 tabular-nums">
                <span className="p-t12 p-charcoal">
                  Est. Value:{" "}
                  <strong className="p-ink">
                    {formatIdr(liveMargin.estimatedValue)}
                  </strong>
                </span>
                <span className="p-t12 p-charcoal">
                  Est. COGS:{" "}
                  <strong className="p-ink">
                    {formatIdr(liveMargin.estimatedCogs)}
                  </strong>
                </span>
                <span className="p-t12 p-charcoal">
                  Est. Gross Profit:{" "}
                  <strong
                    style={{
                      color:
                        liveMargin.hasCogs && liveMargin.estimatedGrossProfit < 0
                          ? "var(--p-danger-text)"
                          : "var(--p-ink)",
                    }}
                  >
                    {liveMargin.hasCogs
                      ? formatIdr(liveMargin.estimatedGrossProfit)
                      : "N/A"}
                  </strong>
                </span>
                <span
                  className={
                    !liveMargin.hasCogs || liveMargin.marginPct === null
                      ? "p-badge-muted"
                      : liveMarginGate.requiresApproval
                        ? "p-badge-danger"
                        : "p-badge-ok"
                  }
                >
                  <span className="p-status-dot" aria-hidden="true" />
                  <span>
                    {!liveMargin.hasCogs || liveMargin.marginPct === null
                      ? "Margin: N/A"
                      : `Margin ${liveMargin.marginPct.toFixed(1)}%`}
                  </span>
                </span>
              </div>
            </div>

            {liveMarginGate.requiresApproval && (
              <div
                role="alert"
                className="p-t12 mt-3 flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5"
                style={{
                  borderColor: "var(--p-warning-border)",
                  backgroundColor: "var(--p-warning-soft)",
                  color: "var(--p-warning-text)",
                }}
              >
                <WarningCircle size={16} weight="fill" aria-hidden="true" />
                <span>
                  Margin is below the {MIN_MARGIN_THRESHOLD_PCT}% company
                  threshold. Manager approval is required before sending this
                  quotation.
                </span>
              </div>
            )}
          </section>
        </form>
      ) : (
        <div className="space-y-4">
          {/* Status & Workflow Filter Pills */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div
                className="p-filter-group"
                role="group"
                aria-label="Filter quotation order status"
              >
                {(
                  [
                    { id: "all", label: "All" },
                    { id: "draft", label: "Draft" },
                    { id: "waiting_procurement", label: "Procurement" },
                    { id: "ready_to_install", label: "Ready" },
                    { id: "on_progress", label: "Progress" },
                    { id: "completed", label: "Completed" },
                    { id: "invoiced", label: "Invoiced" },
                    { id: "cancelled", label: "Cancelled" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    data-active={statusFilter === opt.id}
                    onClick={() => setStatusFilter(opt.id)}
                    className="p-filter-pill cursor-pointer"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <select
                aria-label="Filter by workflow type"
                value={workflowFilter}
                onChange={(e) =>
                  setWorkflowFilter(e.target.value as "all" | WorkflowType)
                }
                className="p-field-pill"
                style={{ width: "auto", height: "30px", fontSize: "11px" }}
              >
                <option value="all">All Types</option>
                {WORKFLOW_TYPES.map((wf) => (
                  <option key={wf} value={wf}>
                    {WORKFLOW_TYPE_LABELS[wf]}
                  </option>
                ))}
              </select>
            </div>
            <span className="p-t11 p-muted tabular-nums">
              Showing {filteredMissions.length} of {scopedMissions.length} orders
            </span>
          </div>

          {filteredMissions.length === 0 ? (
            <div className="p-card p-8 text-center">
              <ClipboardText
                size={28}
                className="p-muted mx-auto"
                aria-hidden="true"
              />
              <p className="p-t14 p-ink mt-3 font-semibold">
                No quotations (Order Requests) yet
              </p>
              <p className="p-t12 p-muted mt-1">
                Record incoming Client POs here to reserve inventory stock, trigger Draft PO Requests for shortfall items, and convert completed orders into Invoices.
              </p>
              <button
                type="button"
                onClick={() => setSubMode("new")}
                className="p-btn-save mt-4 inline-flex cursor-pointer"
              >
                <Plus size={14} weight="bold" aria-hidden="true" />
                <span>Input First Client PO</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredMissions.map((mission) => {
                const statusMeta = getMissionStatusMeta(mission.status);
                const estTotal = mission.lines.reduce(
                  (s, l) => s + l.qtyRequested * l.unitSellPrice,
                  0
                );
                const simMeta = orderMetaMap[mission.id];
                const effectiveWorkflow: WorkflowType =
                  simMeta?.workflowType ?? "project_survey";
                const marginStatus: MarginApprovalStatus =
                  simMeta?.marginApprovalStatus ?? "not_required";
                const isMarginLocked =
                  mission.status === "draft" &&
                  (marginStatus === "pending_approval" ||
                    marginStatus === "rejected");
                const hasMarginPct =
                  typeof simMeta?.estimatedMarginPct === "number";
                const effectiveSphStatus =
                  mission.status !== "draft"
                    ? "po_received"
                    : simMeta?.sphStatus === "sent"
                      ? "sent"
                      : "draft";
                const hasShortfall = mission.lines.some(
                  (l) => l.kind === "goods" && (l.qtyShortfall ?? 0) > 0
                );

                // Single calm primary status per card (Dashboard-calm rule)
                const primaryStatus = (() => {
                  if (mission.status === "draft") {
                    if (marginStatus === "pending_approval") {
                      return {
                        label: "Pending Margin Approval",
                        toneClass: "p-tone-warn",
                      };
                    }
                    if (marginStatus === "rejected") {
                      return {
                        label: "Margin Rejected",
                        toneClass: "p-tone-danger",
                      };
                    }
                    if (effectiveSphStatus === "sent") {
                      return {
                        label:
                          (simMeta?.revisedCount ?? 0) > 0
                            ? "Quotation Sent · Revised"
                            : "Quotation Sent",
                        toneClass: "p-tone-info",
                      };
                    }
                    return {
                      label:
                        (simMeta?.revisedCount ?? 0) > 0
                          ? "Draft · Revised"
                          : "Draft",
                      toneClass: "p-tone-muted",
                    };
                  }
                  if (mission.status === "waiting_procurement") {
                    return {
                      label: "Waiting Procurement",
                      toneClass: "p-tone-warn",
                    };
                  }
                  if (mission.status === "ready_to_install") {
                    return {
                      label: "Ready to Install",
                      toneClass: "p-tone-teal",
                    };
                  }
                  if (mission.status === "on_progress") {
                    return { label: "In Delivery", toneClass: "p-tone-info" };
                  }
                  if (mission.status === "completed") {
                    return {
                      label: "Completed · Ready to Invoice",
                      toneClass: "p-tone-ok",
                    };
                  }
                  if (mission.status === "invoiced") {
                    return { label: "Invoiced", toneClass: "p-tone-violet" };
                  }
                  return { label: statusMeta.label, toneClass: "p-tone-muted" };
                })();

                return (
                  <article
                    key={mission.id}
                    className="p-card space-y-3 p-5"
                    aria-label={`Quotation ${mission.missionNo}`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                          <span className="p-t14 p-ink font-semibold tabular-nums">
                            {mission.missionNo}
                          </span>
                          <span
                            className={`p-status-text ${primaryStatus.toneClass}`}
                          >
                            <span className="p-status-dot" aria-hidden="true" />
                            <span>{primaryStatus.label}</span>
                          </span>
                          {mission.clientPoAttachmentName && (
                            <button
                              type="button"
                              onClick={() => setPreviewAttachmentMission(mission)}
                              className="p-t11 p-muted inline-flex cursor-pointer items-center gap-1 hover:underline"
                              title={`Preview ${mission.clientPoAttachmentName}`}
                            >
                              <Eye size={12} aria-hidden="true" />
                              <span>PO File</span>
                            </button>
                          )}
                        </div>
                        <p className="p-t13 p-ink font-medium">
                          {mission.clientName}
                          {mission.projectName ? (
                            <span className="p-muted font-normal">
                              {" "}
                              · {mission.projectName}
                            </span>
                          ) : null}
                        </p>
                        <p className="p-t11 p-muted flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums">
                          <span className="p-charcoal font-medium">
                            {WORKFLOW_TYPE_LABELS[effectiveWorkflow]}
                          </span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1">
                            <Tag size={11} aria-hidden="true" />
                            <span>{mission.clientPoNo}</span>
                          </span>
                          <span>·</span>
                          <span>{mission.division}</span>
                          {simMeta?.sphNo && (
                            <>
                              <span>·</span>
                              <span>{simMeta.sphNo}</span>
                            </>
                          )}
                          {simMeta?.sjNo && (
                            <>
                              <span>·</span>
                              <span>{simMeta.sjNo}</span>
                            </>
                          )}
                          <span>·</span>
                          <span>{mission.salesPerson}</span>
                          <span>·</span>
                          <span>
                            {mission.requestDate}
                            {mission.targetDeadline
                              ? ` → ${mission.targetDeadline}`
                              : ""}
                          </span>
                          {estTotal > 0 && (
                            <>
                              <span>·</span>
                              <span className="p-ink font-semibold">
                                {formatIdr(estTotal)}
                              </span>
                            </>
                          )}
                          {hasMarginPct && (
                            <>
                              <span>·</span>
                              <span
                                className="font-medium"
                                style={{
                                  color:
                                    (simMeta?.estimatedMarginPct ?? 0) <
                                    MIN_MARGIN_THRESHOLD_PCT
                                      ? "var(--p-danger-text)"
                                      : "var(--p-success-text)",
                                }}
                              >
                                Margin{" "}
                                {(simMeta?.estimatedMarginPct ?? 0).toFixed(1)}%
                                {marginStatus === "approved"
                                  ? " (Approved)"
                                  : ""}
                              </span>
                            </>
                          )}
                          {mission.status !== "draft" &&
                            mission.status !== "cancelled" && (
                              <>
                                <span>·</span>
                                <span
                                  className="font-medium"
                                  style={{
                                    color:
                                      hasShortfall ||
                                      mission.status === "waiting_procurement"
                                        ? "var(--p-warning-text)"
                                        : "var(--p-success-text)",
                                  }}
                                >
                                  {hasShortfall ||
                                  mission.status === "waiting_procurement"
                                    ? "Shortage"
                                    : "In Stock"}
                                </span>
                              </>
                            )}
                        </p>
                        {marginStatus === "rejected" &&
                          simMeta?.marginRejectionNote && (
                            <p
                              className="p-t11 rounded-lg border px-2.5 py-1"
                              style={{
                                borderColor: "var(--p-danger-border)",
                                backgroundColor: "var(--p-danger-soft)",
                                color: "var(--p-danger-text)",
                              }}
                            >
                              Margin rejected: {simMeta.marginRejectionNote}
                            </p>
                          )}
                      </div>

                      {/* Contextual Stage Action */}
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openSphPreviewFromMission(mission)}
                          className="p-btn-sm inline-flex cursor-pointer items-center gap-1.5"
                        >
                          <Eye size={13} aria-hidden="true" />
                          <span>Preview Quotation</span>
                        </button>
                        {simMeta?.sjNo && (
                          <button
                            type="button"
                            onClick={() => {
                              const resolvedClient = resolveClientMeta(
                                mission.clientName,
                                prospects,
                                clientOverrides
                              );
                              setPreviewDoc(
                                buildSjPreviewDoc(
                                  mission,
                                  simMeta,
                                  resolvedClient.address || mission.projectSite
                                )
                              );
                            }}
                            className="p-btn-sm inline-flex cursor-pointer items-center gap-1.5"
                          >
                            <Eye size={13} aria-hidden="true" />
                            <span>Preview DO</span>
                          </button>
                        )}
                        {simMeta?.bastNo && (
                          <button
                            type="button"
                            onClick={() => {
                              const resolvedClient = resolveClientMeta(
                                mission.clientName,
                                prospects,
                                clientOverrides
                              );
                              setPreviewDoc(
                                buildBastPreviewDoc(
                                  mission,
                                  simMeta,
                                  resolvedClient.address || mission.projectSite
                                )
                              );
                            }}
                            className="p-btn-sm inline-flex cursor-pointer items-center gap-1.5"
                          >
                            <Eye size={13} aria-hidden="true" />
                            <span>Preview BAST</span>
                          </button>
                        )}
                        {simMeta?.baspNo && (
                          <button
                            type="button"
                            onClick={() => {
                              const resolvedClient = resolveClientMeta(
                                mission.clientName,
                                prospects,
                                clientOverrides
                              );
                              setPreviewDoc(
                                buildBaspPreviewDoc(
                                  mission,
                                  simMeta,
                                  resolvedClient.address || mission.projectSite
                                )
                              );
                            }}
                            className="p-btn-sm inline-flex cursor-pointer items-center gap-1.5"
                          >
                            <Eye size={13} aria-hidden="true" />
                            <span>Preview BASP</span>
                          </button>
                        )}
                        {isMarginLocked &&
                          onApproveMargin &&
                          (rejectingMissionId === mission.id ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <input
                                type="text"
                                value={rejectReasonInput}
                                onChange={(e) =>
                                  setRejectReasonInput(e.target.value)
                                }
                                placeholder="Optional rejection note..."
                                aria-label="Margin rejection reason"
                                className="p-cell-pill"
                                style={{ width: "170px", height: "28px" }}
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  onRejectMargin?.(
                                    mission.id,
                                    rejectReasonInput
                                  );
                                  setRejectingMissionId(null);
                                  setRejectReasonInput("");
                                }}
                                className="p-btn-sm cursor-pointer font-semibold"
                                style={{
                                  borderColor: "var(--p-danger-border)",
                                  backgroundColor: "var(--p-danger-soft)",
                                  color: "var(--p-danger-text)",
                                }}
                              >
                                Confirm Reject
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setRejectingMissionId(null);
                                  setRejectReasonInput("");
                                }}
                                className="p-btn-sm cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={() => onApproveMargin(mission.id)}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold transition-opacity hover:opacity-90"
                                style={{
                                  backgroundColor: "var(--p-success-strong)",
                                  color: "var(--p-surface)",
                                }}
                              >
                                <Check size={12} weight="bold" aria-hidden="true" />
                                <span>Approve Margin</span>
                              </button>
                              {marginStatus === "pending_approval" &&
                                onRejectMargin && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setRejectingMissionId(mission.id);
                                      setRejectReasonInput("");
                                    }}
                                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border px-3 py-1 text-[11px] font-semibold"
                                    style={{
                                      borderColor: "var(--p-danger-border)",
                                      backgroundColor: "var(--p-danger-soft)",
                                      color: "var(--p-danger-text)",
                                    }}
                                  >
                                    <X size={12} weight="bold" aria-hidden="true" />
                                    <span>Reject</span>
                                  </button>
                                )}
                            </>
                          ))}
                        {mission.status === "draft" &&
                          effectiveSphStatus === "draft" &&
                          onSendSph && (
                            <button
                              type="button"
                              disabled={isMarginLocked}
                              title={
                                isMarginLocked
                                  ? "Requires manager margin approval (<20%)"
                                  : undefined
                              }
                              onClick={() => handleSendSphClick(mission)}
                              className="p-btn-sm inline-flex cursor-pointer items-center gap-1.5 disabled:cursor-not-allowed"
                            >
                              <ArrowRight size={12} weight="bold" aria-hidden="true" />
                              <span>Send Quotation</span>
                            </button>
                          )}
                        {mission.status === "draft" && (
                          <button
                            type="button"
                            disabled={isMarginLocked}
                            title={
                              isMarginLocked
                                ? "Requires manager margin approval (<20%)"
                                : undefined
                            }
                            onClick={() =>
                              onReceiveClientPo
                                ? handleConfirmReceiveClientPo(mission)
                                : handleTakeExisting(mission)
                            }
                            className="p-btn-save cursor-pointer disabled:cursor-not-allowed"
                          >
                            <Check size={14} weight="bold" aria-hidden="true" />
                            <span>Receive Client PO</span>
                          </button>
                        )}
                        {mission.status === "waiting_procurement" && (
                          <span className="p-t11 p-muted">
                            In progress at Procurement
                          </span>
                        )}
                        {(mission.status === "ready_to_install" ||
                          mission.status === "on_progress") && (
                          <span className="p-t11 p-muted">
                            Fulfillment &amp; DO managed by Procurement
                          </span>
                        )}
                        {mission.status === "completed" && (
                          <span className="p-t11 p-muted">
                            Completed — Awaiting Invoice in Finance
                          </span>
                        )}
                        {mission.status === "invoiced" &&
                          mission.convertedInvoiceNo && (
                            <span className="p-badge-ok tabular-nums">
                              Invoice: {mission.convertedInvoiceNo}
                            </span>
                          )}
                        {(mission.status === "draft" ||
                          mission.status === "waiting_procurement" ||
                          mission.status === "ready_to_install") && (
                          <button
                            type="button"
                            onClick={() => handleStartEditMission(mission)}
                            className="p-btn-sm inline-flex cursor-pointer items-center gap-1"
                          >
                            <PencilSimple size={12} aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                        )}
                        {mission.status !== "invoiced" &&
                          mission.status !== "cancelled" &&
                          (confirmCancelId === mission.id ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  onCancelMission(mission.id);
                                  setConfirmCancelId(null);
                                  setStatusNotice({
                                    text: `${mission.missionNo} cancelled and any reserved stock was released back to Inventory.`,
                                  });
                                }}
                                className="p-btn-sm cursor-pointer font-semibold"
                                style={{
                                  borderColor: "var(--p-accent)",
                                  color: "var(--p-accent-hover)",
                                }}
                              >
                                Confirm Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmCancelId(null)}
                                className="p-btn-sm cursor-pointer"
                              >
                                Keep
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmCancelId(mission.id)}
                              className="p-btn-sm cursor-pointer"
                            >
                              Cancel
                            </button>
                          ))}
                      </div>
                    </div>

                    {/* Lifecycle Stepper */}
                    <div
                      className="grid grid-cols-3 gap-1.5 rounded-xl border px-3 py-2 sm:grid-cols-6"
                      style={{
                        borderColor: "var(--p-border)",
                        backgroundColor: "var(--p-surface-subtle)",
                      }}
                    >
                      {PROGRESS_STEPS.map((st, idx) => {
                        const reached = idx + 1 <= statusMeta.stepIndex;
                        return (
                          <div
                            key={st.key}
                            className="flex items-center gap-1.5"
                          >
                            <span
                              className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold"
                              style={{
                                backgroundColor: reached
                                  ? "var(--p-ink)"
                                  : "var(--p-border)",
                                color: reached
                                  ? "var(--p-surface)"
                                  : "var(--p-muted)",
                              }}
                            >
                              {idx + 1}
                            </span>
                            <span
                              className={`p-t11 truncate ${
                                reached ? "p-ink font-medium" : "p-muted"
                              }`}
                            >
                              {st.short}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Line Items Allocation Breakdown */}
                    <div className="flex flex-wrap gap-2">
                      {mission.lines.map((line) => (
                        <div
                          key={line.id}
                          className="p-t11 flex items-center gap-2 rounded-xl border px-3 py-1.5"
                          style={{ borderColor: "var(--p-border)" }}
                        >
                          {line.kind === "goods" ? (
                            <Package
                              size={13}
                              className="p-muted shrink-0"
                              aria-hidden="true"
                            />
                          ) : (
                            <Wrench
                              size={13}
                              className="p-muted shrink-0"
                              aria-hidden="true"
                            />
                          )}
                          <span className="p-ink font-medium">
                            {line.itemName} ({line.qtyRequested} {line.uom})
                          </span>
                          {line.kind === "goods" &&
                            mission.status !== "draft" &&
                            mission.status !== "cancelled" && (
                              <span
                                className={
                                  (line.qtyShortfall ?? 0) > 0
                                    ? "p-badge-warn"
                                    : "p-badge-ok"
                                }
                              >
                                {(line.qtyShortfall ?? 0) > 0
                                  ? `Reserved ${line.qtyReserved ?? 0} · Need PO ${line.qtyShortfall}`
                                  : `Reserved ${line.qtyReserved ?? line.qtyRequested}`}
                              </span>
                            )}
                          {line.kind === "service" && (
                            <span className="p-badge-muted">Service</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      <DocumentPreviewModal
        doc={previewDoc}
        onClose={() => setPreviewDoc(null)}
      />

      {previewAttachmentMission && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Client PO attachment preview"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: "rgba(17, 24, 39, 0.45)" }}
          onClick={() => setPreviewAttachmentMission(null)}
        >
          <div
            className="p-card w-full max-w-2xl space-y-4 p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="p-t14 p-ink truncate font-semibold">
                  {previewAttachmentMission.clientPoAttachmentName}
                </p>
                <p className="p-t11 p-muted">
                  {previewAttachmentMission.missionNo} · PO Client{" "}
                  {previewAttachmentMission.clientPoNo}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {previewAttachmentMission.clientPoAttachmentDataUrl && (
                  <a
                    href={previewAttachmentMission.clientPoAttachmentDataUrl}
                    download={
                      previewAttachmentMission.clientPoAttachmentName?.replace(
                        /\s*\(\d+\s*KB\)$/,
                        ""
                      ) || `${previewAttachmentMission.clientPoNo}.pdf`
                    }
                    className="p-btn-sm"
                  >
                    Download
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewAttachmentMission(null)}
                  aria-label="Close attachment preview"
                  className="p-btn-circle inline-flex shrink-0 cursor-pointer items-center justify-center p-0"
                >
                  <X size={15} aria-hidden="true" />
                </button>
              </div>
            </div>

            {previewAttachmentMission.clientPoAttachmentDataUrl ? (
              previewAttachmentMission.clientPoAttachmentDataUrl.startsWith(
                "data:image/"
              ) ? (
                <div
                  className="max-h-[70vh] overflow-auto rounded-xl border p-2 text-center"
                  style={{ borderColor: "var(--p-border)" }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewAttachmentMission.clientPoAttachmentDataUrl}
                    alt={previewAttachmentMission.clientPoAttachmentName}
                    className="mx-auto max-h-[65vh] rounded-lg object-contain"
                  />
                </div>
              ) : (
                <iframe
                  title={previewAttachmentMission.clientPoAttachmentName}
                  src={previewAttachmentMission.clientPoAttachmentDataUrl}
                  className="h-[68vh] w-full rounded-xl border"
                  style={{ borderColor: "var(--p-border)" }}
                />
              )
            ) : (
              <div
                className="rounded-xl border p-6 text-center"
                style={{
                  borderColor: "var(--p-border)",
                  backgroundColor: "var(--p-surface-subtle)",
                }}
              >
                <FileText
                  size={28}
                  className="p-muted mx-auto"
                  aria-hidden="true"
                />
                <p className="p-t13 p-ink mt-2 font-medium">
                  File metadata recorded (
                  {previewAttachmentMission.clientPoAttachmentName})
                </p>
                <p className="p-t11 p-muted mt-1">
                  Inline preview is available for newly uploaded PDF/Image files up to 1.5 MB.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}