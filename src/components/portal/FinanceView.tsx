"use client";

import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  Check,
  CheckCircle,
  Eye,
  MagnifyingGlass,
  PencilSimple,
  Plus,
  Receipt,
  Trash,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import { CurrencyInput } from "./CurrencyInput";
import {
  DocumentPreviewModal,
  buildBaspPreviewDoc,
  buildBastPreviewDoc,
  buildPoSupplierPreviewDoc,
  buildReceiptPreviewDoc,
  buildSjPreviewDoc,
  type PreviewDocPayload,
} from "./DocumentPreviewModal";
import { FinanceOverviewCharts } from "./ModuleOverviewCharts";
import {
  deriveB2bOrderFlowState,
  resolveClientMeta,
  type ClientOverrideMap,
  type ProspectRecord,
  type SimulationOrderMetaMap,
} from "@/lib/portal/b2b-simulation";
import {
  COST_CENTER_LABELS,
  COST_CENTER_TYPES,
  MANUAL_CASH_IN_CATEGORIES,
  MANUAL_CASH_OUT_CATEGORIES,
  getDefaultCostCenterForCategory,
  manualCashflowDraftSchema,
  resolveManualCostCenter,
  type CostCenterType,
  type ManualCashflowDraft,
  type ManualCashflowEntry,
  type ManualCashflowType,
} from "@/lib/portal/manual-cashflow";
import type { MissionOrderRecord } from "@/lib/portal/mission-orders";
import {
  buildCashInReceiptsLedger,
  buildUnifiedCashOutLedger,
  computeFinanceOverview,
  getDueStatus,
  resolveInvoiceDueDate,
  type CashInSettlementKind,
  type CashOutLedgerKind,
} from "@/lib/portal/finance";
import type { PurchaseOrderRecord } from "@/lib/portal/purchasing-inventory";
import {
  ResizableTh,
  TableColGroup,
  useResizableColumns,
} from "./ResizableTable";
import {
  DEFAULT_PERIOD_SCOPE,
  formatIdr,
  matchesPeriodScope,
  type InvoiceRecord,
  type PeriodScope,
  type PortalData,
} from "@/lib/portal/data";

interface FinanceViewProps {
  data: PortalData;
  purchaseOrders: PurchaseOrderRecord[];
  missions?: MissionOrderRecord[];
  orderMetaMap?: SimulationOrderMetaMap;
  prospects?: ProspectRecord[];
  clientOverrides?: ClientOverrideMap;
  manualEntries?: ManualCashflowEntry[];
  viewMode?: "operations" | "overview";
  initialPanel?: "cash-in" | "cash-out" | "order-queue";
  hideCharts?: boolean;
  periodScope?: PeriodScope;
  onPeriodScopeChange?: (next: PeriodScope) => void;
  onSelectInvoice: (invoice: InvoiceRecord) => void;
  onTogglePurchasePaid: (poId: string) => void;
  onConfirmOrderBeres?: (missionId: string) => void;
  onIssueInvoiceFromMission?: (mission: MissionOrderRecord) => void;
  onAddManualCashflow?: (draft: ManualCashflowDraft) => void;
  onUpdateManualCashflow?: (id: string, draft: ManualCashflowDraft) => void;
  onDeleteManualCashflow?: (id: string) => void;
}

type CashInStatusFilter = "received" | CashInSettlementKind;
type CashOutSourceFilter = "all" | CashOutLedgerKind | "unpaid-po";

