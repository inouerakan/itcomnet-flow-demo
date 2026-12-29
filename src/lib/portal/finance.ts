import {
  buildPeriodChartSkeleton,
  formatPeriodScopeLabel,
  getInvoiceStatusMeta,
  matchesPeriodScope,
  normalizePeriodInput,
  type ChartGranularity,
  type DivisionCode,
  type FleetRecord,
  type InvoiceRecord,
  type PeriodScope,
  type PortalData,
} from "./data";
import {
  resolveManualCostCenter,
  type CostCenterType,
  type ManualCashflowEntry,
} from "./manual-cashflow";
import type { MissionOrderRecord } from "./mission-orders";
import type { PurchaseOrderRecord } from "./purchasing-inventory";

export type DueStatus = "settled" | "overdue" | "due_soon" | "upcoming";

export interface TaxComplianceSummary {
  outputVatPpn: number;
  inputVatPpn: number;
  netVatPosition: number;
  withholdingPph23: number;
}

const DAY_MS = 86_400_000;

function parseIsoDateUtc(dateIso: string): number | null {
  const clean = dateIso.trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return null;
  const [y, m, d] = clean.split("-").map(Number);
  if (!y || !m || !d) return null;
  return Date.UTC(y, m - 1, d);
}

export function resolveInvoiceDueDate(
  inv: Pick<InvoiceRecord, "invDate" | "dueDate">
): string {
  const explicit = inv.dueDate?.trim();
  if (explicit) return explicit.slice(0, 10);
  const invMs = parseIsoDateUtc(inv.invDate);
  if (invMs === null) return "";
  return new Date(invMs + 30 * DAY_MS).toISOString().slice(0, 10);
}

export function getDueStatus(
  dueDate: string | undefined,
  isSettled: boolean,
  todayIso: string = new Date().toISOString().slice(0, 10)
): DueStatus {
  if (isSettled) return "settled";
  if (!dueDate?.trim()) return "upcoming";
  const dueMs = parseIsoDateUtc(dueDate);
  const todayMs = parseIsoDateUtc(todayIso);
  if (dueMs === null || todayMs === null) return "upcoming";
  const diffDays = Math.round((dueMs - todayMs) / DAY_MS);
  if (diffDays < 0) return "overdue";
  if (diffDays <= 7) return "due_soon";
  return "upcoming";
}

export function computeTaxComplianceSummary(
  invoices: readonly InvoiceRecord[],
  purchaseOrders: readonly PurchaseOrderRecord[],
  missions: readonly MissionOrderRecord[] = []
): TaxComplianceSummary {
  let outputVatPpn = 0;
  let invPphSum = 0;

  for (const inv of invoices) {
    if (inv.ppn > 0) {
      outputVatPpn += inv.ppn;
    } else if (inv.totalPiutang > inv.nettSales && inv.nettSales > 0) {
      outputVatPpn += inv.totalPiutang - inv.nettSales;
    } else if (inv.nettSales > 0) {
      outputVatPpn += Math.round(inv.nettSales * 0.11);
    }
    if (inv.pph > 0) {
      invPphSum += inv.pph;
    }
  }

  let inputVatPpn = 0;
  for (const po of purchaseOrders) {
    if (po.isDraftRequest) continue;
    if (po.taxTotal > 0) {
      inputVatPpn += po.taxTotal;
    } else if (po.untaxedTotal > 0) {
      inputVatPpn += Math.round(po.untaxedTotal * 0.11);
    }
  }

  let serviceBase = 0;
  for (const mission of missions) {
    if (mission.status === "cancelled") continue;
    for (const line of mission.lines) {
      if (line.kind === "service") {
        serviceBase += Math.max(0, line.qtyRequested) * Math.max(0, line.unitSellPrice);
      }
    }
  }

  const withholdingPph23 =
    serviceBase > 0 ? Math.round(serviceBase * 0.02) : Math.round(invPphSum);

  return {
    outputVatPpn: Math.round(outputVatPpn),
    inputVatPpn: Math.round(inputVatPpn),
    netVatPosition: Math.round(outputVatPpn - inputVatPpn),
    withholdingPph23,
  };
}

