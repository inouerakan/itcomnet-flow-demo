"use client";

import { useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  CheckCircle,
  Eye,
  MagnifyingGlass,
  Minus,
  Package,
  Plus,
  ShoppingCartSimple,
  Tag,
  Trash,
  Truck,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import { CurrencyInput } from "./CurrencyInput";
import { SearchableCombobox } from "./SearchableCombobox";
import {
  DocumentPreviewModal,
  buildBaspPreviewDoc,
  buildBastPreviewDoc,
  buildPoSupplierPreviewDoc,
  buildSjPreviewDoc,
  type PreviewDocPayload,
} from "./DocumentPreviewModal";
import {
  DEFAULT_PERIOD_SCOPE,
  TAX_OPTIONS,
  formatIdr,
  matchesPeriodScope,
  type PeriodScope,
} from "@/lib/portal/data";
import { getDueStatus } from "@/lib/portal/finance";
import { type MissionOrderRecord } from "@/lib/portal/mission-orders";
import {
  HANDOVER_DOC_TYPES,
  buildWarehouseCatalogWithHpp,
  inferHandoverDocType,
  resolveClientMeta,
  type ClientOverrideMap,
  type HandoverDocType,
  type ProspectRecord,
  type SimulationOrderMetaMap,
} from "@/lib/portal/b2b-simulation";
import {
  PO_CATEGORY_OPTIONS,
  PO_DELIVERY_STATUS,
  PO_PAYMENT_STATUS,
  PO_UOM_OPTIONS,
  approveDraftPurchaseRequest,
  computePurchaseLineSubtotal,
  computePurchaseTotals,
  extractSupplierSuggestions,
  parseSerialNumbersInput,
  purchaseOrderDraftSchema,
  rejectDraftPurchaseRequest,
  reopenDraftPurchaseRequest,
  resolvePrApprovalStatus,
  type InventoryLot,
  type PoCategory,
  type PoDeliveryStatus,
  type PurchaseLineDraft,
  type PurchaseOrderDraft,
  type PurchaseOrderRecord,
} from "@/lib/portal/purchasing-inventory";
import { ProcurementOverviewCharts } from "./ModuleOverviewCharts";
import { m } from "./PortalMotion";
import { ResizableTh, TableColGroup, useResizableColumns } from "./ResizableTable";
import { useFormAutoAdvance } from "./useFormAutoAdvance";

interface PurchasingViewProps {
  orders: PurchaseOrderRecord[];
  lots: InventoryLot[];
  missions?: MissionOrderRecord[];
  orderMetaMap?: SimulationOrderMetaMap;
  prospects?: ProspectRecord[];
  clientOverrides?: ClientOverrideMap;
  periodScope?: PeriodScope;
  onPeriodScopeChange?: (next: PeriodScope) => void;
  initialSubTab?: "new" | "requests" | "fulfillment" | "history" | "overview";
  initialHistoryQuery?: string;
  onSavePurchaseOrder: (draft: PurchaseOrderDraft) => void;
  onFulfillDraftRequest?: (
    draftPoId: string,
    submittedDraft: PurchaseOrderDraft
  ) => { promotedMission?: MissionOrderRecord | null };
  onConfirmPurchaseArrival?: (
    poId: string,
    arrivedDeltaByLineId: Record<string, number>,
    serialNumbersByLineId?: Record<string, string[]>
  ) => { promotedToReady?: boolean; updatedMission?: MissionOrderRecord | null };
  onQcConfirmed?: (missionId: string) => void;
  onIssueSj?: (missionId: string, deliveryPic?: string) => string;
  onMarkBeres?: (
    missionId: string,
    handover?: { docType: HandoverDocType; notes?: string }
  ) => { bastNo?: string; baspNo?: string } | void;
  onTogglePaymentStatus: (poId: string) => void;
  onOpenInventory: () => void;
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const mIdx = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${mIdx}-${d}`;
}

function createEmptyPurchaseLine(
  index: number,
  category: PoCategory = "ICT"
): PurchaseLineDraft {
  return {
    id: `po-line-${Date.now()}-${index}`,
    itemName: "",
    sku: "",
    category,
    quantity: 1,
    qtyReceived: 0,
    uom: PO_UOM_OPTIONS[0],
    buyUnitPrice: 0,
    defaultSellPrice: 0,
    taxes: ["PPN 11%"],
  };
}

function createInitialPurchaseDraft(): PurchaseOrderDraft {
  return {
    poNo: "",
    purchaseDate: getTodayIso(),
    dueDate: "",
    supplier: "",
    paymentStatus: "paid",
    category: "ICT",
    reference: "",
    notes: "",
    poOrigin: "manual",
    missionOrderId: "",
    clientPoNo: "",
    markReceivedNow: false,
    lines: [createEmptyPurchaseLine(1, "ICT")],
  };
}

export function PurchasingView({
  orders,
  lots,
  missions = [],
  orderMetaMap = {},
  prospects = [],
  clientOverrides = {},
  periodScope: controlledPeriodScope,
  initialSubTab,
  initialHistoryQuery = "",
  onSavePurchaseOrder,
  onFulfillDraftRequest,
  onConfirmPurchaseArrival,
  onQcConfirmed,
  onIssueSj,
  onMarkBeres,
  onTogglePaymentStatus,
  onOpenInventory,
}: PurchasingViewProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const { handleKeyDown, handlePointerDown, handleChange } =
    useFormAutoAdvance(formRef);

  const periodScope = controlledPeriodScope ?? DEFAULT_PERIOD_SCOPE;

  const draftRequests = useMemo(
    () => orders.filter((o) => o.isDraftRequest),
    [orders]
  );
  const activeOrders = useMemo(
    () => orders.filter((o) => !o.isDraftRequest),
    [orders]
  );
  const waitingMissions = useMemo(
    () => missions.filter((mItem) => mItem.status === "waiting_procurement"),
    [missions]
  );
  const fulfillmentMissions = useMemo(
    () =>
      missions.filter(
        (mItem) => mItem.status !== "draft" && mItem.status !== "cancelled"
      ),
    [missions]
  );
  const actionableFulfillmentCount = useMemo(
    () =>
      fulfillmentMissions.filter(
        (mItem) =>
          mItem.status === "waiting_procurement" ||
          mItem.status === "ready_to_install" ||
          mItem.status === "on_progress"
      ).length,
    [fulfillmentMissions]
  );

  const [subTab, setSubTab] = useState<
    "new" | "requests" | "fulfillment" | "history" | "overview"
  >(
    initialSubTab ??
      (draftRequests.length > 0
        ? "requests"
        : actionableFulfillmentCount > 0
          ? "fulfillment"
          : "new")
  );
  const [fulfillingDraftId, setFulfillingDraftId] = useState<string | null>(
    null
  );
  const [receivingPoId, setReceivingPoId] = useState<string | null>(null);
  const [receiveQtyMap, setReceiveQtyMap] = useState<Record<string, number>>(
    {}
  );
  const [receiveSerialsMap, setReceiveSerialsMap] = useState<
    Record<string, string>
  >({});
  const [qcPassedCheck, setQcPassedCheck] = useState(true);
  const [deliveryPicMap, setDeliveryPicMap] = useState<Record<string, string>>(
    {}
  );
  const [handoverDocTypeMap, setHandoverDocTypeMap] = useState<
    Record<string, HandoverDocType>
  >({});
  const [handoverNotesMap, setHandoverNotesMap] = useState<
    Record<string, string>
  >({});
  const [previewDoc, setPreviewDoc] = useState<PreviewDocPayload | null>(null);
  const [draft, setDraft] = useState<PurchaseOrderDraft>(
    createInitialPurchaseDraft
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [rejectingPrId, setRejectingPrId] = useState<string | null>(null);
  const [prRejectReasonInput, setPrRejectReasonInput] = useState("");

  const [historyQuery, setHistoryQuery] = useState(initialHistoryQuery);
  const [statusFilter, setStatusFilter] = useState<"all" | "paid" | "unpaid">(
    "all"
  );
  const [deliveryFilter, setDeliveryFilter] = useState<"all" | PoDeliveryStatus>(
    "all"
  );

  const supplierSuggestions = useMemo(
    () => extractSupplierSuggestions(orders, lots),
    [orders, lots]
  );

  const scopedActiveOrders = useMemo(() => {
    if (periodScope.preset === "all") return activeOrders;
    return activeOrders.filter((order) =>
      matchesPeriodScope(order.purchaseDate, periodScope)
    );
  }, [activeOrders, periodScope]);

  const inventoryCatalog = useMemo(
    () => buildWarehouseCatalogWithHpp(lots),
    [lots]
  );

  const supplierComboboxOptions = useMemo(
    () => supplierSuggestions.map((sup) => ({ value: sup })),
    [supplierSuggestions]
  );

  const inventoryComboboxOptions = useMemo(
    () =>
      inventoryCatalog.map((item) => ({
        value: item.itemName,
        subtitle: `${item.availableQty} ${item.uom} · Last Buy ${formatIdr(item.latestBuyPrice)}${item.defaultSellPrice > 0 ? ` · Sell ${formatIdr(item.defaultSellPrice)}` : ""}`,
        badge: item.sku || undefined,
        badgeTone: "muted" as const,
      })),
    [inventoryCatalog]
  );

  const stockLotCount = useMemo(
    () => lots.filter((l) => l.source === "po").length,
    [lots]
  );

  const totals = useMemo(() => computePurchaseTotals(draft.lines), [draft.lines]);

  const {
    colWidths: lineCols,
    customTotalWidth: lineTableWidth,
    defaultMinWidth: lineDefaultMinWidth,
    startResize: startLineResize,
    resetColumn: resetLineCol,
  } = useResizableColumns([186, 118, 96, 116, 102, 134, 134, 148, 126, 42], 64);

  const {
    colWidths: histCols,
    customTotalWidth: histTableWidth,
    startResize: startHistResize,
    resetColumn: resetHistCol,
  } = useResizableColumns([145, 102, 165, 200, 78, 126, 118, 92, 224]);

  const filteredOrders = useMemo(() => {
    const q = historyQuery.trim().toLowerCase();
    return activeOrders.filter((order) => {
      if (
        periodScope.preset !== "all" &&
        !matchesPeriodScope(order.purchaseDate, periodScope)
      ) {
        return false;
      }
      if (statusFilter !== "all" && order.paymentStatus !== statusFilter) {
        return false;
      }
      if (
        deliveryFilter !== "all" &&
        order.deliveryStatus !== deliveryFilter
      ) {
        return false;
      }
      if (!q) return true;
      const itemsHay = order.lines
        .map((l) => `${l.itemName} ${l.sku}`)
        .join(" ")
        .toLowerCase();
      return (
        order.poNo.toLowerCase().includes(q) ||
        order.supplier.toLowerCase().includes(q) ||
        order.reference.toLowerCase().includes(q) ||
        (order.clientPoNo ?? "").toLowerCase().includes(q) ||
        itemsHay.includes(q)
      );
    });
  }, [
    activeOrders,
    periodScope,
    historyQuery,
    statusFilter,
    deliveryFilter,
  ]);

  function updateHeader<K extends keyof PurchaseOrderDraft>(
    field: K,
    value: PurchaseOrderDraft[K]
  ) {
    setErrorMessage(null);
    setDraft((prev) => ({ ...prev, [field]: value }));
  }

  function updateLine(
    lineId: string,
    patch: Partial<PurchaseLineDraft>
  ) {
    setErrorMessage(null);
    setDraft((prev) => ({
      ...prev,
      lines: prev.lines.map((line) =>
        line.id === lineId ? { ...line, ...patch } : line
      ),
    }));
  }

  function handleAddLine() {
    setErrorMessage(null);
    const nextIdx = draft.lines.length + 1;
    setDraft((prev) => ({
      ...prev,
      lines: [...prev.lines, createEmptyPurchaseLine(nextIdx, prev.category)],
    }));
  }

  function handleRemoveLine(lineId: string) {
    if (draft.lines.length <= 1) return;
    setErrorMessage(null);
    setDraft((prev) => ({
      ...prev,
      lines: prev.lines.filter((line) => line.id !== lineId),
    }));
  }

  function handleAddTax(lineId: string, taxId: string) {
    if (!taxId) return;
    setDraft((prev) => ({
      ...prev,
      lines: prev.lines.map((line) => {
        if (line.id !== lineId) return line;
        if (taxId === "Non-Pajak") return { ...line, taxes: [] };
        if (line.taxes.includes(taxId)) return line;
        return { ...line, taxes: [...line.taxes, taxId] };
      }),
    }));
  }

  function handleRemoveTax(lineId: string, taxId: string) {
    setDraft((prev) => ({
      ...prev,
      lines: prev.lines.map((line) =>
        line.id === lineId
          ? { ...line, taxes: line.taxes.filter((t) => t !== taxId) }
          : line
      ),
    }));
  }

  function handleStartFulfillDraft(reqOrder: PurchaseOrderRecord) {
    setErrorMessage(null);
    setFulfillingDraftId(reqOrder.id);
    setDraft({
      poNo: "",
      purchaseDate: reqOrder.purchaseDate || getTodayIso(),
      dueDate: reqOrder.dueDate || "",
      supplier: "",
      paymentStatus: "unpaid",
      category: reqOrder.category,
      reference: reqOrder.reference,
      notes: reqOrder.notes,
      poOrigin: "mission-request",
      missionOrderId: reqOrder.missionOrderId ?? "",
      clientPoNo: reqOrder.clientPoNo ?? "",
      markReceivedNow: false,
      lines: reqOrder.lines.map((l) => ({
        ...l,
        qtyReceived: 0,
        defaultSellPrice: l.defaultSellPrice ?? 0,
      })),
    });
    setSubTab("new");
  }

  function handleOpenReceivePanel(order: PurchaseOrderRecord) {
    const initial: Record<string, number> = {};
    for (const line of order.lines) {
      initial[line.id] = Math.max(0, line.quantity - (line.qtyReceived ?? 0));
    }
    setReceiveQtyMap(initial);
    setReceiveSerialsMap({});
    setQcPassedCheck(true);
    setReceivingPoId(order.id);
  }

  function handleConfirmArrivalSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!receivingPoId || !onConfirmPurchaseArrival) return;
    if (!qcPassedCheck) {
      setErrorMessage(
        "Please confirm items passed quality check (QC OK) before moving goods into inventory."
      );
      return;
    }
    const parsedSerialsByLine: Record<string, string[]> = {};
    for (const [lineId, raw] of Object.entries(receiveSerialsMap)) {
      const list = parseSerialNumbersInput(raw);
      if (list.length > 0) {
        parsedSerialsByLine[lineId] = list;
      }
    }
    const res = onConfirmPurchaseArrival(
      receivingPoId,
      receiveQtyMap,
      Object.keys(parsedSerialsByLine).length > 0
        ? parsedSerialsByLine
        : undefined
    );
    const po = activeOrders.find((o) => o.id === receivingPoId);
    if (po?.missionOrderId && onQcConfirmed) {
      onQcConfirmed(po.missionOrderId);
    }
    setReceivingPoId(null);
    setReceiveQtyMap({});
    setReceiveSerialsMap({});
    setErrorMessage(null);
    if (res.promotedToReady && res.updatedMission) {
      setSavedNotice(
        `Goods received & QC OK for ${po?.poNo ?? "PO"}. Stock tagged for Client PO ${res.updatedMission.clientPoNo} — ${res.updatedMission.missionNo} is ready for Delivery Order (Step 8).`
      );
    } else if (po?.clientPoNo) {
      setSavedNotice(
        `Goods received & QC OK for ${po.poNo}. Added to Inventory & reserved for Client PO ${po.clientPoNo}.`
      );
    } else {
      setSavedNotice(
        `Arrival confirmed for ${po?.poNo ?? "PO"}. Confirmed units added to Available Inventory.`
      );
    }
  }

  function handleSave(event: React.FormEvent) {
    event.preventDefault();
    const parsed = purchaseOrderDraftSchema.safeParse(draft);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      setErrorMessage(
        firstIssue?.message ??
          "Please complete supplier, date, item names, and buy prices before saving."
      );
      return;
    }
    setErrorMessage(null);

    if (fulfillingDraftId && onFulfillDraftRequest) {
      const res = onFulfillDraftRequest(fulfillingDraftId, parsed.data);
      const syncMsg = res.promotedMission
        ? ` Linked ${res.promotedMission.missionNo} is now ready for Delivery Order (DO).`
        : parsed.data.markReceivedNow
          ? " Stock recorded in Inventory."
          : " Delivery status set to Pending — confirm arrival once goods reach the warehouse.";
      setSavedNotice(
        `Supplier PO issued for ${parsed.data.supplier} (${parsed.data.clientPoNo ? `Client PO ${parsed.data.clientPoNo}` : "Order"}).${syncMsg}`
      );
      setFulfillingDraftId(null);
      setDraft(createInitialPurchaseDraft());
      setSubTab("history");
      return;
    }

    onSavePurchaseOrder(parsed.data);
    setSavedNotice(
      `Supplier PO (${parsed.data.supplier}, ${parsed.data.lines.length} item line${parsed.data.lines.length > 1 ? "s" : ""}) created with status "${parsed.data.markReceivedNow ? "Received (Inventory updated)" : "Pending"}".${parsed.data.paymentStatus === "paid" ? " Added to Cash Out." : ""}`
    );
    setDraft(createInitialPurchaseDraft());
  }

  const receivingOrder = receivingPoId
    ? activeOrders.find((o) => o.id === receivingPoId)
    : undefined;

  return (
    <div className="min-w-0 space-y-4">
      {/* Mode Switcher anchored above KPIs so tab position never shifts */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="p-seg-tabs"
          role="tablist"
          aria-label="Purchasing workspace view"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "requests"}
            data-active={subTab === "requests"}
            onClick={() => setSubTab("requests")}
            className="p-seg-tab cursor-pointer"
          >
            Draft Requests ({draftRequests.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "fulfillment"}
            data-active={subTab === "fulfillment"}
            onClick={() => setSubTab("fulfillment")}
            className="p-seg-tab cursor-pointer"
          >
            Order Fulfillment ({fulfillmentMissions.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "new"}
            data-active={subTab === "new"}
            onClick={() => {
              setFulfillingDraftId(null);
              setSubTab("new");
            }}
            className="p-seg-tab cursor-pointer"
          >
            New PO Supplier
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "history"}
            data-active={subTab === "history"}
            onClick={() => setSubTab("history")}
            className="p-seg-tab cursor-pointer"
          >
            PO Supplier Tracking ({activeOrders.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subTab === "overview"}
            data-active={subTab === "overview"}
            onClick={() => setSubTab("overview")}
            className="p-seg-tab cursor-pointer"
          >
            Overview
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenInventory}
          className="p-btn-sm inline-flex cursor-pointer items-center gap-1.5"
        >
          <span>View Inventory Stock</span>
          <ArrowRight size={12} weight="bold" aria-hidden="true" />
        </button>
      </div>

      {savedNotice && (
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
            <span>{savedNotice}</span>
          </span>
          <button
            type="button"
            onClick={() => setSavedNotice(null)}
            aria-label="Dismiss notification"
            className="p-muted hover:text-inherit"
          >
            <X size={14} weight="bold" aria-hidden="true" />
          </button>
        </div>
      )}

      {subTab === "overview" ? (
        <ProcurementOverviewCharts
          activeOrders={scopedActiveOrders}
          draftRequestsCount={draftRequests.length}
          stockLotCount={stockLotCount}
          supplierCount={supplierSuggestions.length}
        />
      ) : subTab === "requests" ? (
        <div className="space-y-3">
          {draftRequests.length === 0 ? (
            <div className="p-card p-8 text-center">
              <Package size={26} className="p-muted mx-auto" aria-hidden="true" />
              <p className="p-t14 p-ink mt-3 font-semibold">
                No pending Draft PO Requests from Sales
              </p>
              <p className="p-t12 p-muted mt-1">
                Whenever Sales receives a Client PO with missing warehouse stock, a Draft PO Request appears here automatically.
              </p>
              <button
                type="button"
                onClick={() => setSubTab("new")}
                className="p-btn-sm mt-4 inline-flex cursor-pointer"
              >
                Create Manual PO Supplier
              </button>
            </div>
          ) : (
            draftRequests.map((req) => {
              const prStatus = resolvePrApprovalStatus(req);
              const isApproved = prStatus === "approved";
              const isRejected = prStatus === "rejected";
              const isPending = prStatus === "pending_approval";
              return (
              <article
                key={req.id}
                className="p-card flex flex-wrap items-center justify-between gap-4 p-4"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                    <span className="p-t14 p-ink font-semibold tabular-nums">
                      {req.poNo}
                    </span>
                    <span
                      className={`p-status-text ${
                        isApproved
                          ? "p-tone-ok"
                          : isRejected
                            ? "p-tone-danger"
                            : "p-tone-warn"
                      }`}
                    >
                      <span className="p-status-dot" aria-hidden="true" />
                      <span>
                        {isApproved
                          ? "Approved"
                          : isRejected
                            ? "Rejected"
                            : "Pending Approval"}
                      </span>
                    </span>
                  </div>
                  <p className="p-t11 p-muted flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums">
                    <span className="p-charcoal font-medium">
                      {req.poOrigin === "mission-request"
                        ? "Sales Shortage"
                        : req.poOrigin === "restock-alert"
                          ? "Restock Alert"
                          : "Draft PR"}
                    </span>
                    {req.clientPoNo && (
                      <>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <Tag size={11} aria-hidden="true" />
                          <span>Client PO {req.clientPoNo}</span>
                        </span>
                      </>
                    )}
                    {req.notes && (
                      <>
                        <span>·</span>
                        <span>{req.notes}</span>
                      </>
                    )}
                  </p>
                  {isRejected && req.prRejectionReason && (
                    <p
                      className="p-t11"
                      style={{ color: "var(--p-danger-text)" }}
                    >
                      Rejected: {req.prRejectionReason}
                    </p>
                  )}
                  <p className="p-t12 p-ink pt-0.5 tabular-nums">
                    {req.lines
                      .map((l) => `${l.itemName} × ${l.quantity} ${l.uom}`)
                      .join("  ·  ")}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewDoc(buildPoSupplierPreviewDoc(req))}
                    className="p-btn-sm inline-flex cursor-pointer items-center gap-1.5"
                  >
                    <Eye size={13} aria-hidden="true" />
                    <span>Preview PO</span>
                  </button>

                  {isPending &&
                    (rejectingPrId === req.id ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <input
                          type="text"
                          value={prRejectReasonInput}
                          onChange={(e) =>
                            setPrRejectReasonInput(e.target.value)
                          }
                          placeholder="Optional rejection reason..."
                          aria-label="Draft PR rejection reason"
                          className="p-cell-pill"
                          style={{ width: "180px", height: "28px" }}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            rejectDraftPurchaseRequest(
                              req.id,
                              prRejectReasonInput
                            );
                            setSavedNotice(
                              `Draft PR ${req.poNo} rejected.`
                            );
                            setRejectingPrId(null);
                            setPrRejectReasonInput("");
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
                            setRejectingPrId(null);
                            setPrRejectReasonInput("");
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
                          onClick={() => {
                            approveDraftPurchaseRequest(req.id);
                            setSavedNotice(
                              `Draft PR ${req.poNo} approved. Ready to Issue PO Supplier.`
                            );
                          }}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-semibold transition-opacity hover:opacity-90"
                          style={{
                            backgroundColor: "var(--p-success-strong)",
                            color: "var(--p-surface)",
                          }}
                        >
                          <Check size={12} weight="bold" aria-hidden="true" />
                          <span>Approve</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRejectingPrId(req.id);
                            setPrRejectReasonInput("");
                          }}
                          className="inline-flex cursor-pointer items-center gap-1 rounded-full border px-3 py-1.5 text-[11px] font-semibold"
                          style={{
                            borderColor: "var(--p-danger-border)",
                            backgroundColor: "var(--p-danger-soft)",
                            color: "var(--p-danger-text)",
                          }}
                        >
                          <X size={12} weight="bold" aria-hidden="true" />
                          <span>Reject</span>
                        </button>
                      </>
                    ))}

                  {isRejected && (
                    <button
                      type="button"
                      onClick={() => {
                        reopenDraftPurchaseRequest(req.id);
                        setSavedNotice(
                          `Draft PR ${req.poNo} reopened for approval.`
                        );
                      }}
                      className="p-btn-sm cursor-pointer font-semibold"
                    >
                      Reopen
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={!isApproved}
                    title={
                      !isApproved
                        ? "Approve this Draft PR before issuing a Supplier PO"
                        : undefined
                    }
                    onClick={() => handleStartFulfillDraft(req)}
                    className="p-btn-save cursor-pointer disabled:cursor-not-allowed"
                  >
                    <span>Complete &amp; Issue PO Supplier</span>
                    <ArrowRight size={13} weight="bold" aria-hidden="true" />
                  </button>
                </div>
              </article>
              );
            })
          )}
        </div>
      ) : subTab === "fulfillment" ? (
        <div className="space-y-3">
          {fulfillmentMissions.length === 0 ? (
            <div className="p-card p-8 text-center">
              <Truck size={26} className="p-muted mx-auto" aria-hidden="true" />
              <p className="p-t14 p-ink mt-3 font-semibold">
                No incoming Client POs from Sales yet
              </p>
              <p className="p-t12 p-muted mt-1">
                Once Sales completes Step 4 (Receive Client PO), orders appear here automatically — both In Stock (direct DO) and Shortage (create Supplier PO) branches.
              </p>
            </div>
          ) : (
            fulfillmentMissions.map((mission) => {
              const simMeta = orderMetaMap[mission.id];
              const resolvedClient = resolveClientMeta(
                mission.clientName,
                prospects,
                clientOverrides
              );
              const linkedDraft = draftRequests.find(
                (po) => po.missionOrderId === mission.id
              );
              const linkedActivePos = activeOrders.filter(
                (po) => po.missionOrderId === mission.id
              );
              const hasSupplierPo =
                Boolean(linkedDraft) ||
                linkedActivePos.length > 0 ||
                mission.lines.some(
                  (l) => l.kind === "goods" && (l.qtyShortfall ?? 0) > 0
                );
              const pendingArrivalPo = linkedActivePos.find(
                (po) => po.deliveryStatus !== "received"
              );
              const suggestedHandoverType = inferHandoverDocType(mission.lines);
              const selectedHandoverType =
                handoverDocTypeMap[mission.id] ?? suggestedHandoverType;

              return (
                <article
                  key={mission.id}
                  className="p-card space-y-3 p-4 sm:p-5"
                  aria-label={`Fulfillment ${mission.missionNo}`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <span className="p-t14 p-ink font-semibold tabular-nums">
                          {mission.missionNo}
                        </span>
                        <span
                          className={`p-status-text ${
                            mission.status === "completed" ||
                            mission.status === "invoiced"
                              ? "p-tone-ok"
                              : hasSupplierPo
                                ? "p-tone-warn"
                                : "p-tone-teal"
                          }`}
                        >
                          <span className="p-status-dot" aria-hidden="true" />
                          <span>
                            {mission.status === "completed" ||
                            mission.status === "invoiced"
                              ? "Completed — Ready for Finance"
                              : hasSupplierPo
                                ? "Shortage · Supplier PO"
                                : "In Stock · Direct DO"}
                          </span>
                        </span>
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
                        <span>Client PO: {mission.clientPoNo}</span>
                        <span>·</span>
                        <span>
                          {hasSupplierPo
                            ? "Shortage (Supplier PO)"
                            : "In Stock (Direct DO)"}
                        </span>
                        {simMeta?.qcPassed && (
                          <>
                            <span>·</span>
                            <span
                              className="font-medium"
                              style={{ color: "var(--p-success-text)" }}
                            >
                              QC OK
                            </span>
                          </>
                        )}
                        {simMeta?.sjNo && (
                          <>
                            <span>·</span>
                            <span>{simMeta.sjNo}</span>
                          </>
                        )}
                        {simMeta?.bastNo && (
                          <>
                            <span>·</span>
                            <span>{simMeta.bastNo}</span>
                          </>
                        )}
                        {simMeta?.baspNo && (
                          <>
                            <span>·</span>
                            <span>{simMeta.baspNo}</span>
                          </>
                        )}
                      </p>
                      <p className="p-t11 p-charcoal pt-0.5 tabular-nums">
                        {mission.lines
                          .map((l) => {
                            const tag =
                              l.kind === "goods" && (l.qtyShortfall ?? 0) > 0
                                ? `Short ${l.qtyShortfall}`
                                : l.kind === "goods"
                                  ? `Reserved ${l.qtyReserved ?? l.qtyRequested}`
                                  : "Service";
                            return `${l.itemName} × ${l.qtyRequested} ${l.uom} (${tag})`;
                          })
                          .join("  ·  ")}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {(linkedDraft || linkedActivePos[0]) && (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewDoc(
                              buildPoSupplierPreviewDoc(
                                linkedActivePos[0] ?? linkedDraft!
                              )
                            )
                          }
                          className="p-btn-sm inline-flex cursor-pointer items-center gap-1.5"
                        >
                          <Eye size={13} aria-hidden="true" />
                          <span>Preview PO</span>
                        </button>
                      )}
                      {simMeta?.sjNo && (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewDoc(
                              buildSjPreviewDoc(
                                mission,
                                simMeta,
                                resolvedClient.address
                              )
                            )
                          }
                          className="p-btn-sm inline-flex cursor-pointer items-center gap-1.5"
                        >
                          <Eye size={13} aria-hidden="true" />
                          <span>Preview DO</span>
                        </button>
                      )}
                      {simMeta?.bastNo && (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewDoc(
                              buildBastPreviewDoc(
                                mission,
                                simMeta,
                                resolvedClient.address
                              )
                            )
                          }
                          className="p-btn-sm inline-flex cursor-pointer items-center gap-1.5"
                        >
                          <Eye size={13} aria-hidden="true" />
                          <span>Preview BAST</span>
                        </button>
                      )}
                      {simMeta?.baspNo && (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewDoc(
                              buildBaspPreviewDoc(
                                mission,
                                simMeta,
                                resolvedClient.address
                              )
                            )
                          }
                          className="p-btn-sm inline-flex cursor-pointer items-center gap-1.5"
                        >
                          <Eye size={13} aria-hidden="true" />
                          <span>Preview BASP</span>
                        </button>
                      )}
                      {mission.status === "waiting_procurement" &&
                        linkedDraft && (
                          <button
                            type="button"
                            onClick={() => {
                              if (
                                resolvePrApprovalStatus(linkedDraft) ===
                                "approved"
                              ) {
                                handleStartFulfillDraft(linkedDraft);
                              } else {
                                setSubTab("requests");
                              }
                            }}
                            className="p-btn-save cursor-pointer"
                          >
                            <span>
                              {resolvePrApprovalStatus(linkedDraft) ===
                              "approved"
                                ? "Step 6: Create Supplier PO"
                                : "Step 6: Approve Draft PR"}
                            </span>
                            <ArrowRight size={13} weight="bold" aria-hidden="true" />
                          </button>
                        )}

                      {mission.status === "waiting_procurement" &&
                        !linkedDraft &&
                        pendingArrivalPo && (
                          <button
                            type="button"
                            onClick={() => {
                              handleOpenReceivePanel(pendingArrivalPo);
                              setSubTab("history");
                            }}
                            className="p-btn-save cursor-pointer"
                          >
                            <Truck size={14} aria-hidden="true" />
                            <span>Step 7: Receive &amp; QC Check</span>
                          </button>
                        )}

                      {mission.status === "ready_to_install" && (
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            type="text"
                            value={deliveryPicMap[mission.id] ?? ""}
                            onChange={(e) =>
                              setDeliveryPicMap((prev) => ({
                                ...prev,
                                [mission.id]: e.target.value,
                              }))
                            }
                            placeholder="Courier / PIC (optional)"
                            aria-label="Delivery courier or PIC name"
                            className="p-cell-pill w-44"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const sj = onIssueSj
                                ? onIssueSj(
                                    mission.id,
                                    deliveryPicMap[mission.id]
                                  )
                                : "";
                              setSavedNotice(
                                `Step 8 complete: Delivery Order ${sj || ""} issued for Client PO ${mission.clientPoNo}. Proceed to Step 9 upon delivery.`
                              );
                            }}
                            className="p-btn-save cursor-pointer"
                          >
                            <Package size={14} aria-hidden="true" />
                            <span>Step 8: Prepare &amp; Issue DO</span>
                          </button>
                        </div>
                      )}

                      {(mission.status === "completed" ||
                        mission.status === "invoiced") && (
                        <span className="p-t11 p-muted">
                          {mission.convertedInvoiceNo
                            ? `Invoiced: ${mission.convertedInvoiceNo}`
                            : "Awaiting Finance confirmation (Step 10)"}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Step 9 Handover Certificate Panel (BAST / BASP / Both) */}
                  {mission.status === "on_progress" && (
                    <div
                      className="flex flex-wrap items-end justify-between gap-3 rounded-xl border px-3.5 py-3"
                      style={{
                        borderColor: "var(--p-border)",
                        backgroundColor: "var(--p-accent-wash)",
                      }}
                    >
                      <div className="flex flex-1 flex-wrap items-end gap-3">
                        <div className="min-w-[200px]">
                          <label
                            htmlFor={`handover-type-${mission.id}`}
                            className="p-t11 p-ink mb-1 block font-semibold"
                          >
                            Handover Certificate (auto-detected)
                          </label>
                          <select
                            id={`handover-type-${mission.id}`}
                            value={selectedHandoverType}
                            onChange={(e) =>
                              setHandoverDocTypeMap((prev) => ({
                                ...prev,
                                [mission.id]: e.target.value as HandoverDocType,
                              }))
                            }
                            className="p-cell-pill"
                          >
                            {HANDOVER_DOC_TYPES.map((t) => (
                              <option key={t} value={t}>
                                {t === "bast"
                                  ? "BAST (Goods Only)"
                                  : t === "basp"
                                    ? "BASP (Service Only)"
                                    : "Both (BAST + BASP)"}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="min-w-[220px] flex-1">
                          <label
                            htmlFor={`handover-note-${mission.id}`}
                            className="p-t11 p-ink mb-1 block font-semibold"
                          >
                            Handover Notes (optional)
                          </label>
                          <input
                            id={`handover-note-${mission.id}`}
                            type="text"
                            value={handoverNotesMap[mission.id] ?? ""}
                            onChange={(e) =>
                              setHandoverNotesMap((prev) => ({
                                ...prev,
                                [mission.id]: e.target.value,
                              }))
                            }
                            placeholder="Acceptance or site remarks..."
                            className="p-cell-pill"
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          const notes = handoverNotesMap[mission.id] ?? "";
                          const docs = onMarkBeres?.(mission.id, {
                            docType: selectedHandoverType,
                            notes,
                          });
                          const issuedLabel = [docs?.bastNo, docs?.baspNo]
                            .filter(Boolean)
                            .join(" & ");
                          setSavedNotice(
                            `Step 9 complete: ${mission.missionNo} marked 'Completed'${issuedLabel ? ` (${issuedLabel} issued)` : ""} and sent to Finance queue.`
                          );
                        }}
                        className="p-btn-save cursor-pointer"
                      >
                        <CheckCircle size={14} weight="fill" aria-hidden="true" />
                        <span>Step 9: Deliver &amp; Mark Completed</span>
                      </button>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      ) : subTab === "new" ? (
        <form
          ref={formRef}
          onSubmit={handleSave}
          onKeyDown={handleKeyDown}
          onPointerDown={handlePointerDown}
          onChange={handleChange}
          className="min-w-0 space-y-3"
        >
          {/* Top Action Bar */}
          <div className="p-card flex min-w-0 flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <ShoppingCartSimple
                size={17}
                className="p-ink shrink-0"
                aria-hidden="true"
              />
              <span className="p-t14 p-ink font-semibold">
                {fulfillingDraftId
                  ? "Complete Draft PO Request → Supplier PO"
                  : "New PO Supplier"}
              </span>
              {draft.clientPoNo && (
                <span className="p-chip tabular-nums">
                  Client PO: {draft.clientPoNo}
                </span>
              )}
              <span className="p-badge-muted">
                {draft.markReceivedNow
                  ? "Received · Auto-Inventory"
                  : "Pending (Confirm Arrival Later)"}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <m.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => {
                  setFulfillingDraftId(null);
                  setDraft(createInitialPurchaseDraft());
                  setErrorMessage(null);
                }}
                className="p-btn-discard cursor-pointer"
              >
                Reset
              </m.button>
              <m.button
                type="submit"
                whileTap={{ scale: 0.97 }}
                className="p-btn-save cursor-pointer"
              >
                <Check size={14} weight="bold" aria-hidden="true" />
                <span>
                  {fulfillingDraftId ? "Issue Supplier PO" : "Save Supplier PO"}
                </span>
              </m.button>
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

          {/* Compact Header Details Card (4-col on desktop) */}
          <section
            aria-label="Purchase order details"
            className="p-card p-4"
          >
            <div className="grid grid-cols-1 items-start gap-x-4 gap-y-2.5 md:grid-cols-2 lg:grid-cols-4">
              <div>
                <label
                  htmlFor="po-supplier"
                  className="p-t11 p-ink mb-1 block font-semibold"
                >
                  Supplier / Vendor
                  <span className="ml-0.5" style={{ color: "var(--p-accent)" }}>
                    *
                  </span>
                </label>
                <SearchableCombobox
                  id="po-supplier"
                  dataRequiredField
                  value={draft.supplier}
                  onChange={(val) => updateHeader("supplier", val)}
                  options={supplierComboboxOptions}
                  placeholder="Vendor or store name..."
                  searchPlaceholder="Search suppliers..."
                  emptyText="No matching supplier — keep typing for a new vendor."
                />
              </div>

              <div>
                <label
                  htmlFor="po-date"
                  className="p-t11 p-ink mb-1 block font-semibold"
                >
                  Purchase Date
                  <span className="ml-0.5" style={{ color: "var(--p-accent)" }}>
                    *
                  </span>
                </label>
                <input
                  id="po-date"
                  type="date"
                  data-required-field="true"
                  value={draft.purchaseDate}
                  onChange={(e) => updateHeader("purchaseDate", e.target.value)}
                  className="p-field-pill tabular-nums"
                />
              </div>

              <div>
                <label
                  htmlFor="po-due-date"
                  className="p-t11 p-ink mb-1 block font-semibold"
                >
                  Due Date <span className="p-t10 p-muted font-normal">(Opt.)</span>
                </label>
                <input
                  id="po-due-date"
                  type="date"
                  value={draft.dueDate}
                  onChange={(e) => updateHeader("dueDate", e.target.value)}
                  className="p-field-pill tabular-nums"
                />
              </div>

              <div>
                <label
                  htmlFor="po-number"
                  className="p-t11 p-ink mb-1 block font-semibold"
                >
                  PO Number
                </label>
                <input
                  id="po-number"
                  type="text"
                  value={draft.poNo}
                  onChange={(e) => updateHeader("poNo", e.target.value)}
                  placeholder="Auto (PO/2026/...)"
                  className="p-field-pill tabular-nums"
                />
              </div>

              <div>
                <label
                  htmlFor="po-category"
                  className="p-t11 p-ink mb-1 block font-semibold"
                >
                  Division / Category
                </label>
                <select
                  id="po-category"
                  value={draft.category}
                  onChange={(e) => {
                    const nextCat = e.target.value as PoCategory;
                    updateHeader("category", nextCat);
                  }}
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
                  htmlFor="po-payment-status"
                  className="p-t11 p-ink mb-1 block font-semibold"
                >
                  Payment Status
                </label>
                <select
                  id="po-payment-status"
                  value={draft.paymentStatus}
                  onChange={(e) =>
                    updateHeader(
                      "paymentStatus",
                      e.target.value as (typeof PO_PAYMENT_STATUS)[number]
                    )
                  }
                  className="p-field-pill"
                >
                  <option value="paid">Paid (Counted in Cash Out)</option>
                  <option value="unpaid">Unpaid (Pending Settlement)</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="po-ref"
                  className="p-t11 p-ink mb-1 block font-semibold"
                >
                  Supplier Receipt / Inv Ref
                </label>
                <input
                  id="po-ref"
                  type="text"
                  value={draft.reference}
                  onChange={(e) => updateHeader("reference", e.target.value)}
                  placeholder="Optional reference..."
                  className="p-field-pill"
                />
              </div>

              <div>
                <label
                  htmlFor="po-mission-link"
                  className="p-t11 p-ink mb-1 block font-semibold"
                >
                  Link Client PO <span className="p-t10 p-muted font-normal">(Opt.)</span>
                </label>
                <select
                  id="po-mission-link"
                  disabled={Boolean(fulfillingDraftId)}
                  value={draft.missionOrderId ?? ""}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    const matched = waitingMissions.find(
                      (mItem) => mItem.id === nextId
                    );
                    setDraft((prev) => ({
                      ...prev,
                      missionOrderId: nextId,
                      clientPoNo: matched?.clientPoNo ?? "",
                      poOrigin: nextId ? "mission-request" : "manual",
                    }));
                  }}
                  className="p-field-pill"
                >
                  <option value="">General Stock (Unreserved)</option>
                  {waitingMissions.map((mItem) => (
                    <option key={mItem.id} value={mItem.id}>
                      {mItem.missionNo} · PO {mItem.clientPoNo}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2 lg:col-span-2">
                <label
                  htmlFor="po-notes"
                  className="p-t11 p-ink mb-1 block font-semibold"
                >
                  Notes
                </label>
                <input
                  id="po-notes"
                  type="text"
                  value={draft.notes}
                  onChange={(e) => updateHeader("notes", e.target.value)}
                  placeholder="Procurement notes, warranty, or warehouse location..."
                  className="p-field-pill"
                />
              </div>

              <div className="flex items-end md:col-span-2 lg:col-span-2">
                <label
                  className="p-t12 p-ink flex h-9 w-full cursor-pointer items-center gap-2 rounded-full border px-3.5"
                  style={{
                    borderColor: draft.markReceivedNow
                      ? "var(--p-status-ok-border)"
                      : "var(--p-border)",
                    backgroundColor: draft.markReceivedNow
                      ? "var(--p-status-ok-bg)"
                      : "var(--p-surface-subtle)",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={Boolean(draft.markReceivedNow)}
                    onChange={(e) =>
                      updateHeader("markReceivedNow", e.target.checked)
                    }
                    className="h-3.5 w-3.5 cursor-pointer accent-[var(--p-accent)]"
                  />
                  <span className="truncate">
                    Items already received at warehouse (auto-add to Inventory)
                  </span>
                </label>
              </div>
            </div>
          </section>

          {/* Purchase Lines Card */}
          <section
            aria-label="Purchase item lines"
            className="p-card min-w-0 overflow-hidden p-4"
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="p-t14 p-ink font-semibold">
                Purchased Items ({draft.lines.length})
              </h2>
              <span className="p-t11 p-muted">
                Choose an item from the dropdown to auto-fill SKU, UoM &amp; prices — typing freely keeps fields empty
              </span>
            </div>

            <div className="w-full max-w-full overflow-x-auto">
              <table
                className="w-full table-fixed border-collapse text-left"
                style={
                  lineTableWidth
                    ? {
                        width: `${lineTableWidth}px`,
                        minWidth: `${lineTableWidth}px`,
                      }
                    : lineDefaultMinWidth
                      ? { minWidth: `${lineDefaultMinWidth}px` }
                      : undefined
                }
              >
                <TableColGroup widths={lineCols} />
                <thead>
                  <tr
                    className="p-table-head border-b"
                    style={{ borderColor: "var(--p-border)" }}
                  >
                    <ResizableTh
                      index={0}
                      stickyLeft
                      onStartResize={startLineResize}
                      onReset={resetLineCol}
                      className="px-2 py-2 font-medium"
                    >
                      Item Name
                    </ResizableTh>
                    <ResizableTh
                      index={1}
                      onStartResize={startLineResize}
                      onReset={resetLineCol}
                      className="px-2 py-2 font-medium"
                    >
                      SKU / Variant
                    </ResizableTh>
                    <ResizableTh
                      index={2}
                      onStartResize={startLineResize}
                      onReset={resetLineCol}
                      className="px-2 py-2 font-medium"
                    >
                      Category
                    </ResizableTh>
                    <ResizableTh
                      index={3}
                      onStartResize={startLineResize}
                      onReset={resetLineCol}
                      className="px-2 py-2 font-medium"
                    >
                      Quantity
                    </ResizableTh>
                    <ResizableTh
                      index={4}
                      onStartResize={startLineResize}
                      onReset={resetLineCol}
                      className="px-2 py-2 font-medium"
                    >
                      UoM
                    </ResizableTh>
                    <ResizableTh
                      index={5}
                      onStartResize={startLineResize}
                      onReset={resetLineCol}
                      className="px-2 py-2 text-right font-medium"
                    >
                      Buy Unit Price
                    </ResizableTh>
                    <ResizableTh
                      index={6}
                      onStartResize={startLineResize}
                      onReset={resetLineCol}
                      className="px-2 py-2 text-right font-medium"
                    >
                      Default Sell (Opt.)
                    </ResizableTh>
                    <ResizableTh
                      index={7}
                      onStartResize={startLineResize}
                      onReset={resetLineCol}
                      className="px-2 py-2 font-medium"
                    >
                      Taxes
                    </ResizableTh>
                    <ResizableTh
                      index={8}
                      onStartResize={startLineResize}
                      onReset={resetLineCol}
                      className="px-2 py-2 text-right font-medium"
                    >
                      Subtotal
                    </ResizableTh>
                    <ResizableTh
                      index={9}
                      resizable={false}
                      onStartResize={startLineResize}
                      onReset={resetLineCol}
                      className="px-1 py-2 text-center font-medium"
                    >
                      <span className="sr-only">Delete</span>
                    </ResizableTh>
                  </tr>
                </thead>
                <tbody className="p-table-body">
                  {draft.lines.map((line) => {
                    const subtotal = computePurchaseLineSubtotal(line);
                    return (
                      <tr key={line.id}>
                        <td className="p-sticky-col-cell px-2 py-2 align-top">
                          <SearchableCombobox
                            ariaLabel="Item Name"
                            dataRequiredField
                            value={line.itemName}
                            onChange={(nextName) => {
                              updateLine(line.id, { itemName: nextName });
                            }}
                            onSelectOption={(opt) => {
                              const match = inventoryCatalog.find(
                                (c) =>
                                  c.itemName.toUpperCase() ===
                                  opt.value.trim().toUpperCase()
                              );
                              if (!match) return;
                              updateLine(line.id, {
                                itemName: opt.value,
                                sku: match.sku || line.sku,
                                uom: match.uom || line.uom,
                                buyUnitPrice: match.latestBuyPrice,
                                defaultSellPrice:
                                  match.defaultSellPrice > 0
                                    ? match.defaultSellPrice
                                    : line.defaultSellPrice,
                              });
                            }}
                            options={inventoryComboboxOptions}
                            placeholder="e.g. MikroTik RB4011"
                            searchPlaceholder="Search inventory items..."
                            emptyText="No matching item — keep typing as new item."
                            className="p-cell-pill"
                          />
                        </td>
                        <td className="px-2 py-2 align-top">
                          <input
                            type="text"
                            aria-label="SKU or specification"
                            value={line.sku}
                            onChange={(e) =>
                              updateLine(line.id, { sku: e.target.value })
                            }
                            placeholder="Optional"
                            className="p-cell-pill"
                          />
                        </td>
                        <td className="px-2 py-2 align-top">
                          <select
                            aria-label="Item Category"
                            value={line.category}
                            onChange={(e) =>
                              updateLine(line.id, {
                                category: e.target.value as PoCategory,
                              })
                            }
                            className="p-cell-pill"
                          >
                            {PO_CATEGORY_OPTIONS.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-2 py-2 align-top">
                          <div className="p-stepper w-full">
                            <button
                              type="button"
                              aria-label="Decrease quantity"
                              disabled={line.quantity <= 1}
                              onClick={() =>
                                updateLine(line.id, {
                                  quantity: Math.max(1, line.quantity - 1),
                                })
                              }
                              className="p-stepper-btn"
                            >
                              <Minus size={11} weight="bold" aria-hidden="true" />
                            </button>
                            <input
                              type="number"
                              min={1}
                              aria-label="Purchase Quantity"
                              value={line.quantity}
                              onChange={(e) =>
                                updateLine(line.id, {
                                  quantity: Math.max(
                                    1,
                                    Number(e.target.value) || 1
                                  ),
                                })
                              }
                              className="p-t12 p-ink w-10 bg-transparent text-center font-semibold tabular-nums focus:outline-none"
                            />
                            <button
                              type="button"
                              aria-label="Increase quantity"
                              onClick={() =>
                                updateLine(line.id, {
                                  quantity: line.quantity + 1,
                                })
                              }
                              className="p-stepper-btn"
                            >
                              <Plus size={11} weight="bold" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                        <td className="px-2 py-2 align-top">
                          <select
                            aria-label="Unit of Measure"
                            value={line.uom}
                            onChange={(e) =>
                              updateLine(line.id, { uom: e.target.value })
                            }
                            className="p-cell-pill"
                          >
                            {PO_UOM_OPTIONS.map((uom) => (
                              <option key={uom} value={uom}>
                                {uom}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-2 py-2 align-top">
                          <CurrencyInput
                            aria-label="Buy Unit Price"
                            data-required-field="true"
                            value={line.buyUnitPrice}
                            onValueChange={(nextVal) =>
                              updateLine(line.id, { buyUnitPrice: nextVal })
                            }
                            placeholder="0"
                            className="p-cell-pill text-right tabular-nums"
                          />
                        </td>
                        <td className="px-2 py-2 align-top">
                          <CurrencyInput
                            aria-label="Default Sell Price"
                            value={line.defaultSellPrice}
                            onValueChange={(nextVal) =>
                              updateLine(line.id, { defaultSellPrice: nextVal })
                            }
                            placeholder="Optional"
                            className="p-cell-pill text-right tabular-nums"
                          />
                        </td>
                        <td className="px-2 py-2 align-top">
                          <div className="p-tag-box">
                            {line.taxes.map((taxId) => (
                              <span key={taxId} className="p-tag-chip">
                                <span>{taxId}</span>
                                <button
                                  type="button"
                                  aria-label={`Remove tax ${taxId}`}
                                  onClick={() =>
                                    handleRemoveTax(line.id, taxId)
                                  }
                                  className="p-muted hover:text-inherit"
                                >
                                  <X size={10} weight="bold" aria-hidden="true" />
                                </button>
                              </span>
                            ))}
                            <select
                              aria-label="Add tax"
                              data-auto-advance="skip"
                              value=""
                              onChange={(e) =>
                                handleAddTax(line.id, e.target.value)
                              }
                              className="p-t11 p-muted min-w-[68px] flex-1 cursor-pointer bg-transparent focus:outline-none"
                            >
                              <option value="">+ Tax</option>
                              {TAX_OPTIONS.filter(
                                (t) => t.kind !== "pph"
                              ).map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </td>
                        <td className="p-t12 p-ink px-2 py-2.5 text-right align-top font-semibold tabular-nums">
                          {formatIdr(subtotal)}
                        </td>
                        <td className="px-1 py-2 text-center align-top">
                          <button
                            type="button"
                            disabled={draft.lines.length <= 1}
                            onClick={() => handleRemoveLine(line.id)}
                            aria-label="Remove line item"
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
              className="mt-3 flex flex-col justify-between gap-3 border-t pt-3 sm:flex-row sm:items-end"
              style={{ borderColor: "var(--p-border)" }}
            >
              <div>
                <button
                  type="button"
                  onClick={handleAddLine}
                  className="p-btn-sm inline-flex cursor-pointer items-center gap-1.5"
                >
                  <Plus size={12} weight="bold" aria-hidden="true" />
                  <span>Add an item</span>
                </button>
              </div>

              <div className="w-full max-w-[300px] space-y-2 sm:ml-auto">
                <div className="flex items-center justify-between gap-4">
                  <span className="p-t12 p-muted">Untaxed Amount:</span>
                  <span className="p-t13 p-ink font-semibold tabular-nums">
                    {formatIdr(totals.untaxedTotal)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className="p-t12 p-muted">Tax:</span>
                  <span className="p-t13 p-ink font-semibold tabular-nums">
                    {formatIdr(totals.taxTotal)}
                  </span>
                </div>
                <div
                  className="flex items-center justify-between gap-4 border-t pt-2"
                  style={{ borderColor: "var(--p-border)" }}
                >
                  <span className="p-t14 p-ink font-bold">Total Purchase:</span>
                  <span className="p-t18 p-ink font-bold tabular-nums">
                    {formatIdr(totals.grandTotal)}
                  </span>
                </div>
              </div>
            </div>
          </section>
        </form>
      ) : (
        <div className="space-y-4">
          {/* History Filters */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative min-w-[240px] flex-1 sm:max-w-sm">
              <MagnifyingGlass
                size={15}
                className="p-muted pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={historyQuery}
                onChange={(e) => setHistoryQuery(e.target.value)}
                placeholder="Search PO, Client PO, supplier, or item..."
                aria-label="Search purchase history"
                className="p-t13 p-ink w-full border py-2 pr-3 pl-9 focus:outline-none"
                style={{
                  borderRadius: "9999px",
                  borderColor: "var(--p-border)",
                  backgroundColor: "var(--p-surface)",
                }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                className="p-filter-group"
                role="group"
                aria-label="Filter delivery status"
              >
                {(
                  [
                    { id: "all", label: "All Delivery" },
                    ...PO_DELIVERY_STATUS.map((st) => ({
                      id: st,
                      label:
                        st === "pending"
                          ? "Pending"
                          : st === "partial"
                            ? "Partial"
                            : "Received",
                    })),
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    data-active={deliveryFilter === opt.id}
                    onClick={() => setDeliveryFilter(opt.id)}
                    className="p-filter-pill cursor-pointer"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div
                className="p-filter-group"
                role="group"
                aria-label="Filter payment status"
              >
                {(["all", "paid", "unpaid"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    data-active={statusFilter === st}
                    onClick={() => setStatusFilter(st)}
                    className="p-filter-pill cursor-pointer capitalize"
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Inline Warehouse Receipt Confirmation Panel (supports Partial & Full arrival) */}
          {receivingOrder && (
            <form
              onSubmit={handleConfirmArrivalSubmit}
              className="p-card space-y-3 p-5"
              aria-label="Confirm goods arrival panel"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Truck size={18} className="p-ink" aria-hidden="true" />
                  <h3 className="p-t14 p-ink font-semibold">
                    Confirm Goods Arrival — {receivingOrder.poNo}
                  </h3>
                  {receivingOrder.clientPoNo && (
                    <span className="p-chip tabular-nums">
                      Auto-tag Client PO: {receivingOrder.clientPoNo}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setReceivingPoId(null)}
                  aria-label="Close arrival confirmation"
                  className="p-btn-circle inline-flex shrink-0 cursor-pointer items-center justify-center p-0"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              </div>

              <div className="space-y-2">
                {receivingOrder.lines.map((line) => {
                  const receivedSoFar = line.qtyReceived ?? 0;
                  const maxRem = Math.max(0, line.quantity - receivedSoFar);
                  return (
                    <div
                      key={line.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5"
                      style={{ borderColor: "var(--p-border)" }}
                    >
                      <div className="min-w-0">
                        <p className="p-t13 p-ink font-medium">
                          {line.itemName}
                        </p>
                        <p className="p-t11 p-muted tabular-nums">
                          Ordered {line.quantity} {line.uom} · Already received{" "}
                          {receivedSoFar} · Remaining {maxRem}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <label
                          htmlFor={`arr-${line.id}`}
                          className="p-t11 p-muted"
                        >
                          Arriving Now:
                        </label>
                        <input
                          id={`arr-${line.id}`}
                          type="number"
                          min={0}
                          max={maxRem}
                          value={receiveQtyMap[line.id] ?? 0}
                          onChange={(e) =>
                            setReceiveQtyMap((prev) => ({
                              ...prev,
                              [line.id]: Math.min(
                                maxRem,
                                Math.max(0, Number(e.target.value) || 0)
                              ),
                            }))
                          }
                          className="p-cell-pill w-24 text-right tabular-nums"
                        />
                      </div>
                      <div className="w-full pt-1">
                        <input
                          type="text"
                          value={receiveSerialsMap[line.id] ?? ""}
                          onChange={(e) =>
                            setReceiveSerialsMap((prev) => ({
                              ...prev,
                              [line.id]: e.target.value,
                            }))
                          }
                          placeholder="Serial Numbers / MAC (Optional — comma separated, e.g. SN-001, SN-002)"
                          aria-label={`Serial numbers for ${line.itemName}`}
                          className="p-cell-pill font-mono"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label
                  className="p-t12 p-ink flex cursor-pointer items-center gap-2 rounded-full border px-3.5 py-2"
                  style={{
                    borderColor: qcPassedCheck
                      ? "var(--p-status-ok-border)"
                      : "var(--p-border)",
                    backgroundColor: qcPassedCheck
                      ? "var(--p-status-ok-bg)"
                      : "var(--p-surface-subtle)",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={qcPassedCheck}
                    onChange={(e) => {
                      setQcPassedCheck(e.target.checked);
                      setErrorMessage(null);
                    }}
                    className="h-4 w-4 cursor-pointer accent-[var(--p-accent)]"
                  />
                  <span>Items passed quality check (QC OK)</span>
                </label>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setReceivingPoId(null)}
                    className="p-btn-discard cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="p-btn-save cursor-pointer">
                    <Check size={14} weight="bold" aria-hidden="true" />
                    <span>Confirm Receipt &amp; Update Inventory</span>
                  </button>
                </div>
              </div>
              {errorMessage && (
                <p
                  role="alert"
                  className="p-t11"
                  style={{ color: "var(--p-accent-hover)" }}
                >
                  {errorMessage}
                </p>
              )}
            </form>
          )}

          {/* Purchase History Table */}
          <div className="p-card flex flex-col justify-between overflow-hidden">
            <div className="h-[400px] overflow-auto">
              <table
                className="w-full table-fixed border-collapse text-left max-sm:min-w-[780px]"
                style={
                  histTableWidth
                    ? {
                        width: `${histTableWidth}px`,
                        minWidth: `${histTableWidth}px`,
                      }
                    : undefined
                }
              >
                <TableColGroup widths={histCols} />
                <thead>
                  <tr
                    className="p-table-head sticky top-0 z-10 border-b"
                    style={{ borderColor: "var(--p-border)" }}
                  >
                    <ResizableTh
                      index={0}
                      onStartResize={startHistResize}
                      onReset={resetHistCol}
                      className="px-3 py-2.5 font-medium"
                    >
                      PO No. / Client PO
                    </ResizableTh>
                    <ResizableTh
                      index={1}
                      onStartResize={startHistResize}
                      onReset={resetHistCol}
                      className="px-3 py-2.5 font-medium"
                    >
                      Date
                    </ResizableTh>
                    <ResizableTh
                      index={2}
                      onStartResize={startHistResize}
                      onReset={resetHistCol}
                      className="px-3 py-2.5 font-medium"
                    >
                      Supplier
                    </ResizableTh>
                    <ResizableTh
                      index={3}
                      onStartResize={startHistResize}
                      onReset={resetHistCol}
                      className="px-3 py-2.5 font-medium"
                    >
                      Items
                    </ResizableTh>
                    <ResizableTh
                      index={4}
                      onStartResize={startHistResize}
                      onReset={resetHistCol}
                      className="px-3 py-2.5 font-medium"
                    >
                      Category
                    </ResizableTh>
                    <ResizableTh
                      index={5}
                      onStartResize={startHistResize}
                      onReset={resetHistCol}
                      className="px-3 py-2.5 text-center font-medium"
                    >
                      Delivery Status
                    </ResizableTh>
                    <ResizableTh
                      index={6}
                      onStartResize={startHistResize}
                      onReset={resetHistCol}
                      className="px-3 py-2.5 text-right font-medium"
                    >
                      Grand Total
                    </ResizableTh>
                    <ResizableTh
                      index={7}
                      onStartResize={startHistResize}
                      onReset={resetHistCol}
                      className="px-3 py-2.5 text-center font-medium"
                    >
                      Cash Out
                    </ResizableTh>
                    <ResizableTh
                      index={8}
                      resizable={false}
                      onStartResize={startHistResize}
                      onReset={resetHistCol}
                      className="px-3 py-2.5 text-right font-medium"
                    >
                      Action
                    </ResizableTh>
                  </tr>
                </thead>
                <tbody className="p-table-body">
                  {filteredOrders.map((order) => {
                    const totalOrdered = order.lines.reduce(
                      (s, l) => s + l.quantity,
                      0
                    );
                    const totalReceived = order.lines.reduce(
                      (s, l) => s + (l.qtyReceived ?? 0),
                      0
                    );
                    const deliveryLabel =
                      order.deliveryStatus === "received"
                        ? "Received"
                        : order.deliveryStatus === "partial"
                          ? `Partial (${totalReceived}/${totalOrdered})`
                          : "Pending";
                    const deliveryBadge =
                      order.deliveryStatus === "received"
                        ? "p-badge-ok"
                        : order.deliveryStatus === "partial"
                          ? "p-badge-warn"
                          : "p-badge-muted";

                    return (
                      <tr key={order.id}>
                        <td className="px-3 py-2.5">
                          <p className="p-t12 p-ink truncate font-medium tabular-nums">
                            {order.poNo}
                          </p>
                          {order.clientPoNo && (
                            <p className="p-t10 p-muted truncate tabular-nums">
                              Client PO: {order.clientPoNo}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <p className="p-t12 p-muted truncate tabular-nums">
                            {order.purchaseDate}
                          </p>
                          {order.dueDate && (
                            <div className="mt-0.5 flex flex-wrap items-center gap-1">
                              <span className="p-t10 p-muted tabular-nums">
                                Due {order.dueDate}
                              </span>
                              {(() => {
                                const apDue = getDueStatus(
                                  order.dueDate,
                                  order.paymentStatus === "paid"
                                );
                                if (apDue === "overdue") {
                                  return (
                                    <span className="p-status-text p-tone-danger text-[10px]">
                                      <span
                                        className="p-status-dot"
                                        aria-hidden="true"
                                      />
                                      <span>Overdue</span>
                                    </span>
                                  );
                                }
                                if (apDue === "due_soon") {
                                  return (
                                    <span className="p-status-text p-tone-warn text-[10px]">
                                      <span
                                        className="p-status-dot"
                                        aria-hidden="true"
                                      />
                                      <span>Due Soon</span>
                                    </span>
                                  );
                                }
                                return null;
                              })()}
                            </div>
                          )}
                        </td>
                        <td className="p-t12 p-ink truncate px-3 py-2.5 font-medium">
                          {order.supplier}
                        </td>
                        <td className="p-t12 p-charcoal truncate px-3 py-2.5">
                          {order.lines
                            .map(
                              (l) => `${l.itemName} (${l.quantity} ${l.uom})`
                            )
                            .join(", ")}
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="p-chip">{order.category}</span>
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <span className={deliveryBadge}>{deliveryLabel}</span>
                        </td>
                        <td className="p-t12 p-ink truncate px-3 py-2.5 text-right font-semibold tabular-nums">
                          {formatIdr(order.grandTotal)}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          <span
                            className={
                              order.paymentStatus === "paid"
                                ? "p-badge-ok"
                                : "p-badge-warn"
                            }
                          >
                            {order.paymentStatus === "paid" ? "Paid" : "Unpaid"}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewDoc(buildPoSupplierPreviewDoc(order))
                              }
                              className="p-btn-sm inline-flex cursor-pointer items-center gap-1"
                              title="Preview PO Supplier"
                            >
                              <Eye size={12} aria-hidden="true" />
                              <span>PO</span>
                            </button>
                            {order.deliveryStatus !== "received" &&
                              onConfirmPurchaseArrival && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenReceivePanel(order)}
                                  className="p-btn-sm cursor-pointer"
                                >
                                  Receive
                                </button>
                              )}
                            <button
                              type="button"
                              onClick={() => onTogglePaymentStatus(order.id)}
                              className="p-btn-sm cursor-pointer"
                            >
                              {order.paymentStatus === "paid"
                                ? "Set Unpaid"
                                : "Mark Paid"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredOrders.length === 0 && (
                    <tr>
                      <td
                        colSpan={9}
                        className="p-t13 p-muted px-4 py-10 text-center"
                      >
                        No PO Supplier orders recorded yet. Switch to &ldquo;New
                        PO Supplier&rdquo; to log procurement orders.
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
                Showing {filteredOrders.length} {filteredOrders.length === 1 ? "purchase" : "purchases"} · Scroll to inspect all
              </span>
            </div>
          </div>
        </div>
      )}

      <DocumentPreviewModal
        doc={previewDoc}
        onClose={() => setPreviewDoc(null)}
      />
    </div>
  );
}
