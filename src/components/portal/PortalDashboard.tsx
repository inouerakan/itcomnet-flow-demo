"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import {
  ArrowLeft,
  ArrowSquareOut,
  ArrowUpRight,
  Bank,
  BookOpen,
  ChartBar,
  CheckCircle,
  DownloadSimple,
  List,
  Package,
  Receipt,
  ShoppingCartSimple,
  SidebarSimple,
  SignOut,
  SlidersHorizontal,
  SquaresFour,
  User,
  X,
} from "@phosphor-icons/react";
import { z } from "zod";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { recordCustomerHistory } from "@/lib/portal/customer-history";
import {
  buildInvoiceRecordFromDraft,
  buildInvoicesCsv,
  computeDashboardMetrics,
  DEFAULT_PERIOD_SCOPE,
  formatCompactIdr,
  formatIdr,
  formatPercent,
  getInvoiceStatusMeta,
  getPortalData,
  invoiceDraftSchema,
  invoicePaymentLogSchema,
  invoiceRecordSchema,
  matchesPeriodScope,
  type CategoryFilter,
  type DivisionCode,
  type InvoiceDraft,
  type InvoicePaymentEntry,
  type InvoicePaymentLog,
  type InvoiceRecord,
  type PeriodScope,
  type StoredCustomInvoice,
} from "@/lib/portal/data";
import {
  addEmployeeToStore,
  addOvertimeRequestToStore,
  buildEmployeesCsv,
  buildOvertimeCsv,
  buildPresencesCsv,
  filterOvertimeByPeriod,
  getEmployeesServerSnapshot,
  getEmployeesSnapshot,
  getOvertimeRequestsServerSnapshot,
  getOvertimeRequestsSnapshot,
  getPresencesServerSnapshot,
  getPresencesSnapshot,
  mergeEmployeesWithSales,
  subscribeEmployees,
  subscribeOvertimeRequests,
  subscribePresences,
  updateOvertimeRequestStatusInStore,
  type EmployeeRecord,
} from "@/lib/portal/hr-data";
import {
  applyMasterAdminConfig,
  getMasterAdminConfigServerSnapshot,
  getMasterAdminConfigSnapshot,
  resetMasterAdminConfig,
  saveMasterAdminConfig,
  subscribeMasterAdminConfig,
} from "@/lib/portal/master-admin";
import {
  advanceMissionStatusInStore,
  approveAndTakeMissionOrderInStore,
  cancelMissionOrderInStore,
  confirmPurchaseArrivalInStore,
  fulfillDraftRequestWithMissionSyncInStore,
  getMissionOrdersServerSnapshot,
  getMissionOrdersSnapshot,
  markMissionInvoicedInStore,
  persistMissionOrders,
  releaseReservedLotAndSyncMissionInStore,
  saveMissionOrderToStore,
  subscribeMissionOrders,
  updateMissionOrderInStore,
  type MissionDivision,
  type MissionOrderRecord,
} from "@/lib/portal/mission-orders";
import {
  addProspectToStore,
  deriveB2bOrderFlowState,
  generateBaspNo,
  generateBastNo,
  generateSjNo,
  generateSphNo,
  getB2bRoleServerSnapshot,
  getB2bRoleSnapshot,
  approveOrderMargin,
  getClientOverridesServerSnapshot,
  getClientOverridesSnapshot,
  getOrderMetaServerSnapshot,
  getOrderMetaSnapshot,
  getProspectsServerSnapshot,
  getProspectsSnapshot,
  hasB2bDemoData,
  inferHandoverDocType,
  persistB2bRole,
  promoteProspectToClient,
  rejectOrderMargin,
  resetB2bSimulationDemoData,
  resolveClientMeta,
  seedB2bSimulationDemoData,
  subscribeB2bRole,
  subscribeClientOverrides,
  subscribeOrderMeta,
  subscribeProspects,
  updateProspectInStore,
  upsertClientOverride,
  upsertOrderMeta,
} from "@/lib/portal/b2b-simulation";
import {
  addManualCashflowEntry,
  deleteManualCashflowEntry,
  getManualCashflowServerSnapshot,
  getManualCashflowSnapshot,
  subscribeManualCashflow,
  updateManualCashflowEntry,
} from "@/lib/portal/manual-cashflow";
import {
  computePurchaseCashOutSummary,
  getInventoryLotsServerSnapshot,
  getInventoryLotsSnapshot,
  getPurchaseOrdersServerSnapshot,
  getPurchaseOrdersSnapshot,
  recordInvoiceInventoryImpactInStore,
  recordStockAdjustmentInStore,
  savePurchaseOrderToStore,
  subscribeInventoryLots,
  subscribePurchaseOrders,
  togglePurchasePaymentStatusInStore,
  updateInventoryLotSellPriceInStore,
  type InventoryLot,
  type StockAdjustmentDraft,
} from "@/lib/portal/purchasing-inventory";
import {
  EmployeeDetailView,
  type EmployeeAssignedMission,
} from "./EmployeeDetailView";
import { ChartFullscreenWorkspace } from "./ExpandableChartCard";
import { DemoGuideView } from "./DemoGuideView";
import { FinanceView } from "./FinanceView";
import { GlobalSearchBar, type GlobalSearchResult } from "./GlobalSearchBar";
import {
  RecentOperationsCard,
  type RecentOpTarget,
} from "./RecentOperationsCard";
import {
  EmployeesGridView,
  OvertimeRequestsTableView,
  PresencesTableView,
} from "./HumanResourceView";
import { InventoryView } from "./InventoryView";
import { InvoiceDetailView } from "./InvoiceDetailView";
import { InvoiceFormView } from "./InvoiceFormView";
import { MasterAdminView } from "./MasterAdminView";
import { SalesOverviewCharts } from "./ModuleOverviewCharts";
import { OrderRequestsView } from "./OrderRequestsView";
import { PeriodFilterBar } from "./PeriodFilterBar";
import {
  AnimatePresence,
  PORTAL_EASE,
  PORTAL_STAGGER_CONTAINER,
  PORTAL_STAGGER_ITEM,
  PortalMotionProvider,
  PortalViewTransition,
  m,
} from "./PortalMotion";
import {
  AccountView,
  ClientAnalyticsCharts,
  ClientsView,
  getEnglishInvoiceStatusLabel,
  InvoiceStatusLegend,
  InvoicesView,
  SalesTargetsView,
} from "./PortalSubViews";
import { PurchasingView } from "./PurchasingView";
import { ResizableTh, TableColGroup, useResizableColumns } from "./ResizableTable";
import { SalesActivityChart, SalesHeatmap, TargetGauge } from "./SalesCharts";
import { SalesDetailView } from "./SalesDetailView";

type PortalTab =
  | "guide"
  | "dashboard"
  | "purchasing"
  | "inventory"
  | "sales"
  | "sales-overview"
  | "order-requests"
  | "invoices"
  | "new-invoice"
  | "clients"
  | "hr"
  | "hr-presences"
  | "hr-overtime"
  | "finance"
  | "finance-overview"
  | "account"
  | "master-admin";

const ROLE_FLOW_NAV: Array<{
  id: "sales" | "purchasing" | "finance";
  label: string;
  targetTab: PortalTab;
  icon: typeof ChartBar;
}> = [
  { id: "sales", label: "Sales", targetTab: "order-requests", icon: ChartBar },
  {
    id: "purchasing",
    label: "Procurement",
    targetTab: "purchasing",
    icon: ShoppingCartSimple,
  },
  { id: "finance", label: "Finance", targetTab: "finance", icon: Bank },
];

const MODULE_NAV: Array<{
  id: "dashboard" | "inventory";
  label: string;
  targetTab: PortalTab;
  icon: typeof Package;
}> = [
  {
    id: "dashboard",
    label: "Dashboard",
    targetTab: "dashboard",
    icon: SquaresFour,
  },
  {
    id: "inventory",
    label: "Inventory / Warehouse",
    targetTab: "inventory",
    icon: Package,
  },
];

const DEMO_HIDE_CHARTS = false;

const TAB_TITLES: Record<PortalTab, { title: string; subtitle: string }> = {
  guide: {
    title: "Flow Guide",
    subtitle: "How to walk through the B2B & Order Management simulation by role",
  },
  dashboard: {
    title: "Dashboard",
    subtitle: "IT-Com Net sales recap & analytics overview",
  },
  purchasing: {
    title: "Procurement",
    subtitle: "Steps 5–9: Stock check, Supplier PO, Receive & QC, Delivery Order, Handover",
  },
  inventory: {
    title: "Inventory / Warehouse",
    subtitle: "Stock batches, reserved allocations, and default sell prices",
  },
  sales: {
    title: "Sales",
    subtitle: "Salesperson targets, quotations, invoices, and client recap",
  },
  "sales-overview": {
    title: "Sales",
    subtitle: "Quotation KPIs and top client revenue analytics",
  },
  "order-requests": {
    title: "Sales",
    subtitle: "Steps 1–4: Prospects, Stock & COGS check, Quotation, and Client PO",
  },
  invoices: {
    title: "Invoices",
    subtitle: "Complete invoice registry across ICT, Managed Service, and FOA",
  },
  "new-invoice": {
    title: "Create Invoice",
    subtitle: "New customer invoice entry for finance & sales teams",
  },
  clients: {
    title: "Sales",
    subtitle: "Step 1: Prospects & Clients directory (Regular & Contract)",
  },
  hr: {
    title: "Human Resource",
    subtitle: "Employee directory, division roster, and staff profiles",
  },
  "hr-presences": {
    title: "Human Resource",
    subtitle: "Daily attendance logs, field check-ins, and shift status",
  },
  "hr-overtime": {
    title: "Human Resource",
    subtitle: "Overtime submissions, mission references, and approvals",
  },
  finance: {
    title: "Finance",
    subtitle: "Steps 10–13 & COMPLETED: Confirm completion, Invoices, Client & Supplier payments, Manual cashflow",
  },
  "finance-overview": {
    title: "Finance",
    subtitle: "Cash flow performance, allocation breakdown, and summary KPIs",
  },
  account: {
    title: "Account",
    subtitle: "Staff portal session details and backend auth readiness",
  },
  "master-admin": {
    title: "Master Admin",
    subtitle: "Company targets, individual sales quotas, and billing defaults",
  },
};

function getLocalTodayIso(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const SIDEBAR_STORAGE_KEY = "itcom-portal-sidebar-collapsed";
const SIDEBAR_STORAGE_EVENT = "itcom-portal-sidebar-change";
let sidebarCollapsedMemoryFallback = false;

function subscribeSidebarStorage(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(SIDEBAR_STORAGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(SIDEBAR_STORAGE_EVENT, callback);
  };
}

function getSidebarStorageSnapshot(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "1";
  } catch {
    return sidebarCollapsedMemoryFallback;
  }
}

function getSidebarServerSnapshot(): boolean {
  return false;
}

const CUSTOM_INVOICES_STORAGE_KEY = "itcom-portal-custom-invoices";
const CUSTOM_INVOICES_EVENT = "itcom-portal-custom-invoices-change";
const EMPTY_CUSTOM_INVOICES: InvoiceRecord[] = [];
let customInvoicesMemoryFallback: InvoiceRecord[] = EMPTY_CUSTOM_INVOICES;
let cachedRawCustomInvoices: string | null = null;
let cachedParsedCustomInvoices: InvoiceRecord[] = EMPTY_CUSTOM_INVOICES;

function subscribeCustomInvoices(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(CUSTOM_INVOICES_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(CUSTOM_INVOICES_EVENT, callback);
  };
}

function getCustomInvoicesSnapshot(): InvoiceRecord[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_INVOICES_STORAGE_KEY);
    if (!raw) return EMPTY_CUSTOM_INVOICES;
    if (raw === cachedRawCustomInvoices) return cachedParsedCustomInvoices;
    const parsed = z.array(invoiceRecordSchema).safeParse(JSON.parse(raw));
    cachedRawCustomInvoices = raw;
    cachedParsedCustomInvoices = parsed.success
      ? parsed.data
      : EMPTY_CUSTOM_INVOICES;
    return cachedParsedCustomInvoices;
  } catch {
    return customInvoicesMemoryFallback;
  }
}

function getCustomInvoicesServerSnapshot(): InvoiceRecord[] {
  return EMPTY_CUSTOM_INVOICES;
}