const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export type CashInSettlementKind = "settled" | "partial" | "unpaid";
export type LedgerSourceKind = "project-po" | "manual";

export interface CashInReceiptEntry {
  id: string;
  date: string;
  reference: string;
  division: DivisionCode | "Manual";
  receivedFrom: string;
  projectContext: string;
  cashInAmount: number;
  collectionPercent: number;
  settlementKind: CashInSettlementKind;
  source: LedgerSourceKind;
  manualEntryId?: string;
  manualCategory?: string;
  sourceInvoice?: InvoiceRecord;
}

export type CashOutLedgerKind =
  | "fleet-service"
  | "fleet-tax"
  | "purchasing-po"
  | "manual-out";

export interface MonthlyCashFlowPoint {
  monthIndex: number;
  monthKey: string;
  label: string;
  cashIn: number;
  cashOutService: number;
  cashOutTax: number;
  cashOutPo: number;
  cashOutTotal: number;
  netCash: number;
}

export interface ScopedCashFlowPoint {
  key: string;
  monthKey: string;
  label: string;
  fullLabel: string;
  showTick: boolean;
  cashIn: number;
  cashOutService: number;
  cashOutTax: number;
  cashOutPo: number;
  cashOutTotal: number;
  netCash: number;
}

export interface CashOutLedgerEntry {
  id: string;
  date: string;
  kind: CashOutLedgerKind;
  reference: string;
  title: string;
  subtitle: string;
  category: string;
  pic: string;
  amount: number;
  status: "paid" | "unpaid";
  source: LedgerSourceKind;
  costCenter: CostCenterType;
  poId?: string;
  manualEntryId?: string;
}

export interface FinanceOverview {
  totalCashIn: number;
  cashInManual: number;
  cashInManualCount: number;
  totalPiutang: number;
  remainingReceivable: number;
  collectionRate: number;
  lunasCount: number;
  lunasTotal: number;
  partialCount: number;
  partialTotal: number;
  unpaidInvoiceCount: number;
  unpaidInvoiceReceivable: number;
  cashOutService: number;
  cashOutServiceCount: number;
  cashOutTax: number;
  cashOutTaxCount: number;
  cashOutPoPaid: number;
  cashOutPoPaidCount: number;
  cashOutManual: number;
  cashOutManualCount: number;
  totalCashOut: number;
  projectCogsTotal: number;
  officeOpexTotal: number;
  unpaidPoTotal: number;
  unpaidPoCount: number;
  overdueArCount: number;
  overdueArAmount: number;
  dueSoonArCount: number;
  overdueApCount: number;
  dueSoonApCount: number;
  taxSummary: TaxComplianceSummary;
  netCash: number;
  activeMonthLabel: string | null;
  monthlyCashFlow: MonthlyCashFlowPoint[];
  scopedCashFlow: ScopedCashFlowPoint[];
  scopedGranularity: ChartGranularity;
  cashInByDivision: Array<{
    division: DivisionCode;
    cashIn: number;
    totalPiutang: number;
    ratio: number;
  }>;
  cashOutBySource: Array<{
    kind: CashOutLedgerKind;
    label: string;
    amount: number;
    count: number;
    ratio: number;
  }>;
}

function isTaxRecord(rec: FleetRecord): boolean {
  return rec.kategori.toUpperCase().includes("PAJAK");
}

function monthIndexFromIso(dateIso: string): number {
  if (!dateIso.startsWith("2026-")) return -1;
  const monthPart = Number(dateIso.slice(5, 7));
  if (monthPart < 1 || monthPart > 12) return -1;
  return monthPart - 1;
}

