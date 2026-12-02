"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
import {
  ArrowLeft,
  ArrowSquareOut,
  ArrowUpRight,
  Buildings,
  ChartBar,
  CheckCircle,
  Cpu,
  DownloadSimple,
  FilePlus,
  List,
  Receipt,
  RocketLaunch,
  ShareNetwork,
  SidebarSimple,
  SignOut,
  SlidersHorizontal,
  SquaresFour,
  Truck,
  User,
  Wrench,
  X,
} from "@phosphor-icons/react";
import { BrandLogo } from "@/components/layout/BrandLogo";
import {
  buildInvoiceRecordFromDraft,
  buildInvoicesCsv,
  computeDashboardMetrics,
  formatCompactIdr,
  formatIdr,
  formatPercent,
  getInvoiceStatusMeta,
  getPortalData,
  getUpcomingDueInvoices,
  invoiceDraftSchema,
  invoiceRecordSchema,
  type CategoryFilter,
  type DivisionCode,
  type InvoiceDraft,
  type InvoiceRecord,
  type StoredCustomInvoice,
} from "@/lib/portal/data";
import { z } from "zod";
import { DivisionDashboard } from "./DivisionDashboard";
import { InvoiceDetailView } from "./InvoiceDetailView";
import { InvoiceFormView } from "./InvoiceFormView";
import {
  AnimatePresence,
  PORTAL_EASE,
  PORTAL_STAGGER_CONTAINER,
  PORTAL_STAGGER_ITEM,
  PortalMotionProvider,
  PortalViewTransition,
  m,
} from "./PortalMotion";
import { ResizableTh, TableColGroup, useResizableColumns } from "./ResizableTable";
import { SalesActivityChart, SalesHeatmap, TargetGauge } from "./SalesCharts";
import { SalesDetailView } from "./SalesDetailView";
import {
  AccountView,
  ClientsView,
  FleetTaxView,
  InvoiceStatusLegend,
  InvoicesView,
  SalesTargetsView,
} from "./PortalSubViews";

type PortalTab =
  | "dashboard"
  | "invoices"
  | "new-invoice"
  | "sales"
  | "fleet"
  | "clients"
  | "account";

const MAIN_NAV: Array<{
  id: PortalTab;
  label: string;
  icon: typeof SquaresFour;
}> = [
  { id: "dashboard", label: "Dasbor", icon: SquaresFour },
  { id: "invoices", label: "Invoice", icon: Receipt },
  { id: "new-invoice", label: "Buat Invoice", icon: FilePlus },
  { id: "sales", label: "Sales & Target", icon: ChartBar },
  { id: "fleet", label: "Armada & Pajak", icon: Truck },
  { id: "clients", label: "Klien", icon: Buildings },
];

const DIVISION_NAV: Array<{
  id: DivisionCode;
  label: string;
  icon: typeof Cpu;
}> = [
  { id: "ICT", label: "Divisi ICT", icon: Cpu },
  { id: "MS", label: "Divisi MS", icon: Wrench },
  { id: "FOA", label: "Divisi FOA", icon: ShareNetwork },
];

const TAB_TITLES: Record<PortalTab, { title: string; subtitle: string }> = {
  dashboard: {
    title: "Dasbor",
    subtitle: "Ringkasan rekap penjualan & analitik IT-Com Net",
  },
  invoices: {
    title: "Invoice",
    subtitle: "Daftar lengkap invoice ICT, Managed Service, dan FOA",
  },
  "new-invoice": {
    title: "Buat Invoice",
    subtitle: "Formulir pencatatan invoice baru untuk tim keuangan & sales",
  },
  sales: {
    title: "Sales & Target",
    subtitle: "Target individu tim sales dan periode cut-off bulanan",
  },
  fleet: {
    title: "Armada & Pajak",
    subtitle: "Rekap biaya servis, BBM, e-toll, dan pajak kendaraan operasional",
  },
  clients: {
    title: "Klien",
    subtitle: "Ringkasan omzet dan piutang per entitas klien",
  },
  account: {
    title: "Akun",
    subtitle: "Informasi sesi portal staf dan kesiapan integrasi backend",
  },
};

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