const CUSTOM_INVOICE_DETAILS_STORAGE_KEY = "itcom-portal-custom-invoice-details";
const CUSTOM_INVOICE_DETAILS_EVENT = "itcom-portal-custom-invoice-details-change";
const storedCustomInvoiceSchema = z.object({
  record: invoiceRecordSchema,
  draft: invoiceDraftSchema.optional(),
});
const EMPTY_CUSTOM_INVOICE_DETAILS: StoredCustomInvoice[] = [];
let customDetailsMemoryFallback: StoredCustomInvoice[] = EMPTY_CUSTOM_INVOICE_DETAILS;
let cachedRawCustomDetails: string | null = null;
let cachedParsedCustomDetails: StoredCustomInvoice[] = EMPTY_CUSTOM_INVOICE_DETAILS;

function subscribeCustomInvoiceDetails(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(CUSTOM_INVOICE_DETAILS_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(CUSTOM_INVOICE_DETAILS_EVENT, callback);
  };
}

function getCustomInvoiceDetailsSnapshot(): StoredCustomInvoice[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_INVOICE_DETAILS_STORAGE_KEY);
    if (!raw) return EMPTY_CUSTOM_INVOICE_DETAILS;
    if (raw === cachedRawCustomDetails) return cachedParsedCustomDetails;
    const parsed = z.array(storedCustomInvoiceSchema).safeParse(JSON.parse(raw));
    cachedRawCustomDetails = raw;
    cachedParsedCustomDetails = parsed.success
      ? parsed.data
      : EMPTY_CUSTOM_INVOICE_DETAILS;
    return cachedParsedCustomDetails;
  } catch {
    return customDetailsMemoryFallback;
  }
}

function getCustomInvoiceDetailsServerSnapshot(): StoredCustomInvoice[] {
  return EMPTY_CUSTOM_INVOICE_DETAILS;
}

const INVOICE_PAYMENTS_STORAGE_KEY = "itcom-portal-invoice-payments";
const INVOICE_PAYMENTS_EVENT = "itcom-portal-invoice-payments-change";
const EMPTY_INVOICE_PAYMENTS: Record<string, InvoicePaymentLog> = {};
let invoicePaymentsMemoryFallback: Record<string, InvoicePaymentLog> =
  EMPTY_INVOICE_PAYMENTS;
let cachedRawInvoicePayments: string | null = null;
let cachedParsedInvoicePayments: Record<string, InvoicePaymentLog> =
  EMPTY_INVOICE_PAYMENTS;

function subscribeInvoicePayments(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(INVOICE_PAYMENTS_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(INVOICE_PAYMENTS_EVENT, callback);
  };
}

function getInvoicePaymentsSnapshot(): Record<string, InvoicePaymentLog> {
  try {
    const raw = window.localStorage.getItem(INVOICE_PAYMENTS_STORAGE_KEY);
    if (!raw) return EMPTY_INVOICE_PAYMENTS;
    if (raw === cachedRawInvoicePayments) return cachedParsedInvoicePayments;
    const parsed = z
      .record(z.string(), invoicePaymentLogSchema)
      .safeParse(JSON.parse(raw));
    cachedRawInvoicePayments = raw;
    cachedParsedInvoicePayments = parsed.success
      ? parsed.data
      : EMPTY_INVOICE_PAYMENTS;
    return cachedParsedInvoicePayments;
  } catch {
    return invoicePaymentsMemoryFallback;
  }
}

function getInvoicePaymentsServerSnapshot(): Record<string, InvoicePaymentLog> {
  return EMPTY_INVOICE_PAYMENTS;
}

function persistInvoicePayments(nextMap: Record<string, InvoicePaymentLog>) {
  invoicePaymentsMemoryFallback = nextMap;
  try {
    const serialized = JSON.stringify(nextMap);
    cachedRawInvoicePayments = serialized;
    cachedParsedInvoicePayments = nextMap;
    window.localStorage.setItem(INVOICE_PAYMENTS_STORAGE_KEY, serialized);
  } catch {
    // Fallback relies on invoicePaymentsMemoryFallback
  }
  window.dispatchEvent(new Event(INVOICE_PAYMENTS_EVENT));
}

const RECENT_INVOICES_LIMIT = 6;

const LABEL_TRANSITION = {
  duration: 0.18,
  ease: PORTAL_EASE,
} as const;

