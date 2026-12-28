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
import {
  DocumentPreviewModal,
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
import { type MissionOrderRecord } from "@/lib/portal/mission-orders";
import { type SimulationOrderMetaMap } from "@/lib/portal/b2b-simulation";
import {
  PO_CATEGORY_OPTIONS,
  PO_DELIVERY_STATUS,
  PO_PAYMENT_STATUS,
  PO_UOM_OPTIONS,
  computePurchaseCashOutSummary,
  computePurchaseLineSubtotal,
  computePurchaseTotals,
  extractSupplierSuggestions,
  purchaseOrderDraftSchema,
  type InventoryLot,
  type PoCategory,
  type PoDeliveryStatus,
  type PurchaseLineDraft,
  type PurchaseOrderDraft,
  type PurchaseOrderRecord,
} from "@/lib/portal/purchasing-inventory";
import { PeriodFilterBar } from "./PeriodFilterBar";
import { PORTAL_STAGGER_CONTAINER, PORTAL_STAGGER_ITEM, m } from "./PortalMotion";
import { ResizableTh, TableColGroup, useResizableColumns } from "./ResizableTable";
import { useFormAutoAdvance } from "./useFormAutoAdvance";

interface PurchasingViewProps {
  orders: PurchaseOrderRecord[];
  lots: InventoryLot[];
  missions?: MissionOrderRecord[];
  orderMetaMap?: SimulationOrderMetaMap;
  periodScope?: PeriodScope;
  onPeriodScopeChange?: (next: PeriodScope) => void;
  onSavePurchaseOrder: (draft: PurchaseOrderDraft) => void;
  onFulfillDraftRequest?: (
    draftPoId: string,
    submittedDraft: PurchaseOrderDraft
  ) => { promotedMission?: MissionOrderRecord | null };
  onConfirmPurchaseArrival?: (
    poId: string,
    arrivedDeltaByLineId: Record<string, number>
  ) => { promotedToReady?: boolean; updatedMission?: MissionOrderRecord | null };
  onQcConfirmed?: (missionId: string) => void;
  onIssueSj?: (missionId: string, deliveryPic?: string) => string;
  onMarkBeres?: (missionId: string) => void;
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
  periodScope: controlledPeriodScope,
  onPeriodScopeChange,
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

  const [internalPeriodScope, setInternalPeriodScope] =
    useState<PeriodScope>(DEFAULT_PERIOD_SCOPE);
  const periodScope = controlledPeriodScope ?? internalPeriodScope;
  const setPeriodScope = onPeriodScopeChange ?? setInternalPeriodScope;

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
    "new" | "requests" | "fulfillment" | "history"
  >(
    draftRequests.length > 0
      ? "requests"
      : actionableFulfillmentCount > 0
        ? "fulfillment"
        : "new"
  );
  const [fulfillingDraftId, setFulfillingDraftId] = useState<string | null>(
    null
  );
  const [receivingPoId, setReceivingPoId] = useState<string | null>(null);
  const [receiveQtyMap, setReceiveQtyMap] = useState<Record<string, number>>(
    {}
  );
  const [qcPassedCheck, setQcPassedCheck] = useState(true);
  const [deliveryPicMap, setDeliveryPicMap] = useState<Record<string, string>>(
    {}
  );
  const [previewDoc, setPreviewDoc] = useState<PreviewDocPayload | null>(null);
  const [draft, setDraft] = useState<PurchaseOrderDraft>(
    createInitialPurchaseDraft
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const [historyQuery, setHistoryQuery] = useState("");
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

  const cashOutSummary = useMemo(
    () => computePurchaseCashOutSummary(orders, "ALL", null),
    [orders]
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
  } = useResizableColumns([200, 140, 108, 126, 118, 152, 165, 134, 46], 64);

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
    setQcPassedCheck(true);
    setReceivingPoId(order.id);
  }

  function handleConfirmArrivalSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!receivingPoId || !onConfirmPurchaseArrival) return;
    if (!qcPassedCheck) {
      setErrorMessage("Centang konfirmasi QC (Lolos Pengecekan) sebelum memasukkan barang ke gudang.");
      return;
    }
    const res = onConfirmPurchaseArrival(receivingPoId, receiveQtyMap);
    const po = activeOrders.find((o) => o.id === receivingPoId);
    if (po?.missionOrderId && onQcConfirmed) {
      onQcConfirmed(po.missionOrderId);
    }
    setReceivingPoId(null);
    setReceiveQtyMap({});
    setErrorMessage(null);
    if (res.promotedToReady && res.updatedMission) {
      setSavedNotice(
        `Barang diterima & QC OK untuk ${po?.poNo ?? "PO"}. Stok di-tag untuk PO Client ${res.updatedMission.clientPoNo} — ${res.updatedMission.missionNo} siap dibuatkan Surat Jalan (Step 8)!`
      );
    } else if (po?.clientPoNo) {
      setSavedNotice(
        `Barang diterima & QC OK untuk ${po.poNo}. Ditambahkan ke Inventory & di-tag untuk PO Client ${po.clientPoNo}.`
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
        ? ` Linked ${res.promotedMission.missionNo} is now Ready to Install!`
        : parsed.data.markReceivedNow
          ? " Stock recorded in Inventory."
          : " Delivery status set to Belum Dikirim — confirm arrival once goods reach warehouse.";
      setSavedNotice(
        `PO Supplier issued for ${parsed.data.supplier} (${parsed.data.clientPoNo ? `PO Client ${parsed.data.clientPoNo}` : "Surat Misi"}).${syncMsg}`
      );
      setFulfillingDraftId(null);
      setDraft(createInitialPurchaseDraft());
      setSubTab("history");
      return;
    }

    onSavePurchaseOrder(parsed.data);
    setSavedNotice(
      `PO Supplier (${parsed.data.supplier}, ${parsed.data.lines.length} item line${parsed.data.lines.length > 1 ? "s" : ""}) created with status "${parsed.data.markReceivedNow ? "Sudah Datang (Inventory updated)" : "Belum Dikirim"}".${parsed.data.paymentStatus === "paid" ? " Added to Cash Out." : ""}`
    );
    setDraft(createInitialPurchaseDraft());
  }

  const receivingOrder = receivingPoId
    ? activeOrders.find((o) => o.id === receivingPoId)
    : undefined;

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
          <p className="p-t12 p-muted">Total Purchases</p>
          <p className="p-t22 p-ink mt-1 font-bold tabular-nums">
            {activeOrders.length}{" "}
            {activeOrders.length === 1 ? "Purchase" : "Purchases"}
          </p>
          <p className="p-t11 p-muted mt-1 tabular-nums">
            {draftRequests.length} incoming request · {cashOutSummary.unpaidCount} unpaid ({formatIdr(cashOutSummary.unpaidTotal)})
          </p>
        </m.article>

        <m.article variants={PORTAL_STAGGER_ITEM} className="p-card p-4">
          <p className="p-t12 p-muted">Purchasing Cash Out (Paid)</p>
          <p className="p-t22 p-ink mt-1 font-bold tabular-nums">
            {formatIdr(cashOutSummary.paidTotal)}
          </p>
          <p className="p-t11 p-muted mt-1 tabular-nums">
            {cashOutSummary.paidCount} paid {cashOutSummary.paidCount === 1 ? "purchase" : "purchases"} connected to Dashboard Cash Out
          </p>
        </m.article>

        <m.article variants={PORTAL_STAGGER_ITEM} className="p-card p-4">
          <p className="p-t12 p-muted">Recorded Suppliers &amp; Lots</p>
          <p className="p-t22 p-ink mt-1 font-bold tabular-nums">
            {supplierSuggestions.length} Suppliers
          </p>
          <p className="p-t11 p-muted mt-1 tabular-nums">
            {stockLotCount} purchase stock lots separated by vendor &amp; cost
          </p>
        </m.article>
      </m.div>

      {/* Mode Switcher + Inventory Shortcut */}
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

      {subTab === "requests" ? (
        <div className="space-y-3">
          {draftRequests.length === 0 ? (
            <div className="p-card p-8 text-center">
              <Package size={26} className="p-muted mx-auto" aria-hidden="true" />
              <p className="p-t14 p-ink mt-3 font-semibold">
                No pending Draft PO Requests from Sales
              </p>
              <p className="p-t12 p-muted mt-1">
                Whenever Sales approves (Taken) a Surat Misi with missing warehouse stock, a Draft PO Request appears here automatically.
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
            draftRequests.map((req) => (
              <article
                key={req.id}
                className="p-card flex flex-wrap items-center justify-between gap-4 p-5"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="p-t14 p-ink font-semibold tabular-nums">
                      {req.poNo}
                    </span>
                    {req.clientPoNo && (
                      <span className="p-chip tabular-nums">
                        <Tag size={11} aria-hidden="true" />
                        <span>PO Client: {req.clientPoNo}</span>
                      </span>
                    )}
                    <span className="p-badge-warn">Draft Request (Shortfall)</span>
                  </div>
                  <p className="p-t12 p-charcoal">
                    {req.notes || `Triggered from ${req.reference || "Surat Misi"}`}
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {req.lines.map((l) => (
                      <span key={l.id} className="p-pill-tag tabular-nums">
                        {l.itemName}: {l.quantity} {l.uom}
                      </span>
                    ))}
                  </div>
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
                  <button
                    type="button"
                    onClick={() => handleStartFulfillDraft(req)}
                    className="p-btn-save cursor-pointer"
                  >
                    <span>Complete &amp; Issue PO Supplier</span>
                    <ArrowRight size={13} weight="bold" aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))
          )}
        </div>
      ) : subTab === "fulfillment" ? (
        <div className="space-y-3">
          {fulfillmentMissions.length === 0 ? (
            <div className="p-card p-8 text-center">
              <Truck size={26} className="p-muted mx-auto" aria-hidden="true" />
              <p className="p-t14 p-ink mt-3 font-semibold">
                Belum ada PO Client masuk dari Sales
              </p>
              <p className="p-t12 p-muted mt-1">
                Setelah Sales menyelesaikan Step 4 (Terima PO Client), pesanan otomatis muncul di sini — baik cabang Stok Cukup (langsung SJ) maupun Stok Kurang (buat PO Supplier).
              </p>
            </div>
          ) : (
            fulfillmentMissions.map((mission) => {
              const simMeta = orderMetaMap[mission.id];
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

              return (
                <article
                  key={mission.id}
                  className="p-card space-y-3 p-5"
                  aria-label={`Fulfillment ${mission.missionNo}`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="p-t14 p-ink font-semibold tabular-nums">
                          {mission.missionNo}
                        </span>
                        <span className="p-chip tabular-nums">
                          PO Client: {mission.clientPoNo}
                        </span>
                        <span
                          className={
                            hasSupplierPo ? "p-badge-warn" : "p-badge-ok"
                          }
                        >
                          {hasSupplierPo
                            ? "Stok Kurang (PO Supplier)"
                            : "Stok Cukup (Langsung SJ)"}
                        </span>
                        {simMeta?.qcPassed && (
                          <span className="p-badge-ok">QC OK</span>
                        )}
                        {simMeta?.sjNo && (
                          <span className="p-chip tabular-nums">
                            {simMeta.sjNo}
                          </span>
                        )}
                        {(mission.status === "completed" ||
                          mission.status === "invoiced") && (
                          <span className="p-badge-ok">
                            Beres — Siap Keuangan
                          </span>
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
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {mission.lines.map((l) => (
                          <span key={l.id} className="p-pill-tag tabular-nums">
                            {l.itemName}: {l.qtyRequested} {l.uom}
                            {l.kind === "goods" && (l.qtyShortfall ?? 0) > 0
                              ? ` (Kurang ${l.qtyShortfall})`
                              : l.kind === "goods"
                                ? ` (Reserved ${l.qtyReserved ?? l.qtyRequested})`
                                : ""}
                          </span>
                        ))}
                      </div>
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
                            setPreviewDoc(buildSjPreviewDoc(mission, simMeta))
                          }
                          className="p-btn-sm inline-flex cursor-pointer items-center gap-1.5"
                        >
                          <Eye size={13} aria-hidden="true" />
                          <span>Preview SJ</span>
                        </button>
                      )}
                      {mission.status === "waiting_procurement" &&
                        linkedDraft && (
                          <button
                            type="button"
                            onClick={() => handleStartFulfillDraft(linkedDraft)}
                            className="p-btn-save cursor-pointer"
                          >
                            <span>Step 6: Buat PO Supplier</span>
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
                            <span>Step 7: Terima &amp; QC Barang</span>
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
                            placeholder="Kurir / PIC (opsional)"
                            aria-label="Nama kurir atau PIC pengiriman"
                            className="p-cell-pill w-40"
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
                                `Step 8 selesai: Surat Jalan ${sj || ""} diterbitkan untuk PO Client ${mission.clientPoNo}. Lanjut Step 9 saat barang dikirim.`
                              );
                            }}
                            className="p-btn-save cursor-pointer"
                          >
                            <Package size={14} aria-hidden="true" />
                            <span>Step 8: Siapkan &amp; Terbitkan SJ</span>
                          </button>
                        </div>
                      )}

                      {mission.status === "on_progress" && (
                        <button
                          type="button"
                          onClick={() => {
                            onMarkBeres?.(mission.id);
                            setSavedNotice(
                              `Step 9 selesai: ${mission.missionNo} (PO Client ${mission.clientPoNo}) berstatus 'Beres' dan otomatis masuk ke antrean Keuangan.`
                            );
                          }}
                          className="p-btn-save cursor-pointer"
                        >
                          <CheckCircle size={14} weight="fill" aria-hidden="true" />
                          <span>Step 9: Kirim &amp; Tandai &apos;Beres&apos;</span>
                        </button>
                      )}

                      {(mission.status === "completed" ||
                        mission.status === "invoiced") && (
                        <span className="p-t11 p-muted">
                          {mission.convertedInvoiceNo
                            ? `Invoiced: ${mission.convertedInvoiceNo}`
                            : "Menunggu proses di Keuangan (Step 10)"}
                        </span>
                      )}
                    </div>
                  </div>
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
          className="min-w-0 space-y-4"
        >
          {/* Top Action Bar */}
          <div className="p-card flex min-w-0 flex-wrap items-center justify-between gap-3 px-5 py-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <ShoppingCartSimple
                size={18}
                className="p-ink shrink-0"
                aria-hidden="true"
              />
              <span className="p-t14 p-ink font-semibold">
                {fulfillingDraftId
                  ? "Complete Draft PO Request → PO Supplier"
                  : "PO Supplier / New Procurement Entry"}
              </span>
              {draft.clientPoNo && (
                <span className="p-chip tabular-nums">
                  PO Client: {draft.clientPoNo}
                </span>
              )}
              <span className="p-badge-muted">
                {draft.markReceivedNow
                  ? "Sudah Datang · Auto-Inventory"
                  : "Belum Dikirim (Confirm Arrival Later)"}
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
                  {fulfillingDraftId ? "Issue PO Supplier" : "Save PO Supplier"}
                </span>
              </m.button>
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

          {/* Header Details Card */}
          <section
            aria-label="Purchase order details"
            className="p-card p-5 sm:p-6"
          >
            <div className="grid grid-cols-1 items-start gap-x-8 gap-y-4 md:grid-cols-2">
              <div>
                <label
                  htmlFor="po-supplier"
                  className="p-t12 p-ink mb-1.5 block font-semibold"
                >
                  Supplier / Place Purchased
                  <span className="ml-0.5" style={{ color: "var(--p-accent)" }}>
                    *
                  </span>
                </label>
                <input
                  id="po-supplier"
                  type="text"
                  list="po-supplier-list"
                  data-required-field="true"
                  value={draft.supplier}
                  onChange={(e) => updateHeader("supplier", e.target.value)}
                  placeholder="Vendor, store, or marketplace name..."
                  className="p-field-pill"
                />
                <datalist id="po-supplier-list">
                  {supplierSuggestions.map((sup) => (
                    <option key={sup} value={sup} />
                  ))}
                </datalist>
                <p className="p-t11 p-muted mt-1.5">
                  Same item from a different supplier or buy price is stored as a separate stock batch.
                </p>
              </div>

              <div>
                <label
                  htmlFor="po-date"
                  className="p-t12 p-ink mb-1.5 block font-semibold"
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
                  className="p-t12 p-ink mb-1.5 block font-semibold"
                >
                  Due Date <span className="p-t10 p-muted font-normal">(Optional)</span>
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
                  className="p-t12 p-ink mb-1.5 block font-semibold"
                >
                  PO Number
                </label>
                <input
                  id="po-number"
                  type="text"
                  value={draft.poNo}
                  onChange={(e) => updateHeader("poNo", e.target.value)}
                  placeholder="Auto-generated if empty (PO/2026/...)"
                  className="p-field-pill tabular-nums"
                />
              </div>

              <div>
                <label
                  htmlFor="po-category"
                  className="p-t12 p-ink mb-1.5 block font-semibold"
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
                  className="p-t12 p-ink mb-1.5 block font-semibold"
                >
                  Payment Status (Cash Out Rule)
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
                  <option value="paid">
                    Paid — Counted in Dashboard Cash Out
                  </option>
                  <option value="unpaid">
                    Unpaid — Pending Settlement (Not yet Cash Out)
                  </option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="po-ref"
                  className="p-t12 p-ink mb-1.5 block font-semibold"
                >
                  Supplier Invoice / Receipt Ref
                </label>
                <input
                  id="po-ref"
                  type="text"
                  value={draft.reference}
                  onChange={(e) => updateHeader("reference", e.target.value)}
                  placeholder="Optional receipt or supplier invoice number..."
                  className="p-field-pill"
                />
              </div>

              <div className="md:col-span-2">
                <label
                  htmlFor="po-mission-link"
                  className="p-t12 p-ink mb-1.5 block font-semibold"
                >
                  Link to Surat Misi / Client PO{" "}
                  <span className="p-t10 p-muted font-normal">(Optional — auto-tags arriving goods)</span>
                </label>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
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
                    <option value="">
                      General Stock Replenishment (No Client PO tag)
                    </option>
                    {waitingMissions.map((mItem) => (
                      <option key={mItem.id} value={mItem.id}>
                        {mItem.missionNo} · PO Client {mItem.clientPoNo} ({mItem.clientName})
                      </option>
                    ))}
                  </select>

                  <label
                    className="p-t12 p-ink flex cursor-pointer items-center gap-2.5 rounded-full border px-4 py-2"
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
                      className="h-4 w-4 cursor-pointer accent-[var(--p-accent)]"
                    />
                    <span>
                      Items already arrived at warehouse (enter Inventory now)
                    </span>
                  </label>
                </div>
              </div>

              <div className="md:col-span-2">
                <label
                  htmlFor="po-notes"
                  className="p-t12 p-ink mb-1.5 block font-semibold"
                >
                  Notes
                </label>
                <textarea
                  id="po-notes"
                  rows={2}
                  value={draft.notes}
                  onChange={(e) => updateHeader("notes", e.target.value)}
                  placeholder="Additional procurement notes, warranty, or warehouse location..."
                  className="p-textarea-soft"
                />
              </div>
            </div>
          </section>

          {/* Purchase Lines Card */}
          <section
            aria-label="Purchase item lines"
            className="p-card min-w-0 overflow-hidden p-5 sm:p-6"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <h2 className="p-t14 p-ink font-semibold">
                Purchased Items ({draft.lines.length})
              </h2>
              <span className="p-t11 p-muted">
                Each line creates an Inventory batch tagged with Supplier &amp; Buy Unit Price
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
                      className="px-2.5 py-2.5 font-medium"
                    >
                      Item Name
                    </ResizableTh>
                    <ResizableTh
                      index={1}
                      onStartResize={startLineResize}
                      onReset={resetLineCol}
                      className="px-2.5 py-2.5 font-medium"
                    >
                      SKU / Variant
                    </ResizableTh>
                    <ResizableTh
                      index={2}
                      onStartResize={startLineResize}
                      onReset={resetLineCol}
                      className="px-2.5 py-2.5 font-medium"
                    >
                      Category
                    </ResizableTh>
                    <ResizableTh
                      index={3}
                      onStartResize={startLineResize}
                      onReset={resetLineCol}
                      className="px-2.5 py-2.5 font-medium"
                    >
                      Quantity
                    </ResizableTh>
                    <ResizableTh
                      index={4}
                      onStartResize={startLineResize}
                      onReset={resetLineCol}
                      className="px-2.5 py-2.5 font-medium"
                    >
                      UoM
                    </ResizableTh>
                    <ResizableTh
                      index={5}
                      onStartResize={startLineResize}
                      onReset={resetLineCol}
                      className="px-2.5 py-2.5 text-right font-medium"
                    >
                      Buy Unit Price
                    </ResizableTh>
                    <ResizableTh
                      index={6}
                      onStartResize={startLineResize}
                      onReset={resetLineCol}
                      className="px-2.5 py-2.5 font-medium"
                    >
                      Taxes
                    </ResizableTh>
                    <ResizableTh
                      index={7}
                      onStartResize={startLineResize}
                      onReset={resetLineCol}
                      className="px-2.5 py-2.5 text-right font-medium"
                    >
                      Subtotal
                    </ResizableTh>
                    <ResizableTh
                      index={8}
                      resizable={false}
                      onStartResize={startLineResize}
                      onReset={resetLineCol}
                      className="px-1 py-2.5 text-center font-medium"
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
                        <td className="p-sticky-col-cell px-2 py-2.5 align-top">
                          <input
                            type="text"
                            aria-label="Item Name"
                            data-required-field="true"
                            value={line.itemName}
                            onChange={(e) =>
                              updateLine(line.id, { itemName: e.target.value })
                            }
                            placeholder="e.g. MikroTik RB4011"
                            className="p-cell-pill"
                          />
                        </td>
                        <td className="px-2 py-2.5 align-top">
                          <input
                            type="text"
                            aria-label="SKU or specification"
                            value={line.sku}
                            onChange={(e) =>
                              updateLine(line.id, { sku: e.target.value })
                            }
                            placeholder="Optional SKU..."
                            className="p-cell-pill"
                          />
                        </td>
                        <td className="px-2 py-2.5 align-top">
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
                        <td className="px-2 py-2.5 align-top">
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
                        <td className="px-2 py-2.5 align-top">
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
                        <td className="px-2 py-2.5 align-top">
                          <input
                            type="number"
                            min={0}
                            step="1000"
                            aria-label="Buy Unit Price"
                            data-required-field="true"
                            value={line.buyUnitPrice || ""}
                            onChange={(e) =>
                              updateLine(line.id, {
                                buyUnitPrice: Math.max(
                                  0,
                                  Number(e.target.value) || 0
                                ),
                              })
                            }
                            placeholder="0"
                            className="p-cell-pill text-right tabular-nums"
                          />
                        </td>
                        <td className="px-2 py-2.5 align-top">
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
                        <td className="p-t12 p-ink px-2 py-3 text-right align-top font-semibold tabular-nums">
                          {formatIdr(subtotal)}
                        </td>
                        <td className="px-1 py-2.5 text-center align-top">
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
              className="mt-4 flex flex-col justify-between gap-4 border-t pt-4 sm:flex-row sm:items-end"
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
          <PeriodFilterBar scope={periodScope} onChange={setPeriodScope} />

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
                          ? "Belum Dikirim"
                          : st === "partial"
                            ? "Partial"
                            : "Sudah Datang",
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
                      Auto-tag PO Client: {receivingOrder.clientPoNo}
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
                  <span>Step 7: Barang lolos pengecekan (QC OK)</span>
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
                        ? "Sudah Datang"
                        : order.deliveryStatus === "partial"
                          ? `Partial (${totalReceived}/${totalOrdered})`
                          : "Belum Dikirim";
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
                              PO Client: {order.clientPoNo}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-2.5">
                          <p className="p-t12 p-muted truncate tabular-nums">
                            {order.purchaseDate}
                          </p>
                          {order.dueDate && (
                            <p className="p-t10 p-muted truncate tabular-nums">
                              Due {order.dueDate}
                            </p>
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
