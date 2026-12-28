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
  buildSjPreviewDoc,
  buildSphPreviewDoc,
  type PreviewDocPayload,
} from "./DocumentPreviewModal";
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
  buildWarehouseCatalogWithHpp,
  type ProspectRecord,
  type SimulationOrderMetaMap,
} from "@/lib/portal/b2b-simulation";
import { m } from "./PortalMotion";
import { useFormAutoAdvance } from "./useFormAutoAdvance";

interface OrderRequestsViewProps {
  data: PortalData;
  missions: MissionOrderRecord[];
  inventoryLots: InventoryLot[];
  prospects?: ProspectRecord[];
  orderMetaMap?: SimulationOrderMetaMap;
  initialClientPreset?: { name: string; division: MissionDivision } | null;
  onClearInitialClientPreset?: () => void;
  periodScope?: PeriodScope;
  onPeriodScopeChange?: (next: PeriodScope) => void;
  onSaveMission: (
    draft: MissionOrderDraft,
    takeImmediately: boolean
  ) => {
    mission: MissionOrderRecord;
    createdDraftPoNo?: string;
    reservedLineCount: number;
    shortfallLineCount: number;
  };
  onUpdateMission: (
    missionId: string,
    draft: MissionOrderDraft
  ) => {
    mission: MissionOrderRecord | null;
    createdDraftPoNo?: string;
    reservedLineCount: number;
    shortfallLineCount: number;
  };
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
    uom: UOM_OPTIONS[0],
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

export function OrderRequestsView({
  data,
  missions,
  inventoryLots,
  prospects = [],
  orderMetaMap = {},
  initialClientPreset = null,
  onClearInitialClientPreset,
  periodScope = DEFAULT_PERIOD_SCOPE,
  onPeriodScopeChange,
  onSaveMission,
  onUpdateMission,
  onCancelMission,
  onTakeMission,
  onSendSph,
  onReceiveClientPo,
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
      };
    }
    return base;
  });
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<{
    text: string;
    showPurchasingShortcut?: boolean;
  } | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter] = useState<"all" | MissionOrderStatus>("all");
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

    setPreviewDoc(
      buildSphPreviewDoc({
        sphNo,
        sphStatus: effectiveSphStatus,
        requestDate: mission.requestDate,
        clientName: mission.clientName,
        clientPoNo: mission.clientPoNo,
        projectName: mission.projectName,
        projectSite: mission.projectSite,
        division: mission.division,
        salesPerson: mission.salesPerson,
        notes: mission.notes,
        lines: mission.lines,
        primaryAction:
          effectiveSphStatus === "draft" && onSendSph
            ? {
                label: "Kirim SPH",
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
    setPreviewDoc(
      buildSphPreviewDoc({
        sphNo: "SPH/DRAFT/PREVIEW",
        sphStatus: "draft",
        requestDate: draft.requestDate,
        clientName: draft.clientName.trim() || "(Belum diisi)",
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
      const label = p.status === "prospek" ? "Prospek" : "Client";
      map.set(p.name, `${label} · ${p.division}`);
    }
    for (const c of formOptions.customers) {
      if (!map.has(c)) map.set(c, "Client existing");
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [prospects, formOptions.customers]);

  // Catalog suggestions aggregated from available warehouse PO lots + HPP (Step 2)
  const catalogItems = useMemo(
    () => buildWarehouseCatalogWithHpp(inventoryLots),
    [inventoryLots]
  );

  const scopedMissions = useMemo(() => {
    if (periodScope.preset === "all") return missions;
    return missions.filter((mItem) =>
      matchesPeriodScope(mItem.requestDate, periodScope)
    );
  }, [missions, periodScope]);

  const filteredMissions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scopedMissions.filter((mItem) => {
      if (statusFilter !== "all" && mItem.status !== statusFilter) {
        return false;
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
  }, [scopedMissions, statusFilter, query]);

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

    if (editingMission) {
      const updated = onUpdateMission(editingMission.id, parsed.data);
      if (updated.mission) {
        setStatusNotice({
          text: updated.createdDraftPoNo
            ? `${updated.mission.missionNo} updated & stock re-checked. Draft PO Request ${updated.createdDraftPoNo} generated for shortfall items.`
            : `${updated.mission.missionNo} (PO Client ${updated.mission.clientPoNo}) updated successfully.`,
          showPurchasingShortcut: Boolean(updated.createdDraftPoNo),
        });
      }
      setEditingMission(null);
      setErrorMessage(null);
      setDraft(createInitialMissionDraft(salesChoices[0] ?? "Bono"));
      setSubMode("queue");
      return;
    }

    const result = onSaveMission(parsed.data, takeImmediately);
    if (takeImmediately) {
      if (result.createdDraftPoNo) {
        setStatusNotice({
          text: `${result.mission.missionNo} (PO Client ${result.mission.clientPoNo}) approved & taken. Reserved ${result.reservedLineCount} in-stock line(s) and auto-created Draft PO Request ${result.createdDraftPoNo} for Purchasing.`,
          showPurchasingShortcut: true,
        });
      } else {
        setStatusNotice({
          text: `${result.mission.missionNo} (PO Client ${result.mission.clientPoNo}) approved & taken. All items ready/reserved — status is Ready to Install.`,
        });
      }
    } else {
      setStatusNotice({
        text: `${result.mission.missionNo} (PO Client ${result.mission.clientPoNo}) saved as Draft. Click "Approve / Taken" when ready to lock warehouse stock.`,
      });
    }

    if (periodScope.preset !== "all") {
      onPeriodScopeChange?.(DEFAULT_PERIOD_SCOPE);
    }
    setErrorMessage(null);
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
      text: `SPH ${existingSph || ""} untuk ${mission.clientName} ditandai Terkirim (Step 3 selesai). Lanjut klik "Terima PO Client" saat PO diterima.`,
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
      {/* Single-row toolbar: SPH Queue / + Buat SPH Baru aligned with Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="p-seg-tabs"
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
            SPH Queue ({scopedMissions.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subMode === "new"}
            data-active={subMode === "new"}
            onClick={() => setSubMode("new")}
            className="p-seg-tab cursor-pointer"
          >
            + Buat SPH Baru
          </button>
        </div>

        <div className="flex flex-1 flex-wrap items-center justify-end gap-2.5">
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
                placeholder="Search SPH, Client PO, customer, or item..."
                aria-label="Search SPH orders"
                className="p-t13 p-ink w-full border py-2 pr-3 pl-9 focus:outline-none"
                style={{
                  borderRadius: "9999px",
                  borderColor: "var(--p-border)",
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
            <span>Buka Procurement</span>
            <ArrowRight size={12} weight="bold" aria-hidden="true" />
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
          <div className="p-card flex min-w-0 flex-wrap items-center justify-between gap-3 px-5 py-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <ClipboardText
                size={18}
                className="p-ink shrink-0"
                aria-hidden="true"
              />
              <span className="p-t14 p-ink font-semibold">
                {editingMission
                  ? `Edit SPH · ${editingMission.missionNo}`
                  : "Draft SPH (Surat Penawaran Harga)"}
              </span>
              <span className="p-badge-muted">
                {editingMission ? "Editing Mode" : "Step 2–3 · Sales"}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {editingMission ? (
                <>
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
                    <span>Preview SPH</span>
                  </button>
                  <m.button
                    type="submit"
                    whileTap={{ scale: 0.97 }}
                    className="p-btn-save cursor-pointer"
                  >
                    <Check size={14} weight="bold" aria-hidden="true" />
                    <span>Save as Draft SPH</span>
                  </m.button>
                </>
              )}
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="p-t12 flex items-center gap-2.5 px-4 py-3"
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

          {/* Header Client PO Metadata */}
          <section
            aria-label="Surat Misi Client PO header"
            className="p-card p-5 sm:p-6"
          >
            <div className="grid grid-cols-1 items-start gap-x-8 gap-y-4 md:grid-cols-2">
              <div>
                <label
                  htmlFor="sm-client-po"
                  className="p-t12 p-ink mb-1.5 block font-semibold"
                >
                  Client PO Number
                  <span className="ml-0.5" style={{ color: "var(--p-accent)" }}>
                    *
                  </span>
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
                <p className="p-t11 p-muted mt-1.5">
                  Used to tag &amp; lock Reserved Stock in warehouse exclusively for this Client PO.
                </p>
              </div>

              <div>
                <label
                  htmlFor="sm-po-file"
                  className="p-t12 p-ink mb-1.5 block font-semibold"
                >
                  Upload Client PO Document{" "}
                  <span className="p-t10 p-muted font-normal">(Optional)</span>
                </label>
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="sm-po-file"
                    className="p-btn-sm inline-flex cursor-pointer items-center gap-1.5"
                  >
                    <UploadSimple size={13} weight="bold" aria-hidden="true" />
                    <span>Attach File</span>
                  </label>
                  <input
                    id="sm-po-file"
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp"
                    onChange={handleAttachmentChange}
                    className="sr-only"
                  />
                  <span className="p-t11 p-muted truncate">
                    {draft.clientPoAttachmentName || "PDF / Image scan of Client PO"}
                  </span>
                </div>
              </div>

              <div>
                <label
                  htmlFor="sm-customer"
                  className="p-t12 p-ink mb-1.5 block font-semibold"
                >
                  Client / Customer Name
                  <span className="ml-0.5" style={{ color: "var(--p-accent)" }}>
                    *
                  </span>
                </label>
                <input
                  id="sm-customer"
                  type="text"
                  list="sm-client-options"
                  data-required-field="true"
                  value={draft.clientName}
                  onChange={(e) => updateHeader("clientName", e.target.value)}
                  placeholder="Pilih prospek/client atau ketik baru..."
                  className="p-field-pill"
                />
                <datalist id="sm-client-options">
                  {clientSuggestions.map(([name, meta]) => (
                    <option key={name} value={name} label={meta} />
                  ))}
                </datalist>
              </div>

              <div>
                <label
                  htmlFor="sm-salesperson"
                  className="p-t12 p-ink mb-1.5 block font-semibold"
                >
                  Assigned Salesperson
                  <span className="ml-0.5" style={{ color: "var(--p-accent)" }}>
                    *
                  </span>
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

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="sm-division"
                    className="p-t12 p-ink mb-1.5 block font-semibold"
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
                    className="p-t12 p-ink mb-1.5 block font-semibold"
                  >
                    Request Date
                  </label>
                  <input
                    id="sm-date"
                    type="date"
                    value={draft.requestDate}
                    onChange={(e) => updateHeader("requestDate", e.target.value)}
                    className="p-field-pill tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="sm-project"
                    className="p-t12 p-ink mb-1.5 block font-semibold"
                  >
                    Project Name
                  </label>
                  <input
                    id="sm-project"
                    type="text"
                    value={draft.projectName}
                    onChange={(e) => updateHeader("projectName", e.target.value)}
                    placeholder="e.g. Pengadaan Switch & Instalasi"
                    className="p-field-pill"
                  />
                </div>
                <div>
                  <label
                    htmlFor="sm-deadline"
                    className="p-t12 p-ink mb-1.5 block font-semibold"
                  >
                    Target Deadline
                  </label>
                  <input
                    id="sm-deadline"
                    type="date"
                    value={draft.targetDeadline}
                    onChange={(e) =>
                      updateHeader("targetDeadline", e.target.value)
                    }
                    className="p-field-pill tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="sm-site"
                  className="p-t12 p-ink mb-1.5 block font-semibold"
                >
                  Project Site / Location
                </label>
                <input
                  id="sm-site"
                  type="text"
                  value={draft.projectSite}
                  onChange={(e) => updateHeader("projectSite", e.target.value)}
                  placeholder="Optional site address or branch..."
                  className="p-field-pill"
                />
              </div>

              <div>
                <label
                  htmlFor="sm-notes"
                  className="p-t12 p-ink mb-1.5 block font-semibold"
                >
                  Project Notes
                </label>
                <input
                  id="sm-notes"
                  type="text"
                  value={draft.notes}
                  onChange={(e) => updateHeader("notes", e.target.value)}
                  placeholder="Scope notes, delivery instructions..."
                  className="p-field-pill"
                />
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
              <table className="w-full min-w-[820px] table-fixed border-collapse text-left">
                <thead>
                  <tr
                    className="p-table-head border-b"
                    style={{ borderColor: "var(--p-border)" }}
                  >
                    <th className="w-[108px] px-2.5 py-2.5 font-medium">Type</th>
                    <th className="w-[240px] px-2.5 py-2.5 font-medium">
                      Item / Service Name
                    </th>
                    <th className="w-[120px] px-2.5 py-2.5 font-medium">SKU</th>
                    <th className="w-[90px] px-2.5 py-2.5 font-medium">Qty</th>
                    <th className="w-[105px] px-2.5 py-2.5 font-medium">UoM</th>
                    <th className="w-[145px] px-2.5 py-2.5 text-right font-medium">
                      Sell Unit Price
                    </th>
                    <th className="w-[155px] px-2.5 py-2.5 font-medium">
                      Warehouse Check
                    </th>
                    <th className="w-[46px] px-1 py-2.5 text-center font-medium">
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
                            onChange={(e) =>
                              updateLine(line.id, {
                                kind: e.target.value as MissionLineKind,
                              })
                            }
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
                          <input
                            type="text"
                            list={
                              line.kind === "goods"
                                ? "sm-catalog-items"
                                : undefined
                            }
                            aria-label="Requested item or service name"
                            data-required-field="true"
                            value={line.itemName}
                            onChange={(e) => {
                              const nextName = e.target.value;
                              const match = catalogItems.find(
                                (c) =>
                                  c.itemName.toUpperCase() ===
                                  nextName.trim().toUpperCase()
                              );
                              updateLine(line.id, {
                                itemName: nextName,
                                sku: match?.sku || line.sku,
                                uom: match?.uom || line.uom,
                              });
                            }}
                            placeholder={
                              line.kind === "goods"
                                ? "Pick warehouse item or type new..."
                                : "e.g. Jasa Instalasi & Konfigurasi"
                            }
                            className="p-cell-pill"
                          />
                          {catalogMatch && line.kind === "goods" && (
                            <span className="p-t10 p-muted mt-0.5 block tabular-nums">
                              SKU {catalogMatch.sku || "—"} · Est. HPP {formatIdr(catalogMatch.avgHpp)}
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
                          <input
                            type="number"
                            min={0}
                            aria-label="Unit sell price"
                            value={line.unitSellPrice || ""}
                            onChange={(e) =>
                              updateLine(line.id, {
                                unitSellPrice: Math.max(
                                  0,
                                  Number(e.target.value) || 0
                                ),
                              })
                            }
                            placeholder=""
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
                                  Stok Cukup ({availQty} avail)
                                </span>
                              ) : availQty > 0 ? (
                                <span className="p-badge-warn">
                                  {availQty} avail · Kurang {shortfall}
                                </span>
                              ) : (
                                <span className="p-badge-warn">
                                  0 stock · Kurang {shortfall}
                                </span>
                              )}
                              {catalogMatch && catalogMatch.avgHpp > 0 && (
                                <p className="p-t10 p-muted tabular-nums">
                                  HPP: {formatIdr(catalogMatch.avgHpp)}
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

              <datalist id="sm-catalog-items">
                {catalogItems.map((c) => (
                  <option
                    key={c.itemName}
                    value={c.itemName}
                    label={`${c.availableQty} ${c.uom} · HPP ${formatIdr(c.avgHpp)}`}
                  />
                ))}
              </datalist>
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

              <span className="p-t13 p-ink font-semibold tabular-nums">
                Estimated Value:{" "}
                {formatIdr(
                  draft.lines.reduce(
                    (s, l) => s + l.qtyRequested * l.unitSellPrice,
                    0
                  )
                )}
              </span>
            </div>
          </section>
        </form>
      ) : (
        <div className="space-y-4">
          {filteredMissions.length === 0 ? (
            <div className="p-card p-8 text-center">
              <ClipboardText
                size={28}
                className="p-muted mx-auto"
                aria-hidden="true"
              />
              <p className="p-t14 p-ink mt-3 font-semibold">
                No Surat Misi (Order Request) yet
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
                const effectiveSphStatus =
                  mission.status !== "draft"
                    ? "po_received"
                    : simMeta?.sphStatus === "sent"
                      ? "sent"
                      : "draft";
                const hasShortfall = mission.lines.some(
                  (l) => l.kind === "goods" && (l.qtyShortfall ?? 0) > 0
                );

                return (
                  <article
                    key={mission.id}
                    className="p-card space-y-3 p-5"
                    aria-label={`Surat Misi ${mission.missionNo}`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="p-t14 p-ink font-semibold tabular-nums">
                            {mission.missionNo}
                          </span>
                          <span className={statusMeta.badgeClass}>
                            {statusMeta.label}
                          </span>
                          {simMeta?.sphNo && (
                            <span
                              className={
                                effectiveSphStatus === "draft"
                                  ? "p-badge-muted tabular-nums"
                                  : "p-chip tabular-nums"
                              }
                            >
                              {simMeta.sphNo} ·{" "}
                              {effectiveSphStatus === "draft"
                                ? "SPH Draft"
                                : effectiveSphStatus === "sent"
                                  ? "SPH Terkirim"
                                  : "PO Diterima"}
                            </span>
                          )}
                          {mission.status !== "draft" &&
                            mission.status !== "cancelled" && (
                              <span
                                className={
                                  hasShortfall || mission.status === "waiting_procurement"
                                    ? "p-badge-warn"
                                    : "p-badge-ok"
                                }
                              >
                                {hasShortfall || mission.status === "waiting_procurement"
                                  ? "Stok Kurang"
                                  : "Stok Cukup"}
                              </span>
                            )}
                          {simMeta?.sjNo && (
                            <span className="p-chip tabular-nums">
                              {simMeta.sjNo}
                            </span>
                          )}
                          <span className="p-chip">{mission.division}</span>
                          {mission.clientPoAttachmentName && (
                            <button
                              type="button"
                              onClick={() => setPreviewAttachmentMission(mission)}
                              className="p-chip inline-flex cursor-pointer items-center gap-1 hover:opacity-80"
                              title={`Preview ${mission.clientPoAttachmentName}`}
                            >
                              <Eye size={11} aria-hidden="true" />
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
                          <span className="inline-flex items-center gap-1">
                            <Tag size={11} aria-hidden="true" />
                            <span>{mission.clientPoNo}</span>
                          </span>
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
                              <span className="p-ink font-medium">
                                {formatIdr(estTotal)}
                              </span>
                            </>
                          )}
                        </p>
                      </div>

                      {/* Contextual Stage Action */}
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openSphPreviewFromMission(mission)}
                          className="p-btn-sm inline-flex cursor-pointer items-center gap-1.5"
                        >
                          <Eye size={13} aria-hidden="true" />
                          <span>Preview SPH</span>
                        </button>
                        {simMeta?.sjNo && (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewDoc(buildSjPreviewDoc(mission, simMeta))
                            }
                            className="p-btn-sm inline-flex cursor-pointer items-center gap-1.5"
                          >
                            <Eye size={13} aria-hidden="true" />
                            <span>Preview SJ</span>
                          </button>
                        )}
                        {mission.status === "draft" &&
                          effectiveSphStatus === "draft" &&
                          onSendSph && (
                            <button
                              type="button"
                              onClick={() => handleSendSphClick(mission)}
                              className="p-btn-sm inline-flex cursor-pointer items-center gap-1.5"
                            >
                              <ArrowRight size={12} weight="bold" aria-hidden="true" />
                              <span>Kirim SPH</span>
                            </button>
                          )}
                        {mission.status === "draft" && (
                          <button
                            type="button"
                            onClick={() =>
                              onReceiveClientPo
                                ? handleConfirmReceiveClientPo(mission)
                                : handleTakeExisting(mission)
                            }
                            className="p-btn-save cursor-pointer"
                          >
                            <Check size={14} weight="bold" aria-hidden="true" />
                            <span>
                              {effectiveSphStatus === "sent"
                                ? "Terima PO Client"
                                : "Approve / Taken"}
                            </span>
                          </button>
                        )}
                        {mission.status === "waiting_procurement" && (
                          <span className="p-t11 p-muted">
                            Sedang diproses di Procurement
                          </span>
                        )}
                        {(mission.status === "ready_to_install" ||
                          mission.status === "on_progress") && (
                          <span className="p-t11 p-muted">
                            Progress &amp; SJ dikelola Procurement
                          </span>
                        )}
                        {mission.status === "completed" && (
                          <span className="p-t11 p-muted">
                            Beres — Menunggu Invoice di Finance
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