export function PortalDashboard() {
  const baseData = useMemo(() => getPortalData(), []);
  const todayIso = useMemo(() => getLocalTodayIso(), []);
  const customInvoices = useSyncExternalStore(
    subscribeCustomInvoices,
    getCustomInvoicesSnapshot,
    getCustomInvoicesServerSnapshot
  );
  const customInvoiceDetails = useSyncExternalStore(
    subscribeCustomInvoiceDetails,
    getCustomInvoiceDetailsSnapshot,
    getCustomInvoiceDetailsServerSnapshot
  );
  const invoicePaymentLogs = useSyncExternalStore(
    subscribeInvoicePayments,
    getInvoicePaymentsSnapshot,
    getInvoicePaymentsServerSnapshot
  );
  const purchaseOrders = useSyncExternalStore(
    subscribePurchaseOrders,
    getPurchaseOrdersSnapshot,
    getPurchaseOrdersServerSnapshot
  );
  const inventoryLots = useSyncExternalStore(
    subscribeInventoryLots,
    getInventoryLotsSnapshot,
    getInventoryLotsServerSnapshot
  );
  const missionOrders = useSyncExternalStore(
    subscribeMissionOrders,
    getMissionOrdersSnapshot,
    getMissionOrdersServerSnapshot
  );
  const masterAdminConfig = useSyncExternalStore(
    subscribeMasterAdminConfig,
    getMasterAdminConfigSnapshot,
    getMasterAdminConfigServerSnapshot
  );
  const employeesRaw = useSyncExternalStore(
    subscribeEmployees,
    getEmployeesSnapshot,
    getEmployeesServerSnapshot
  );
  const presences = useSyncExternalStore(
    subscribePresences,
    getPresencesSnapshot,
    getPresencesServerSnapshot
  );
  const overtimeRequests = useSyncExternalStore(
    subscribeOvertimeRequests,
    getOvertimeRequestsSnapshot,
    getOvertimeRequestsServerSnapshot
  );
  const b2bRole = useSyncExternalStore(
    subscribeB2bRole,
    getB2bRoleSnapshot,
    getB2bRoleServerSnapshot
  );
  const prospects = useSyncExternalStore(
    subscribeProspects,
    getProspectsSnapshot,
    getProspectsServerSnapshot
  );
  const clientOverrides = useSyncExternalStore(
    subscribeClientOverrides,
    getClientOverridesSnapshot,
    getClientOverridesServerSnapshot
  );
  const manualCashflowEntries = useSyncExternalStore(
    subscribeManualCashflow,
    getManualCashflowSnapshot,
    getManualCashflowServerSnapshot
  );
  const orderMetaMap = useSyncExternalStore(
    subscribeOrderMeta,
    getOrderMetaSnapshot,
    getOrderMetaServerSnapshot
  );
  const demoLoaded = useMemo(
    () => hasB2bDemoData(missionOrders, orderMetaMap),
    [missionOrders, orderMetaMap]
  );
  const customDraftByInvNo = useMemo(() => {
    const map = new Map<string, InvoiceDraft>();
    for (const item of customInvoiceDetails) {
      if (item.draft) {
        map.set(item.record.invNo, item.draft);
      }
    }
    return map;
  }, [customInvoiceDetails]);
  const data = useMemo(() => {
    const mergedRaw =
      customInvoices.length > 0
        ? [...customInvoices, ...baseData.invoices]
        : baseData.invoices;
    const invoicesWithPayments =
      Object.keys(invoicePaymentLogs).length === 0
        ? mergedRaw
        : mergedRaw.map((inv) => {
            const log = invoicePaymentLogs[inv.invNo];
            if (!log || log.entries.length === 0) return inv;
            const addedPaid = log.entries.reduce((s, e) => s + e.amount, 0);
            return {
              ...inv,
              totalDiterima: inv.totalDiterima + addedPaid,
            };
          });

    return applyMasterAdminConfig(
      { ...baseData, invoices: invoicesWithPayments },
      masterAdminConfig
    );
  }, [baseData, customInvoices, invoicePaymentLogs, masterAdminConfig]);
  const seedSalesQuotas = useMemo(() => {
    const byName = new Map<
      string,
      { salesPerson: string; division: DivisionCode; annualTarget: number }
    >();
    for (const t of baseData.salesTargets) {
      byName.set(t.salesPerson.toLowerCase(), {
        salesPerson: t.salesPerson,
        division: t.product,
        annualTarget: Math.round(t.monthlyTarget * 12),
      });
    }
    for (const inv of data.invoices) {
      const name = inv.salesPerson.trim();
      if (!name || byName.has(name.toLowerCase())) continue;
      byName.set(name.toLowerCase(), {
        salesPerson: name,
        division: inv.product,
        annualTarget: 0,
      });
    }
    return Array.from(byName.values()).sort((a, b) =>
      a.salesPerson.localeCompare(b.salesPerson)
    );
  }, [baseData.salesTargets, data.invoices]);
  const employees = useMemo(
    () =>
      mergeEmployeesWithSales(
        employeesRaw,
        seedSalesQuotas.map((s) => ({
          name: s.salesPerson,
          division: s.division,
        }))
      ),
    [employeesRaw, seedSalesQuotas]
  );
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<PortalTab>("guide");
  const [category, setCategory] = useState<CategoryFilter>("ALL");
  const [periodScope, setPeriodScope] =
    useState<PeriodScope>(DEFAULT_PERIOD_SCOPE);
  const [selectedSalesDetail, setSelectedSalesDetail] = useState<string | null>(
    null
  );
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceRecord | null>(
    null
  );
  const [selectedEmployee, setSelectedEmployee] =
    useState<EmployeeRecord | null>(null);
  const [preselectedInventoryLot, setPreselectedInventoryLot] =
    useState<InventoryLot | null>(null);
  const [preselectedMissionOrder, setPreselectedMissionOrder] =
    useState<MissionOrderRecord | null>(null);
  const [initialClientPreset, setInitialClientPreset] = useState<{
    name: string;
    division: MissionDivision;
    address?: string;
  } | null>(null);
  const [initialInvoiceClientPreset, setInitialInvoiceClientPreset] = useState<{
    name: string;
    division: MissionDivision;
    address?: string;
  } | null>(null);
  const [invoiceSearchQuery, setInvoiceSearchQuery] = useState("");
  const [deepLink, setDeepLink] = useState<{
    seq: number;
    tab: "order-requests" | "purchasing" | "inventory" | "finance";
    query?: string;
    purchasingSubTab?: "new" | "requests" | "fulfillment" | "history" | "overview";
    financePanel?: "cash-in" | "cash-out" | "order-queue";
  } | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const sidebarCollapsed = useSyncExternalStore(
    subscribeSidebarStorage,
    getSidebarStorageSnapshot,
    getSidebarServerSnapshot
  );
  const [hoveredTooltip, setHoveredTooltip] = useState<{
    label: string;
    badge?: number | string | null;
    top: number;
    left: number;
  } | null>(null);

  const activeSelectedInvoice = useMemo(() => {
    if (!selectedInvoice) return null;
    return (
      data.invoices.find((inv) => inv.invNo === selectedInvoice.invNo) ??
      selectedInvoice
    );
  }, [data.invoices, selectedInvoice]);

  const activeSelectedEmployee = useMemo(() => {
    if (!selectedEmployee) return null;
    return (
      employees.find((emp) => emp.id === selectedEmployee.id) ??
      selectedEmployee
    );
  }, [employees, selectedEmployee]);

  const todayPresencesCount = useMemo(
    () => presences.filter((p) => p.reportedAt === todayIso).length,
    [presences, todayIso]
  );

  const scopedOvertimeRequests = useMemo(
    () => filterOvertimeByPeriod(overtimeRequests, periodScope),
    [overtimeRequests, periodScope]
  );

  const assignedMissionsForSelectedEmployee = useMemo<
    EmployeeAssignedMission[]
  >(() => {
    if (!activeSelectedEmployee) return [];
    const empNameLower = activeSelectedEmployee.name.trim().toLowerCase();
    return missionOrders
      .filter((mItem) => {
        if (mItem.status === "cancelled") return false;
        const rec = mItem as unknown as Record<string, unknown>;
        const sales = String(rec.salesPerson ?? "").toLowerCase();
        const pic = String(
          rec.assignedTo ?? rec.technician ?? ""
        ).toLowerCase();
        return (
          sales === empNameLower ||
          pic === empNameLower ||
          activeSelectedEmployee.status === "On Field"
        );
      })
      .slice(0, 5)
      .map((mItem) => {
        const rec = mItem as unknown as Record<string, unknown>;
        const rawDate = String(
          rec.dueDate ??
            rec.targetDate ??
            rec.missionDate ??
            rec.createdAt ??
            ""
        );
        return {
          id: mItem.id,
          missionNo: mItem.missionNo,
          clientName: String(
            rec.clientName ?? rec.customerName ?? "Client Project"
          ),
          projectName: String(
            rec.projectName ?? rec.title ?? rec.notes ?? "Field Deployment"
          ),
          salesPerson: String(rec.salesPerson ?? activeSelectedEmployee.name),
          status: mItem.status,
          dueDate: rawDate,
        };
      });
  }, [activeSelectedEmployee, missionOrders]);

  function handleSelectEmployeeById(employeeId: string, employeeName: string) {
    const found =
      employees.find((emp) => emp.id === employeeId) ??
      employees.find(
        (emp) => emp.name.toLowerCase() === employeeName.toLowerCase()
      );
    if (found) {
      setSelectedEmployee(found);
    }
  }

  function handleRecordInvoicePayment(
    invNo: string,
    entry: Omit<InvoicePaymentEntry, "id">,
    taxPatch?: { noFakturPajak?: string; tglFakturPajak?: string }
  ) {
    const prevLog = invoicePaymentLogs[invNo] ?? {
      entries: [],
      noFakturPajak: "",
      tglFakturPajak: "",
    };
    const newEntry: InvoicePaymentEntry = {
      id: `pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: entry.date,
      amount: entry.amount,
      note: entry.note ?? "",
    };
    const nextLog: InvoicePaymentLog = {
      entries: [newEntry, ...prevLog.entries],
      noFakturPajak:
        taxPatch?.noFakturPajak !== undefined
          ? taxPatch.noFakturPajak
          : prevLog.noFakturPajak,
      tglFakturPajak:
        taxPatch?.tglFakturPajak !== undefined
          ? taxPatch.tglFakturPajak
          : prevLog.tglFakturPajak,
    };
    persistInvoicePayments({
      ...invoicePaymentLogs,
      [invNo]: nextLog,
    });
  }

  function handleDeleteInvoicePayment(invNo: string, paymentId: string) {
    const prevLog = invoicePaymentLogs[invNo];
    if (!prevLog) return;
    persistInvoicePayments({
      ...invoicePaymentLogs,
      [invNo]: {
        ...prevLog,
        entries: prevLog.entries.filter((e) => e.id !== paymentId),
      },
    });
  }

  function toggleSidebarCollapsed() {
    setHoveredTooltip(null);
    const next = !sidebarCollapsed;
    sidebarCollapsedMemoryFallback = next;
    try {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? "1" : "0");
    } catch {
      // Fallback relies on sidebarCollapsedMemoryFallback
    }
    window.dispatchEvent(new Event(SIDEBAR_STORAGE_EVENT));
  }

  function showNavTooltip(
    el: HTMLElement,
    label: string,
    badge?: number | string | null
  ) {
    if (!sidebarCollapsed) return;
    const rect = el.getBoundingClientRect();
    setHoveredTooltip({
      label,
      badge,
      top: rect.top + rect.height / 2,
      left: rect.right + 10,
    });
  }

  const {
    colWidths: recentCols,
    customTotalWidth: recentTableWidth,
    defaultMinWidth: recentDefaultMinWidth,
    startResize: startRecentResize,
    resetColumn: resetRecentCol,
  } = useResizableColumns([160, 290, 96, 148]);

  const selectedMonth =
    periodScope.preset === "month" ? (periodScope.monthKey ?? null) : null;

  const metrics = useMemo(
    () => computeDashboardMetrics(data, category, periodScope),
    [data, category, periodScope]
  );

  const visibleRecentInvoices = useMemo(
    () => metrics.recentInvoices.slice(0, RECENT_INVOICES_LIMIT),
    [metrics.recentInvoices]
  );

  const purchasingCashOut = useMemo(() => {
    const scoped =
      periodScope.preset === "all"
        ? purchaseOrders
        : purchaseOrders.filter((po) =>
            matchesPeriodScope(po.purchaseDate, periodScope)
          );
    return computePurchaseCashOutSummary(scoped, category, null);
  }, [purchaseOrders, category, periodScope]);

  const netCompact = formatCompactIdr(metrics.totalNettSales);
  const recCompact = formatCompactIdr(metrics.totalDiterima);
  const cashOutCompact = formatCompactIdr(
    metrics.cashOutFleetTotal + purchasingCashOut.paidTotal
  );
  const cashOutOpsCompact = formatCompactIdr(metrics.cashOutFleetTotal);
  const cashOutPoCompact = formatCompactIdr(purchasingCashOut.paidTotal);
  const targetCompact = formatCompactIdr(metrics.annualTarget);

  function downloadCsvFile(csvContent: string, filename: string) {
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  function handleExportCsv() {
    if (activeTab === "hr") {
      downloadCsvFile(
        buildEmployeesCsv(employees),
        `itcom-hr-employees-${masterAdminConfig.fiscalYear}.csv`
      );
      return;
    }
    if (activeTab === "hr-presences") {
      const todayRows = presences.filter((p) => p.reportedAt === todayIso);
      downloadCsvFile(
        buildPresencesCsv(todayRows.length > 0 ? todayRows : presences),
        `itcom-hr-presences-${todayIso}.csv`
      );
      return;
    }
    if (activeTab === "hr-overtime") {
      downloadCsvFile(
        buildOvertimeCsv(scopedOvertimeRequests),
        `itcom-hr-overtime-${masterAdminConfig.fiscalYear}.csv`
      );
      return;
    }

    const csv = buildInvoicesCsv(metrics.filteredInvoices);
    downloadCsvFile(
      csv,
      `itcom-sales-recap-${masterAdminConfig.fiscalYear}-${category.toLowerCase()}.csv`
    );
  }

  const salesDraftCount = useMemo(
    () => missionOrders.filter((mItem) => mItem.status === "draft").length,
    [missionOrders]
  );
  const procurementActiveCount = useMemo(
    () =>
      purchaseOrders.filter((po) => po.isDraftRequest).length +
      missionOrders.filter(
        (mItem) =>
          mItem.status === "waiting_procurement" ||
          mItem.status === "ready_to_install" ||
          mItem.status === "on_progress"
      ).length,
    [purchaseOrders, missionOrders]
  );
  const financeActiveCount = useMemo(
    () =>
      missionOrders.filter((mItem) => {
        if (mItem.status !== "completed" && mItem.status !== "invoiced") {
          return false;
        }
        return !deriveB2bOrderFlowState({
          mission: mItem,
          meta: orderMetaMap[mItem.id],
          purchaseOrders,
          invoices: data.invoices,
        }).isFinished;
      }).length,
    [missionOrders, orderMetaMap, purchaseOrders, data.invoices]
  );

  function handleLoadOrResetDemo() {
    if (demoLoaded) {
      resetB2bSimulationDemoData();
      setSavedBanner(
        "Demo simulation data reset (2 scenarios, contract clients, opening stock & manual cashflow ready)."
      );
    } else {
      seedB2bSimulationDemoData();
      setSavedBanner(
        "Demo data loaded: In-Stock (BAST) & Shortage (BAST+BASP) scenarios, opening stock with default sell prices, 3 prospects, and manual cashflow entries."
      );
    }
    setActiveTab(
      b2bRole === "procurement"
        ? "purchasing"
        : b2bRole === "finance"
          ? "finance"
          : "order-requests"
    );
  }

  function handleSelectTab(tab: PortalTab) {
    if (tab === "order-requests" || tab === "clients") {
      persistB2bRole("sales");
    } else if (tab === "purchasing") {
      persistB2bRole("procurement");
    } else if (tab === "finance") {
      persistB2bRole("finance");
    }
    setActiveTab(tab);
    setSelectedSalesDetail(null);
    setSelectedInvoice(null);
    setSelectedEmployee(null);
    setPreselectedInventoryLot(null);
    setPreselectedMissionOrder(null);
    setInitialInvoiceClientPreset(null);
    setInvoiceSearchQuery("");
    setDeepLink(null);
    if (tab === "dashboard") {
      setCategory("ALL");
      setPeriodScope(DEFAULT_PERIOD_SCOPE);
    }
    setMobileMenuOpen(false);
  }

  function handleGlobalSearchSelect(result: GlobalSearchResult) {
    setSelectedSalesDetail(null);
    setSelectedEmployee(null);
    setMobileMenuOpen(false);

    if (result.kind === "invoice") {
      setSelectedInvoice(result.invoice);
      setActiveTab("invoices");
      return;
    }

    setSelectedInvoice(null);
    if (result.kind === "order") {
      persistB2bRole("sales");
      setDeepLink((prev) => ({
        seq: (prev?.seq ?? 0) + 1,
        tab: "order-requests",
        query: result.query,
      }));
      setActiveTab("order-requests");
      return;
    }

    if (result.kind === "po") {
      persistB2bRole("procurement");
      setDeepLink((prev) => ({
        seq: (prev?.seq ?? 0) + 1,
        tab: "purchasing",
        query: result.order.isDraftRequest ? "" : result.query,
        purchasingSubTab: result.order.isDraftRequest ? "requests" : "history",
      }));
      setActiveTab("purchasing");
      return;
    }

    setDeepLink((prev) => ({
      seq: (prev?.seq ?? 0) + 1,
      tab: "inventory",
      query: result.query,
    }));
    setActiveTab("inventory");
  }

  function handleOpenRecentOp(target: RecentOpTarget) {
    setSelectedSalesDetail(null);
    setSelectedEmployee(null);
    setMobileMenuOpen(false);

    if (target.kind === "invoice") {
      setSelectedInvoice(target.invoice);
      setActiveTab("invoices");
      return;
    }

    setSelectedInvoice(null);
    if (target.kind === "order") {
      persistB2bRole("sales");
      setDeepLink((prev) => ({
        seq: (prev?.seq ?? 0) + 1,
        tab: "order-requests",
        query: target.mission.missionNo,
      }));
      setActiveTab("order-requests");
      return;
    }

    if (target.kind === "po") {
      persistB2bRole("procurement");
      setDeepLink((prev) => ({
        seq: (prev?.seq ?? 0) + 1,
        tab: "purchasing",
        query: target.order.isDraftRequest ? "" : target.order.poNo,
        purchasingSubTab: target.order.isDraftRequest ? "requests" : "history",
      }));
      setActiveTab("purchasing");
      return;
    }

    persistB2bRole("finance");
    setDeepLink((prev) => ({
      seq: (prev?.seq ?? 0) + 1,
      tab: "finance",
      financePanel: target.entry.type === "in" ? "cash-in" : "cash-out",
    }));
    setActiveTab("finance");
  }

  function handleOpenInvoicesForSales(salesName: string) {
    setSelectedSalesDetail(null);
    setSelectedInvoice(null);
    setCategory("ALL");
    setInvoiceSearchQuery(salesName);
    setActiveTab("invoices");
  }

  function renderSidebarContent(isCollapsed: boolean, variant: "desktop" | "mobile") {
    const indicatorLayoutId = `portal-nav-indicator-${variant}`;

    return (
      <div className="flex h-full flex-col py-5">
        {/* Brand header (smoothly transitions between expanded & collapsed) */}
        <div
          className={`flex shrink-0 transition-[padding] duration-200 ${
            isCollapsed
              ? "flex-col items-center gap-2.5 px-3 pb-3"
              : "items-center justify-between px-4 pb-4"
          }`}
        >
          <div className="flex min-w-0 items-center gap-2.5 overflow-hidden">
            <span className="p-sidebar-brand-mark">
              <BrandLogo eager showName={false} />
            </span>
            <AnimatePresence initial={false}>
              {!isCollapsed && (
                <m.span
                  key="brand-title"
                  initial={{ opacity: 0, width: 0 }}
                  animate={{ opacity: 1, width: "auto" }}
                  exit={{ opacity: 0, width: 0 }}
                  transition={LABEL_TRANSITION}
                  className="p-t18 p-sidebar-brand-title overflow-hidden whitespace-nowrap font-bold tracking-tight"
                >
                  IT-Com
                </m.span>
              )}
            </AnimatePresence>
          </div>
          {variant === "desktop" ? (
            <button
              type="button"
              onClick={toggleSidebarCollapsed}
              aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="p-sidebar-toggle shrink-0"
            >
              <m.span
                animate={{ rotate: isCollapsed ? 180 : 0 }}
                transition={{ duration: 0.24, ease: PORTAL_EASE }}
                className="inline-flex items-center justify-center"
              >
                <SidebarSimple
                  size={15}
                  weight={isCollapsed ? "fill" : "regular"}
                  aria-hidden="true"
                />
              </m.span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation menu"
              className="p-btn-circle inline-flex lg:hidden"
            >
              <X size={16} aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Navigation container keeps constant horizontal padding so icons never jump horizontally */}
        <div
          onScroll={() => {
            if (hoveredTooltip) setHoveredTooltip(null);
          }}
          className="min-h-0 flex-1 overflow-y-auto px-4 py-1"
        >
          {/* Main Menu */}
          <nav aria-label="Portal main menu">
            {/* Modules at the top (Dashboard & Inventory / Warehouse) */}
            <div>
              <AnimatePresence initial={false}>
                {!isCollapsed && (
                  <m.p
                    key="modules-heading"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={LABEL_TRANSITION}
                    className="p-t11 p-sidebar-group-label overflow-hidden px-3 pb-2 font-medium whitespace-nowrap"
                  >
                    Modules
                  </m.p>
                )}
              </AnimatePresence>
              <ul className="space-y-1">
                {MODULE_NAV.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  const activeLotCount =
                    item.id === "inventory"
                      ? inventoryLots.filter((l) => l.remainingQty > 0).length
                      : 0;
                  const badge =
                    item.id === "inventory" && activeLotCount > 0
                      ? activeLotCount
                      : null;

                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => handleSelectTab(item.targetTab)}
                        onMouseEnter={(e) =>
                          isCollapsed &&
                          showNavTooltip(e.currentTarget, item.label, badge)
                        }
                        onMouseLeave={() => isCollapsed && setHoveredTooltip(null)}
                        onFocus={(e) =>
                          isCollapsed &&
                          showNavTooltip(e.currentTarget, item.label, badge)
                        }
                        onBlur={() => isCollapsed && setHoveredTooltip(null)}
                        data-active={isActive}
                        aria-label={
                          badge !== null ? `${item.label} (${badge})` : item.label
                        }
                        aria-current={isActive ? "page" : undefined}
                        className="p-nav-item"
                      >
                        {isActive && (
                          <m.span
                            layoutId={indicatorLayoutId}
                            transition={{ duration: 0.2, ease: PORTAL_EASE }}
                            className="p-nav-indicator"
                            aria-hidden="true"
                          />
                        )}
                        <span className="flex min-w-0 items-center gap-2.5 whitespace-nowrap">
                          <Icon
                            size={18}
                            weight={isActive ? "fill" : "regular"}
                            className="p-nav-icon shrink-0"
                            aria-hidden="true"
                          />
                          <AnimatePresence initial={false}>
                            {!isCollapsed && (
                              <m.span
                                key="mod-label"
                                initial={{ opacity: 0, width: 0 }}
                                animate={{ opacity: 1, width: "auto" }}
                                exit={{ opacity: 0, width: 0 }}
                                transition={LABEL_TRANSITION}
                                className="overflow-hidden whitespace-nowrap"
                              >
                                {item.label}
                              </m.span>
                            )}
                          </AnimatePresence>
                        </span>
                        <AnimatePresence initial={false}>
                          {!isCollapsed && badge !== null && (
                            <m.span
                              key="mod-badge"
                              initial={{ opacity: 0, scale: 0.85 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={{ opacity: 0, scale: 0.85 }}
                              transition={LABEL_TRANSITION}
                              className="p-nav-badge shrink-0 tabular-nums"
                            >
                              {badge}
                            </m.span>
                          )}
                        </AnimatePresence>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Role Flow */}
            <div className="p-divider mt-4 border-t pt-4">
              <AnimatePresence initial={false}>
                {!isCollapsed && (
                  <m.p
                    key="main-menu-heading"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={LABEL_TRANSITION}
                    className="p-t11 p-sidebar-group-label overflow-hidden px-3 pb-2 font-medium whitespace-nowrap"
                  >
                    Role Flow
                  </m.p>
                )}
              </AnimatePresence>
              <ul className="space-y-1">
                {ROLE_FLOW_NAV.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    item.id === "sales"
                      ? activeTab === "sales" ||
                        activeTab === "sales-overview" ||
                        activeTab === "order-requests" ||
                        activeTab === "clients"
                      : item.id === "finance"
                        ? activeTab === "finance" ||
                          activeTab === "finance-overview" ||
                          activeTab === "invoices" ||
                          activeTab === "new-invoice"
                        : activeTab === item.id;
                  const badgeRaw =
                    item.id === "sales"
                      ? salesDraftCount
                      : item.id === "purchasing"
                        ? procurementActiveCount
                        : financeActiveCount;
                  const badge = badgeRaw > 0 ? badgeRaw : null;

                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => handleSelectTab(item.targetTab)}
                        onMouseEnter={(e) =>
                          isCollapsed &&
                          showNavTooltip(e.currentTarget, item.label, badge)
                        }
                        onMouseLeave={() => isCollapsed && setHoveredTooltip(null)}
                        onFocus={(e) =>
                          isCollapsed &&
                          showNavTooltip(e.currentTarget, item.label, badge)
                        }
                        onBlur={() => isCollapsed && setHoveredTooltip(null)}
                        data-active={isActive}
                        aria-label={
                          badge !== null ? `${item.label} (${badge})` : item.label
                        }
                        aria-current={isActive ? "page" : undefined}
                        className="p-nav-item"
                      >
                        {isActive && (
                          <m.span
                            layoutId={indicatorLayoutId}
                            transition={{ duration: 0.2, ease: PORTAL_EASE }}
                            className="p-nav-indicator"
                            aria-hidden="true"
                          />
                        )}
                        <span className="flex min-w-0 items-center gap-2.5 whitespace-nowrap">
                          <Icon
                            size={18}
                            weight={isActive ? "fill" : "regular"}
                            className="p-nav-icon shrink-0"
                            aria-hidden="true"
                          />
                          <AnimatePresence initial={false}>
                            {!isCollapsed && (
                              <m.span
                                key="nav-label"
                                initial={{ opacity: 0, width: 0 }}
                                animate={{ opacity: 1, width: "auto" }}
                                exit={{ opacity: 0, width: 0 }}
                                transition={LABEL_TRANSITION}
                                className="overflow-hidden whitespace-nowrap"
                              >
                                {item.label}
                              </m.span>
                            )}
                          </AnimatePresence>
                        </span>
                        <AnimatePresence initial={false}>
                          {!isCollapsed && badge !== null && (
                            <m.span
                              key="nav-badge"
                              initial={{ opacity: 0, scale: 0.85 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={{ opacity: 0, scale: 0.85 }}
                              transition={LABEL_TRANSITION}
                              className="p-nav-badge shrink-0 tabular-nums"
                            >
                              {badge}
                            </m.span>
                          )}
                        </AnimatePresence>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </nav>

          {/* Other (Flow Guide merged here) */}
          <div className="p-divider mt-4 border-t pt-4">
            <AnimatePresence initial={false}>
              {!isCollapsed && (
                <m.p
                  key="other-heading"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={LABEL_TRANSITION}
                  className="p-t11 p-sidebar-group-label overflow-hidden px-3 pb-2 font-medium whitespace-nowrap"
                >
                  Other
                </m.p>
              )}
            </AnimatePresence>
            <ul className="space-y-1">
              <li>
                <button
                  type="button"
                  onClick={() => handleSelectTab("guide")}
                  onMouseEnter={(e) =>
                    isCollapsed &&
                    showNavTooltip(e.currentTarget, "Flow Guide")
                  }
                  onMouseLeave={() => isCollapsed && setHoveredTooltip(null)}
                  onFocus={(e) =>
                    isCollapsed &&
                    showNavTooltip(e.currentTarget, "Flow Guide")
                  }
                  onBlur={() => isCollapsed && setHoveredTooltip(null)}
                  data-active={activeTab === "guide"}
                  aria-label="Flow Guide"
                  aria-current={activeTab === "guide" ? "page" : undefined}
                  className="p-nav-item"
                >
                  {activeTab === "guide" && (
                    <m.span
                      layoutId={indicatorLayoutId}
                      transition={{ duration: 0.2, ease: PORTAL_EASE }}
                      className="p-nav-indicator"
                      aria-hidden="true"
                    />
                  )}
                  <span className="flex min-w-0 items-center gap-2.5 whitespace-nowrap">
                    <BookOpen
                      size={18}
                      weight={activeTab === "guide" ? "fill" : "regular"}
                      className="p-nav-icon shrink-0"
                      aria-hidden="true"
                    />
                    <AnimatePresence initial={false}>
                      {!isCollapsed && (
                        <m.span
                          key="guide-label"
                          initial={{ opacity: 0, width: 0 }}
                          animate={{ opacity: 1, width: "auto" }}
                          exit={{ opacity: 0, width: 0 }}
                          transition={LABEL_TRANSITION}
                          className="overflow-hidden whitespace-nowrap"
                        >
                          Flow Guide
                        </m.span>
                      )}
                    </AnimatePresence>
                  </span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleSelectTab("account")}
                  onMouseEnter={(e) =>
                    isCollapsed && showNavTooltip(e.currentTarget, "Account")
                  }
                  onMouseLeave={() => isCollapsed && setHoveredTooltip(null)}
                  onFocus={(e) =>
                    isCollapsed && showNavTooltip(e.currentTarget, "Account")
                  }
                  onBlur={() => isCollapsed && setHoveredTooltip(null)}
                  data-active={activeTab === "account"}
                  aria-label="Account"
                  aria-current={activeTab === "account" ? "page" : undefined}
                  className="p-nav-item"
                >
                  {activeTab === "account" && (
                    <m.span
                      layoutId={indicatorLayoutId}
                      transition={{ duration: 0.2, ease: PORTAL_EASE }}
                      className="p-nav-indicator"
                      aria-hidden="true"
                    />
                  )}
                  <span className="flex min-w-0 items-center gap-2.5 whitespace-nowrap">
                    <User
                      size={18}
                      weight={activeTab === "account" ? "fill" : "regular"}
                      className="p-nav-icon shrink-0"
                      aria-hidden="true"
                    />
                    <AnimatePresence initial={false}>
                      {!isCollapsed && (
                        <m.span
                          key="acc-label"
                          initial={{ opacity: 0, width: 0 }}
                          animate={{ opacity: 1, width: "auto" }}
                          exit={{ opacity: 0, width: 0 }}
                          transition={LABEL_TRANSITION}
                          className="overflow-hidden whitespace-nowrap"
                        >
                          Account
                        </m.span>
                      )}
                    </AnimatePresence>
                  </span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => handleSelectTab("master-admin")}
                  onMouseEnter={(e) =>
                    isCollapsed &&
                    showNavTooltip(e.currentTarget, "Master Admin")
                  }
                  onMouseLeave={() => isCollapsed && setHoveredTooltip(null)}
                  onFocus={(e) =>
                    isCollapsed &&
                    showNavTooltip(e.currentTarget, "Master Admin")
                  }
                  onBlur={() => isCollapsed && setHoveredTooltip(null)}
                  data-active={activeTab === "master-admin"}
                  aria-label="Master Admin"
                  aria-current={activeTab === "master-admin" ? "page" : undefined}
                  className="p-nav-item"
                >
                  {activeTab === "master-admin" && (
                    <m.span
                      layoutId={indicatorLayoutId}
                      transition={{ duration: 0.2, ease: PORTAL_EASE }}
                      className="p-nav-indicator"
                      aria-hidden="true"
                    />
                  )}
                  <span className="flex min-w-0 items-center gap-2.5 whitespace-nowrap">
                    <SlidersHorizontal
                      size={18}
                      weight={activeTab === "master-admin" ? "fill" : "regular"}
                      className="p-nav-icon shrink-0"
                      aria-hidden="true"
                    />
                    <AnimatePresence initial={false}>
                      {!isCollapsed && (
                        <m.span
                          key="ma-label"
                          initial={{ opacity: 0, width: 0 }}
                          animate={{ opacity: 1, width: "auto" }}
                          exit={{ opacity: 0, width: 0 }}
                          transition={LABEL_TRANSITION}
                          className="overflow-hidden whitespace-nowrap"
                        >
                          Master Admin
                        </m.span>
                      )}
                    </AnimatePresence>
                  </span>
                </button>
              </li>
              <li>
                <Link
                  href="/"
                  onMouseEnter={(e) =>
                    isCollapsed &&
                    showNavTooltip(e.currentTarget, "Public Site")
                  }
                  onMouseLeave={() => isCollapsed && setHoveredTooltip(null)}
                  onFocus={(e) =>
                    isCollapsed &&
                    showNavTooltip(e.currentTarget, "Public Site")
                  }
                  onBlur={() => isCollapsed && setHoveredTooltip(null)}
                  aria-label="Public Site"
                  className="p-nav-item"
                >
                  <span className="flex min-w-0 items-center gap-2.5 whitespace-nowrap">
                    <ArrowSquareOut
                      size={18}
                      className="p-nav-icon shrink-0"
                      aria-hidden="true"
                    />
                    <AnimatePresence initial={false}>
                      {!isCollapsed && (
                        <m.span
                          key="pub-label"
                          initial={{ opacity: 0, width: 0 }}
                          animate={{ opacity: 1, width: "auto" }}
                          exit={{ opacity: 0, width: 0 }}
                          transition={LABEL_TRANSITION}
                          className="overflow-hidden whitespace-nowrap"
                        >
                          Public Site
                        </m.span>
                      )}
                    </AnimatePresence>
                  </span>
                </Link>
              </li>
              <li>
                <Link
                  href="/login"
                  onMouseEnter={(e) =>
                    isCollapsed && showNavTooltip(e.currentTarget, "Sign Out")
                  }
                  onMouseLeave={() => isCollapsed && setHoveredTooltip(null)}
                  onFocus={(e) =>
                    isCollapsed && showNavTooltip(e.currentTarget, "Sign Out")
                  }
                  onBlur={() => isCollapsed && setHoveredTooltip(null)}
                  aria-label="Sign Out"
                  className="p-nav-item"
                >
                  <span className="flex min-w-0 items-center gap-2.5 whitespace-nowrap">
                    <SignOut
                      size={18}
                      className="p-nav-icon shrink-0"
                      aria-hidden="true"
                    />
                    <AnimatePresence initial={false}>
                      {!isCollapsed && (
                        <m.span
                          key="out-label"
                          initial={{ opacity: 0, width: 0 }}
                          animate={{ opacity: 1, width: "auto" }}
                          exit={{ opacity: 0, width: 0 }}
                          transition={LABEL_TRANSITION}
                          className="overflow-hidden whitespace-nowrap"
                        >
                          Sign Out
                        </m.span>
                      )}
                    </AnimatePresence>
                  </span>
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </div>
    );
  }

  const isHrTab =
    activeTab === "hr" ||
    activeTab === "hr-presences" ||
    activeTab === "hr-overtime";
  const showNonHrPeriodFilterBar =
    !activeSelectedInvoice &&
    !activeSelectedEmployee &&
    (activeTab === "dashboard" ||
      activeTab === "sales" ||
      activeTab === "sales-overview" ||
      activeTab === "order-requests" ||
      activeTab === "purchasing" ||
      activeTab === "invoices" ||
      activeTab === "clients" ||
      activeTab === "finance" ||
      activeTab === "finance-overview");
  const showHrPeriodFilterBar =
    !activeSelectedInvoice &&
    !activeSelectedEmployee &&
    activeTab === "hr-overtime";
  const focusResetKey = `${activeTab}:${selectedSalesDetail ?? ""}:${activeSelectedInvoice?.invNo ?? ""}:${activeSelectedEmployee?.id ?? ""}`;
  const mainViewKey = `${activeTab}:${category}:${selectedSalesDetail ?? ""}:${activeSelectedInvoice?.invNo ?? ""}:${activeSelectedEmployee?.id ?? ""}`;
  const showSalesSubNav =
    !activeSelectedInvoice &&
    !selectedSalesDetail &&
    (activeTab === "sales" ||
      activeTab === "sales-overview" ||
      activeTab === "order-requests" ||
      activeTab === "clients");
  const showFinanceSubNav =
    !activeSelectedInvoice &&
    (activeTab === "finance" ||
      activeTab === "finance-overview" ||
      activeTab === "invoices");
  const showHrSubNav =
    !activeSelectedInvoice && !activeSelectedEmployee && isHrTab;
  const completedMissionOrders = useMemo(
    () => missionOrders.filter((mItem) => mItem.status === "completed"),
    [missionOrders]
  );

  return (
    <PortalMotionProvider>
      <div className="flex min-h-dvh overflow-x-clip lg:h-dvh lg:overflow-hidden">
        {/* Desktop Sidebar with smooth open/close transition */}
        <m.aside
          initial={false}
          animate={{ width: sidebarCollapsed ? 76 : 252 }}
          transition={{ duration: 0.28, ease: PORTAL_EASE }}
          className="p-sidebar hidden shrink-0 lg:block lg:h-full lg:overflow-hidden"
        >
          {renderSidebarContent(sidebarCollapsed, "desktop")}
        </m.aside>

        {/* Floating tooltip for minimized sidebar icons */}
        <AnimatePresence>
          {sidebarCollapsed && hoveredTooltip && (
            <div
              className="pointer-events-none fixed z-60 hidden -translate-y-1/2 lg:block"
              style={{
                top: hoveredTooltip.top,
                left: hoveredTooltip.left,
              }}
            >
              <m.div
                key={hoveredTooltip.label}
                initial={{ opacity: 0, x: -4 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -4 }}
                transition={{ duration: 0.14, ease: PORTAL_EASE }}
                role="tooltip"
                className="p-sidebar-tooltip"
              >
                <span>{hoveredTooltip.label}</span>
                {hoveredTooltip.badge !== null &&
                  hoveredTooltip.badge !== undefined && (
                    <span
                      className="tabular-nums opacity-75"
                      style={{ fontSize: "10px" }}
                    >
                      ({hoveredTooltip.badge})
                    </span>
                  )}
              </m.div>
            </div>
          )}
        </AnimatePresence>

        {/* Mobile Drawer Sidebar */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <div className="fixed inset-0 z-50 flex lg:hidden">
              <m.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="fixed inset-0"
                style={{ backgroundColor: "var(--p-backdrop)" }}
                onClick={() => setMobileMenuOpen(false)}
                aria-hidden="true"
              />
              <m.aside
                initial={{ x: -260 }}
                animate={{ x: 0 }}
                exit={{ x: -260 }}
                transition={{ duration: 0.26, ease: PORTAL_EASE }}
                className="p-sidebar relative z-10 h-full w-[260px] overflow-hidden"
              >
                {renderSidebarContent(false, "mobile")}
              </m.aside>
            </div>
          )}
        </AnimatePresence>

        {/* Main Content (confined right-hand workspace pane keeps desktop sidebar visible in fullscreen chart mode) */}
        <ChartFullscreenWorkspace
          resetKey={focusResetKey}
          className="relative flex min-w-0 flex-1 flex-col overflow-hidden"
        >
          <div className="flex min-h-0 flex-1 flex-col lg:overflow-y-auto">
          {/* Top Header */}
          <header className="p-topbar px-4 pt-5 pb-3 sm:px-6 lg:px-8">
            <div className="mx-auto flex max-w-[1380px] flex-wrap items-center justify-between gap-3 lg:flex-nowrap">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="Open portal navigation menu"
                  className="p-btn-circle inline-flex lg:hidden"
                >
                  <List size={18} aria-hidden="true" />
                </button>
                {activeSelectedInvoice ? (
                  <button
                    type="button"
                    onClick={() => setSelectedInvoice(null)}
                    aria-label="Back from invoice detail"
                    className="p-btn-circle inline-flex"
                  >
                    <ArrowLeft size={16} aria-hidden="true" />
                  </button>
                ) : activeSelectedEmployee ? (
                  <button
                    type="button"
                    onClick={() => setSelectedEmployee(null)}
                    aria-label="Back from employee detail"
                    className="p-btn-circle inline-flex"
                  >
                    <ArrowLeft size={16} aria-hidden="true" />
                  </button>
                ) : (
                  (activeTab === "dashboard" || activeTab === "sales") &&
                  selectedSalesDetail && (
                    <button
                      type="button"
                      onClick={() => setSelectedSalesDetail(null)}
                      aria-label="Back from sales detail"
                      className="p-btn-circle inline-flex"
                    >
                      <ArrowLeft size={16} aria-hidden="true" />
                    </button>
                  )
                )}
                <div className="min-w-0">
                  <h1 className="p-t22 p-ink truncate font-semibold">
                    {activeSelectedInvoice
                      ? "Invoice Detail"
                      : activeSelectedEmployee
                        ? "Employee Detail"
                        : (activeTab === "dashboard" || activeTab === "sales") &&
                            selectedSalesDetail
                          ? "Sales Detail"
                          : TAB_TITLES[activeTab].title}
                  </h1>
                  <p className="p-t12 p-muted mt-0.5 truncate">
                    {activeSelectedInvoice
                      ? `Invoice ${activeSelectedInvoice.invNo} · ${activeSelectedInvoice.clientName}`
                      : activeSelectedEmployee
                        ? `${activeSelectedEmployee.employeeCode} · ${activeSelectedEmployee.role} (${activeSelectedEmployee.division})`
                        : (activeTab === "dashboard" || activeTab === "sales") &&
                            selectedSalesDetail
                          ? `Performance summary for ${selectedSalesDetail}`
                          : TAB_TITLES[activeTab].subtitle}
                  </p>
                </div>
              </div>

              <div className="flex w-full flex-wrap items-center justify-end gap-2 lg:w-auto lg:shrink-0 lg:flex-nowrap">
                <GlobalSearchBar
                  missions={missionOrders}
                  orderMetaMap={orderMetaMap}
                  purchaseOrders={purchaseOrders}
                  invoices={data.invoices}
                  inventoryLots={inventoryLots}
                  onSelectResult={handleGlobalSearchSelect}
                />

                <button
                  type="button"
                  onClick={handleLoadOrResetDemo}
                  className="p-btn-sm shrink-0 cursor-pointer whitespace-nowrap"
                >
                  {demoLoaded ? "Reset Demo" : "Load Demo Data"}
                </button>

                <m.button
                  type="button"
                  whileTap={{ scale: 0.97 }}
                  onClick={handleExportCsv}
                  className="p-btn-export"
                >
                  <DownloadSimple size={15} weight="bold" aria-hidden="true" />
                  <span>Export</span>
                </m.button>

                <m.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={() => {
                    setSelectedInvoice(null);
                    setSelectedEmployee(null);
                    setActiveTab("invoices");
                  }}
                  aria-label="View invoice list"
                  className="p-btn-circle hidden sm:inline-flex"
                >
                  <Receipt size={16} aria-hidden="true" />
                </m.button>
                <m.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={() => {
                    setSelectedInvoice(null);
                    setSelectedEmployee(null);
                    setActiveTab("sales");
                  }}
                  aria-label="Sales targets settings"
                  className="p-btn-circle hidden sm:inline-flex"
                >
                  <SlidersHorizontal size={16} aria-hidden="true" />
                </m.button>
              </div>
            </div>
          </header>

          {/* Workspace Container */}
          <main className="mx-auto w-full max-w-[1380px] flex-1 px-4 pt-2 pb-8 sm:px-6 lg:px-8">
            <PortalViewTransition viewKey={mainViewKey}>
              <div className="space-y-4">
                {showNonHrPeriodFilterBar && (
                  <PeriodFilterBar scope={periodScope} onChange={setPeriodScope} />
                )}

                {showSalesSubNav && (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div
                      className="p-seg-tabs"
                      role="tablist"
                      aria-label="Sales workspace sections"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === "order-requests"}
                        data-active={activeTab === "order-requests"}
                        onClick={() => {
                          setSelectedInvoice(null);
                          setActiveTab("order-requests");
                        }}
                        className="p-seg-tab"
                      >
                        Order Request ({missionOrders.length})
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === "clients"}
                        data-active={activeTab === "clients"}
                        onClick={() => {
                          setSelectedInvoice(null);
                          setActiveTab("clients");
                        }}
                        className="p-seg-tab"
                      >
                        Prospects &amp; Clients
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === "sales"}
                        data-active={activeTab === "sales"}
                        onClick={() => {
                          setSelectedInvoice(null);
                          setActiveTab("sales");
                        }}
                        className="p-seg-tab"
                      >
                        Sales &amp; Targets
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === "sales-overview"}
                        data-active={activeTab === "sales-overview"}
                        onClick={() => {
                          setSelectedInvoice(null);
                          setActiveTab("sales-overview");
                        }}
                        className="p-seg-tab cursor-pointer"
                      >
                        Overview
                      </button>
                    </div>
                  </div>
                )}

                {showFinanceSubNav && (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div
                      className="p-seg-tabs"
                      role="tablist"
                      aria-label="Finance workspace sections"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === "finance"}
                        data-active={activeTab === "finance"}
                        onClick={() => {
                          setSelectedInvoice(null);
                          setActiveTab("finance");
                        }}
                        className="p-seg-tab cursor-pointer"
                      >
                        Order &amp; Cashflow
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === "invoices"}
                        data-active={activeTab === "invoices"}
                        onClick={() => {
                          setSelectedInvoice(null);
                          setActiveTab("invoices");
                        }}
                        className="p-seg-tab cursor-pointer"
                      >
                        Invoices ({data.invoices.length})
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === "finance-overview"}
                        data-active={activeTab === "finance-overview"}
                        onClick={() => {
                          setSelectedInvoice(null);
                          setActiveTab("finance-overview");
                        }}
                        className="p-seg-tab cursor-pointer"
                      >
                        Overview
                      </button>
                    </div>
                  </div>
                )}

                {showHrSubNav && (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div
                      className="p-seg-tabs"
                      role="tablist"
                      aria-label="Human Resource workspace sections"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === "hr"}
                        data-active={activeTab === "hr"}
                        onClick={() => {
                          setSelectedEmployee(null);
                          setActiveTab("hr");
                        }}
                        className="p-seg-tab"
                      >
                        Employees ({employees.length})
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === "hr-presences"}
                        data-active={activeTab === "hr-presences"}
                        onClick={() => {
                          setSelectedEmployee(null);
                          setActiveTab("hr-presences");
                        }}
                        className="p-seg-tab"
                      >
                        Presences ({todayPresencesCount})
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={activeTab === "hr-overtime"}
                        data-active={activeTab === "hr-overtime"}
                        onClick={() => {
                          setSelectedEmployee(null);
                          setActiveTab("hr-overtime");
                        }}
                        className="p-seg-tab"
                      >
                        Overtime Request ({scopedOvertimeRequests.length})
                      </button>
                    </div>
                  </div>
                )}

                {showHrPeriodFilterBar && (
                  <PeriodFilterBar scope={periodScope} onChange={setPeriodScope} />
                )}

                {activeSelectedInvoice ? (
                  <InvoiceDetailView
                    invoice={activeSelectedInvoice}
                    draft={customDraftByInvNo.get(activeSelectedInvoice.invNo)}
                    paymentLog={invoicePaymentLogs[activeSelectedInvoice.invNo]}
                    clientAddress={
                      resolveClientMeta(
                        activeSelectedInvoice.clientName,
                        prospects,
                        clientOverrides
                      ).address
                    }
                    onRecordPayment={(entry, taxPatch) =>
                      handleRecordInvoicePayment(
                        activeSelectedInvoice.invNo,
                        entry,
                        taxPatch
                      )
                    }
                    onDeletePayment={(paymentId) =>
                      handleDeleteInvoicePayment(
                        activeSelectedInvoice.invNo,
                        paymentId
                      )
                    }
                    onBack={() => setSelectedInvoice(null)}
                  />
                ) : activeSelectedEmployee ? (
                  <EmployeeDetailView
                    employee={activeSelectedEmployee}
                    presences={presences}
                    overtimeRequests={overtimeRequests}
                    assignedMissions={assignedMissionsForSelectedEmployee}
                    onOpenPresencesTab={() => {
                      setSelectedEmployee(null);
                      setActiveTab("hr-presences");
                    }}
                    onOpenOvertimeTab={() => {
                      setSelectedEmployee(null);
                      setActiveTab("hr-overtime");
                    }}
                    onOpenOrderRequests={() => handleSelectTab("order-requests")}
                  />
                ) : (
                  <>
                    {(activeTab === "dashboard" || activeTab === "sales") &&
                      selectedSalesDetail && (
                        <SalesDetailView
                          key={selectedSalesDetail}
                          data={data}
                          salesPerson={selectedSalesDetail}
                          periodScope={periodScope}
                          onPeriodScopeChange={setPeriodScope}
                          onOpenInvoicesForSales={handleOpenInvoicesForSales}
                          onSelectInvoice={(inv) => setSelectedInvoice(inv)}
                        />
                      )}

                    {activeTab === "guide" && (
                      <DemoGuideView
                        salesDraftCount={salesDraftCount}
                        procurementActiveCount={procurementActiveCount}
                        financeActiveCount={financeActiveCount}
                        demoLoaded={demoLoaded}
                        onLoadOrResetDemo={handleLoadOrResetDemo}
                        onOpenRole={(tab) => handleSelectTab(tab)}
                      />
                    )}

                    {activeTab === "dashboard" && !selectedSalesDetail && (
                      <>
                        {/* Row 1: 3 KPI Cards */}
                        <m.div
                          variants={PORTAL_STAGGER_CONTAINER}
                          initial="hidden"
                          animate="visible"
                          className="grid grid-cols-1 gap-4 md:grid-cols-3"
                        >
                          {/* KPI 1: Target & Nett Sales */}
                          <m.article
                            variants={PORTAL_STAGGER_ITEM}
                            className="p-card p-card-mesh p-5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="p-t14 p-ink font-medium">
                                Target &amp; Realization
                              </p>
                              <button
                                type="button"
                                onClick={() => setActiveTab("sales")}
                                aria-label="View sales targets and team"
                                className="p-btn-arrow"
                                style={{ backgroundColor: "var(--p-surface)" }}
                              >
                                <ArrowUpRight size={15} aria-hidden="true" />
                              </button>
                            </div>
                            <p className="p-t28 p-ink mt-2.5 font-bold tabular-nums">
                              <span>{netCompact.prefix}</span>
                              <span>{netCompact.main}</span>
                              <span className="p-muted font-semibold">{netCompact.suffix}</span>
                            </p>
                            <p className="p-t11 p-muted mt-3.5 tabular-nums">
                              Target {targetCompact.prefix}
                              {targetCompact.main}
                              {targetCompact.suffix} ·{" "}
                              {formatPercent(metrics.targetProgressRatio)} ({metrics.invoiceCount} inv)
                            </p>
                          </m.article>

                          {/* KPI 2: Cash In */}
                          <m.article
                            variants={PORTAL_STAGGER_ITEM}
                            className="p-card p-5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="p-t14 p-ink font-medium">
                                Cash In (Received)
                              </p>
                              <button
                                type="button"
                                onClick={() => {
                                  setInvoiceSearchQuery("");
                                  setActiveTab("invoices");
                                }}
                                aria-label="View all invoices"
                                className="p-btn-arrow"
                              >
                                <ArrowUpRight size={15} aria-hidden="true" />
                              </button>
                            </div>
                            <p className="p-t28 p-ink mt-2.5 font-bold tabular-nums">
                              <span>{recCompact.prefix}</span>
                              <span>{recCompact.main}</span>
                              <span className="p-muted font-semibold">{recCompact.suffix}</span>
                            </p>
                            <p className="p-t11 p-muted mt-3.5 tabular-nums">
                              Collection ratio {formatPercent(metrics.collectionRate)} of{" "}
                              {formatCompactIdr(metrics.totalPiutang).prefix}
                              {formatCompactIdr(metrics.totalPiutang).main}
                              {formatCompactIdr(metrics.totalPiutang).suffix} receivable
                            </p>
                          </m.article>

                          {/* KPI 3: Cash Out */}
                          <m.article
                            variants={PORTAL_STAGGER_ITEM}
                            className="p-card p-5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="p-t14 p-ink font-medium">
                                Cash Out (Ops &amp; PO)
                              </p>
                              <button
                                type="button"
                                onClick={() => handleSelectTab("purchasing")}
                                aria-label="Open Purchasing workspace"
                                className="p-btn-arrow cursor-pointer"
                                style={{ backgroundColor: "var(--p-surface)" }}
                              >
                                <ArrowUpRight size={15} aria-hidden="true" />
                              </button>
                            </div>
                            <p className="p-t28 p-ink mt-2.5 font-bold tabular-nums">
                              <span>{cashOutCompact.prefix}</span>
                              <span>{cashOutCompact.main}</span>
                              <span className="p-muted font-semibold">
                                {cashOutCompact.suffix}
                              </span>
                            </p>
                            <p className="p-t11 p-muted mt-3.5 tabular-nums">
                              Ops {cashOutOpsCompact.prefix}
                              {cashOutOpsCompact.main}
                              {cashOutOpsCompact.suffix} · Purchasing{" "}
                              {cashOutPoCompact.prefix}
                              {cashOutPoCompact.main}
                              {cashOutPoCompact.suffix} ({purchasingCashOut.paidCount} paid)
                            </p>
                          </m.article>
                        </m.div>

                        {/* Row 2: Sales Activity (8 cols) + Sale Performance Gauge (4 cols) */}
                        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                          <div className="lg:col-span-8">
                            <SalesActivityChart
                              bars={metrics.scopedBars}
                              granularity={metrics.scopedGranularity}
                              avgSales={metrics.scopedAvgSales}
                              totalNettSales={metrics.totalNettSales}
                              peakLabel={metrics.scopedPeakLabel}
                              selectedMonth={selectedMonth}
                              activeMonthLabel={metrics.activeMonthLabel}
                              onSelectMonth={(monthKey) => {
                                setPeriodScope(
                                  monthKey
                                    ? { preset: "month", monthKey }
                                    : DEFAULT_PERIOD_SCOPE
                                );
                              }}
                              onResetScope={() =>
                                setPeriodScope(DEFAULT_PERIOD_SCOPE)
                              }
                            />
                          </div>
                          <div className="lg:col-span-4">
                            <TargetGauge
                              achievedNett={metrics.totalNettSales}
                              annualTarget={metrics.annualTarget}
                              ratio={metrics.targetProgressRatio}
                              cutoffAchieved={data.annualSummary.achievedYear}
                              cutoffRatio={data.annualSummary.percentYear}
                              activeMonthLabel={metrics.activeMonthLabel}
                            />
                          </div>
                        </div>

                        {/* Row 3: Active Team Heatmap (4 cols) + Recent Invoices (8 cols) */}
                        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                          <div className="lg:col-span-4">
                            <SalesHeatmap
                              rows={metrics.heatmapRows}
                              columns={metrics.heatmapColumns}
                              subtitle={metrics.heatmapSubtitle}
                            />
                          </div>

                          <section
                            aria-label="Recent invoices"
                            className="p-card flex flex-col justify-between overflow-hidden lg:col-span-8"
                          >
                            <div className="p-5 pb-3">
                              <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5">
                                <h3 className="p-t14 p-ink font-semibold">
                                  Recent Invoices
                                </h3>

                                <button
                                  type="button"
                                  onClick={() => setActiveTab("invoices")}
                                  className="p-t12 p-charcoal inline-flex cursor-pointer items-center gap-1 font-medium hover:underline"
                                >
                                  <span>View All ({metrics.invoiceCount})</span>
                                  <ArrowUpRight size={13} aria-hidden="true" />
                                </button>
                              </div>

                              <div
                                className="overflow-x-auto rounded-xl border"
                                style={{ borderColor: "var(--p-border)" }}
                              >
                                <table
                                  className="w-full table-fixed border-collapse text-left"
                                  style={{
                                    width: recentTableWidth ? `${recentTableWidth}px` : "100%",
                                    minWidth: `${recentTableWidth ?? recentDefaultMinWidth}px`,
                                  }}
                                >
                                  <TableColGroup widths={recentCols} />
                                  <thead>
                                    <tr className="p-table-head sticky top-0 z-10">
                                      <ResizableTh
                                        index={0}
                                        onStartResize={startRecentResize}
                                        onReset={resetRecentCol}
                                        className="px-3 py-2.5 font-medium"
                                      >
                                        Invoice No.
                                      </ResizableTh>
                                      <ResizableTh
                                        index={1}
                                        onStartResize={startRecentResize}
                                        onReset={resetRecentCol}
                                        className="px-3 py-2.5 font-medium"
                                      >
                                        Client / Sales
                                      </ResizableTh>
                                      <ResizableTh
                                        index={2}
                                        onStartResize={startRecentResize}
                                        onReset={resetRecentCol}
                                        className="px-3 py-2.5 font-medium"
                                      >
                                        Category
                                      </ResizableTh>
                                      <ResizableTh
                                        index={3}
                                        resizable={false}
                                        onStartResize={startRecentResize}
                                        onReset={resetRecentCol}
                                        className="px-3 py-2.5 text-right font-medium"
                                      >
                                        Nett Sales
                                      </ResizableTh>
                                    </tr>
                                  </thead>
                                  <tbody className="p-table-body">
                                    {visibleRecentInvoices.map((inv, idx) => {
                                      const statusMeta = getInvoiceStatusMeta(inv);
                                      return (
                                        <tr
                                          key={`${inv.invNo}-${idx}`}
                                          title={`Status: ${getEnglishInvoiceStatusLabel(statusMeta.label)}`}
                                          onClick={() => setSelectedInvoice(inv)}
                                          onKeyDown={(e) => {
                                            if (e.key === "Enter" || e.key === " ") {
                                              e.preventDefault();
                                              setSelectedInvoice(inv);
                                            }
                                          }}
                                          tabIndex={0}
                                          className={["cursor-pointer", statusMeta.rowClass]
                                            .filter(Boolean)
                                            .join(" ")}
                                        >
                                          <td className="truncate px-3 py-2.5">
                                            <p className="p-t12 p-ink truncate font-medium tabular-nums">
                                              {inv.invNo}
                                            </p>
                                            <p className="p-t10 p-muted truncate tabular-nums">
                                              {inv.invDate}
                                            </p>
                                          </td>
                                          <td className="px-3 py-2.5">
                                            <p className="p-t12 p-ink truncate font-medium">
                                              {inv.clientName}
                                            </p>
                                            <p className="p-t11 p-muted truncate">
                                              {inv.projectName || "General"} · {inv.salesPerson}
                                            </p>
                                          </td>
                                          <td className="px-3 py-2.5">
                                            <span className="p-chip">{inv.product}</span>
                                          </td>
                                          <td className="p-t12 p-ink truncate px-3 py-2.5 text-right font-semibold tabular-nums">
                                            {formatIdr(inv.nettSales)}
                                          </td>
                                        </tr>
                                      );
                                    })}
                                    {visibleRecentInvoices.length === 0 && (
                                      <tr>
                                        <td
                                          colSpan={4}
                                          className="p-t12 p-muted px-4 py-12 text-center"
                                        >
                                          No invoices recorded for the selected period.
                                        </td>
                                      </tr>
                                    )}
                                  </tbody>
                                </table>
                              </div>

                              <div
                                className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-2.5"
                                style={{ borderColor: "var(--p-border)" }}
                              >
                                <InvoiceStatusLegend compact />
                              </div>
                            </div>

                            <div
                              className="p-t11 p-muted flex items-center justify-between border-t px-5 py-2.5"
                              style={{
                                borderColor: "var(--p-border)",
                                backgroundColor: "var(--p-surface-subtle)",
                              }}
                            >
                              <span className="tabular-nums">
                                {visibleRecentInvoices.length === metrics.invoiceCount
                                  ? `Showing ${visibleRecentInvoices.length} invoices`
                                  : `Showing latest ${visibleRecentInvoices.length} of ${metrics.invoiceCount} invoices`}
                              </span>
                            </div>
                          </section>
                        </div>

                        {/* Row 3: Cross-module Recent Operations & Activity */}
                        <RecentOperationsCard
                          missions={missionOrders}
                          orderMetaMap={orderMetaMap}
                          purchaseOrders={purchaseOrders}
                          invoices={data.invoices}
                          manualEntries={manualCashflowEntries}
                          onOpenTarget={handleOpenRecentOp}
                        />
                      </>
                    )}

                    {activeTab === "purchasing" && (
                      <PurchasingView
                        key={
                          deepLink?.tab === "purchasing"
                            ? `purchasing-dl-${deepLink.seq}`
                            : "purchasing"
                        }
                        orders={purchaseOrders}
                        lots={inventoryLots}
                        missions={missionOrders}
                        orderMetaMap={orderMetaMap}
                        initialSubTab={
                          deepLink?.tab === "purchasing"
                            ? deepLink.purchasingSubTab
                            : undefined
                        }
                        initialHistoryQuery={
                          deepLink?.tab === "purchasing"
                            ? deepLink.query
                            : undefined
                        }
                        prospects={prospects}
                        clientOverrides={clientOverrides}
                        periodScope={periodScope}
                        onPeriodScopeChange={setPeriodScope}
                        onSavePurchaseOrder={(draft) => {
                          savePurchaseOrderToStore(draft);
                        }}
                        onFulfillDraftRequest={(draftPoId, submittedDraft) =>
                          fulfillDraftRequestWithMissionSyncInStore(
                            draftPoId,
                            submittedDraft
                          )
                        }
                        onConfirmPurchaseArrival={(
                          poId,
                          deltaMap,
                          serialNumbersByLineId
                        ) =>
                          confirmPurchaseArrivalInStore(
                            poId,
                            deltaMap,
                            serialNumbersByLineId
                          )
                        }
                        onQcConfirmed={(missionId) => {
                          upsertOrderMeta(missionId, {
                            qcPassed: true,
                            qcPassedAt: new Date().toISOString(),
                          });
                        }}
                        onIssueSj={(missionId, deliveryPic) => {
                          const sjCount = Object.values(orderMetaMap).filter((m) =>
                            Boolean(m.sjNo)
                          ).length;
                          const existingMeta = orderMetaMap[missionId];
                          const existingSj = existingMeta?.sjNo;
                          const sjNo = existingSj || generateSjNo(sjCount);
                          const targetMission = missionOrders.find(
                            (m) => m.id === missionId
                          );
                          const prefilledSerials: Record<string, string[]> = {
                            ...(existingMeta?.assignedSerialNumbers ?? {}),
                          };
                          if (targetMission) {
                            const reservedForMission = inventoryLots.filter(
                              (l) =>
                                l.allocationStatus === "reserved" &&
                                l.reservedMissionId === missionId &&
                                (l.serialNumbers?.length ?? 0) > 0
                            );
                            for (const line of targetMission.lines) {
                              if (
                                line.kind !== "goods" ||
                                (prefilledSerials[line.id]?.length ?? 0) > 0
                              ) {
                                continue;
                              }
                              const matched = reservedForMission.filter(
                                (l) =>
                                  (line.reservedLotIds ?? []).includes(l.id) ||
                                  l.itemName.trim().toUpperCase() ===
                                    line.itemName.trim().toUpperCase()
                              );
                              const sns = Array.from(
                                new Set(
                                  matched.flatMap((l) => l.serialNumbers ?? [])
                                )
                              );
                              if (sns.length > 0) {
                                prefilledSerials[line.id] = sns;
                              }
                            }
                          }
                          upsertOrderMeta(missionId, {
                            sjNo,
                            sjIssuedAt: new Date().toISOString(),
                            deliveryPic: deliveryPic?.trim() || "",
                            assignedSerialNumbers:
                              Object.keys(prefilledSerials).length > 0
                                ? prefilledSerials
                                : undefined,
                          });
                          advanceMissionStatusInStore(missionId, "on_progress");
                          return sjNo;
                        }}
                        onMarkBeres={(missionId, handover) => {
                          const targetMission = missionOrders.find(
                            (m) => m.id === missionId
                          );
                          const existing = orderMetaMap[missionId];
                          const docType =
                            handover?.docType ??
                            (targetMission
                              ? inferHandoverDocType(targetMission.lines)
                              : "bast");
                          const needsBast = docType === "bast" || docType === "both";
                          const needsBasp = docType === "basp" || docType === "both";
                          const bastCount = Object.values(orderMetaMap).filter(
                            (m) => Boolean(m.bastNo)
                          ).length;
                          const baspCount = Object.values(orderMetaMap).filter(
                            (m) => Boolean(m.baspNo)
                          ).length;
                          const bastNo = needsBast
                            ? existing?.bastNo || generateBastNo(bastCount)
                            : "";
                          const baspNo = needsBasp
                            ? existing?.baspNo || generateBaspNo(baspCount)
                            : "";
                          const nowIso = new Date().toISOString();
                          upsertOrderMeta(missionId, {
                            deliveredAt: nowIso,
                            handoverDocType: docType,
                            bastNo,
                            baspNo,
                            handoverIssuedAt: nowIso,
                            handoverNotes: handover?.notes?.trim() || "",
                          });
                          advanceMissionStatusInStore(missionId, "completed");
                          return { bastNo, baspNo };
                        }}
                        onTogglePaymentStatus={(poId) => {
                          togglePurchasePaymentStatusInStore(poId);
                        }}
                        onOpenInventory={() => handleSelectTab("inventory")}
                      />
                    )}

                    {activeTab === "inventory" && (
                      <InventoryView
                        key={
                          deepLink?.tab === "inventory"
                            ? `inventory-dl-${deepLink.seq}`
                            : "inventory"
                        }
                        lots={inventoryLots}
                        initialQuery={
                          deepLink?.tab === "inventory"
                            ? deepLink.query
                            : undefined
                        }
                        onOpenPurchasing={() => handleSelectTab("purchasing")}
                        onUseLotInInvoice={(lot) => {
                          setPreselectedInventoryLot(lot);
                          setPreselectedMissionOrder(null);
                          setInitialInvoiceClientPreset(null);
                          setSavedBanner(null);
                          setSelectedInvoice(null);
                          setActiveTab("new-invoice");
                        }}
                        onRecordStockAdjustment={(adjDraft: StockAdjustmentDraft) =>
                          recordStockAdjustmentInStore(adjDraft)
                        }
                        onUpdateLotSellPrice={(lotId, defaultSellPrice) => {
                          updateInventoryLotSellPriceInStore(
                            lotId,
                            defaultSellPrice
                          );
                        }}
                        onReleaseReservedLot={(lot) => {
                          const res = releaseReservedLotAndSyncMissionInStore(
                            lot.id
                          );
                          return {
                            releasedLot: res.releasedLot,
                            syncedMissionNo: res.syncedMission?.missionNo,
                          };
                        }}
                      />
                    )}

                    {savedBanner &&
                      (activeTab === "invoices" ||
                        activeTab === "order-requests" ||
                        activeTab === "purchasing" ||
                        activeTab === "finance") && (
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
                          <span>{savedBanner}</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => setSavedBanner(null)}
                          aria-label="Dismiss notification"
                          className="p-muted hover:text-inherit"
                        >
                          <X size={14} weight="bold" aria-hidden="true" />
                        </button>
                      </div>
                    )}

                    {activeTab === "order-requests" && (
                      <OrderRequestsView
                        key={
                          initialClientPreset
                            ? `preset-${initialClientPreset.name}`
                            : deepLink?.tab === "order-requests"
                              ? `order-requests-dl-${deepLink.seq}`
                              : "order-requests"
                        }
                        data={data}
                        missions={missionOrders}
                        inventoryLots={inventoryLots}
                        prospects={prospects}
                        clientOverrides={clientOverrides}
                        orderMetaMap={orderMetaMap}
                        initialClientPreset={initialClientPreset}
                        initialQuery={
                          deepLink?.tab === "order-requests"
                            ? deepLink.query
                            : undefined
                        }
                        onClearInitialClientPreset={() => setInitialClientPreset(null)}
                        periodScope={periodScope}
                        onPeriodScopeChange={setPeriodScope}
                        onSaveMission={(draft, takeImmediately, metaPatch) => {
                          const mission = saveMissionOrderToStore(draft);
                          const sphCount = Object.values(orderMetaMap).filter((m) =>
                            Boolean(m.sphNo)
                          ).length;
                          const sphNo = generateSphNo(sphCount, draft.requestDate);
                          upsertOrderMeta(mission.id, {
                            sphNo,
                            sphStatus: takeImmediately ? "po_received" : "draft",
                            poReceivedAt: takeImmediately
                              ? new Date().toISOString()
                              : "",
                            ...(metaPatch
                              ? {
                                  workflowType: metaPatch.workflowType,
                                  estimatedCogs: metaPatch.estimatedCogs,
                                  estimatedMarginPct:
                                    metaPatch.estimatedMarginPct,
                                  marginApprovalStatus:
                                    metaPatch.marginApprovalStatus,
                                  marginApprovedAt: "",
                                  marginRejectionNote: "",
                                }
                              : {}),
                          });
                          if (!takeImmediately) {
                            return {
                              mission,
                              reservedLineCount: 0,
                              shortfallLineCount: 0,
                            };
                          }
                          promoteProspectToClient(draft.clientName);
                          const res = approveAndTakeMissionOrderInStore(
                            mission.id
                          );
                          return {
                            mission: res.updatedMission ?? mission,
                            createdDraftPoNo: res.createdDraftPo?.poNo,
                            reservedLineCount: res.reservedLineCount,
                            shortfallLineCount: res.shortfallLineCount,
                          };
                        }}
                        onUpdateMission={(missionId, draft, metaPatch) => {
                          const existingMeta = orderMetaMap[missionId];
                          const existingMission = missionOrders.find(
                            (m) => m.id === missionId
                          );
                          const res = updateMissionOrderInStore(missionId, draft);
                          const metaUpdate: Partial<
                            Omit<
                              ReturnType<typeof getOrderMetaSnapshot>[string],
                              "missionId"
                            >
                          > = {};
                          if (
                            existingMission?.status === "draft" &&
                            existingMeta?.sphStatus === "sent"
                          ) {
                            metaUpdate.revisedCount =
                              (existingMeta.revisedCount ?? 0) + 1;
                            metaUpdate.revisedAt = new Date().toISOString();
                          }
                          if (metaPatch) {
                            metaUpdate.workflowType = metaPatch.workflowType;
                            metaUpdate.estimatedCogs = metaPatch.estimatedCogs;
                            metaUpdate.estimatedMarginPct =
                              metaPatch.estimatedMarginPct;
                            metaUpdate.marginApprovalStatus =
                              metaPatch.marginApprovalStatus;
                            if (metaPatch.marginApprovalStatus === "not_required") {
                              metaUpdate.marginApprovedAt = "";
                              metaUpdate.marginRejectionNote = "";
                            }
                          }
                          if (Object.keys(metaUpdate).length > 0) {
                            upsertOrderMeta(missionId, metaUpdate);
                          }
                          return {
                            mission: res.updatedMission,
                            createdDraftPoNo: res.createdDraftPo?.poNo,
                            reservedLineCount: res.reservedLineCount,
                            shortfallLineCount: res.shortfallLineCount,
                          };
                        }}
                        onApproveMargin={(missionId) => {
                          approveOrderMargin(missionId);
                          setSavedBanner(
                            "Quotation margin approved. Sending Quotation & Receive Client PO are now unlocked."
                          );
                        }}
                        onRejectMargin={(missionId, reason) => {
                          rejectOrderMargin(missionId, reason);
                          setSavedBanner(
                            "Quotation margin rejected. Revise pricing or COGS to proceed."
                          );
                        }}
                        onCancelMission={(missionId) => {
                          cancelMissionOrderInStore(missionId);
                        }}
                        onSendSph={(missionId) => {
                          const existing = orderMetaMap[missionId];
                          const sphCount = Object.values(orderMetaMap).filter((m) =>
                            Boolean(m.sphNo)
                          ).length;
                          upsertOrderMeta(missionId, {
                            sphNo: existing?.sphNo || generateSphNo(sphCount),
                            sphStatus: "sent",
                            sphSentAt: new Date().toISOString(),
                          });
                        }}
                        onReceiveClientPo={(missionId, clientPoNo) => {
                          const current = getMissionOrdersSnapshot();
                          const target = current.find((m) => m.id === missionId);
                          if (target && clientPoNo.trim()) {
                            persistMissionOrders(
                              current.map((m) =>
                                m.id === missionId
                                  ? { ...m, clientPoNo: clientPoNo.trim() }
                                  : m
                              )
                            );
                            promoteProspectToClient(target.clientName);
                          }
                          upsertOrderMeta(missionId, {
                            sphStatus: "po_received",
                            poReceivedAt: new Date().toISOString(),
                          });
                        }}
                        onTakeMission={(missionId) => {
                          const res = approveAndTakeMissionOrderInStore(
                            missionId
                          );
                          return {
                            createdDraftPoNo: res.createdDraftPo?.poNo,
                            reservedLineCount: res.reservedLineCount,
                            shortfallLineCount: res.shortfallLineCount,
                          };
                        }}
                        onOpenPurchasing={() => handleSelectTab("purchasing")}
                      />
                    )}

                    {activeTab === "invoices" && (
                      <InvoicesView
                        key={invoiceSearchQuery || "all"}
                        invoices={metrics.filteredInvoices}
                        category={category}
                        initialQuery={invoiceSearchQuery}
                        onCategoryChange={setCategory}
                        onCreateInvoice={() => {
                          setSavedBanner(null);
                          setSelectedInvoice(null);
                          setPreselectedInventoryLot(null);
                          setPreselectedMissionOrder(null);
                          setActiveTab("new-invoice");
                        }}
                        onSelectInvoice={(inv) => setSelectedInvoice(inv)}
                      />
                    )}

                    {activeTab === "new-invoice" && (
                      <InvoiceFormView
                        key={
                          preselectedMissionOrder?.id ??
                          preselectedInventoryLot?.id ??
                          (initialInvoiceClientPreset
                            ? `client-${initialInvoiceClientPreset.name}`
                            : "new-invoice")
                        }
                        data={data}
                        inventoryLots={inventoryLots}
                        preselectedLot={preselectedInventoryLot}
                        completedMissions={completedMissionOrders}
                        preselectedMission={preselectedMissionOrder}
                        prospects={prospects}
                        clientOverrides={clientOverrides}
                        initialClientPreset={initialInvoiceClientPreset}
                        onClearInitialClientPreset={() =>
                          setInitialInvoiceClientPreset(null)
                        }
                        onSaveDraft={(draft: InvoiceDraft) => {
                          const created = buildInvoiceRecordFromDraft(
                            draft,
                            data.invoices.length
                          );
                          recordCustomerHistory(draft.customer, draft.invoiceDate);
                          const invImpact = recordInvoiceInventoryImpactInStore(
                            draft.lines,
                            created.invNo,
                            created.invDate,
                            {
                              missionOrderId:
                                draft.missionOrderId || undefined,
                            }
                          );
                          if (draft.missionOrderId) {
                            markMissionInvoicedInStore(
                              draft.missionOrderId,
                              created.invNo
                            );
                          }

                          const nextList = [created, ...customInvoices];
                          customInvoicesMemoryFallback = nextList;
                          try {
                            window.localStorage.setItem(
                              CUSTOM_INVOICES_STORAGE_KEY,
                              JSON.stringify(nextList)
                            );
                          } catch {
                            // Fallback relies on customInvoicesMemoryFallback
                          }
                          window.dispatchEvent(new Event(CUSTOM_INVOICES_EVENT));

                          const nextDetails: StoredCustomInvoice[] = [
                            { record: created, draft },
                            ...customInvoiceDetails.filter(
                              (entry) => entry.record.invNo !== created.invNo
                            ),
                          ];
                          customDetailsMemoryFallback = nextDetails;
                          try {
                            window.localStorage.setItem(
                              CUSTOM_INVOICE_DETAILS_STORAGE_KEY,
                              JSON.stringify(nextDetails)
                            );
                          } catch {
                            // Fallback relies on customDetailsMemoryFallback
                          }
                          window.dispatchEvent(
                            new Event(CUSTOM_INVOICE_DETAILS_EVENT)
                          );

                          setCategory("ALL");
                          setInvoiceSearchQuery("");
                          setPreselectedInventoryLot(null);
                          setPreselectedMissionOrder(null);
                          setInitialInvoiceClientPreset(null);
                          const stockParts: string[] = [];
                          if (invImpact.deductedCount > 0) {
                            stockParts.push(
                              `${invImpact.deductedCount} inventory stock lot(s) deducted`
                            );
                          }
                          if (invImpact.manualRecordedCount > 0) {
                            stockParts.push(
                              `${invImpact.manualRecordedCount} manual item(s) logged to Inventory`
                            );
                          }
                          const stockSuffix =
                            stockParts.length > 0
                              ? ` · ${stockParts.join(", ")}`
                              : "";
                          setSavedBanner(
                            `Invoice ${created.invNo} for ${created.clientName} (${formatIdr(created.totalPiutang)}) saved${stockSuffix}.`
                          );
                          setSelectedInvoice(null);
                          setActiveTab("invoices");
                        }}
                        onDiscard={() => {
                          setPreselectedInventoryLot(null);
                          setPreselectedMissionOrder(null);
                          setInitialInvoiceClientPreset(null);
                          setSelectedInvoice(null);
                          setActiveTab("invoices");
                        }}
                      />
                    )}

                    {activeTab === "sales" && !selectedSalesDetail && (
                      <SalesTargetsView
                        data={data}
                        purchaseOrders={purchaseOrders}
                        periodScope={periodScope}
                        customDraftMap={customDraftByInvNo}
                        onSelectSalesPerson={(salesName) =>
                          setSelectedSalesDetail(salesName)
                        }
                        onSelectInvoice={(inv) => setSelectedInvoice(inv)}
                        onOpenPurchasing={() => handleSelectTab("purchasing")}
                      />
                    )}

                    {activeTab === "sales-overview" && (
                      <div className="space-y-4">
                        <SalesOverviewCharts
                          missions={missionOrders}
                          orderMetaMap={orderMetaMap}
                          periodScope={periodScope}
                        />
                        <ClientAnalyticsCharts
                          invoices={metrics.filteredInvoices}
                          category={category}
                        />
                      </div>
                    )}

                    {activeTab === "clients" && (
                      <ClientsView
                        invoices={metrics.filteredInvoices}
                        category={category}
                        hideCharts
                        onCategoryChange={setCategory}
                        prospects={prospects}
                        clientOverrides={clientOverrides}
                        onAddProspect={(input) => {
                          addProspectToStore(input);
                        }}
                        onUpdateProspect={(id, patch) => {
                          updateProspectInStore(id, patch);
                        }}
                        onSaveClientOverride={(clientName, patch) => {
                          upsertClientOverride(clientName, patch);
                        }}
                        onCreateSphForClient={(clientName, division, address) => {
                          setInitialClientPreset({
                            name: clientName,
                            division,
                            address,
                          });
                          setActiveTab("order-requests");
                        }}
                        onCreateInvoiceForClient={(
                          clientName,
                          division,
                          address
                        ) => {
                          setInitialInvoiceClientPreset({
                            name: clientName,
                            division,
                            address,
                          });
                          setPreselectedInventoryLot(null);
                          setPreselectedMissionOrder(null);
                          setSavedBanner(null);
                          setSelectedInvoice(null);
                          setActiveTab("new-invoice");
                        }}
                      />
                    )}

                    {activeTab === "hr" && (
                      <EmployeesGridView
                        employees={employees}
                        onSelectEmployee={(emp) => setSelectedEmployee(emp)}
                        onAddEmployee={(draft) => {
                          addEmployeeToStore(draft);
                        }}
                      />
                    )}

                    {activeTab === "hr-presences" && (
                      <PresencesTableView
                        presences={presences}
                        defaultDate={todayIso}
                        onSelectEmployeeById={handleSelectEmployeeById}
                      />
                    )}

                    {activeTab === "hr-overtime" && (
                      <OvertimeRequestsTableView
                        requests={scopedOvertimeRequests}
                        employees={employees}
                        onCreateRequest={(draft, employee) => {
                          addOvertimeRequestToStore(draft, employee);
                        }}
                        onUpdateStatus={(requestId, status) => {
                          updateOvertimeRequestStatusInStore(requestId, status);
                        }}
                        onSelectEmployeeById={handleSelectEmployeeById}
                      />
                    )}

                    {(activeTab === "finance" || activeTab === "finance-overview") && (
                      <FinanceView
                        key={
                          activeTab === "finance" && deepLink?.tab === "finance"
                            ? `finance-dl-${deepLink.seq}`
                            : activeTab
                        }
                        data={data}
                        purchaseOrders={purchaseOrders}
                        missions={missionOrders}
                        orderMetaMap={orderMetaMap}
                        prospects={prospects}
                        clientOverrides={clientOverrides}
                        manualEntries={manualCashflowEntries}
                        viewMode={
                          activeTab === "finance-overview"
                            ? "overview"
                            : "operations"
                        }
                        initialPanel={
                          activeTab === "finance" && deepLink?.tab === "finance"
                            ? deepLink.financePanel
                            : undefined
                        }
                        hideCharts={DEMO_HIDE_CHARTS}
                        periodScope={periodScope}
                        onPeriodScopeChange={setPeriodScope}
                        onSelectInvoice={(inv) => setSelectedInvoice(inv)}
                        onTogglePurchasePaid={(poId) => {
                          togglePurchasePaymentStatusInStore(poId);
                        }}
                        onConfirmOrderBeres={(missionId) => {
                          upsertOrderMeta(missionId, {
                            financeConfirmedAt: new Date().toISOString(),
                          });
                        }}
                        onIssueInvoiceFromMission={(mission) => {
                          setPreselectedMissionOrder(mission);
                          setPreselectedInventoryLot(null);
                          setInitialInvoiceClientPreset(null);
                          setSavedBanner(null);
                          setSelectedInvoice(null);
                          setActiveTab("new-invoice");
                        }}
                        onAddManualCashflow={(draft) => {
                          addManualCashflowEntry(draft);
                          setSavedBanner(
                            `Manual Cash ${draft.type === "in" ? "In" : "Out"} recorded: ${draft.description} (${formatIdr(draft.amount)}).`
                          );
                        }}
                        onUpdateManualCashflow={(id, draft) => {
                          updateManualCashflowEntry(id, draft);
                          setSavedBanner(
                            `Manual Cash ${draft.type === "in" ? "In" : "Out"} updated: ${draft.description}.`
                          );
                        }}
                        onDeleteManualCashflow={(id) => {
                          deleteManualCashflowEntry(id);
                          setSavedBanner("Manual cashflow entry removed.");
                        }}
                      />
                    )}

                    {activeTab === "account" && <AccountView />}

                    {activeTab === "master-admin" && (
                      <MasterAdminView
                        config={masterAdminConfig}
                        seedSalesQuotas={seedSalesQuotas}
                        onChange={saveMasterAdminConfig}
                        onReset={resetMasterAdminConfig}
                      />
                    )}
                  </>
                )}
              </div>
            </PortalViewTransition>
          </main>
          </div>
        </ChartFullscreenWorkspace>
      </div>
    </PortalMotionProvider>
  );
}