export function computeFinanceOverview(
  data: PortalData,
  purchaseOrders: readonly PurchaseOrderRecord[] = [],
  periodInput: PeriodScope | string | null = null,
  manualEntries: readonly ManualCashflowEntry[] = [],
  missions: readonly MissionOrderRecord[] = []
): FinanceOverview {
  const periodScope = normalizePeriodInput(periodInput);
  const monthlyCashFlow: MonthlyCashFlowPoint[] = MONTH_LABELS.map(
    (label, idx) => ({
      monthIndex: idx,
      monthKey: `2026-${String(idx + 1).padStart(2, "0")}`,
      label,
      cashIn: 0,
      cashOutService: 0,
      cashOutTax: 0,
      cashOutPo: 0,
      cashOutTotal: 0,
      netCash: 0,
    })
  );

  for (const inv of data.invoices) {
    const idx = monthIndexFromIso(inv.invDate);
    if (idx >= 0) {
      const point = monthlyCashFlow[idx];
      if (point) point.cashIn += inv.totalDiterima;
    }
  }

  for (const rec of data.fleetRecords) {
    const idx = monthIndexFromIso(rec.tanggal);
    if (idx >= 0) {
      const point = monthlyCashFlow[idx];
      if (point) {
        if (isTaxRecord(rec)) point.cashOutTax += rec.biaya;
        else point.cashOutService += rec.biaya;
      }
    }
  }

  for (const po of purchaseOrders) {
    if (po.isDraftRequest || po.paymentStatus !== "paid") continue;
    const idx = monthIndexFromIso(po.purchaseDate);
    if (idx >= 0) {
      const point = monthlyCashFlow[idx];
      if (point) point.cashOutPo += po.grandTotal;
    }
  }

  for (const entry of manualEntries) {
    const idx = monthIndexFromIso(entry.date);
    if (idx < 0) continue;
    const point = monthlyCashFlow[idx];
    if (!point) continue;
    if (entry.type === "in") point.cashIn += entry.amount;
    else point.cashOutService += entry.amount;
  }

  for (const point of monthlyCashFlow) {
    point.cashOutTotal =
      point.cashOutService + point.cashOutTax + point.cashOutPo;
    point.netCash = point.cashIn - point.cashOutTotal;
  }

  const activeMonthLabel = formatPeriodScopeLabel(periodScope);

  const isFiltered = periodScope.preset !== "all";
  const scopedInvoices: InvoiceRecord[] = isFiltered
    ? data.invoices.filter((i) => matchesPeriodScope(i.invDate, periodScope))
    : data.invoices;
  const scopedFleet: FleetRecord[] = isFiltered
    ? data.fleetRecords.filter((f) =>
        matchesPeriodScope(f.tanggal, periodScope)
      )
    : data.fleetRecords;
  const confirmedPos = purchaseOrders.filter((po) => !po.isDraftRequest);
  const scopedPos = isFiltered
    ? confirmedPos.filter((po) =>
        matchesPeriodScope(po.purchaseDate, periodScope)
      )
    : confirmedPos;
  const scopedManual = isFiltered
    ? manualEntries.filter((e) => matchesPeriodScope(e.date, periodScope))
    : manualEntries;

  const { granularity: scopedGranularity, specs: cashFlowSpecs } =
    buildPeriodChartSkeleton(periodScope);
  const scopedCashFlow: ScopedCashFlowPoint[] = cashFlowSpecs.map((spec) => ({
    ...spec,
    cashIn: 0,
    cashOutService: 0,
    cashOutTax: 0,
    cashOutPo: 0,
    cashOutTotal: 0,
    netCash: 0,
  }));
  const cashFlowByKey = new Map(scopedCashFlow.map((pt) => [pt.key, pt]));

  for (const inv of scopedInvoices) {
    const key =
      scopedGranularity === "day" ? inv.invDate : inv.invDate.slice(0, 7);
    const pt = cashFlowByKey.get(key);
    if (pt) pt.cashIn += inv.totalDiterima;
  }

  for (const rec of scopedFleet) {
    const key =
      scopedGranularity === "day" ? rec.tanggal : rec.tanggal.slice(0, 7);
    const pt = cashFlowByKey.get(key);
    if (pt) {
      if (isTaxRecord(rec)) pt.cashOutTax += rec.biaya;
      else pt.cashOutService += rec.biaya;
    }
  }

  for (const po of scopedPos) {
    if (po.paymentStatus !== "paid") continue;
    const key =
      scopedGranularity === "day"
        ? po.purchaseDate
        : po.purchaseDate.slice(0, 7);
    const pt = cashFlowByKey.get(key);
    if (pt) pt.cashOutPo += po.grandTotal;
  }

  for (const entry of scopedManual) {
    const key =
      scopedGranularity === "day" ? entry.date : entry.date.slice(0, 7);
    const pt = cashFlowByKey.get(key);
    if (!pt) continue;
    if (entry.type === "in") pt.cashIn += entry.amount;
    else pt.cashOutService += entry.amount;
  }

  for (const pt of scopedCashFlow) {
    pt.cashOutTotal = pt.cashOutService + pt.cashOutTax + pt.cashOutPo;
    pt.netCash = pt.cashIn - pt.cashOutTotal;
  }

  let totalCashIn = 0;
  let totalPiutang = 0;
  let lunasCount = 0;
  let lunasTotal = 0;
  let partialCount = 0;
  let partialTotal = 0;
  let unpaidInvoiceCount = 0;
  let unpaidInvoiceReceivable = 0;

  const divMap = new Map<
    DivisionCode,
    { cashIn: number; totalPiutang: number }
  >([
    ["ICT", { cashIn: 0, totalPiutang: 0 }],
    ["MS", { cashIn: 0, totalPiutang: 0 }],
    ["FOA", { cashIn: 0, totalPiutang: 0 }],
  ]);

  for (const inv of scopedInvoices) {
    totalCashIn += inv.totalDiterima;
    totalPiutang += inv.totalPiutang;

    const divEntry = divMap.get(inv.product);
    if (divEntry) {
      divEntry.cashIn += inv.totalDiterima;
      divEntry.totalPiutang += inv.totalPiutang;
    }

    const meta = getInvoiceStatusMeta(inv);
    if (meta.label === "Lunas") {
      lunasCount += 1;
      lunasTotal += inv.totalDiterima;
    } else if (meta.label === "Tercatat") {
      partialCount += 1;
      partialTotal += inv.totalDiterima;
    } else if (meta.label === "Terbit") {
      unpaidInvoiceCount += 1;
      unpaidInvoiceReceivable += Math.max(
        0,
        inv.totalPiutang - inv.totalDiterima
      );
    }
  }

  const remainingReceivable = Math.max(0, totalPiutang - totalCashIn);
  const collectionRate = totalPiutang > 0 ? totalCashIn / totalPiutang : 0;

  let cashOutService = 0;
  let cashOutServiceCount = 0;
  let cashOutTax = 0;
  let cashOutTaxCount = 0;

  for (const rec of scopedFleet) {
    if (isTaxRecord(rec)) {
      cashOutTax += rec.biaya;
      cashOutTaxCount += 1;
    } else {
      cashOutService += rec.biaya;
      cashOutServiceCount += 1;
    }
  }

  let cashOutPoPaid = 0;
  let cashOutPoPaidCount = 0;
  let unpaidPoTotal = 0;
  let unpaidPoCount = 0;

  for (const po of scopedPos) {
    if (po.paymentStatus === "paid") {
      cashOutPoPaid += po.grandTotal;
      cashOutPoPaidCount += 1;
    } else {
      unpaidPoTotal += po.grandTotal;
      unpaidPoCount += 1;
    }
  }

  let cashInManual = 0;
  let cashInManualCount = 0;
  let cashOutManual = 0;
  let cashOutManualCount = 0;
  let manualProjectCogs = 0;
  let manualOfficeOpex = 0;

  for (const entry of scopedManual) {
    if (entry.type === "in") {
      cashInManual += entry.amount;
      cashInManualCount += 1;
    } else {
      cashOutManual += entry.amount;
      cashOutManualCount += 1;
      if (resolveManualCostCenter(entry) === "project_cogs") {
        manualProjectCogs += entry.amount;
      } else {
        manualOfficeOpex += entry.amount;
      }
    }
  }

  const projectCogsTotal = cashOutPoPaid + manualProjectCogs;
  const officeOpexTotal = cashOutService + cashOutTax + manualOfficeOpex;

  let overdueArCount = 0;
  let overdueArAmount = 0;
  let dueSoonArCount = 0;
  const todayIso = new Date().toISOString().slice(0, 10);
  for (const inv of scopedInvoices) {
    const remaining = Math.max(0, inv.totalPiutang - inv.totalDiterima);
    const due = getDueStatus(resolveInvoiceDueDate(inv), remaining <= 0, todayIso);
    if (due === "overdue") {
      overdueArCount += 1;
      overdueArAmount += remaining;
    } else if (due === "due_soon") {
      dueSoonArCount += 1;
    }
  }

  let overdueApCount = 0;
  let dueSoonApCount = 0;
  for (const po of scopedPos) {
    const due = getDueStatus(po.dueDate, po.paymentStatus === "paid", todayIso);
    if (due === "overdue") overdueApCount += 1;
    else if (due === "due_soon") dueSoonApCount += 1;
  }

  const scopedMissions = isFiltered
    ? missions.filter((mItem) =>
        matchesPeriodScope(mItem.requestDate, periodScope)
      )
    : missions;
  const taxSummary = computeTaxComplianceSummary(
    scopedInvoices,
    scopedPos,
    scopedMissions
  );

  totalCashIn += cashInManual;
  const totalCashOut =
    cashOutService + cashOutTax + cashOutPoPaid + cashOutManual;
  const netCash = totalCashIn - totalCashOut;

  const cashInByDivision = (["ICT", "MS", "FOA"] as const).map((division) => {
    const entry = divMap.get(division)!;
    return {
      division,
      cashIn: entry.cashIn,
      totalPiutang: entry.totalPiutang,
      ratio: totalCashIn > 0 ? entry.cashIn / totalCashIn : 0,
    };
  });

  const cashOutBySource: FinanceOverview["cashOutBySource"] = [
    {
      kind: "fleet-service",
      label: "Operational & Fleet Service",
      amount: cashOutService,
      count: cashOutServiceCount,
      ratio: totalCashOut > 0 ? cashOutService / totalCashOut : 0,
    },
    {
      kind: "fleet-tax",
      label: "Vehicle & Operational Tax",
      amount: cashOutTax,
      count: cashOutTaxCount,
      ratio: totalCashOut > 0 ? cashOutTax / totalCashOut : 0,
    },
    {
      kind: "purchasing-po",
      label: "Purchasing (Paid POs)",
      amount: cashOutPoPaid,
      count: cashOutPoPaidCount,
      ratio: totalCashOut > 0 ? cashOutPoPaid / totalCashOut : 0,
    },
    ...(cashOutManual > 0
      ? [
          {
            kind: "manual-out" as const,
            label: "Manual Cash Out",
            amount: cashOutManual,
            count: cashOutManualCount,
            ratio: totalCashOut > 0 ? cashOutManual / totalCashOut : 0,
          },
        ]
      : []),
  ];

  return {
    totalCashIn,
    cashInManual,
    cashInManualCount,
    totalPiutang,
    remainingReceivable,
    collectionRate,
    lunasCount,
    lunasTotal,
    partialCount,
    partialTotal,
    unpaidInvoiceCount,
    unpaidInvoiceReceivable,
    cashOutService,
    cashOutServiceCount,
    cashOutTax,
    cashOutTaxCount,
    cashOutPoPaid,
    cashOutPoPaidCount,
    cashOutManual,
    cashOutManualCount,
    totalCashOut,
    projectCogsTotal,
    officeOpexTotal,
    unpaidPoTotal,
    unpaidPoCount,
    overdueArCount,
    overdueArAmount,
    dueSoonArCount,
    overdueApCount,
    dueSoonApCount,
    taxSummary,
    netCash,
    activeMonthLabel,
    monthlyCashFlow,
    scopedCashFlow,
    scopedGranularity,
    cashInByDivision,
    cashOutBySource,
  };
}