export function FinanceView({
  data,
  purchaseOrders,
  missions = [],
  orderMetaMap = {},
  prospects = [],
  clientOverrides = {},
  manualEntries = [],
  viewMode = "operations",
  initialPanel,
  hideCharts = false,
  periodScope: controlledPeriodScope,
  onSelectInvoice,
  onTogglePurchasePaid,
  onConfirmOrderBeres,
  onIssueInvoiceFromMission,
  onAddManualCashflow,
  onUpdateManualCashflow,
  onDeleteManualCashflow,
}: FinanceViewProps) {
  const periodScope = controlledPeriodScope ?? DEFAULT_PERIOD_SCOPE;

  const financeQueueMissions = useMemo(
    () =>
      missions.filter(
        (mItem) => mItem.status === "completed" || mItem.status === "invoiced"
      ),
    [missions]
  );

  const [activePanel, setActivePanel] = useState<
    "cash-in" | "cash-out" | "order-queue"
  >(
    initialPanel ??
      (financeQueueMissions.length > 0 ? "order-queue" : "cash-in")
  );
  const [previewDoc, setPreviewDoc] = useState<PreviewDocPayload | null>(null);

  // Cash In filters (defaults to received funds only)
  const [cashInQuery, setCashInQuery] = useState("");
  const [cashInStatus, setCashInStatus] =
    useState<CashInStatusFilter>("received");

  // Cash Out filters
  const [cashOutQuery, setCashOutQuery] = useState("");
  const [cashOutFilter, setCashOutFilter] = useState<CashOutSourceFilter>("all");
  const [cashOutCostCenter, setCashOutCostCenter] = useState<
    "all" | CostCenterType
  >("all");

  // Manual Cashflow Modal State
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [editingManualId, setEditingManualId] = useState<string | null>(null);
  const [mcfType, setMcfType] = useState<ManualCashflowType>("in");
  const [mcfDate, setMcfDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [mcfCategory, setMcfCategory] = useState<string>(MANUAL_CASH_IN_CATEGORIES[0]);
  const [mcfCostCenter, setMcfCostCenter] =
    useState<CostCenterType>("office_opex");
  const [mcfDescription, setMcfDescription] = useState("");
  const [mcfAmount, setMcfAmount] = useState<number>(0);
  const [mcfReferenceNo, setMcfReferenceNo] = useState("");
  const [mcfError, setMcfError] = useState<string | null>(null);

  function openAddManualModal(type: ManualCashflowType) {
    const defaultCat =
      type === "in"
        ? MANUAL_CASH_IN_CATEGORIES[0]
        : MANUAL_CASH_OUT_CATEGORIES[0];
    setEditingManualId(null);
    setMcfType(type);
    setMcfDate(new Date().toISOString().slice(0, 10));
    setMcfCategory(defaultCat);
    setMcfCostCenter(getDefaultCostCenterForCategory(defaultCat));
    setMcfDescription("");
    setMcfAmount(0);
    setMcfReferenceNo("");
    setMcfError(null);
    setManualModalOpen(true);
  }

  function openEditManualModal(entryId: string) {
    const target = manualEntries.find((e) => e.id === entryId);
    if (!target) return;
    setEditingManualId(target.id);
    setMcfType(target.type);
    setMcfDate(target.date);
    setMcfCategory(target.category);
    setMcfCostCenter(resolveManualCostCenter(target));
    setMcfDescription(target.description);
    setMcfAmount(target.amount);
    setMcfReferenceNo(target.referenceNo ?? "");
    setMcfError(null);
    setManualModalOpen(true);
  }

  function handleSaveManualCashflow(e: React.FormEvent) {
    e.preventDefault();
    const parsed = manualCashflowDraftSchema.safeParse({
      type: mcfType,
      date: mcfDate,
      category: mcfCategory,
      description: mcfDescription,
      amount: mcfAmount,
      referenceNo: mcfReferenceNo,
      costCenter: mcfType === "out" ? mcfCostCenter : undefined,
    });
    if (!parsed.success) {
      setMcfError(
        parsed.error.issues[0]?.message ?? "Please complete required fields."
      );
      return;
    }
    if (editingManualId && onUpdateManualCashflow) {
      onUpdateManualCashflow(editingManualId, parsed.data);
    } else if (onAddManualCashflow) {
      onAddManualCashflow(parsed.data);
    }
    setManualModalOpen(false);
    setEditingManualId(null);
  }

  const overview = useMemo(
    () =>
      computeFinanceOverview(
        data,
        purchaseOrders,
        periodScope,
        manualEntries,
        missions
      ),
    [data, purchaseOrders, periodScope, manualEntries, missions]
  );

  const cashInLedger = useMemo(
    () => buildCashInReceiptsLedger(data.invoices, manualEntries),
    [data.invoices, manualEntries]
  );

  const cashOutLedger = useMemo(
    () => buildUnifiedCashOutLedger(data.fleetRecords, purchaseOrders, manualEntries),
    [data.fleetRecords, purchaseOrders, manualEntries]
  );

  // Filtered Cash In receipts
  const filteredCashInReceipts = useMemo(() => {
    const q = cashInQuery.trim().toLowerCase();
    return cashInLedger.filter((entry) => {
      if (
        periodScope.preset !== "all" &&
        !matchesPeriodScope(entry.date, periodScope)
      ) {
        return false;
      }
      if (cashInStatus === "received") {
        if (entry.cashInAmount <= 0) return false;
      } else if (entry.settlementKind !== cashInStatus) {
        return false;
      }
      if (!q) return true;
      return (
        entry.reference.toLowerCase().includes(q) ||
        entry.receivedFrom.toLowerCase().includes(q) ||
        entry.projectContext.toLowerCase().includes(q)
      );
    });
  }, [cashInLedger, periodScope, cashInStatus, cashInQuery]);

  // Count strictly Cash In entries (> 0) for tab pill label
  const receivedCashInTabCount = useMemo(() => {
    return cashInLedger.filter((entry) => {
      if (entry.cashInAmount <= 0) return false;
      if (
        periodScope.preset !== "all" &&
        !matchesPeriodScope(entry.date, periodScope)
      ) {
        return false;
      }
      return true;
    }).length;
  }, [cashInLedger, periodScope]);

  // Filtered Cash Out entries
  const filteredCashOutEntries = useMemo(() => {
    const q = cashOutQuery.trim().toLowerCase();
    return cashOutLedger.filter((entry) => {
      if (
        periodScope.preset !== "all" &&
        !matchesPeriodScope(entry.date, periodScope)
      ) {
        return false;
      }
      if (cashOutFilter === "unpaid-po") {
        if (entry.kind !== "purchasing-po" || entry.status !== "unpaid") {
          return false;
        }
      } else if (cashOutFilter !== "all" && entry.kind !== cashOutFilter) {
        return false;
      }
      if (
        cashOutCostCenter !== "all" &&
        entry.costCenter !== cashOutCostCenter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        entry.reference.toLowerCase().includes(q) ||
        entry.title.toLowerCase().includes(q) ||
        entry.subtitle.toLowerCase().includes(q) ||
        entry.category.toLowerCase().includes(q) ||
        entry.pic.toLowerCase().includes(q)
      );
    });
  }, [cashOutLedger, periodScope, cashOutFilter, cashOutCostCenter, cashOutQuery]);

  // Streamlined 6-column layout for Cash In (with Source & Actions)
  const {
    colWidths: cashInCols,
    customTotalWidth: cashInTableWidth,
    startResize: startCashInResize,
    resetColumn: resetCashInCol,
  } = useResizableColumns([100, 152, 240, 118, 126, 146, 94]);

  const {
    colWidths: cashOutCols,
    customTotalWidth: cashOutTableWidth,
    startResize: startCashOutResize,
    resetColumn: resetCashOutCol,
  } = useResizableColumns([96, 128, 224, 130, 122, 118, 92, 114]);

  return (
    <div className="min-w-0 space-y-5">
      {/* ═══════════════════════════════════════════════════════════
          OVERVIEW MODE (Distinct Finance Visualization Suite)
          ═══════════════════════════════════════════════════════════ */}
      {viewMode === "overview" && !hideCharts && (
        <FinanceOverviewCharts overview={overview} />
      )}

      {/* ═══════════════════════════════════════════════════════════
          OPERATIONS MODE (Order Queue / Cash In / Cash Out — No Charts/KPIs)
          ═══════════════════════════════════════════════════════════ */}
      {viewMode === "operations" && (
        <div className="space-y-4">
      {/* ═══════════════════════════════════════════════════════════
          SEGMENTED PILL SWITCHER (Strict Focus: Cash In OR Cash Out)
          ═══════════════════════════════════════════════════════════ */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="p-seg-tabs"
          role="tablist"
          aria-label="Finance ledger focus"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activePanel === "order-queue"}
            data-active={activePanel === "order-queue"}
            onClick={() => setActivePanel("order-queue")}
            className="p-seg-tab cursor-pointer"
          >
            Order Queue ({financeQueueMissions.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activePanel === "cash-in"}
            data-active={activePanel === "cash-in"}
            onClick={() => setActivePanel("cash-in")}
            className="p-seg-tab cursor-pointer"
          >
            Cash In ({receivedCashInTabCount})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activePanel === "cash-out"}
            data-active={activePanel === "cash-out"}
            onClick={() => setActivePanel("cash-out")}
            className="p-seg-tab cursor-pointer"
          >
            Cash Out ({filteredCashOutEntries.length})
          </button>
        </div>

        {/* Active Panel Filters */}
        {activePanel === "order-queue" ? (
          <p className="p-t11 p-muted">
            Steps 10–13 &amp; COMPLETED — Step 13 is active only when a Supplier PO exists.
          </p>
        ) : activePanel === "cash-in" ? (
          <div className="flex flex-wrap items-center gap-2.5">
            {onAddManualCashflow && (
              <button
                type="button"
                onClick={() => openAddManualModal("in")}
                className="p-btn-save cursor-pointer"
              >
                <Plus size={13} weight="bold" aria-hidden="true" />
                <span>Add Cash In</span>
              </button>
            )}
            <div className="relative min-w-[200px]">
              <MagnifyingGlass
                size={15}
                className="p-muted pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={cashInQuery}
                onChange={(e) => setCashInQuery(e.target.value)}
                placeholder="Search payment ref, client, desc..."
                aria-label="Search cash in receipts"
                className="p-t12 p-ink w-full border py-1.5 pr-3 pl-9 focus:outline-none"
                style={{
                  borderRadius: "9999px",
                  borderColor: "var(--p-border)",
                  backgroundColor: "var(--p-surface)",
                }}
              />
            </div>

            <div
              className="p-filter-group"
              role="group"
              aria-label="Filter Cash In settlement"
            >
              {(
                [
                  { id: "received", label: "All Received" },
                  { id: "settled", label: "Settled" },
                  { id: "partial", label: "Partial" },
                  { id: "unpaid", label: "Unpaid (Rp 0)" },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  data-active={cashInStatus === st.id}
                  onClick={() => setCashInStatus(st.id)}
                  className="p-filter-pill cursor-pointer"
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2.5">
            {onAddManualCashflow && (
              <button
                type="button"
                onClick={() => openAddManualModal("out")}
                className="p-btn-save cursor-pointer"
              >
                <Plus size={13} weight="bold" aria-hidden="true" />
                <span>Add Cash Out</span>
              </button>
            )}
            <div className="relative min-w-[200px]">
              <MagnifyingGlass
                size={15}
                className="p-muted pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="search"
                value={cashOutQuery}
                onChange={(e) => setCashOutQuery(e.target.value)}
                placeholder="Search PO, vendor, expense..."
                aria-label="Search cash out records"
                className="p-t12 p-ink w-full border py-1.5 pr-3 pl-9 focus:outline-none"
                style={{
                  borderRadius: "9999px",
                  borderColor: "var(--p-border)",
                  backgroundColor: "var(--p-surface)",
                }}
              />
            </div>

            <div
              className="p-filter-group"
              role="group"
              aria-label="Filter Cash Out cost center"
            >
              {(
                [
                  { id: "all", label: "All" },
                  { id: "project_cogs", label: "Project COGS" },
                  { id: "office_opex", label: "Office Opex" },
                ] as const
              ).map((cc) => (
                <button
                  key={cc.id}
                  type="button"
                  data-active={cashOutCostCenter === cc.id}
                  onClick={() => setCashOutCostCenter(cc.id)}
                  className="p-filter-pill cursor-pointer"
                >
                  {cc.label}
                </button>
              ))}
            </div>

            <div
              className="p-filter-group"
              role="group"
              aria-label="Filter Cash Out source"
            >
              {(
                [
                  { id: "all", label: "All Sources" },
                  { id: "manual-out", label: "Manual" },
                  { id: "fleet-service", label: "Service" },
                  { id: "fleet-tax", label: "Tax" },
                  { id: "purchasing-po", label: "Purchasing PO" },
                  { id: "unpaid-po", label: "Unpaid PO" },
                ] as const
              ).map((src) => (
                <button
                  key={src.id}
                  type="button"
                  data-active={cashOutFilter === src.id}
                  onClick={() => setCashOutFilter(src.id)}
                  className="p-filter-pill cursor-pointer"
                >
                  {src.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ═══════════════════════════════════════════════════════════
          FOCUSED PANEL: STRICTLY CASH IN OR CASH OUT
          ═══════════════════════════════════════════════════════════ */}
      {activePanel === "order-queue" ? (
        <div className="space-y-3">
          {financeQueueMissions.length === 0 ? (
            <div className="p-card p-8 text-center">
              <Receipt size={26} className="p-muted mx-auto" aria-hidden="true" />
              <p className="p-t14 p-ink mt-3 font-semibold">
                No completed orders ready from Procurement yet
              </p>
              <p className="p-t12 p-muted mt-1">
                Once Procurement &amp; Warehouse completes Step 9 (Deliver &amp; Mark Completed), orders appear here automatically for Steps 10–13.
              </p>
            </div>
          ) : (
            financeQueueMissions.map((mission) => {
              const simMeta = orderMetaMap[mission.id];
              const resolvedClient = resolveClientMeta(
                mission.clientName,
                prospects,
                clientOverrides
              );
              const flow = deriveB2bOrderFlowState({
                mission,
                meta: simMeta,
                purchaseOrders,
                invoices: data.invoices,
              });
              const poTotalSell = mission.lines.reduce(
                (s, l) => s + l.qtyRequested * l.unitSellPrice,
                0
              );

              return (
                <article
                  key={mission.id}
                  className="p-card space-y-3 p-4 sm:p-5"
                  aria-label={`Finance Queue ${mission.missionNo}`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <span className="p-t14 p-ink font-semibold tabular-nums">
                          {mission.missionNo}
                        </span>
                        <span
                          className={`p-status-text ${
                            flow.isFinished ? "p-tone-ok" : "p-tone-info"
                          }`}
                        >
                          <span className="p-status-dot" aria-hidden="true" />
                          <span>
                            {flow.isFinished
                              ? "Completed"
                              : flow.currentStepLabel}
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
                        <span
                          className="font-medium"
                          style={{
                            color: flow.step13Required
                              ? "var(--p-warning-text)"
                              : "var(--p-success-text)",
                          }}
                        >
                          {flow.step13Required
                            ? "Supplier PO Attached"
                            : "In Stock"}
                        </span>
                        <span>·</span>
                        <span>Client PO: {mission.clientPoNo}</span>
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
                        <span>·</span>
                        <span>
                          Client PO Value (excl. VAT):{" "}
                          <span className="p-ink font-semibold">
                            {formatIdr(poTotalSell)}
                          </span>
                        </span>
                        {flow.step13Required && (
                          <>
                            <span>·</span>
                            <span>
                              Supplier Bill:{" "}
                              <span className="p-ink font-semibold">
                                {formatIdr(flow.supplierPoTotal)}
                              </span>
                            </span>
                          </>
                        )}
                      </p>
                    </div>

                    {/* Step 10–13 Action Controls */}
                    <div className="flex flex-wrap items-center gap-2">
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
                      {flow.linkedSupplierPos[0] && (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewDoc(
                              buildPoSupplierPreviewDoc(
                                flow.linkedSupplierPos[0]!
                              )
                            )
                          }
                          className="p-btn-sm inline-flex cursor-pointer items-center gap-1.5"
                        >
                          <Eye size={13} aria-hidden="true" />
                          <span>Preview PO</span>
                        </button>
                      )}
                      {/* Step 10: Confirm Completion */}
                      {!flow.isFinanceConfirmed && onConfirmOrderBeres && (
                        <button
                          type="button"
                          onClick={() => onConfirmOrderBeres(mission.id)}
                          className="p-btn-save cursor-pointer"
                        >
                          <Check size={14} weight="bold" aria-hidden="true" />
                          <span>Step 10: Confirm Completion</span>
                        </button>
                      )}

                      {/* Step 11: Issue Invoice */}
                      {flow.isFinanceConfirmed &&
                        !flow.clientInvoiceIssued &&
                        onIssueInvoiceFromMission && (
                          <button
                            type="button"
                            onClick={() => onIssueInvoiceFromMission(mission)}
                            className="p-btn-save cursor-pointer"
                          >
                            <Receipt size={14} weight="bold" aria-hidden="true" />
                            <span>Step 11: Issue Invoice</span>
                          </button>
                        )}

                      {/* Step 12: Record Client Payment */}
                      {flow.linkedInvoice && !flow.clientInvoicePaid && (() => {
                        const invDue = getDueStatus(
                          resolveInvoiceDueDate(flow.linkedInvoice!),
                          false
                        );
                        return (
                          <div className="inline-flex flex-wrap items-center gap-2">
                            {invDue === "overdue" && (
                              <span className="p-status-text p-tone-danger">
                                <span className="p-status-dot" aria-hidden="true" />
                                <span>Overdue</span>
                              </span>
                            )}
                            {invDue === "due_soon" && (
                              <span className="p-status-text p-tone-warn">
                                <span className="p-status-dot" aria-hidden="true" />
                                <span>Due Soon</span>
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => onSelectInvoice(flow.linkedInvoice!)}
                              className="p-btn-save cursor-pointer"
                            >
                              <span>Step 12: Record Client Payment</span>
                              <ArrowUpRight size={13} aria-hidden="true" />
                            </button>
                          </div>
                        );
                      })()}

                      {flow.linkedInvoice && flow.clientInvoicePaid && (
                        <button
                          type="button"
                          onClick={() => onSelectInvoice(flow.linkedInvoice!)}
                          className="p-btn-sm inline-flex cursor-pointer items-center gap-1"
                        >
                          <CheckCircle size={13} weight="fill" aria-hidden="true" />
                          <span>Invoice Paid ({flow.linkedInvoice.invNo})</span>
                        </button>
                      )}
                      {flow.linkedInvoice &&
                        flow.linkedInvoice.totalDiterima > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewDoc(
                                buildReceiptPreviewDoc({
                                  invoiceNo: flow.linkedInvoice!.invNo,
                                  paymentDate:
                                    flow.linkedInvoice!.invDate ||
                                    new Date().toISOString().slice(0, 10),
                                  clientName: flow.linkedInvoice!.clientName,
                                  clientAddress: resolvedClient.address,
                                  projectName:
                                    flow.linkedInvoice!.projectName ||
                                    mission.projectName,
                                  clientPoNo: mission.clientPoNo,
                                  amountReceived:
                                    flow.linkedInvoice!.totalDiterima,
                                  totalBilled:
                                    flow.linkedInvoice!.totalPiutang > 0
                                      ? flow.linkedInvoice!.totalPiutang
                                      : flow.linkedInvoice!.nettSales,
                                })
                              )
                            }
                            className="p-btn-sm inline-flex cursor-pointer items-center gap-1.5"
                          >
                            <Receipt size={13} aria-hidden="true" />
                            <span>Preview Receipt</span>
                          </button>
                        )}
                    </div>
                  </div>

                  {/* Step 13 Conditional Supplier Payment Row */}
                  <div
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5"
                    style={{
                      borderColor: "var(--p-border)",
                      backgroundColor: "var(--p-accent-wash)",
                    }}
                  >
                    <div className="p-t11 flex flex-wrap items-center gap-2">
                      <span className="p-ink font-semibold">
                        Step 13 — Supplier Bill:
                      </span>
                      {!flow.step13Required ? (
                        <span className="p-status-text p-tone-muted">
                          <span className="p-status-dot" aria-hidden="true" />
                          <span>Not Required (In Stock)</span>
                        </span>
                      ) : flow.allSupplierPosPaid ? (
                        <span className="p-status-text p-tone-ok">
                          <span className="p-status-dot" aria-hidden="true" />
                          <span>
                            Paid ({flow.linkedSupplierPos.length} Supplier PO)
                          </span>
                        </span>
                      ) : (
                        <span className="p-status-text p-tone-warn">
                          <span className="p-status-dot" aria-hidden="true" />
                          <span>Active — Unpaid</span>
                        </span>
                      )}
                    </div>

                    {flow.step13Required && (
                      <div className="flex flex-wrap items-center gap-2">
                        {flow.linkedSupplierPos.map((po) => {
                          const apDue = getDueStatus(
                            po.dueDate,
                            po.paymentStatus === "paid"
                          );
                          return (
                            <div
                              key={po.id}
                              className="inline-flex items-center gap-2"
                            >
                              {apDue === "overdue" && (
                                <span className="p-status-text p-tone-danger text-[11px]">
                                  <span
                                    className="p-status-dot"
                                    aria-hidden="true"
                                  />
                                  <span>Overdue</span>
                                </span>
                              )}
                              {apDue === "due_soon" && (
                                <span className="p-status-text p-tone-warn text-[11px]">
                                  <span
                                    className="p-status-dot"
                                    aria-hidden="true"
                                  />
                                  <span>Due Soon</span>
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => onTogglePurchasePaid(po.id)}
                                className={
                                  po.paymentStatus === "paid"
                                    ? "p-btn-sm cursor-pointer"
                                    : "p-btn-save cursor-pointer"
                                }
                              >
                                {po.paymentStatus === "paid"
                                  ? `${po.poNo} (Paid)`
                                  : `Pay ${po.poNo} (${formatIdr(po.grandTotal)})`}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </article>
              );
            })
          )}
        </div>
      ) : activePanel === "cash-in" ? (
        <div className="space-y-4">
          <div className="p-card flex flex-col justify-between overflow-hidden">
            <div className="h-[452px] overflow-auto">
              <table
                className="w-full table-fixed border-collapse text-left max-sm:min-w-[640px]"
                style={
                  cashInTableWidth
                    ? {
                        width: `${cashInTableWidth}px`,
                        minWidth: `${cashInTableWidth}px`,
                      }
                    : undefined
                }
              >
                <TableColGroup widths={cashInCols} />
                <thead>
                  <tr
                    className="p-table-head sticky top-0 z-10 border-b"
                    style={{ borderColor: "var(--p-border)" }}
                  >
                    <ResizableTh
                      index={0}
                      onStartResize={startCashInResize}
                      onReset={resetCashInCol}
                      className="px-3.5 py-2.5 font-medium"
                    >
                      Date
                    </ResizableTh>
                    <ResizableTh
                      index={1}
                      onStartResize={startCashInResize}
                      onReset={resetCashInCol}
                      className="px-3.5 py-2.5 font-medium"
                    >
                      Payment Ref
                    </ResizableTh>
                    <ResizableTh
                      index={2}
                      onStartResize={startCashInResize}
                      onReset={resetCashInCol}
                      className="px-3.5 py-2.5 font-medium"
                    >
                      Received From / Description
                    </ResizableTh>
                    <ResizableTh
                      index={3}
                      onStartResize={startCashInResize}
                      onReset={resetCashInCol}
                      className="px-3.5 py-2.5 text-center font-medium"
                    >
                      Source
                    </ResizableTh>
                    <ResizableTh
                      index={4}
                      onStartResize={startCashInResize}
                      onReset={resetCashInCol}
                      className="px-3.5 py-2.5 text-center font-medium"
                    >
                      Settlement
                    </ResizableTh>
                    <ResizableTh
                      index={5}
                      onStartResize={startCashInResize}
                      onReset={resetCashInCol}
                      className="px-3.5 py-2.5 text-right font-medium"
                    >
                      Cash In
                    </ResizableTh>
                    <ResizableTh
                      index={6}
                      resizable={false}
                      onStartResize={startCashInResize}
                      onReset={resetCashInCol}
                      className="px-3.5 py-2.5 text-right font-medium"
                    >
                      Action
                    </ResizableTh>
                  </tr>
                </thead>
                <tbody className="p-table-body">
                  {filteredCashInReceipts.map((entry) => {
                    const isManual = entry.source === "manual";
                    return (
                      <tr
                        key={entry.id}
                        title={
                          entry.sourceInvoice
                            ? "Click to inspect source invoice breakdown"
                            : "Manual Cash In entry"
                        }
                        onClick={() => {
                          if (entry.sourceInvoice) {
                            onSelectInvoice(entry.sourceInvoice);
                          }
                        }}
                        onKeyDown={(e) => {
                          if (
                            entry.sourceInvoice &&
                            (e.key === "Enter" || e.key === " ")
                          ) {
                            e.preventDefault();
                            onSelectInvoice(entry.sourceInvoice);
                          }
                        }}
                        tabIndex={entry.sourceInvoice ? 0 : undefined}
                        className={
                          entry.sourceInvoice
                            ? "cursor-pointer transition-colors hover:bg-[var(--p-surface-hover)]"
                            : undefined
                        }
                      >
                        <td className="p-t12 p-muted truncate px-3.5 py-2.5 tabular-nums">
                          {entry.date}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <div className="flex items-center gap-2">
                            <span className="p-t12 p-ink truncate font-medium tabular-nums">
                              {entry.reference}
                            </span>
                            <span className="p-chip shrink-0">
                              {entry.division}
                            </span>
                          </div>
                        </td>
                        <td className="px-3.5 py-2.5">
                          <p className="p-t12 p-ink truncate font-medium">
                            {entry.receivedFrom}
                          </p>
                          <p className="p-t10 p-muted truncate">
                            {entry.projectContext}
                          </p>
                        </td>
                        <td className="p-t11 p-muted px-3.5 py-2.5 text-center font-medium">
                          {isManual ? "Manual" : "Project / PO"}
                        </td>
                        <td className="px-3.5 py-2.5 text-center">
                          {entry.settlementKind === "settled" ? (
                            <span className="p-status-text p-tone-ok">
                              <span className="p-status-dot" aria-hidden="true" />
                              <span>Settled</span>
                            </span>
                          ) : entry.settlementKind === "partial" ? (
                            <span className="p-status-text p-tone-info tabular-nums">
                              <span className="p-status-dot" aria-hidden="true" />
                              <span>Partial · {entry.collectionPercent}%</span>
                            </span>
                          ) : (
                            <span className="p-status-text p-tone-warn">
                              <span className="p-status-dot" aria-hidden="true" />
                              <span>Unpaid</span>
                            </span>
                          )}
                        </td>
                        <td
                          className="p-t12 truncate px-3.5 py-2.5 text-right font-semibold tabular-nums"
                          style={{
                            color:
                              entry.cashInAmount > 0
                                ? "var(--p-status-ok-text)"
                                : "var(--p-muted)",
                          }}
                        >
                          {entry.cashInAmount > 0
                            ? `+${formatIdr(entry.cashInAmount)}`
                            : formatIdr(0)}
                        </td>
                        <td
                          className="px-3 py-2.5 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {isManual && entry.manualEntryId ? (
                            <div className="inline-flex items-center gap-1">
                              {onUpdateManualCashflow && (
                                <button
                                  type="button"
                                  aria-label="Edit manual cash in entry"
                                  onClick={() =>
                                    openEditManualModal(entry.manualEntryId!)
                                  }
                                  className="p-btn-sm inline-flex cursor-pointer items-center px-1.5"
                                >
                                  <PencilSimple size={12} aria-hidden="true" />
                                </button>
                              )}
                              {onDeleteManualCashflow && (
                                <button
                                  type="button"
                                  aria-label="Delete manual cash in entry"
                                  onClick={() =>
                                    onDeleteManualCashflow(entry.manualEntryId!)
                                  }
                                  className="p-btn-sm inline-flex cursor-pointer items-center px-1.5"
                                >
                                  <Trash size={12} aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          ) : (
                            <span className="p-t11 p-muted">View</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {filteredCashInReceipts.length === 0 && (
                    <tr>
                      <td
                        colSpan={7}
                        className="p-t13 p-muted px-4 py-36 text-center"
                      >
                        No Cash In receipts match the selected filters.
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
                Showing {filteredCashInReceipts.length} receipts · Scroll to inspect all
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="p-card flex flex-col justify-between overflow-hidden">
            <div className="h-[452px] overflow-auto">
              <table
                className="w-full table-fixed border-collapse text-left max-sm:min-w-[740px]"
                style={
                  cashOutTableWidth
                    ? {
                        width: `${cashOutTableWidth}px`,
                        minWidth: `${cashOutTableWidth}px`,
                      }
                    : undefined
                }
              >
                <TableColGroup widths={cashOutCols} />
                <thead>
                  <tr
                    className="p-table-head sticky top-0 z-10 border-b"
                    style={{ borderColor: "var(--p-border)" }}
                  >
                    <ResizableTh
                      index={0}
                      onStartResize={startCashOutResize}
                      onReset={resetCashOutCol}
                      className="px-3 py-2.5 font-medium"
                    >
                      Date
                    </ResizableTh>
                    <ResizableTh
                      index={1}
                      onStartResize={startCashOutResize}
                      onReset={resetCashOutCol}
                      className="px-3 py-2.5 font-medium"
                    >
                      Ref / PO / Plate
                    </ResizableTh>
                    <ResizableTh
                      index={2}
                      onStartResize={startCashOutResize}
                      onReset={resetCashOutCol}
                      className="px-3 py-2.5 font-medium"
                    >
                      Description / Vendor
                    </ResizableTh>
                    <ResizableTh
                      index={3}
                      onStartResize={startCashOutResize}
                      onReset={resetCashOutCol}
                      className="px-3 py-2.5 font-medium"
                    >
                      Category
                    </ResizableTh>
                    <ResizableTh
                      index={4}
                      onStartResize={startCashOutResize}
                      onReset={resetCashOutCol}
                      className="px-3 py-2.5 font-medium"
                    >
                      PIC / Unit
                    </ResizableTh>
                    <ResizableTh
                      index={5}
                      onStartResize={startCashOutResize}
                      onReset={resetCashOutCol}
                      className="px-3 py-2.5 text-right font-medium"
                    >
                      Amount
                    </ResizableTh>
                    <ResizableTh
                      index={6}
                      onStartResize={startCashOutResize}
                      onReset={resetCashOutCol}
                      className="px-3 py-2.5 text-center font-medium"
                    >
                      Status
                    </ResizableTh>
                    <ResizableTh
                      index={7}
                      resizable={false}
                      onStartResize={startCashOutResize}
                      onReset={resetCashOutCol}
                      className="px-3 py-2.5 text-right font-medium"
                    >
                      Action
                    </ResizableTh>
                  </tr>
                </thead>
                <tbody className="p-table-body">
                  {filteredCashOutEntries.map((entry) => (
                    <tr
                      key={entry.id}
                      className={
                        entry.status === "unpaid" ? "p-row-terbit" : undefined
                      }
                    >
                      <td className="p-t12 p-muted truncate px-3 py-2.5 tabular-nums">
                        {entry.date}
                      </td>
                      <td className="p-t12 p-ink truncate px-3 py-2.5 font-medium tabular-nums">
                        {entry.reference}
                      </td>
                      <td className="px-3 py-2.5">
                        <p className="p-t12 p-ink truncate font-medium">
                          {entry.title}
                        </p>
                        <p className="p-t10 p-muted truncate">
                          {entry.subtitle}
                        </p>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex flex-col items-start gap-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`p-status-text text-[11px] ${
                                entry.costCenter === "project_cogs"
                                  ? "p-tone-info"
                                  : "p-tone-warn"
                              }`}
                            >
                              <span className="p-status-dot" aria-hidden="true" />
                              <span>{COST_CENTER_LABELS[entry.costCenter]}</span>
                            </span>
                            {entry.source === "manual" && (
                              <span className="p-t10 p-muted">· Manual</span>
                            )}
                          </div>
                          <span className="p-t10 p-muted truncate">
                            {entry.category}
                          </span>
                        </div>
                      </td>
                      <td className="p-t12 p-charcoal truncate px-3 py-2.5">
                        {entry.pic}
                      </td>
                      <td className="p-t12 p-ink truncate px-3 py-2.5 text-right font-semibold tabular-nums">
                        {formatIdr(entry.amount)}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <span
                          className={
                            entry.status === "paid"
                              ? "p-badge-ok"
                              : "p-badge-warn"
                          }
                        >
                          {entry.status === "paid" ? "Paid" : "Unpaid"}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {entry.poId ? (
                          <button
                            type="button"
                            onClick={() => onTogglePurchasePaid(entry.poId!)}
                            className="p-btn-sm cursor-pointer"
                          >
                            {entry.status === "paid"
                              ? "Set Unpaid"
                              : "Mark Paid"}
                          </button>
                        ) : entry.source === "manual" && entry.manualEntryId ? (
                          <div className="inline-flex items-center gap-1">
                            {onUpdateManualCashflow && (
                              <button
                                type="button"
                                aria-label="Edit manual cash out entry"
                                onClick={() =>
                                  openEditManualModal(entry.manualEntryId!)
                                }
                                className="p-btn-sm inline-flex cursor-pointer items-center px-1.5"
                              >
                                <PencilSimple size={12} aria-hidden="true" />
                              </button>
                            )}
                            {onDeleteManualCashflow && (
                              <button
                                type="button"
                                aria-label="Delete manual cash out entry"
                                onClick={() =>
                                  onDeleteManualCashflow(entry.manualEntryId!)
                                }
                                className="p-btn-sm inline-flex cursor-pointer items-center px-1.5"
                              >
                                <Trash size={12} aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="p-t11 p-muted">Recorded</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {filteredCashOutEntries.length === 0 && (
                    <tr>
                      <td
                        colSpan={8}
                        className="p-t13 p-muted px-4 py-36 text-center"
                      >
                        No Cash Out records match the selected filters.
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
                Showing {filteredCashOutEntries.length} entries · Scroll to inspect all
              </span>
            </div>
          </div>
        </div>
      )}
        </div>
      )}

      {/* Manual Cash In / Cash Out Modal */}
      {manualModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={
            editingManualId
              ? "Edit Manual Cashflow Entry"
              : mcfType === "in"
                ? "Add Manual Cash In"
                : "Add Manual Cash Out"
          }
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: "var(--p-backdrop)" }}
          onClick={() => setManualModalOpen(false)}
        >
          <form
            onSubmit={handleSaveManualCashflow}
            className="p-card w-full max-w-md space-y-3.5 p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="p-t15 p-ink font-semibold">
                  {editingManualId
                    ? `Edit Manual Cash ${mcfType === "in" ? "In" : "Out"}`
                    : mcfType === "in"
                      ? "Add Cash In (Manual)"
                      : "Add Cash Out (Manual)"}
                </h2>
                <p className="p-t11 p-muted">
                  Included in totals &amp; ledger with a &ldquo;Manual&rdquo; source badge.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setManualModalOpen(false)}
                aria-label="Close manual cashflow modal"
                className="p-btn-circle inline-flex shrink-0 cursor-pointer items-center justify-center p-0"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>

            {mcfError && (
              <div
                role="alert"
                className="p-t12 flex items-center gap-2 px-3 py-2"
                style={{
                  borderRadius: "10px",
                  backgroundColor: "var(--p-heat-1)",
                  border: "1px solid var(--p-bar-hover-stripe)",
                  color: "var(--p-accent-hover)",
                }}
              >
                <WarningCircle size={15} weight="fill" aria-hidden="true" />
                <span>{mcfError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="mcf-date"
                  className="p-t11 p-ink mb-1 block font-semibold"
                >
                  Date <span style={{ color: "var(--p-accent)" }}>*</span>
                </label>
                <input
                  id="mcf-date"
                  type="date"
                  value={mcfDate}
                  onChange={(e) => setMcfDate(e.target.value)}
                  className="p-field-pill tabular-nums"
                />
              </div>

              <div>
                <label
                  htmlFor="mcf-category"
                  className="p-t11 p-ink mb-1 block font-semibold"
                >
                  Category <span style={{ color: "var(--p-accent)" }}>*</span>
                </label>
                <select
                  id="mcf-category"
                  value={mcfCategory}
                  onChange={(e) => {
                    const nextCat = e.target.value;
                    setMcfCategory(nextCat);
                    if (mcfType === "out") {
                      setMcfCostCenter(
                        getDefaultCostCenterForCategory(nextCat)
                      );
                    }
                  }}
                  className="p-field-pill"
                >
                  {(mcfType === "in"
                    ? MANUAL_CASH_IN_CATEGORIES
                    : MANUAL_CASH_OUT_CATEGORIES
                  ).map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {mcfType === "out" && (
              <div>
                <label
                  htmlFor="mcf-cost-center"
                  className="p-t11 p-ink mb-1 block font-semibold"
                >
                  Cost Center
                </label>
                <select
                  id="mcf-cost-center"
                  value={mcfCostCenter}
                  onChange={(e) =>
                    setMcfCostCenter(e.target.value as CostCenterType)
                  }
                  className="p-field-pill"
                >
                  {COST_CENTER_TYPES.map((cc) => (
                    <option key={cc} value={cc}>
                      {cc === "project_cogs"
                        ? "Direct Project COGS"
                        : "Office Overhead (Opex)"}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label
                htmlFor="mcf-description"
                className="p-t11 p-ink mb-1 block font-semibold"
              >
                Description <span style={{ color: "var(--p-accent)" }}>*</span>
              </label>
              <input
                id="mcf-description"
                type="text"
                value={mcfDescription}
                onChange={(e) => setMcfDescription(e.target.value)}
                placeholder={
                  mcfType === "in"
                    ? "e.g. Vendor rebate refund, fund deposit..."
                    : "e.g. Office supplies, survey transport..."
                }
                className="p-field-pill"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="mcf-amount"
                  className="p-t11 p-ink mb-1 block font-semibold"
                >
                  Amount (Rp) <span style={{ color: "var(--p-accent)" }}>*</span>
                </label>
                <CurrencyInput
                  id="mcf-amount"
                  showPrefix
                  value={mcfAmount}
                  onValueChange={(nextVal) => {
                    setMcfAmount(nextVal);
                    setMcfError(null);
                  }}
                  placeholder="0"
                  className="p-field-pill text-right tabular-nums"
                />
              </div>

              <div>
                <label
                  htmlFor="mcf-ref"
                  className="p-t11 p-ink mb-1 block font-semibold"
                >
                  Ref No. (Optional)
                </label>
                <input
                  id="mcf-ref"
                  type="text"
                  value={mcfReferenceNo}
                  onChange={(e) => setMcfReferenceNo(e.target.value)}
                  placeholder="e.g. RCP-001"
                  className="p-field-pill tabular-nums"
                />
              </div>
            </div>

            <div
              className="flex items-center justify-end gap-2 border-t pt-3.5"
              style={{ borderColor: "var(--p-border)" }}
            >
              <button
                type="button"
                onClick={() => setManualModalOpen(false)}
                className="p-btn-discard cursor-pointer"
              >
                Cancel
              </button>
              <button type="submit" className="p-btn-save cursor-pointer">
                <Check size={14} weight="bold" aria-hidden="true" />
                <span>{editingManualId ? "Save Changes" : "Save Entry"}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      <DocumentPreviewModal
        doc={previewDoc}
        onClose={() => setPreviewDoc(null)}
      />
    </div>
  );
}