export function PortalDashboard() {
  const baseData = useMemo(() => getPortalData(), []);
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
  const customDraftByInvNo = useMemo(() => {
    const map = new Map<string, InvoiceDraft>();
    for (const item of customInvoiceDetails) {
      if (item.draft) {
        map.set(item.record.invNo, item.draft);
      }
    }
    return map;
  }, [customInvoiceDetails]);
  const data = useMemo(
    () =>
      customInvoices.length > 0
        ? { ...baseData, invoices: [...customInvoices, ...baseData.invoices] }
        : baseData,
    [baseData, customInvoices]
  );
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<PortalTab>("dashboard");
  const [category, setCategory] = useState<CategoryFilter>("ALL");
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);
  const [selectedSalesDetail, setSelectedSalesDetail] = useState<string | null>(
    null
  );
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceRecord | null>(
    null
  );
  const [recentPanelMode, setRecentPanelMode] = useState<"recent" | "due">(
    "recent"
  );
  const [invoiceSearchQuery, setInvoiceSearchQuery] = useState("");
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
    startResize: startRecentResize,
    resetColumn: resetRecentCol,
  } = useResizableColumns([155, 275, 92, 145]);

  const metrics = useMemo(
    () => computeDashboardMetrics(data, category, selectedMonth),
    [data, category, selectedMonth]
  );

  const upcomingDueInvoices = useMemo(
    () => getUpcomingDueInvoices(data.invoices, customDraftByInvNo, category),
    [data.invoices, customDraftByInvNo, category]
  );

  const netCompact = formatCompactIdr(metrics.totalNettSales);
  const recCompact = formatCompactIdr(metrics.totalDiterima);
  const cashOutCompact = formatCompactIdr(metrics.cashOutFleetTotal);

  function handleExportCsv() {
    const csv = buildInvoicesCsv(metrics.filteredInvoices);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `itcom-sales-recap-2026-${category.toLowerCase()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  function handleSelectTab(tab: PortalTab) {
    setActiveTab(tab);
    setSelectedSalesDetail(null);
    setSelectedInvoice(null);
    setInvoiceSearchQuery("");
    if (tab === "dashboard") {
      setCategory("ALL");
      setSelectedMonth(null);
    }
    setMobileMenuOpen(false);
  }

  function handleSelectDivision(division: DivisionCode) {
    setCategory(division);
    setSelectedMonth(null);
    setSelectedSalesDetail(null);
    setSelectedInvoice(null);
    setInvoiceSearchQuery("");
    setActiveTab("dashboard");
    setMobileMenuOpen(false);
  }

  function handleOpenInvoicesForSales(salesName: string) {
    setSelectedSalesDetail(null);
    setSelectedInvoice(null);
    setCategory("ALL");
    setInvoiceSearchQuery(salesName);
    setActiveTab("invoices");
  }

  const divisionCounts: Record<DivisionCode, number> = useMemo(
    () => ({
      ICT: data.invoices.filter((i) => i.product === "ICT").length,
      MS: data.invoices.filter((i) => i.product === "MS").length,
      FOA: data.invoices.filter((i) => i.product === "FOA").length,
    }),
    [data.invoices]
  );

  function renderSidebarContent(isCollapsed: boolean, variant: "desktop" | "mobile") {
    const indicatorLayoutId = `portal-nav-indicator-${variant}`;

    return (
      <div className="flex h-full flex-col py-5">
        {/* Brand header (fixed) */}
        <div
          className={`flex shrink-0 ${
            isCollapsed
              ? "flex-col items-center gap-2.5 px-3 pb-3"
              : "items-center justify-between px-5 pb-4"
          }`}
        >
          <div className="flex items-center gap-2.5 overflow-hidden">
            <BrandLogo eager showName={false} />
            {!isCollapsed && (
              <span className="p-t18 p-ink whitespace-nowrap font-bold tracking-tight">
                IT-Com
              </span>
            )}
          </div>
          {variant === "desktop" ? (
            <button
              type="button"
              onClick={toggleSidebarCollapsed}
              aria-label={isCollapsed ? "Perluas sidebar" : "Kecilkan sidebar"}
              title={isCollapsed ? "Perluas sidebar" : "Kecilkan sidebar"}
              className="p-sidebar-toggle shrink-0"
            >
              <SidebarSimple
                size={15}
                weight={isCollapsed ? "fill" : "regular"}
                aria-hidden="true"
              />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Tutup menu"
              className="p-btn-circle inline-flex lg:hidden"
            >
              <X size={16} aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Single scrollable navigation container (Menu Utama + Divisi + Lainnya) */}
        <div
          onScroll={() => {
            if (hoveredTooltip) setHoveredTooltip(null);
          }}
          className={`min-h-0 flex-1 overflow-y-auto py-1 ${
            isCollapsed ? "px-3" : "px-4"
          }`}
        >
          {/* Menu Utama */}
          <nav aria-label="Menu utama portal">
            {!isCollapsed && (
              <p className="p-t11 p-muted px-3 font-medium">Menu Utama</p>
            )}
            <ul className={`${isCollapsed ? "" : "mt-2"} space-y-1`}>
              {MAIN_NAV.map((item) => {
                const Icon = item.icon;
                const isActive =
                  item.id === "dashboard"
                    ? activeTab === "dashboard" && category === "ALL"
                    : activeTab === item.id;
                const badge =
                  item.id === "invoices"
                    ? data.invoices.length
                    : item.id === "fleet"
                      ? data.fleetRecords.length
                      : null;

                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectTab(item.id)}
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
                      data-collapsed={isCollapsed}
                      aria-label={
                        badge !== null ? `${item.label} (${badge})` : item.label
                      }
                      aria-current={isActive ? "page" : undefined}
                      className="p-nav-item"
                    >
                      {isActive && (
                        <m.span
                          layoutId={indicatorLayoutId}
                          transition={{ duration: 0.18, ease: PORTAL_EASE }}
                          className="p-nav-indicator"
                          aria-hidden="true"
                        />
                      )}
                      <span className="flex items-center gap-2.5 whitespace-nowrap">
                        <Icon
                          size={18}
                          weight={isActive ? "fill" : "regular"}
                          style={{
                            color: isActive ? "var(--p-accent)" : "var(--p-muted)",
                          }}
                          aria-hidden="true"
                        />
                        {!isCollapsed && <span>{item.label}</span>}
                      </span>
                      {!isCollapsed && badge !== null && (
                        <span className="p-chip tabular-nums">{badge}</span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* Divisi */}
          <div className="p-divider mt-4 border-t pt-4">
            {!isCollapsed && (
              <p className="p-t11 p-muted px-3 font-medium">Divisi</p>
            )}
            <ul className={`${isCollapsed ? "" : "mt-2"} space-y-1`}>
              {DIVISION_NAV.map((div) => {
                const Icon = div.icon;
                const isActive =
                  activeTab === "dashboard" && category === div.id;
                const divCount = divisionCounts[div.id];

                return (
                  <li key={div.id}>
                    <button
                      type="button"
                      onClick={() => handleSelectDivision(div.id)}
                      onMouseEnter={(e) =>
                        isCollapsed &&
                        showNavTooltip(e.currentTarget, div.label, divCount)
                      }
                      onMouseLeave={() => isCollapsed && setHoveredTooltip(null)}
                      onFocus={(e) =>
                        isCollapsed &&
                        showNavTooltip(e.currentTarget, div.label, divCount)
                      }
                      onBlur={() => isCollapsed && setHoveredTooltip(null)}
                      data-active={isActive}
                      data-collapsed={isCollapsed}
                      aria-label={`${div.label} (${divCount})`}
                      aria-current={isActive ? "page" : undefined}
                      className="p-nav-item"
                    >
                      {isActive && (
                        <m.span
                          layoutId={indicatorLayoutId}
                          transition={{ duration: 0.18, ease: PORTAL_EASE }}
                          className="p-nav-indicator"
                          aria-hidden="true"
                        />
                      )}
                      <span className="flex items-center gap-2.5 whitespace-nowrap">
                        <Icon
                          size={18}
                          weight={isActive ? "fill" : "regular"}
                          style={{
                            color: isActive ? "var(--p-accent)" : "var(--p-muted)",
                          }}
                          aria-hidden="true"
                        />
                        {!isCollapsed && <span>{div.label}</span>}
                      </span>
                      {!isCollapsed && (
                        <span className="p-chip tabular-nums">{divCount}</span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Lainnya */}
          <div className="p-divider mt-4 border-t pt-4">
            {!isCollapsed && (
              <p className="p-t11 p-muted px-3 font-medium">Lainnya</p>
            )}
            <ul className={`${isCollapsed ? "" : "mt-2"} space-y-1`}>
              <li>
                <button
                  type="button"
                  onClick={() => handleSelectTab("account")}
                  onMouseEnter={(e) =>
                    isCollapsed && showNavTooltip(e.currentTarget, "Akun")
                  }
                  onMouseLeave={() => isCollapsed && setHoveredTooltip(null)}
                  onFocus={(e) =>
                    isCollapsed && showNavTooltip(e.currentTarget, "Akun")
                  }
                  onBlur={() => isCollapsed && setHoveredTooltip(null)}
                  data-active={activeTab === "account"}
                  data-collapsed={isCollapsed}
                  aria-label="Akun"
                  aria-current={activeTab === "account" ? "page" : undefined}
                  className="p-nav-item"
                >
                  {activeTab === "account" && (
                    <m.span
                      layoutId={indicatorLayoutId}
                      transition={{ duration: 0.18, ease: PORTAL_EASE }}
                      className="p-nav-indicator"
                      aria-hidden="true"
                    />
                  )}
                  <span className="flex items-center gap-2.5 whitespace-nowrap">
                    <User
                      size={18}
                      weight={activeTab === "account" ? "fill" : "regular"}
                      style={{
                        color:
                          activeTab === "account"
                            ? "var(--p-accent)"
                            : "var(--p-muted)",
                      }}
                      aria-hidden="true"
                    />
                    {!isCollapsed && <span>Akun</span>}
                  </span>
                </button>
              </li>
              <li>
                <Link
                  href="/"
                  onMouseEnter={(e) =>
                    isCollapsed &&
                    showNavTooltip(e.currentTarget, "Situs Publik")
                  }
                  onMouseLeave={() => isCollapsed && setHoveredTooltip(null)}
                  onFocus={(e) =>
                    isCollapsed &&
                    showNavTooltip(e.currentTarget, "Situs Publik")
                  }
                  onBlur={() => isCollapsed && setHoveredTooltip(null)}
                  data-collapsed={isCollapsed}
                  aria-label="Situs Publik"
                  className="p-nav-item"
                >
                  <span className="flex items-center gap-2.5 whitespace-nowrap">
                    <ArrowSquareOut
                      size={18}
                      style={{ color: "var(--p-muted)" }}
                      aria-hidden="true"
                    />
                    {!isCollapsed && <span>Situs Publik</span>}
                  </span>
                </Link>
              </li>
              <li>
                <Link
                  href="/login"
                  onMouseEnter={(e) =>
                    isCollapsed && showNavTooltip(e.currentTarget, "Keluar")
                  }
                  onMouseLeave={() => isCollapsed && setHoveredTooltip(null)}
                  onFocus={(e) =>
                    isCollapsed && showNavTooltip(e.currentTarget, "Keluar")
                  }
                  onBlur={() => isCollapsed && setHoveredTooltip(null)}
                  data-collapsed={isCollapsed}
                  aria-label="Keluar"
                  className="p-nav-item"
                >
                  <span className="flex items-center gap-2.5 whitespace-nowrap">
                    <SignOut
                      size={18}
                      style={{ color: "var(--p-muted)" }}
                      aria-hidden="true"
                    />
                    {!isCollapsed && <span>Keluar</span>}
                  </span>
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom pastel summary card (fixed; icon-only compact trigger when minimized) */}
        <div className={`shrink-0 pt-3 ${isCollapsed ? "px-3" : "px-4"}`}>
          {isCollapsed ? (
            <button
              type="button"
              onClick={() => handleSelectTab("sales")}
              onMouseEnter={(e) =>
                showNavTooltip(
                  e.currentTarget,
                  "Rekap Target FY 2026",
                  formatPercent(metrics.targetProgressRatio)
                )
              }
              onMouseLeave={() => setHoveredTooltip(null)}
              onFocus={(e) =>
                showNavTooltip(
                  e.currentTarget,
                  "Rekap Target FY 2026",
                  formatPercent(metrics.targetProgressRatio)
                )
              }
              onBlur={() => setHoveredTooltip(null)}
              aria-label={`Rekap Target FY 2026: ${formatPercent(metrics.targetProgressRatio)}`}
              className="p-sidebar-promo-compact"
            >
              <span
                className="flex h-7 w-7 items-center justify-center rounded-full"
                style={{
                  backgroundColor: "var(--p-ink)",
                  color: "var(--p-surface)",
                  borderRadius: "9999px",
                }}
                aria-hidden="true"
              >
                <RocketLaunch size={14} weight="fill" />
              </span>
            </button>
          ) : (
            <div className="p-sidebar-promo">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="p-t14 p-ink font-semibold leading-snug">
                    Rekap Target
                    <br />
                    FY 2026
                  </p>
                </div>
                <span
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                  style={{
                    backgroundColor: "var(--p-ink)",
                    color: "var(--p-surface)",
                    borderRadius: "9999px",
                  }}
                  aria-hidden="true"
                >
                  <RocketLaunch size={15} weight="fill" />
                </span>
              </div>
              <p className="p-t11 p-charcoal mt-2">
                Tercapai {formatPercent(metrics.targetProgressRatio)} dari target Rp 12 M.
              </p>
              <button
                type="button"
                onClick={() => handleSelectTab("sales")}
                className="p-promo-btn mt-3"
              >
                <span>Lihat Target</span>
                <ArrowUpRight size={13} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  const mainViewKey = `${activeTab}:${category}:${selectedSalesDetail ?? ""}:${selectedInvoice?.invNo ?? ""}`;

  return (
    <PortalMotionProvider>
      <div className="flex min-h-dvh overflow-x-clip lg:h-dvh lg:overflow-hidden">
        {/* Desktop Sidebar (fixed height, never scrolls with main content) */}
        <m.aside
          initial={false}
          animate={{ width: sidebarCollapsed ? 76 : 252 }}
          transition={{ duration: 0.22, ease: PORTAL_EASE }}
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
                transition={{ duration: 0.18 }}
                className="fixed inset-0"
                style={{ backgroundColor: "rgba(17, 24, 39, 0.35)" }}
                onClick={() => setMobileMenuOpen(false)}
                aria-hidden="true"
              />
              <m.aside
                initial={{ x: -260 }}
                animate={{ x: 0 }}
                exit={{ x: -260 }}
                transition={{ duration: 0.22, ease: PORTAL_EASE }}
                className="p-sidebar relative z-10 h-full w-[260px] overflow-hidden"
              >
                {renderSidebarContent(false, "mobile")}
              </m.aside>
            </div>
          )}
        </AnimatePresence>

      {/* Main Content (scrolls independently on desktop) */}
      <div className="flex min-w-0 flex-1 flex-col lg:overflow-y-auto">
        {/* Top Header */}
        <header className="p-topbar px-4 pt-5 pb-3 sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-[1380px] flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Buka menu navigasi portal"
                className="p-btn-circle inline-flex lg:hidden"
              >
                <List size={18} aria-hidden="true" />
              </button>
              {selectedInvoice ? (
                <button
                  type="button"
                  onClick={() => setSelectedInvoice(null)}
                  aria-label="Kembali dari detail invoice"
                  className="p-btn-circle inline-flex"
                >
                  <ArrowLeft size={16} aria-hidden="true" />
                </button>
              ) : (
                activeTab === "dashboard" &&
                selectedSalesDetail && (
                  <button
                    type="button"
                    onClick={() => setSelectedSalesDetail(null)}
                    aria-label={`Kembali ke divisi ${category === "ALL" ? "ICT" : category}`}
                    className="p-btn-circle inline-flex"
                  >
                    <ArrowLeft size={16} aria-hidden="true" />
                  </button>
                )
              )}
              <div>
                <h1 className="p-t22 p-ink font-semibold">
                  {selectedInvoice
                    ? "Detail Invoice"
                    : activeTab === "dashboard" && selectedSalesDetail
                      ? "Detail Sales"
                      : TAB_TITLES[activeTab].title}
                </h1>
                <p className="p-t12 p-muted mt-0.5">
                  {selectedInvoice
                    ? `Invoice ${selectedInvoice.invNo} · ${selectedInvoice.clientName}`
                    : activeTab === "dashboard" && selectedSalesDetail
                      ? `Divisi ${category === "ALL" ? "ICT" : category} · Ringkasan performa ${selectedSalesDetail}`
                      : TAB_TITLES[activeTab].subtitle}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Primary Export pill button (vivid orange, white text, matching Salesa) */}
              <m.button
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={handleExportCsv}
                className="p-btn-export"
              >
                <DownloadSimple size={15} weight="bold" aria-hidden="true" />
                <span>Export</span>
              </m.button>

              {/* Two circular utility buttons matching Salesa header */}
              <m.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => {
                  setSelectedInvoice(null);
                  setActiveTab("invoices");
                }}
                aria-label="Lihat daftar invoice"
                className="p-btn-circle hidden sm:inline-flex"
              >
                <Receipt size={16} aria-hidden="true" />
              </m.button>
              <m.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => setActiveTab("sales")}
                aria-label="Pengaturan target sales"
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
              {selectedInvoice ? (
                <InvoiceDetailView
                  invoice={selectedInvoice}
                  draft={customDraftByInvNo.get(selectedInvoice.invNo)}
                  onBack={() => setSelectedInvoice(null)}
                />
              ) : (
                <>
              {activeTab === "dashboard" && selectedSalesDetail && (
                <SalesDetailView
                  key={selectedSalesDetail}
                  data={data}
                  salesPerson={selectedSalesDetail}
                  onOpenInvoicesForSales={handleOpenInvoicesForSales}
                  onSelectInvoice={(inv) => setSelectedInvoice(inv)}
                />
              )}

              {activeTab === "dashboard" &&
                !selectedSalesDetail &&
                category !== "ALL" && (
                  <DivisionDashboard
                    key={category}
                    data={data}
                    division={category}
                    onOpenInvoices={() => {
                      setSelectedInvoice(null);
                      setInvoiceSearchQuery("");
                      setActiveTab("invoices");
                    }}
                    onOpenSalesTargets={() => {
                      setSelectedInvoice(null);
                      setActiveTab("sales");
                    }}
                    onSelectSalesPerson={(rep) => setSelectedSalesDetail(rep)}
                    onSelectInvoice={(inv) => setSelectedInvoice(inv)}
                  />
                )}

              {activeTab === "dashboard" &&
                !selectedSalesDetail &&
                category === "ALL" && (
                  <>
                    {/* Row 1: 3 KPI Cards (Target & Realisasi · Cash In · Cash Out) */}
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
                        Target &amp; Realisasi
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveTab("sales")}
                        aria-label="Lihat target dan tim sales"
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
                      Target {formatCompactIdr(metrics.annualTarget).prefix}
                      {formatCompactIdr(metrics.annualTarget).main}
                      {formatCompactIdr(metrics.annualTarget).suffix} ·{" "}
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
                          Cash In (Diterima)
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setInvoiceSearchQuery("");
                            setActiveTab("invoices");
                          }}
                          aria-label="Lihat semua invoice"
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
                        Rasio masuk {formatPercent(metrics.collectionRate)} dari{" "}
                        {formatCompactIdr(metrics.totalPiutang).prefix}
                        {formatCompactIdr(metrics.totalPiutang).main}
                        {formatCompactIdr(metrics.totalPiutang).suffix} piutang
                      </p>
                    </m.article>

                    {/* KPI 3: Cash Out */}
                    <m.article
                      variants={PORTAL_STAGGER_ITEM}
                      className="p-card p-5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="p-t14 p-ink font-medium">
                          Cash Out (Armada Tercatat)
                        </p>
                        <button
                          type="button"
                          onClick={() => setActiveTab("fleet")}
                          aria-label="Lihat rincian biaya armada dan pajak"
                          className="p-btn-arrow"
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
                        Servis {formatCompactIdr(metrics.cashOutServisTotal).prefix}
                        {formatCompactIdr(metrics.cashOutServisTotal).main}
                        {formatCompactIdr(metrics.cashOutServisTotal).suffix} · Pajak{" "}
                        {formatCompactIdr(metrics.cashOutPajakTotal).prefix}
                        {formatCompactIdr(metrics.cashOutPajakTotal).main}
                        {formatCompactIdr(metrics.cashOutPajakTotal).suffix} ({metrics.cashOutRecordCount} log)
                      </p>
                    </m.article>
                  </m.div>

              {/* Row 2: Sales Activity (8 cols) + Sale Performance Gauge (4 cols) */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="lg:col-span-8">
                  <SalesActivityChart
                    bars={metrics.monthlyBars}
                    avgMonthlySales={metrics.avgMonthlySales}
                    totalNettSales={metrics.totalNettSales}
                    peakMonthLabel={metrics.peakMonthLabel}
                    selectedMonth={selectedMonth}
                    activeMonthLabel={metrics.activeMonthLabel}
                    onSelectMonth={setSelectedMonth}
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
                  />
                </div>

                <section
                  aria-label={
                    recentPanelMode === "recent"
                      ? "Invoice terbaru"
                      : "Pembayaran jatuh tempo terdekat"
                  }
                  className="p-card flex flex-col justify-between overflow-hidden p-5 lg:col-span-8"
                >
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2.5">
                    <div
                      className="p-seg-tabs"
                      role="tablist"
                      aria-label="Mode daftar invoice dasbor"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={recentPanelMode === "recent"}
                        data-active={recentPanelMode === "recent"}
                        onClick={() => setRecentPanelMode("recent")}
                        className="p-seg-tab cursor-pointer"
                      >
                        Recent Invoices
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={recentPanelMode === "due"}
                        data-active={recentPanelMode === "due"}
                        onClick={() => setRecentPanelMode("due")}
                        className="p-seg-tab cursor-pointer"
                      >
                        Jatuh Tempo Terdekat
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setActiveTab("invoices")}
                      className="p-t12 p-charcoal inline-flex cursor-pointer items-center gap-1 font-medium hover:underline"
                    >
                      <span>Lihat Semua ({metrics.invoiceCount})</span>
                      <ArrowUpRight size={13} aria-hidden="true" />
                    </button>
                  </div>

                  <div className="overflow-x-auto">
                    <table
                      className="w-full table-fixed border-collapse text-left max-sm:min-w-[480px]"
                      style={
                        recentTableWidth
                          ? {
                              width: `${recentTableWidth}px`,
                              minWidth: `${recentTableWidth}px`,
                            }
                          : undefined
                      }
                    >
                      <TableColGroup widths={recentCols} />
                      <thead>
                        <tr className="p-table-head">
                          <ResizableTh
                            index={0}
                            onStartResize={startRecentResize}
                            onReset={resetRecentCol}
                            className="px-3 py-2.5 font-medium"
                            style={{ borderTopLeftRadius: "8px", borderBottomLeftRadius: "8px" }}
                          >
                            No. Invoice
                          </ResizableTh>
                          <ResizableTh
                            index={1}
                            onStartResize={startRecentResize}
                            onReset={resetRecentCol}
                            className="px-3 py-2.5 font-medium"
                          >
                            Klien / Sales
                          </ResizableTh>
                          <ResizableTh
                            index={2}
                            onStartResize={startRecentResize}
                            onReset={resetRecentCol}
                            className="px-3 py-2.5 font-medium"
                          >
                            Kategori
                          </ResizableTh>
                          <ResizableTh
                            index={3}
                            resizable={false}
                            onStartResize={startRecentResize}
                            onReset={resetRecentCol}
                            className="px-3 py-2.5 text-right font-medium"
                            style={{ borderTopRightRadius: "8px", borderBottomRightRadius: "8px" }}
                          >
                            {recentPanelMode === "recent"
                              ? "Nett Sales"
                              : "Sisa Tagihan"}
                          </ResizableTh>
                        </tr>
                      </thead>
                      <tbody className="p-table-body">
                        {(recentPanelMode === "recent"
                          ? metrics.recentInvoices.slice(0, 5).map((inv) => ({
                              inv,
                              subtitleDate: inv.invDate,
                              amount: inv.nettSales,
                            }))
                          : upcomingDueInvoices.slice(0, 5).map((item) => ({
                              inv: item.invoice,
                              subtitleDate: item.dueDate
                                ? `Jatuh tempo ${item.dueDate}`
                                : `Terbit ${item.invoice.invDate} · Jatuh tempo —`,
                              amount: item.remainingDue,
                            }))
                        ).map(({ inv, subtitleDate, amount }, idx) => {
                          const statusMeta = getInvoiceStatusMeta(inv);
                          return (
                            <tr
                              key={`${inv.invNo}-${idx}`}
                              title={`Status: ${statusMeta.label}`}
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
                                  {subtitleDate}
                                </p>
                              </td>
                              <td className="px-3 py-2.5">
                                <p className="p-t12 p-ink truncate font-medium">
                                  {inv.clientName}
                                </p>
                                <p className="p-t11 p-muted truncate">
                                  {inv.projectName || "Umum"} · {inv.salesPerson}
                                </p>
                              </td>
                              <td className="px-3 py-2.5">
                                <span className="p-chip">{inv.product}</span>
                              </td>
                              <td className="p-t12 p-ink truncate px-3 py-2.5 text-right font-semibold tabular-nums">
                                {formatIdr(amount)}
                              </td>
                            </tr>
                          );
                        })}
                        {recentPanelMode === "due" &&
                          upcomingDueInvoices.length === 0 && (
                            <tr>
                              <td
                                colSpan={4}
                                className="p-t12 p-muted px-4 py-8 text-center"
                              >
                                <p>
                                  Belum ada invoice belum lunas dengan tanggal
                                  jatuh tempo (Due Date) tercatat.
                                </p>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSavedBanner(null);
                                    setActiveTab("new-invoice");
                                  }}
                                  className="p-btn-sm mt-3 inline-flex cursor-pointer"
                                >
                                  + Buat Invoice Baru
                                </button>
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
                    {recentPanelMode === "due" && (
                      <span className="p-t10 p-muted">
                        Prioritas jatuh tempo tercatat, lalu tagihan belum lunas
                      </span>
                    )}
                  </div>
                </section>
              </div>
            </>
          )}

          {savedBanner && activeTab === "invoices" && (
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
                aria-label="Tutup notifikasi"
                className="p-muted hover:text-inherit"
              >
                <X size={14} weight="bold" aria-hidden="true" />
              </button>
            </div>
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
                setActiveTab("new-invoice");
              }}
              onSelectInvoice={(inv) => setSelectedInvoice(inv)}
            />
          )}

          {activeTab === "new-invoice" && (
            <InvoiceFormView
              data={data}
              onSaveDraft={(draft: InvoiceDraft) => {
                const created = buildInvoiceRecordFromDraft(
                  draft,
                  data.invoices.length
                );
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
                window.dispatchEvent(new Event(CUSTOM_INVOICE_DETAILS_EVENT));

                setCategory("ALL");
                setInvoiceSearchQuery("");
                setSavedBanner(
                  `Invoice ${created.invNo} untuk ${created.clientName} (${formatIdr(created.totalPiutang)}) berhasil disimpan.`
                );
                setSelectedInvoice(null);
                setActiveTab("invoices");
              }}
              onDiscard={() => {
                setSelectedInvoice(null);
                setActiveTab("invoices");
              }}
            />
          )}

          {activeTab === "sales" && <SalesTargetsView data={data} />}

          {activeTab === "fleet" && <FleetTaxView data={data} />}

          {activeTab === "clients" && (
            <ClientsView
              invoices={metrics.filteredInvoices}
              category={category}
              onCategoryChange={setCategory}
            />
          )}

              {activeTab === "account" && <AccountView />}
                </>
              )}
            </div>
          </PortalViewTransition>
        </main>
      </div>
    </div>
    </PortalMotionProvider>
  );
}