export function buildUnifiedCashOutLedger(
  fleetRecords: readonly FleetRecord[],
  purchaseOrders: readonly PurchaseOrderRecord[],
  manualEntries: readonly ManualCashflowEntry[] = []
): CashOutLedgerEntry[] {
  const entries: CashOutLedgerEntry[] = [];

  for (const rec of fleetRecords) {
    const tax = isTaxRecord(rec);
    entries.push({
      id: `fleet-${rec.no}-${rec.noPolisi}-${rec.tanggal}`,
      date: rec.tanggal,
      kind: tax ? "fleet-tax" : "fleet-service",
      reference: rec.noPolisi,
      title: rec.keterangan || rec.merkType,
      subtitle: `${rec.merkType} · ${rec.lokasi}`,
      category: rec.kategori,
      pic: rec.pengguna,
      amount: rec.biaya,
      status: "paid",
      source: "project-po",
      costCenter: "office_opex",
    });
  }

  for (const po of purchaseOrders) {
    if (po.isDraftRequest) continue;
    entries.push({
      id: `po-${po.id}`,
      date: po.purchaseDate,
      kind: "purchasing-po",
      reference: po.poNo,
      title: po.supplier,
      subtitle:
        po.lines
          .map((l) => `${l.itemName} (${l.quantity} ${l.uom})`)
          .join(", ") || "Purchase Order",
      category: `Purchasing (${po.category})`,
      pic: po.reference || "Purchasing",
      amount: po.grandTotal,
      status: po.paymentStatus,
      source: "project-po",
      costCenter: "project_cogs",
      poId: po.id,
    });
  }

  for (const item of manualEntries) {
    if (item.type !== "out") continue;
    entries.push({
      id: `manual-out-${item.id}`,
      date: item.date,
      kind: "manual-out",
      reference: item.referenceNo || "MANUAL",
      title: item.description,
      subtitle: item.category,
      category: item.category,
      pic: "Manual Entry",
      amount: item.amount,
      status: "paid",
      source: "manual",
      costCenter: resolveManualCostCenter(item),
      manualEntryId: item.id,
    });
  }

  return entries.sort((a, b) => {
    const byDate = b.date.localeCompare(a.date);
    if (byDate !== 0) return byDate;
    return a.id.localeCompare(b.id);
  });
}

/** Builds Cash In ledger entries derived from recorded invoice receipts and manual entries. */
export function buildCashInReceiptsLedger(
  invoices: readonly InvoiceRecord[],
  manualEntries: readonly ManualCashflowEntry[] = []
): CashInReceiptEntry[] {
  const fromInvoices: CashInReceiptEntry[] = invoices.map((inv, index) => {
    const meta = getInvoiceStatusMeta(inv);
    let settlementKind: CashInSettlementKind = "unpaid";
    if (meta.label === "Lunas" && inv.totalDiterima > 0) {
      settlementKind = "settled";
    } else if (inv.totalDiterima > 0) {
      settlementKind = "partial";
    }

    const collectionPercent =
      inv.totalPiutang > 0
        ? Math.min(100, Math.round((inv.totalDiterima / inv.totalPiutang) * 100))
        : inv.totalDiterima > 0
          ? 100
          : 0;

    return {
      id: `cashin-${inv.invNo}-${index}`,
      date: inv.invDate,
      reference: inv.invNo,
      division: inv.product,
      receivedFrom: inv.clientName,
      projectContext: inv.projectName || "General",
      cashInAmount: inv.totalDiterima,
      collectionPercent,
      settlementKind,
      source: "project-po" as const,
      sourceInvoice: inv,
    };
  });

  const fromManual: CashInReceiptEntry[] = manualEntries
    .filter((entry) => entry.type === "in")
    .map((entry) => ({
      id: `manual-in-${entry.id}`,
      date: entry.date,
      reference: entry.referenceNo || "MANUAL",
      division: "Manual" as const,
      receivedFrom: entry.description,
      projectContext: entry.category,
      cashInAmount: entry.amount,
      collectionPercent: 100,
      settlementKind: "settled" as const,
      source: "manual" as const,
      manualEntryId: entry.id,
      manualCategory: entry.category,
    }));

  return [...fromInvoices, ...fromManual].sort((a, b) => {
    const byDate = b.date.localeCompare(a.date);
    if (byDate !== 0) return byDate;
    return b.reference.localeCompare(a.reference);
  });
}
