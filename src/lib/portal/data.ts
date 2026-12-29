import { z } from "zod";
import rawPortalData from "@/content/portal-data.json";

export const CATEGORY_FILTERS = ["ALL", "ICT", "MS", "FOA"] as const;
export type CategoryFilter = (typeof CATEGORY_FILTERS)[number];

export const invoiceRecordSchema = z.object({
  invNo: z.string(),
  invDate: z.string(),
  clientName: z.string(),
  projectSite: z.string(),
  projectName: z.string(),
  product: z.enum(["ICT", "MS", "FOA"]),
  salesPerson: z.string(),
  nettSales: z.number(),
  dpp: z.number(),
  ppn: z.number(),
  pph: z.number(),
  totalPiutang: z.number(),
  totalDiterima: z.number(),
  dueDate: z.string().optional(),
});

export const fleetRecordSchema = z.object({
  no: z.number(),
  jenis: z.string(),
  merkType: z.string(),
  noPolisi: z.string(),
  kepemilikan: z.string(),
  pengguna: z.string(),
  tanggal: z.string(),
  periode: z.string(),
  kategori: z.string(),
  keterangan: z.string(),
  biaya: z.number(),
  lokasi: z.string(),
  kategoriBengkel: z.string(),
});

export const monthlySummarySchema = z.object({
  period: z.string(),
  startDate: z.string(),
  endDate: z.string(),
  achieved: z.number(),
  target: z.number(),
  percent: z.number(),
  gap: z.number(),
});

export const salesTargetSchema = z.object({
  salesPerson: z.string(),
  product: z.enum(["ICT", "MS", "FOA"]),
  monthlyTarget: z.number(),
});

export const targetConfigSchema = z.object({
  fiscalYear: z.number().int(),
  companyAnnualTarget: z.number().min(0),
  divisionTargets: z.object({
    ICT: z.number().min(0),
    MS: z.number().min(0),
    FOA: z.number().min(0),
  }),
  monthlyTargets: z.record(z.string(), z.number().min(0)),
});

export const portalDataSchema = z.object({
  categories: z.array(z.enum(["ICT", "MS", "FOA"])),
  projects: z.array(z.string()),
  salesTargets: z.array(salesTargetSchema),
  annualSummary: z.object({
    year: z.string(),
    targetYear: z.number(),
    achievedYear: z.number(),
    percentYear: z.number(),
  }),
  monthlySummary: z.array(monthlySummarySchema),
  invoices: z.array(invoiceRecordSchema),
  fleetRecords: z.array(fleetRecordSchema),
  targetConfig: targetConfigSchema.optional(),
});

export type InvoiceRecord = z.infer<typeof invoiceRecordSchema>;
export type FleetRecord = z.infer<typeof fleetRecordSchema>;
export type MonthlySummaryRecord = z.infer<typeof monthlySummarySchema>;
export type SalesTargetRecord = z.infer<typeof salesTargetSchema>;
export type TargetConfig = z.infer<typeof targetConfigSchema>;
export type PortalData = z.infer<typeof portalDataSchema>;

let cachedPortalData: PortalData | null = null;

export function getPortalData(): PortalData {
  if (!cachedPortalData) {
    cachedPortalData = portalDataSchema.parse(rawPortalData);
  }
  return cachedPortalData;
}

export function formatIdr(value: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(Math.round(value));
}

export function formatCompactIdr(value: number): {
  prefix: string;
  main: string;
  suffix: string;
} {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";

  if (abs >= 1_000_000_000) {
    const num = abs / 1_000_000_000;
    const formatted = num.toLocaleString("id-ID", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    const [whole, dec] = formatted.split(",");
    return {
      prefix: `${sign}Rp `,
      main: whole ?? "0",
      suffix: `,${dec ?? "00"} M`,
    };
  }

  if (abs >= 1_000_000) {
    const num = abs / 1_000_000;
    const formatted = num.toLocaleString("id-ID", {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
    const [whole, dec] = formatted.split(",");
    return {
      prefix: `${sign}Rp `,
      main: whole ?? "0",
      suffix: `,${dec ?? "0"} jt`,
    };
  }

  return {
    prefix: `${sign}Rp `,
    main: Math.round(abs).toLocaleString("id-ID"),
    suffix: "",
  };
}

export function formatShortAxisIdr(value: number): string {
  if (value === 0) return "0";
  if (value >= 1_000_000_000) {
    return `${(value / 1_000_000_000).toFixed(1).replace(".", ",")}M`;
  }
  if (value >= 1_000_000) {
    return `${Math.round(value / 1_000_000)}jt`;
  }
  return `${Math.round(value / 1_000)}rb`;
}

export function formatPercent(ratio: number): string {
  return `${(ratio * 100).toFixed(1).replace(".", ",")}%`;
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

export type PeriodPreset =
  | "all"
  | "q1"
  | "q2"
  | "q3"
  | "q4"
  | "month"
  | "custom";

export interface PeriodScope {
  preset: PeriodPreset;
  monthKey?: string;
  startDate?: string;
  endDate?: string;
}

export const DEFAULT_PERIOD_SCOPE: PeriodScope = { preset: "all" };

export function normalizePeriodInput(
  input?: PeriodScope | string | null
): PeriodScope {
  if (!input) return DEFAULT_PERIOD_SCOPE;
  if (typeof input === "string") {
    return { preset: "month", monthKey: input };
  }
  return input;
}

export function matchesPeriodScope(
  dateIso: string,
  input?: PeriodScope | string | null
): boolean {
  const scope = normalizePeriodInput(input);
  switch (scope.preset) {
    case "all":
      return true;
    case "q1":
      return dateIso >= "2026-01-01" && dateIso <= "2026-03-31";
    case "q2":
      return dateIso >= "2026-04-01" && dateIso <= "2026-06-30";
    case "q3":
      return dateIso >= "2026-07-01" && dateIso <= "2026-09-30";
    case "q4":
      return dateIso >= "2026-10-01" && dateIso <= "2026-12-31";
    case "month":
      return scope.monthKey ? dateIso.startsWith(scope.monthKey) : true;
    case "custom": {
      const start = scope.startDate?.trim();
      const end = scope.endDate?.trim();
      if (start && dateIso < start) return false;
      if (end && dateIso > end) return false;
      return true;
    }
  }
}

export function getTargetMonthsForScope(
  input?: PeriodScope | string | null,
  defaultAllMonths = 11
): number {
  const scope = normalizePeriodInput(input);
  switch (scope.preset) {
    case "all":
      return defaultAllMonths;
    case "q1":
    case "q2":
    case "q3":
    case "q4":
      return 3;
    case "month":
      return 1;
    case "custom": {
      const start = scope.startDate?.trim() || "2026-01-01";
      const end = scope.endDate?.trim() || "2026-12-31";
      const sYear = Number(start.slice(0, 4));
      const sMonth = Number(start.slice(5, 7));
      const eYear = Number(end.slice(0, 4));
      const eMonth = Number(end.slice(5, 7));
      if (
        Number.isNaN(sYear) ||
        Number.isNaN(sMonth) ||
        Number.isNaN(eYear) ||
        Number.isNaN(eMonth)
      ) {
        return defaultAllMonths;
      }
      const diff = (eYear - sYear) * 12 + (eMonth - sMonth) + 1;
      return Math.min(12, Math.max(1, diff));
    }
  }
}

export function formatPeriodScopeLabel(
  input?: PeriodScope | string | null
): string | null {
  const scope = normalizePeriodInput(input);
  switch (scope.preset) {
    case "all":
      return null;
    case "q1":
      return "Q1 2026 (Jan–Mar)";
    case "q2":
      return "Q2 2026 (Apr–Jun)";
    case "q3":
      return "Q3 2026 (Jul–Sep)";
    case "q4":
      return "Q4 2026 (Oct–Dec)";
    case "month": {
      if (!scope.monthKey) return null;
      const monthIdx = Number(scope.monthKey.slice(5, 7)) - 1;
      const label = MONTH_LABELS[monthIdx];
      return label ? `${label} ${scope.monthKey.slice(0, 4)}` : scope.monthKey;
    }
    case "custom": {
      const start = scope.startDate?.trim() || "Start";
      const end = scope.endDate?.trim() || "Now";
      if (scope.startDate && scope.endDate && start === end) {
        return start;
      }
      return `${start} → ${end}`;
    }
  }
}

export type ChartGranularity = "month" | "day";

export interface PeriodBucketSpec {
  key: string;
  monthKey: string;
  label: string;
  fullLabel: string;
  showTick: boolean;
}

export interface ScopedBarPoint {
  key: string;
  monthKey: string;
  label: string;
  fullLabel: string;
  showTick: boolean;
  nettSales: number;
  totalPiutang: number;
  totalDiterima: number;
  invoiceCount: number;
  isPeak: boolean;
}

export interface MonthlyBarPoint {
  monthIndex: number;
  monthKey: string;
  label: string;
  nettSales: number;
  totalPiutang: number;
  totalDiterima: number;
  invoiceCount: number;
  isPeak: boolean;
}

export interface HeatmapCell {
  bucketLabel: string;
  nettSales: number;
  invoiceCount: number;
  intensity: 0 | 1 | 2 | 3 | 4;
}

export interface HeatmapRow {
  salesPerson: string;
  shortName: string;
  product: "ICT" | "MS" | "FOA";
  totalNettSales: number;
  cells: HeatmapCell[];
}

export interface DashboardMetrics {
  filteredInvoices: InvoiceRecord[];
  totalNettSales: number;
  totalPiutang: number;
  totalDiterima: number;
  cashOutFleetTotal: number;
  cashOutServisTotal: number;
  cashOutPajakTotal: number;
  cashOutRecordCount: number;
  avgInvoiceValue: number;
  invoiceCount: number;
  collectionRate: number;
  annualTarget: number;
  targetProgressRatio: number;
  monthlyBars: MonthlyBarPoint[];
  avgMonthlySales: number;
  peakMonthLabel: string;
  scopedBars: ScopedBarPoint[];
  scopedGranularity: ChartGranularity;
  scopedAvgSales: number;
  scopedPeakLabel: string;
  activeMonthLabel: string | null;
  dateRangeLabel: string;
  heatmapRows: HeatmapRow[];
  heatmapColumns: string[];
  heatmapSubtitle: string;
  recentInvoices: InvoiceRecord[];
}

const BI_MONTH_BUCKETS = [
  { label: "Jan-Feb", months: ["2026-01", "2026-02"] },
  { label: "Mar-Apr", months: ["2026-03", "2026-04"] },
  { label: "May-Jun", months: ["2026-05", "2026-06"] },
  { label: "Jul-Aug", months: ["2026-07", "2026-08"] },
  { label: "Sep-Oct", months: ["2026-09", "2026-10"] },
  { label: "Nov", months: ["2026-11", "2026-12"] },
] as const;

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseIsoUtc(iso: string): Date | null {
  if (!ISO_DATE_RE.test(iso)) return null;
  const y = Number(iso.slice(0, 4));
  const m = Number(iso.slice(5, 7));
  const d = Number(iso.slice(8, 10));
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const date = new Date(Date.UTC(y, m - 1, d));
  if (
    date.getUTCFullYear() !== y ||
    date.getUTCMonth() !== m - 1 ||
    date.getUTCDate() !== d
  ) {
    return null;
  }
  return date;
}

function formatUtcIso(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function resolveDateRangeForScope(scope: PeriodScope): {
  startIso: string;
  endIso: string;
} {
  switch (scope.preset) {
    case "all":
      return { startIso: "2026-01-01", endIso: "2026-12-31" };
    case "q1":
      return { startIso: "2026-01-01", endIso: "2026-03-31" };
    case "q2":
      return { startIso: "2026-04-01", endIso: "2026-06-30" };
    case "q3":
      return { startIso: "2026-07-01", endIso: "2026-09-30" };
    case "q4":
      return { startIso: "2026-10-01", endIso: "2026-12-31" };
    case "month": {
      const mk =
        scope.monthKey && /^\d{4}-\d{2}$/.test(scope.monthKey)
          ? scope.monthKey
          : "2026-01";
      const y = Number(mk.slice(0, 4));
      const m = Number(mk.slice(5, 7));
      const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
      return {
        startIso: `${mk}-01`,
        endIso: `${mk}-${String(lastDay).padStart(2, "0")}`,
      };
    }
    case "custom": {
      const sRaw = scope.startDate?.trim() ?? "";
      const eRaw = scope.endDate?.trim() ?? "";
      const sValid = parseIsoUtc(sRaw) ? sRaw : "2026-01-01";
      const eValid = parseIsoUtc(eRaw) ? eRaw : "2026-12-31";
      return sValid <= eValid
        ? { startIso: sValid, endIso: eValid }
        : { startIso: eValid, endIso: sValid };
    }
  }
}

function buildMonthlyBucketSpecs(
  startYear: number,
  startMonth: number,
  endYear: number,
  endMonth: number
): PeriodBucketSpec[] {
  const specs: PeriodBucketSpec[] = [];
  let y = startYear;
  let m = startMonth;
  let guard = 0;
  while ((y < endYear || (y === endYear && m <= endMonth)) && guard < 24) {
    const mm = String(m).padStart(2, "0");
    const monthKey = `${y}-${mm}`;
    const shortMon = MONTH_LABELS[m - 1] ?? mm;
    specs.push({
      key: monthKey,
      monthKey,
      label: y === 2026 ? shortMon : `${shortMon} '${String(y).slice(2)}`,
      fullLabel: `${shortMon} ${y}`,
      showTick: true,
    });
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
    guard += 1;
  }
  return specs;
}

function buildDailyBucketSpecs(
  startDate: Date,
  endDate: Date,
  totalDays: number
): PeriodBucketSpec[] {
  const specs: PeriodBucketSpec[] = [];
  const compactMode = totalDays <= 10;

  for (let idx = 0; idx < totalDays; idx++) {
    const cursor = new Date(startDate.getTime() + idx * 86_400_000);
    if (cursor.getTime() > endDate.getTime()) break;
    const y = cursor.getUTCFullYear();
    const m = cursor.getUTCMonth() + 1;
    const d = cursor.getUTCDate();
    const iso = formatUtcIso(cursor);
    const monthKey = iso.slice(0, 7);
    const shortMon = MONTH_LABELS[m - 1] ?? String(m);

    const label = compactMode
      ? `${d} ${shortMon}`
      : idx === 0 || d === 1
        ? `${d} ${shortMon}`
        : String(d);
    const fullLabel = `${d} ${shortMon} ${y}`;

    const showTick = compactMode
      ? true
      : idx === 0 ||
        idx === totalDays - 1 ||
        ((idx + 1) % 5 === 0 && idx < totalDays - 2);

    specs.push({
      key: iso,
      monthKey,
      label,
      fullLabel,
      showTick,
    });
  }
  return specs;
}

export function buildPeriodChartSkeleton(scope: PeriodScope): {
  granularity: ChartGranularity;
  specs: PeriodBucketSpec[];
} {
  if (scope.preset === "all") {
    return {
      granularity: "month",
      specs: buildMonthlyBucketSpecs(2026, 1, 2026, 12),
    };
  }
  if (scope.preset === "q1") {
    return { granularity: "month", specs: buildMonthlyBucketSpecs(2026, 1, 2026, 3) };
  }
  if (scope.preset === "q2") {
    return { granularity: "month", specs: buildMonthlyBucketSpecs(2026, 4, 2026, 6) };
  }
  if (scope.preset === "q3") {
    return { granularity: "month", specs: buildMonthlyBucketSpecs(2026, 7, 2026, 9) };
  }
  if (scope.preset === "q4") {
    return { granularity: "month", specs: buildMonthlyBucketSpecs(2026, 10, 2026, 12) };
  }

  const { startIso, endIso } = resolveDateRangeForScope(scope);
  const startDate = parseIsoUtc(startIso) ?? new Date(Date.UTC(2026, 0, 1));
  const endDate = parseIsoUtc(endIso) ?? new Date(Date.UTC(2026, 11, 31));
  const diffDays =
    Math.round((endDate.getTime() - startDate.getTime()) / 86_400_000) + 1;

  if (scope.preset === "month" || diffDays <= 31) {
    return {
      granularity: "day",
      specs: buildDailyBucketSpecs(startDate, endDate, Math.max(1, diffDays)),
    };
  }

  return {
    granularity: "month",
    specs: buildMonthlyBucketSpecs(
      startDate.getUTCFullYear(),
      startDate.getUTCMonth() + 1,
      endDate.getUTCFullYear(),
      endDate.getUTCMonth() + 1
    ),
  };
}

export function buildScopedActivityBars(
  invoices: readonly InvoiceRecord[],
  scope: PeriodScope
): {
  granularity: ChartGranularity;
  bars: ScopedBarPoint[];
  avgSales: number;
  peakLabel: string;
  activeBucketCount: number;
} {
  const { granularity, specs } = buildPeriodChartSkeleton(scope);
  const bars: ScopedBarPoint[] = specs.map((spec) => ({
    ...spec,
    nettSales: 0,
    totalPiutang: 0,
    totalDiterima: 0,
    invoiceCount: 0,
    isPeak: false,
  }));
  const barByKey = new Map(bars.map((b) => [b.key, b]));

  for (const inv of invoices) {
    const key = granularity === "day" ? inv.invDate : inv.invDate.slice(0, 7);
    const bucket = barByKey.get(key);
    if (!bucket) continue;
    bucket.nettSales += inv.nettSales;
    bucket.totalPiutang += inv.totalPiutang;
    bucket.totalDiterima += inv.totalDiterima;
    bucket.invoiceCount += 1;
  }

  let peakValue = 0;
  let peakIdx = -1;
  let activeBucketCount = 0;
  let activeSum = 0;

  bars.forEach((b, idx) => {
    if (b.nettSales > 0) {
      activeBucketCount += 1;
      activeSum += b.nettSales;
    }
    if (b.nettSales > peakValue) {
      peakValue = b.nettSales;
      peakIdx = idx;
    }
  });

  const peakBucket = peakIdx >= 0 ? bars[peakIdx] : undefined;
  if (peakBucket && peakValue > 0) {
    peakBucket.isPeak = true;
  }

  const avgSales = activeBucketCount > 0 ? activeSum / activeBucketCount : 0;
  const peakLabel = peakBucket && peakValue > 0 ? peakBucket.fullLabel : "—";

  return {
    granularity,
    bars,
    avgSales,
    peakLabel,
    activeBucketCount,
  };
}

interface HeatmapBucketSpec {
  label: string;
  startIso: string;
  endIso: string;
}

function buildHeatmapBucketSpecs(scope: PeriodScope): {
  subtitle: string;
  specs: HeatmapBucketSpec[];
} {
  if (scope.preset === "all") {
    return {
      subtitle: "Bi-monthly sales revenue",
      specs: BI_MONTH_BUCKETS.map((b) => ({
        label: b.label,
        startIso: `${b.months[0]}-01`,
        endIso: `${b.months[b.months.length - 1]}-31`,
      })),
    };
  }

  const { granularity, specs } = buildPeriodChartSkeleton(scope);
  if (granularity === "month") {
    if (specs.length <= 6) {
      return {
        subtitle: "Monthly sales revenue",
        specs: specs.map((s) => ({
          label: s.label,
          startIso: `${s.monthKey}-01`,
          endIso: `${s.monthKey}-31`,
        })),
      };
    }

    const grouped: HeatmapBucketSpec[] = [];
    for (let i = 0; i < specs.length; i += 2) {
      const first = specs[i]!;
      const second = specs[i + 1];
      grouped.push({
        label: second ? `${first.label}-${second.label}` : first.label,
        startIso: `${first.monthKey}-01`,
        endIso: `${(second ?? first).monthKey}-31`,
      });
    }
    return { subtitle: "Bi-monthly sales revenue", specs: grouped };
  }

  // Daily scope (month or custom <= 31 days): group into up to 5 balanced date spans
  const totalDays = specs.length;
  if (totalDays <= 5) {
    return {
      subtitle: totalDays === 1 ? "Single-day revenue" : "Daily sales revenue",
      specs: specs.map((s) => ({
        label: s.label,
        startIso: s.key,
        endIso: s.key,
      })),
    };
  }

  const groupCount = 5;
  const chunkSize = Math.ceil(totalDays / groupCount);
  const grouped: HeatmapBucketSpec[] = [];
  for (let i = 0; i < totalDays; i += chunkSize) {
    const first = specs[i]!;
    const last = specs[Math.min(totalDays - 1, i + chunkSize - 1)]!;
    const firstDay = Number(first.key.slice(8, 10));
    const lastDay = Number(last.key.slice(8, 10));
    const sameMonth = first.monthKey === last.monthKey;
    const label =
      first.key === last.key
        ? first.label
        : sameMonth
          ? `${firstDay}–${lastDay}`
          : `${first.label.split(" ")[0]}–${last.label.split(" ")[0]}`;
    grouped.push({
      label,
      startIso: first.key,
      endIso: last.key,
    });
  }
  return { subtitle: "Period breakdown revenue", specs: grouped };
}

export function buildScopedHeatmap(
  invoices: readonly InvoiceRecord[],
  salesTargets: readonly SalesTargetRecord[],
  scope: PeriodScope
): {
  columns: string[];
  subtitle: string;
  rows: HeatmapRow[];
} {
  const { subtitle, specs } = buildHeatmapBucketSpecs(scope);
  const rawCellValues: number[] = [];

  const tempRows = salesTargets.map((target) => {
    const repInvoices = invoices.filter(
      (inv) => inv.salesPerson.toLowerCase() === target.salesPerson.toLowerCase()
    );
    const totalRepSales = repInvoices.reduce((s, i) => s + i.nettSales, 0);

    const cells = specs.map((bucket) => {
      const matches = repInvoices.filter(
        (inv) => inv.invDate >= bucket.startIso && inv.invDate <= bucket.endIso
      );
      const cellNett = matches.reduce((s, i) => s + i.nettSales, 0);
      if (cellNett > 0) rawCellValues.push(cellNett);
      return {
        bucketLabel: bucket.label,
        nettSales: cellNett,
        invoiceCount: matches.length,
      };
    });

    return {
      salesPerson: target.salesPerson,
      shortName: shortenSalesName(target.salesPerson),
      product: target.product,
      totalNettSales: totalRepSales,
      cells,
    };
  });

  const maxCell = rawCellValues.length > 0 ? Math.max(...rawCellValues) : 0;

  const rows: HeatmapRow[] = tempRows.map((row) => ({
    ...row,
    cells: row.cells.map((cell) => {
      let intensity: 0 | 1 | 2 | 3 | 4 = 0;
      if (cell.nettSales > 0 && maxCell > 0) {
        const ratio = cell.nettSales / maxCell;
        if (ratio >= 0.7) intensity = 4;
        else if (ratio >= 0.4) intensity = 3;
        else if (ratio >= 0.15) intensity = 2;
        else intensity = 1;
      }
      return {
        ...cell,
        intensity,
      };
    }),
  }));

  return {
    columns: specs.map((s) => s.label),
    subtitle,
    rows,
  };
}

function shortenSalesName(name: string): string {
  const parts = name.trim().split(/\s+/);
  const first = parts[0];
  if (!first) return name;
  return first === "M" && parts[1] ? `M ${parts[1]}` : first;
}

export function filterInvoicesByCategory(
  invoices: InvoiceRecord[],
  category: CategoryFilter
): InvoiceRecord[] {
  if (category === "ALL") return invoices;
  return invoices.filter((inv) => inv.product === category);
}

const ALL_MONTH_KEYS = [
  "01",
  "02",
  "03",
  "04",
  "05",
  "06",
  "07",
  "08",
  "09",
  "10",
  "11",
  "12",
] as const;

function getScopedMonthNumbers(scope: PeriodScope): string[] {
  switch (scope.preset) {
    case "all":
      return [...ALL_MONTH_KEYS];
    case "q1":
      return ["01", "02", "03"];
    case "q2":
      return ["04", "05", "06"];
    case "q3":
      return ["07", "08", "09"];
    case "q4":
      return ["10", "11", "12"];
    case "month":
      return [scope.monthKey?.slice(5, 7) || "01"];
    case "custom": {
      const { startIso, endIso } = resolveDateRangeForScope(scope);
      let y = Number(startIso.slice(0, 4));
      let m = Number(startIso.slice(5, 7));
      const endY = Number(endIso.slice(0, 4));
      const endM = Number(endIso.slice(5, 7));
      const keys: string[] = [];
      let guard = 0;
      while ((y < endY || (y === endY && m <= endM)) && guard < 36) {
        keys.push(String(m).padStart(2, "0"));
        m += 1;
        if (m > 12) {
          m = 1;
          y += 1;
        }
        guard += 1;
      }
      return keys.length > 0 ? keys : [...ALL_MONTH_KEYS];
    }
  }
}

function sumMonthlyTargetKeys(
  monthlyTargets: Record<string, number>,
  keys: readonly string[],
  fallbackAnnual: number
): number {
  const hasAny = ALL_MONTH_KEYS.some((k) => monthlyTargets[k] !== undefined);
  if (!hasAny) {
    return (fallbackAnnual / 12) * keys.length;
  }
  return keys.reduce((sum, k) => sum + (monthlyTargets[k] ?? 0), 0);
}

function resolveTargetFromConfig(
  targetConfig: TargetConfig,
  category: CategoryFilter,
  scope: PeriodScope
): number {
  const companyYearTotal = sumMonthlyTargetKeys(
    targetConfig.monthlyTargets,
    ALL_MONTH_KEYS,
    targetConfig.companyAnnualTarget
  );
  const scopedKeys = getScopedMonthNumbers(scope);
  const companyScoped = sumMonthlyTargetKeys(
    targetConfig.monthlyTargets,
    scopedKeys,
    targetConfig.companyAnnualTarget
  );

  if (category === "ALL") {
    return Math.round(companyScoped);
  }

  const divAnnual = targetConfig.divisionTargets[category];
  const share =
    companyYearTotal > 0
      ? companyScoped / companyYearTotal
      : scopedKeys.length / 12;
  return Math.round(divAnnual * share);
}

export function computeDashboardMetrics(
  data: PortalData,
  category: CategoryFilter,
  periodInput: PeriodScope | string | null = null
): DashboardMetrics {
  const periodScope = normalizePeriodInput(periodInput);
  const categoryInvoices = filterInvoicesByCategory(data.invoices, category);

  const monthBuckets: MonthlyBarPoint[] = MONTH_LABELS.map((label, idx) => ({
    monthIndex: idx,
    monthKey: `2026-${String(idx + 1).padStart(2, "0")}`,
    label,
    nettSales: 0,
    totalPiutang: 0,
    totalDiterima: 0,
    invoiceCount: 0,
    isPeak: false,
  }));

  for (const inv of categoryInvoices) {
    const monthPart = Number(inv.invDate.slice(5, 7));
    if (inv.invDate.startsWith("2026-") && monthPart >= 1 && monthPart <= 12) {
      const bucket = monthBuckets[monthPart - 1];
      if (bucket) {
        bucket.nettSales += inv.nettSales;
        bucket.totalPiutang += inv.totalPiutang;
        bucket.totalDiterima += inv.totalDiterima;
        bucket.invoiceCount += 1;
      }
    }
  }

  let peakValue = 0;
  let peakIdx = -1;
  let activeMonths = 0;
  let activeMonthsSum = 0;

  for (const b of monthBuckets) {
    if (b.nettSales > 0) {
      activeMonths += 1;
      activeMonthsSum += b.nettSales;
    }
    if (b.nettSales > peakValue) {
      peakValue = b.nettSales;
      peakIdx = b.monthIndex;
    }
  }

  const peakBucket = peakIdx >= 0 ? monthBuckets[peakIdx] : undefined;
  if (peakBucket) {
    peakBucket.isPeak = true;
  }

  const avgMonthlySales = activeMonths > 0 ? activeMonthsSum / activeMonths : 0;
  const peakMonthLabel = peakBucket ? `${peakBucket.label} 2026` : "—";

  const activeMonthLabel = formatPeriodScopeLabel(periodScope);

  const filteredInvoices =
    periodScope.preset === "all"
      ? categoryInvoices
      : categoryInvoices.filter((inv) =>
          matchesPeriodScope(inv.invDate, periodScope)
        );

  let totalNettSales = 0;
  let totalPiutang = 0;
  let totalDiterima = 0;
  for (const inv of filteredInvoices) {
    totalNettSales += inv.nettSales;
    totalPiutang += inv.totalPiutang;
    totalDiterima += inv.totalDiterima;
  }

  const invoiceCount = filteredInvoices.length;
  const avgInvoiceValue = invoiceCount > 0 ? totalNettSales / invoiceCount : 0;
  const collectionRate = totalPiutang > 0 ? totalDiterima / totalPiutang : 0;

  const matchingTargets =
    category === "ALL"
      ? data.salesTargets
      : data.salesTargets.filter((t) => t.product === category);
  const monthlyTargetTotal = matchingTargets.reduce((sum, t) => sum + t.monthlyTarget, 0);
  const targetMonths = getTargetMonthsForScope(periodScope, 12);
  const annualTarget = data.targetConfig
    ? resolveTargetFromConfig(data.targetConfig, category, periodScope)
    : monthlyTargetTotal * targetMonths;
  const targetProgressRatio = annualTarget > 0 ? totalNettSales / annualTarget : 0;

  const scopedChart = buildScopedActivityBars(filteredInvoices, periodScope);
  const {
    columns: heatmapColumns,
    subtitle: heatmapSubtitle,
    rows: heatmapRows,
  } = buildScopedHeatmap(filteredInvoices, data.salesTargets, periodScope);

  const recentInvoices = [...filteredInvoices].sort((a, b) => {
    const byDate = b.invDate.localeCompare(a.invDate);
    if (byDate !== 0) return byDate;
    return b.invNo.localeCompare(a.invNo);
  });

  const dates = filteredInvoices.map((i) => i.invDate).sort();
  const minDate = dates[0] ?? "2026-01-01";
  const maxDate = dates[dates.length - 1] ?? "2026-11-09";
  const dateRangeLabel = `${minDate} s/d ${maxDate}`;

  const scopedFleet =
    periodScope.preset === "all"
      ? data.fleetRecords
      : data.fleetRecords.filter((rec) =>
          matchesPeriodScope(rec.tanggal, periodScope)
        );

  let cashOutFleetTotal = 0;
  let cashOutServisTotal = 0;
  let cashOutPajakTotal = 0;
  for (const rec of scopedFleet) {
    cashOutFleetTotal += rec.biaya;
    if (rec.kategori.toUpperCase().includes("PAJAK")) {
      cashOutPajakTotal += rec.biaya;
    } else {
      cashOutServisTotal += rec.biaya;
    }
  }

  return {
    filteredInvoices,
    totalNettSales,
    totalPiutang,
    totalDiterima,
    cashOutFleetTotal,
    cashOutServisTotal,
    cashOutPajakTotal,
    cashOutRecordCount: scopedFleet.length,
    avgInvoiceValue,
    invoiceCount,
    collectionRate,
    annualTarget,
    targetProgressRatio,
    monthlyBars: monthBuckets,
    avgMonthlySales,
    peakMonthLabel,
    scopedBars: scopedChart.bars,
    scopedGranularity: scopedChart.granularity,
    scopedAvgSales: scopedChart.avgSales,
    scopedPeakLabel: scopedChart.peakLabel,
    activeMonthLabel,
    dateRangeLabel,
    heatmapRows,
    heatmapColumns,
    heatmapSubtitle,
    recentInvoices,
  };
}

export interface SalesLeaderboardRow {
  salesPerson: string;
  product: "ICT" | "MS" | "FOA";
  monthlyTarget: number;
  ytdTarget: number;
  annualTarget: number;
  achievedNettSales: number;
  invoiceCount: number;
  ytdProgress: number;
}

export function computeSalesLeaderboard(
  data: PortalData,
  periodInput: PeriodScope | string | null = null
): SalesLeaderboardRow[] {
  const scope = normalizePeriodInput(periodInput);
  const targetMonths = getTargetMonthsForScope(
    scope,
    data.targetConfig ? 12 : 11
  );

  return data.salesTargets
    .map((target) => {
      const invoices = data.invoices.filter(
        (inv) =>
          inv.salesPerson.toLowerCase() === target.salesPerson.toLowerCase() &&
          matchesPeriodScope(inv.invDate, scope)
      );
      const achievedNettSales = invoices.reduce((s, inv) => s + inv.nettSales, 0);
      const ytdTarget = target.monthlyTarget * targetMonths;
      const annualTarget = target.monthlyTarget * 12;
      return {
        salesPerson: target.salesPerson,
        product: target.product,
        monthlyTarget: target.monthlyTarget,
        ytdTarget,
        annualTarget,
        achievedNettSales,
        invoiceCount: invoices.length,
        ytdProgress: ytdTarget > 0 ? achievedNettSales / ytdTarget : 0,
      };
    })
    .sort(
      (a, b) =>
        b.ytdProgress - a.ytdProgress ||
        b.achievedNettSales - a.achievedNettSales
    );
}

export interface ClientSummaryRow {
  clientName: string;
  invoiceCount: number;
  totalNettSales: number;
  totalPiutang: number;
  totalDiterima: number;
  products: ("ICT" | "MS" | "FOA")[];
  lastInvoiceDate: string;
}

export function computeClientSummary(invoices: InvoiceRecord[]): ClientSummaryRow[] {
  const map = new Map<
    string,
    {
      displayName: string;
      invoiceCount: number;
      totalNettSales: number;
      totalPiutang: number;
      totalDiterima: number;
      products: Set<"ICT" | "MS" | "FOA">;
      lastInvoiceDate: string;
    }
  >();

  for (const inv of invoices) {
    const cleanName = inv.clientName.replace(/\s+/g, " ").trim();
    const key = cleanName.toUpperCase();
    const existing = map.get(key);
    if (!existing) {
      map.set(key, {
        displayName: cleanName,
        invoiceCount: 1,
        totalNettSales: inv.nettSales,
        totalPiutang: inv.totalPiutang,
        totalDiterima: inv.totalDiterima,
        products: new Set([inv.product]),
        lastInvoiceDate: inv.invDate,
      });
    } else {
      existing.invoiceCount += 1;
      existing.totalNettSales += inv.nettSales;
      existing.totalPiutang += inv.totalPiutang;
      existing.totalDiterima += inv.totalDiterima;
      existing.products.add(inv.product);
      if (inv.invDate > existing.lastInvoiceDate) {
        existing.lastInvoiceDate = inv.invDate;
      }
    }
  }

  return Array.from(map.values())
    .map((item) => ({
      clientName: item.displayName,
      invoiceCount: item.invoiceCount,
      totalNettSales: item.totalNettSales,
      totalPiutang: item.totalPiutang,
      totalDiterima: item.totalDiterima,
      products: Array.from(item.products).sort(),
      lastInvoiceDate: item.lastInvoiceDate,
    }))
    .sort((a, b) => b.totalNettSales - a.totalNettSales);
}

export interface FleetCategorySummary {
  kategori: string;
  count: number;
  totalBiaya: number;
}

export interface FleetVehicleSummary {
  noPolisi: string;
  jenis: string;
  merkType: string;
  lokasi: string;
  pengguna: string;
  recordCount: number;
  totalBiaya: number;
}

export function computeFleetSummary(records: FleetRecord[]): {
  totalBiaya: number;
  recordCount: number;
  uniqueVehicles: number;
  byCategory: FleetCategorySummary[];
  byVehicle: FleetVehicleSummary[];
} {
  let totalBiaya = 0;
  const catMap = new Map<string, FleetCategorySummary>();
  const vehMap = new Map<string, FleetVehicleSummary>();

  for (const rec of records) {
    totalBiaya += rec.biaya;
    const catKey = rec.kategori || "LAINNYA";
    const cat = catMap.get(catKey);
    if (!cat) {
      catMap.set(catKey, { kategori: catKey, count: 1, totalBiaya: rec.biaya });
    } else {
      cat.count += 1;
      cat.totalBiaya += rec.biaya;
    }

    const plateKey = rec.noPolisi.toUpperCase();
    const veh = vehMap.get(plateKey);
    if (!veh) {
      vehMap.set(plateKey, {
        noPolisi: rec.noPolisi,
        jenis: rec.jenis,
        merkType: rec.merkType,
        lokasi: rec.lokasi,
        pengguna: rec.pengguna,
        recordCount: 1,
        totalBiaya: rec.biaya,
      });
    } else {
      veh.recordCount += 1;
      veh.totalBiaya += rec.biaya;
    }
  }

  return {
    totalBiaya,
    recordCount: records.length,
    uniqueVehicles: vehMap.size,
    byCategory: Array.from(catMap.values()).sort((a, b) => b.totalBiaya - a.totalBiaya),
    byVehicle: Array.from(vehMap.values()).sort((a, b) => b.totalBiaya - a.totalBiaya),
  };
}

function escapeCsvField(val: string | number): string {
  const str = String(val);
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildInvoicesCsv(invoices: InvoiceRecord[]): string {
  const header = [
    "No Invoice",
    "Tanggal",
    "Klien",
    "Site",
    "Project",
    "Kategori",
    "Sales Person",
    "Nett Sales",
    "DPP",
    "PPN",
    "PPh",
    "Total Piutang",
    "Total Diterima",
  ].join(",");

  const rows = invoices.map((inv) =>
    [
      inv.invNo,
      inv.invDate,
      inv.clientName,
      inv.projectSite,
      inv.projectName,
      inv.product,
      inv.salesPerson,
      inv.nettSales,
      inv.dpp,
      inv.ppn,
      inv.pph,
      inv.totalPiutang,
      inv.totalDiterima,
    ]
      .map(escapeCsvField)
      .join(",")
  );

  return [header, ...rows].join("\n");
}

export type DivisionCode = "ICT" | "MS" | "FOA";
export type QuarterCode = "Q1" | "Q2" | "Q3" | "Q4";
export type QuarterFilter = "ALL" | QuarterCode;

export interface DivisionSalesMember {
  salesPerson: string;
  initials: string;
  monthlyTarget: number;
  nettSales: number;
  invoiceCount: number;
  share: number;
}

export interface DivisionProjectSlice {
  projectName: string;
  nettSales: number;
  invoiceCount: number;
  ratio: number;
}

export interface DivisionQuarterPoint {
  quarter: "Q1" | "Q2" | "Q3" | "Q4";
  rangeLabel: string;
  nettSales: number;
  invoiceCount: number;
  isPeak: boolean;
}

export interface DivisionOverview {
  division: DivisionCode;
  totalNettSales: number;
  totalDiterima: number;
  totalPiutang: number;
  cashOutFleetTotal: number;
  cashOutRecordCount: number;
  invoiceCount: number;
  avgInvoiceValue: number;
  collectionRate: number;
  shareOfCompany: number;
  ytdTarget: number;
  annualTarget: number;
  ytdProgress: number;
  peakMonthLabel: string;
  peakMonthSales: number;
  salesTeam: DivisionSalesMember[];
  projectBreakdown: DivisionProjectSlice[];
  quarters: DivisionQuarterPoint[];
  topClients: ClientSummaryRow[];
  recentInvoices: InvoiceRecord[];
}

function getInitials(name: string): string {
  const tokens = name
    .replace(/[.,]/g, " ")
    .trim()
    .split(/\s+/)
    .filter((t) => t.length > 0 && t.toUpperCase() !== "ST");
  if (tokens.length === 0) return "TM";
  if (tokens.length === 1) return (tokens[0] ?? "T").slice(0, 2).toUpperCase();
  const first = tokens[0]?.[0] ?? "";
  const second = tokens[1]?.[0] ?? "";
  return `${first}${second}`.toUpperCase();
}

export const QUARTER_DEFS: Array<{
  quarter: "Q1" | "Q2" | "Q3" | "Q4";
  rangeLabel: string;
  months: readonly string[];
}> = [
  { quarter: "Q1", rangeLabel: "Jan–Mar", months: ["2026-01", "2026-02", "2026-03"] },
  { quarter: "Q2", rangeLabel: "Apr–Jun", months: ["2026-04", "2026-05", "2026-06"] },
  { quarter: "Q3", rangeLabel: "Jul–Sep", months: ["2026-07", "2026-08", "2026-09"] },
  { quarter: "Q4", rangeLabel: "Okt–Nov", months: ["2026-10", "2026-11", "2026-12"] },
];

export function computeDivisionOverview(
  data: PortalData,
  division: DivisionCode,
  activeQuarter: QuarterFilter = "ALL"
): DivisionOverview {
  const companyNett = data.invoices.reduce((sum, i) => sum + i.nettSales, 0);
  const allDivInvoices = data.invoices.filter((i) => i.product === division);

  const rawQuarters = QUARTER_DEFS.map((qDef) => {
    const qInvs = allDivInvoices.filter((inv) =>
      qDef.months.some((m) => inv.invDate.startsWith(m))
    );
    return {
      quarter: qDef.quarter,
      rangeLabel: qDef.rangeLabel,
      nettSales: qInvs.reduce((s, i) => s + i.nettSales, 0),
      invoiceCount: qInvs.length,
      isPeak: false,
    };
  });

  let peakQIdx = 0;
  let peakQVal = -1;
  rawQuarters.forEach((q, idx) => {
    if (q.nettSales > peakQVal) {
      peakQVal = q.nettSales;
      peakQIdx = idx;
    }
  });
  const peakQuarter = rawQuarters[peakQIdx];
  if (peakQuarter) {
    peakQuarter.isPeak = true;
  }

  const activeQDef =
    activeQuarter === "ALL"
      ? undefined
      : QUARTER_DEFS.find((q) => q.quarter === activeQuarter);

  const divInvoices = activeQDef
    ? allDivInvoices.filter((inv) =>
        activeQDef.months.some((m) => inv.invDate.startsWith(m))
      )
    : allDivInvoices;

  let totalNettSales = 0;
  let totalDiterima = 0;
  let totalPiutang = 0;

  const salesMap = new Map<string, { nettSales: number; invoiceCount: number }>();
  const projMap = new Map<string, { nettSales: number; invoiceCount: number }>();
  const monthMap = new Map<number, number>();

  for (const inv of divInvoices) {
    totalNettSales += inv.nettSales;
    totalDiterima += inv.totalDiterima;
    totalPiutang += inv.totalPiutang;

    const repKey = inv.salesPerson;
    const rep = salesMap.get(repKey);
    if (!rep) {
      salesMap.set(repKey, { nettSales: inv.nettSales, invoiceCount: 1 });
    } else {
      rep.nettSales += inv.nettSales;
      rep.invoiceCount += 1;
    }

    const projKey = inv.projectName || "Umum";
    const proj = projMap.get(projKey);
    if (!proj) {
      projMap.set(projKey, { nettSales: inv.nettSales, invoiceCount: 1 });
    } else {
      proj.nettSales += inv.nettSales;
      proj.invoiceCount += 1;
    }

    const m = Number(inv.invDate.slice(5, 7));
    if (inv.invDate.startsWith("2026-") && m >= 1 && m <= 12) {
      monthMap.set(m - 1, (monthMap.get(m - 1) ?? 0) + inv.nettSales);
    }
  }

  let peakMonthIdx = 0;
  let peakMonthSales = 0;
  for (const [idx, val] of monthMap.entries()) {
    if (val > peakMonthSales) {
      peakMonthSales = val;
      peakMonthIdx = idx;
    }
  }
  const peakMonthLabel =
    divInvoices.length > 0 ? `${MONTH_LABELS[peakMonthIdx] ?? "Jan"} 2026` : "—";

  const targetBySales = new Map<string, number>();
  let monthlyTargetSum = 0;
  for (const t of data.salesTargets) {
    if (t.product === division) {
      monthlyTargetSum += t.monthlyTarget;
    }
    targetBySales.set(t.salesPerson.toLowerCase(), t.monthlyTarget);
  }

  const targetMonths = activeQuarter === "ALL" ? 11 : activeQuarter === "Q4" ? 2 : 3;
  const quarterScope: PeriodScope =
    activeQuarter === "ALL"
      ? { preset: "all" }
      : {
          preset: activeQuarter.toLowerCase() as "q1" | "q2" | "q3" | "q4",
        };
  const annualTarget = data.targetConfig
    ? Math.round(data.targetConfig.divisionTargets[division])
    : monthlyTargetSum * 12;
  const ytdTarget = data.targetConfig
    ? resolveTargetFromConfig(data.targetConfig, division, quarterScope)
    : monthlyTargetSum * targetMonths;
  const ytdProgress = ytdTarget > 0 ? totalNettSales / ytdTarget : 0;

  const salesTeam: DivisionSalesMember[] = Array.from(salesMap.entries())
    .map(([salesPerson, stats]) => ({
      salesPerson,
      initials: getInitials(salesPerson),
      monthlyTarget: targetBySales.get(salesPerson.toLowerCase()) ?? 0,
      nettSales: stats.nettSales,
      invoiceCount: stats.invoiceCount,
      share: totalNettSales > 0 ? stats.nettSales / totalNettSales : 0,
    }))
    .sort((a, b) => b.nettSales - a.nettSales);

  const sortedProjects = Array.from(projMap.entries())
    .map(([projectName, stats]) => ({
      projectName,
      nettSales: stats.nettSales,
      invoiceCount: stats.invoiceCount,
      ratio: totalNettSales > 0 ? stats.nettSales / totalNettSales : 0,
    }))
    .sort((a, b) => b.nettSales - a.nettSales);

  let projectBreakdown: DivisionProjectSlice[] = sortedProjects;
  if (sortedProjects.length > 4) {
    const top4 = sortedProjects.slice(0, 4);
    const rest = sortedProjects.slice(4);
    const restNett = rest.reduce((s, r) => s + r.nettSales, 0);
    const restCount = rest.reduce((s, r) => s + r.invoiceCount, 0);
    projectBreakdown = [
      ...top4,
      {
        projectName: "Lainnya",
        nettSales: restNett,
        invoiceCount: restCount,
        ratio: totalNettSales > 0 ? restNett / totalNettSales : 0,
      },
    ];
  }

  const topClients = computeClientSummary(divInvoices).slice(0, 5);
  const recentInvoices = [...divInvoices].sort((a, b) => {
    const byDate = b.invDate.localeCompare(a.invDate);
    if (byDate !== 0) return byDate;
    return b.invNo.localeCompare(a.invNo);
  });

  const invoiceCount = divInvoices.length;

  const scopedFleet = activeQDef
    ? data.fleetRecords.filter((rec) =>
        activeQDef.months.some((m) => rec.tanggal.startsWith(m))
      )
    : data.fleetRecords;
  const cashOutFleetTotal = scopedFleet.reduce((s, r) => s + r.biaya, 0);

  return {
    division,
    totalNettSales,
    totalDiterima,
    totalPiutang,
    cashOutFleetTotal,
    cashOutRecordCount: scopedFleet.length,
    invoiceCount,
    avgInvoiceValue: invoiceCount > 0 ? totalNettSales / invoiceCount : 0,
    collectionRate: totalPiutang > 0 ? totalDiterima / totalPiutang : 0,
    shareOfCompany: companyNett > 0 ? totalNettSales / companyNett : 0,
    ytdTarget,
    annualTarget,
    ytdProgress,
    peakMonthLabel,
    peakMonthSales,
    salesTeam,
    projectBreakdown,
    quarters: rawQuarters,
    topClients,
    recentInvoices,
  };
}

export interface SalesPersonDetail {
  salesPerson: string;
  initials: string;
  division: DivisionCode;
  monthlyTarget: number;
  targetForScope: number;
  ytdProgress: number;
  totalNettSales: number;
  totalCashIn: number;
  totalPiutang: number;
  collectionRate: number;
  invoiceCount: number;
  activeMonthsCount: number;
  uniqueClientsCount: number;
  monthlyBars: MonthlyBarPoint[];
  avgMonthlySales: number;
  peakMonthLabel: string;
  scopedBars: ScopedBarPoint[];
  scopedGranularity: ChartGranularity;
  scopedAvgSales: number;
  scopedPeakLabel: string;
  activeMonthLabel: string | null;
  projects: DivisionProjectSlice[];
  topClients: ClientSummaryRow[];
  recentInvoices: InvoiceRecord[];
}

export function computeSalesPersonDetail(
  data: PortalData,
  salesPerson: string,
  periodInput: PeriodScope | string | null = null
): SalesPersonDetail {
  const periodScope = normalizePeriodInput(periodInput);
  const repInvoices = data.invoices.filter(
    (inv) => inv.salesPerson.toLowerCase() === salesPerson.toLowerCase()
  );

  const targetMatch = data.salesTargets.find(
    (t) => t.salesPerson.toLowerCase() === salesPerson.toLowerCase()
  );
  const division: DivisionCode =
    targetMatch?.product ?? repInvoices[0]?.product ?? "ICT";
  const monthlyTarget = targetMatch?.monthlyTarget ?? 0;

  const monthBuckets: MonthlyBarPoint[] = MONTH_LABELS.map((label, idx) => ({
    monthIndex: idx,
    monthKey: `2026-${String(idx + 1).padStart(2, "0")}`,
    label,
    nettSales: 0,
    totalPiutang: 0,
    totalDiterima: 0,
    invoiceCount: 0,
    isPeak: false,
  }));

  for (const inv of repInvoices) {
    const monthPart = Number(inv.invDate.slice(5, 7));
    if (inv.invDate.startsWith("2026-") && monthPart >= 1 && monthPart <= 12) {
      const bucket = monthBuckets[monthPart - 1];
      if (bucket) {
        bucket.nettSales += inv.nettSales;
        bucket.totalPiutang += inv.totalPiutang;
        bucket.totalDiterima += inv.totalDiterima;
        bucket.invoiceCount += 1;
      }
    }
  }

  let peakValue = 0;
  let peakIdx = -1;
  let activeMonthsAll = 0;
  let activeSum = 0;

  for (const b of monthBuckets) {
    if (b.invoiceCount > 0) {
      activeMonthsAll += 1;
      activeSum += b.nettSales;
    }
    if (b.nettSales > peakValue) {
      peakValue = b.nettSales;
      peakIdx = b.monthIndex;
    }
  }
  const peakBucket = peakIdx >= 0 ? monthBuckets[peakIdx] : undefined;
  if (peakBucket) {
    peakBucket.isPeak = true;
  }

  const avgMonthlySales =
    activeMonthsAll > 0 ? activeSum / activeMonthsAll : 0;
  const peakMonthLabel = peakBucket ? `${peakBucket.label} 2026` : "—";

  const activeMonthLabel = formatPeriodScopeLabel(periodScope);
  const scopedInvoices =
    periodScope.preset === "all"
      ? repInvoices
      : repInvoices.filter((inv) => matchesPeriodScope(inv.invDate, periodScope));

  const scopedChart = buildScopedActivityBars(scopedInvoices, periodScope);
  const activeMonthsCount = new Set(
    scopedInvoices.map((inv) => inv.invDate.slice(0, 7))
  ).size;

  let totalNettSales = 0;
  let totalCashIn = 0;
  let totalPiutang = 0;
  const projMap = new Map<string, { nettSales: number; invoiceCount: number }>();

  for (const inv of scopedInvoices) {
    totalNettSales += inv.nettSales;
    totalCashIn += inv.totalDiterima;
    totalPiutang += inv.totalPiutang;
    const projKey = inv.projectName || "Umum";
    const existing = projMap.get(projKey);
    if (!existing) {
      projMap.set(projKey, { nettSales: inv.nettSales, invoiceCount: 1 });
    } else {
      existing.nettSales += inv.nettSales;
      existing.invoiceCount += 1;
    }
  }

  const targetMonths = getTargetMonthsForScope(
    periodScope,
    data.targetConfig ? 12 : 11
  );
  const targetForScope = monthlyTarget * targetMonths;
  const ytdProgress = targetForScope > 0 ? totalNettSales / targetForScope : 0;
  const collectionRate = totalPiutang > 0 ? totalCashIn / totalPiutang : 0;

  const projects: DivisionProjectSlice[] = Array.from(projMap.entries())
    .map(([projectName, stats]) => ({
      projectName,
      nettSales: stats.nettSales,
      invoiceCount: stats.invoiceCount,
      ratio: totalNettSales > 0 ? stats.nettSales / totalNettSales : 0,
    }))
    .sort((a, b) => b.nettSales - a.nettSales);

  const allClients = computeClientSummary(scopedInvoices);
  const recentInvoices = [...scopedInvoices].sort((a, b) => {
    const byDate = b.invDate.localeCompare(a.invDate);
    if (byDate !== 0) return byDate;
    return b.invNo.localeCompare(a.invNo);
  });

  return {
    salesPerson: targetMatch?.salesPerson ?? salesPerson,
    initials: getInitials(salesPerson),
    division,
    monthlyTarget,
    targetForScope,
    ytdProgress,
    totalNettSales,
    totalCashIn,
    totalPiutang,
    collectionRate,
    invoiceCount: scopedInvoices.length,
    activeMonthsCount,
    uniqueClientsCount: allClients.length,
    monthlyBars: monthBuckets,
    avgMonthlySales,
    peakMonthLabel,
    scopedBars: scopedChart.bars,
    scopedGranularity: scopedChart.granularity,
    scopedAvgSales: scopedChart.avgSales,
    scopedPeakLabel: scopedChart.peakLabel,
    activeMonthLabel,
    projects,
    topClients: allClients.slice(0, 5),
    recentInvoices,
  };
}

export const PAYMENT_TERMS_OPTIONS = [
  { label: "Immediate Payment", days: 0 },
  { label: "15 Days", days: 15 },
  { label: "30 Days", days: 30 },
  { label: "45 Days", days: 45 },
  { label: "60 Days", days: 60 },
  { label: "End of Following Month", days: 30 },
] as const;

export const SALES_CHANNEL_OPTIONS = [
  "Sales",
  "ICT",
  "MS",
  "FOA",
  "Lainnya",
] as const;

export const ACCOUNT_OPTIONS = [
  "400000 Pendapatan Usaha",
  "410000 Pendapatan Jasa ICT",
  "410100 Pendapatan Managed Service",
  "410200 Pendapatan Fiber Optic Access",
] as const;

export const UOM_OPTIONS = [
  "Unit(s)",
  "Pcs",
  "Set",
  "Service",
  "Lot",
  "Paket",
  "Bulan",
  "Meter",
  "Box",
  "Roll",
] as const;

export const TAX_OPTIONS = [
  { id: "PPN 11%", label: "PPN 11%", rate: 0.11, kind: "ppn" as const },
  { id: "PPN 12%", label: "PPN 12%", rate: 0.12, kind: "ppn" as const },
  { id: "PPh 23 (-2%)", label: "PPh 23 (-2%)", rate: -0.02, kind: "pph" as const },
  { id: "Non-Pajak", label: "Non-Pajak", rate: 0, kind: "none" as const },
] as const;

export const TTD_OPTIONS = [
  "Yuzda Aulia Azhar, S.E",
  "Ardian",
  "Ronald Prakoso Putra",
  "M Azhar Ramadhan",
] as const;

export const invoiceLineDraftSchema = z.object({
  id: z.string(),
  inventoryLotId: z.string().optional(),
  supplierName: z.string().optional(),
  buyUnitPrice: z.number().nonnegative().optional(),
  product: z.string().trim().min(1, "Product pada Invoice Lines wajib diisi"),
  description: z.string().trim().optional().default(""),
  account: z.string().trim().min(1, "Account wajib dipilih"),
  analyticAccount: z.string().trim().optional().default(""),
  analyticTags: z.array(z.string().trim().min(1)).default([]),
  quantity: z.number().min(1, "Quantity minimal 1"),
  uom: z.string().trim().min(1),
  unitPrice: z.number().positive("Unit Price harus lebih dari Rp 0"),
  discountPercent: z.number().min(0).max(100),
  taxes: z.array(z.string()).default([]),
});

export const invoiceDraftSchema = z.object({
  customer: z.string().trim().min(1, "Customer wajib dipilih atau diisi"),
  paymentTerms: z.string().trim().optional().default(""),
  noFakturPajak: z.string().trim().optional().default(""),
  tglFakturPajak: z.string().trim().optional().default(""),
  invoiceDate: z.string().trim().min(1, "Invoice Date wajib diisi"),
  dueDate: z.string().trim().optional().default(""),
  salesperson: z.string().trim().min(1, "Salesperson wajib dipilih"),
  salesChannel: z.string().trim().min(1, "Sales Channel wajib dipilih"),
  ttd: z.string().trim().min(1, "TTD wajib dipilih"),
  lines: z.array(invoiceLineDraftSchema).min(1, "Minimal 1 baris item invoice"),
  reference: z.string().trim().optional().default(""),
  journal: z.string().trim().optional().default("Customer Invoices (IDR)"),
  paymentReference: z.string().trim().optional().default(""),
  internalNote: z.string().trim().optional().default(""),
  missionOrderId: z.string().trim().optional().default(""),
  clientPoNo: z.string().trim().optional().default(""),
});

export type InvoiceLineDraft = z.infer<typeof invoiceLineDraftSchema>;
export type InvoiceDraft = z.infer<typeof invoiceDraftSchema>;

export function computeLineSubtotal(line: Pick<InvoiceLineDraft, "quantity" | "unitPrice" | "discountPercent">): number {
  const gross = Math.max(0, line.quantity) * Math.max(0, line.unitPrice);
  const clampedDiscount = Math.min(100, Math.max(0, line.discountPercent));
  return Math.round(gross * (1 - clampedDiscount / 100));
}

export function computeInvoiceTotals(lines: readonly InvoiceLineDraft[]): {
  untaxedAmount: number;
  taxAmount: number;
  ppnAmount: number;
  pphAmount: number;
  total: number;
} {
  let untaxedAmount = 0;
  let ppnAmount = 0;
  let pphAmount = 0;

  for (const line of lines) {
    const subtotal = computeLineSubtotal(line);
    untaxedAmount += subtotal;
    for (const taxId of line.taxes) {
      const tax = TAX_OPTIONS.find((t) => t.id === taxId);
      if (!tax || tax.rate === 0) continue;
      if (tax.kind === "ppn") {
        ppnAmount += Math.round(subtotal * tax.rate);
      } else if (tax.kind === "pph") {
        pphAmount += Math.round(subtotal * tax.rate);
      }
    }
  }

  const taxAmount = ppnAmount + pphAmount;
  const total = Math.max(0, untaxedAmount + taxAmount);

  return { untaxedAmount, taxAmount, ppnAmount, pphAmount, total };
}

function inferDivisionFromDraft(draft: InvoiceDraft): DivisionCode {
  if (
    draft.salesChannel === "ICT" ||
    draft.salesChannel === "MS" ||
    draft.salesChannel === "FOA"
  ) {
    return draft.salesChannel;
  }
  const joined = draft.lines
    .map((l) => `${l.product} ${l.analyticAccount} ${l.account}`.toUpperCase())
    .join(" ");
  if (joined.includes("MS") || joined.includes("MANAGED")) return "MS";
  if (joined.includes("FOA") || joined.includes("FIBER") || joined.includes("FTTH")) {
    return "FOA";
  }
  return "ICT";
}

export function buildInvoiceRecordFromDraft(
  draft: InvoiceDraft,
  existingCount: number
): InvoiceRecord {
  const totals = computeInvoiceTotals(draft.lines);
  const division = inferDivisionFromDraft(draft);
  const seq = String(existingCount + 1).padStart(3, "0");
  const datePart = draft.invoiceDate.slice(2, 7).replace("-", "");
  const invNo =
    draft.reference.trim() || `INV/2026/${datePart || "12"}/${seq}`;
  const firstLine = draft.lines[0];

  return {
    invNo,
    invDate: draft.invoiceDate,
    clientName: draft.customer,
    projectSite: draft.lines.flatMap((l) => l.analyticTags).slice(0, 2).join(", ") || "Umum",
    projectName:
      firstLine?.analyticAccount ||
      firstLine?.description ||
      firstLine?.product ||
      "Draft Invoice",
    product: division,
    salesPerson: draft.salesperson,
    nettSales: totals.untaxedAmount,
    dpp: totals.untaxedAmount,
    ppn: totals.ppnAmount,
    pph: totals.pphAmount,
    totalPiutang: totals.total,
    totalDiterima: 0,
    dueDate: draft.dueDate.trim() || undefined,
  };
}

export function extractInvoiceFormOptions(data: PortalData): {
  customers: string[];
  salespersons: string[];
  projects: string[];
} {
  const customers = Array.from(
    new Set(data.invoices.map((i) => i.clientName).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b));

  const salesSet = new Set<string>();
  for (const t of data.salesTargets) salesSet.add(t.salesPerson);
  for (const i of data.invoices) {
    if (i.salesPerson) salesSet.add(i.salesPerson);
  }
  const salespersons = Array.from(salesSet).sort((a, b) => a.localeCompare(b));

  const projects = Array.from(
    new Set([
      ...data.projects,
      ...data.invoices.map((i) => i.projectName).filter(Boolean),
    ])
  ).sort((a, b) => a.localeCompare(b));

  return { customers, salespersons, projects };
}

export type InvoiceStatusLabel = "Lunas" | "Tercatat" | "Terbit" | "Draft";
export type InvoiceStatusTone = "ok" | "muted" | "warn";
export type InvoiceRowClass = "" | "p-row-lunas" | "p-row-terbit" | "p-row-draft";
export type InvoiceSwatchClass =
  | "p-swatch-normal"
  | "p-swatch-lunas"
  | "p-swatch-terbit"
  | "p-swatch-draft";

export interface InvoiceStatusMeta {
  label: InvoiceStatusLabel;
  tone: InvoiceStatusTone;
  badgeClass: "p-badge-ok" | "p-badge-muted" | "p-badge-warn";
  rowClass: InvoiceRowClass;
  activeStep: 1 | 2 | 3 | 4;
  progressRatio: number;
}

export const INVOICE_STATUS_LEGEND: ReadonlyArray<{
  status: InvoiceStatusLabel;
  label: string;
  description: string;
  swatchClass: InvoiceSwatchClass;
}> = [
  {
    status: "Tercatat",
    label: "Normal (Tercatat)",
    description: "Pembayaran tercatat sebagian / rutin",
    swatchClass: "p-swatch-normal",
  },
  {
    status: "Lunas",
    label: "Lunas",
    description: "Pembayaran masuk ≥ total piutang",
    swatchClass: "p-swatch-lunas",
  },
  {
    status: "Terbit",
    label: "Terbit",
    description: "Menunggu pembayaran (Rp 0 diterima)",
    swatchClass: "p-swatch-terbit",
  },
  {
    status: "Draft",
    label: "Draft",
    description: "Konsep invoice (nominal Rp 0)",
    swatchClass: "p-swatch-draft",
  },
];

export function getInvoiceStatusMeta(invoice: InvoiceRecord): InvoiceStatusMeta {
  const isLunas =
    invoice.totalPiutang > 0 && invoice.totalDiterima >= invoice.totalPiutang;
  const isTercatat = !isLunas && invoice.totalDiterima > 0;
  const isDraft =
    invoice.nettSales === 0 &&
    invoice.totalPiutang === 0 &&
    invoice.totalDiterima === 0;

  const progressRatio =
    invoice.totalPiutang > 0
      ? Math.min(1, Math.max(0, invoice.totalDiterima / invoice.totalPiutang))
      : 0;

  if (isLunas) {
    return {
      label: "Lunas",
      tone: "ok",
      badgeClass: "p-badge-ok",
      rowClass: "p-row-lunas",
      activeStep: 4,
      progressRatio: 1,
    };
  }
  if (isTercatat) {
    return {
      label: "Tercatat",
      tone: "ok",
      badgeClass: "p-badge-ok",
      rowClass: "",
      activeStep: 3,
      progressRatio,
    };
  }
  if (isDraft) {
    return {
      label: "Draft",
      tone: "warn",
      badgeClass: "p-badge-warn",
      rowClass: "p-row-draft",
      activeStep: 1,
      progressRatio: 0,
    };
  }
  return {
    label: "Terbit",
    tone: "muted",
    badgeClass: "p-badge-muted",
    rowClass: "p-row-terbit",
    activeStep: 2,
    progressRatio: 0,
  };
}

export interface StoredCustomInvoice {
  record: InvoiceRecord;
  draft?: InvoiceDraft;
}

export const invoicePaymentEntrySchema = z.object({
  id: z.string(),
  date: z.string().trim().min(1),
  amount: z.number().positive(),
  note: z.string().trim().optional().default(""),
});

export const invoicePaymentLogSchema = z.object({
  entries: z.array(invoicePaymentEntrySchema).default([]),
  noFakturPajak: z.string().trim().optional().default(""),
  tglFakturPajak: z.string().trim().optional().default(""),
});

export type InvoicePaymentEntry = z.infer<typeof invoicePaymentEntrySchema>;
export type InvoicePaymentLog = z.infer<typeof invoicePaymentLogSchema>;

export interface UpcomingDueInvoice {
  invoice: InvoiceRecord;
  dueDate: string | null;
  hasExplicitDueDate: boolean;
  remainingDue: number;
}

export function getUpcomingDueInvoices(
  invoices: readonly InvoiceRecord[],
  customDraftMap?: ReadonlyMap<string, InvoiceDraft>,
  category: CategoryFilter = "ALL"
): UpcomingDueInvoice[] {
  const explicitDue: UpcomingDueInvoice[] = [];
  const unpaidTerbitNoDue: UpcomingDueInvoice[] = [];
  const unpaidPartialNoDue: UpcomingDueInvoice[] = [];

  for (const invoice of invoices) {
    if (category !== "ALL" && invoice.product !== category) continue;
    const remainingDue = Math.max(
      0,
      invoice.totalPiutang - invoice.totalDiterima
    );
    if (invoice.totalPiutang <= 0 || remainingDue <= 0) continue;

    const dueDate = (
      invoice.dueDate ||
      customDraftMap?.get(invoice.invNo)?.dueDate ||
      ""
    ).trim();

    if (dueDate) {
      explicitDue.push({
        invoice,
        dueDate,
        hasExplicitDueDate: true,
        remainingDue,
      });
    } else if (invoice.totalDiterima === 0) {
      unpaidTerbitNoDue.push({
        invoice,
        dueDate: null,
        hasExplicitDueDate: false,
        remainingDue,
      });
    } else {
      unpaidPartialNoDue.push({
        invoice,
        dueDate: null,
        hasExplicitDueDate: false,
        remainingDue,
      });
    }
  }

  explicitDue.sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""));
  unpaidTerbitNoDue.sort((a, b) =>
    a.invoice.invDate.localeCompare(b.invoice.invDate)
  );
  unpaidPartialNoDue.sort(
    (a, b) =>
      b.remainingDue - a.remainingDue ||
      a.invoice.invDate.localeCompare(b.invoice.invDate)
  );

  return [...explicitDue, ...unpaidTerbitNoDue, ...unpaidPartialNoDue];
}

const TERBILANG_WORDS = [
  "",
  "SATU",
  "DUA",
  "TIGA",
  "EMPAT",
  "LIMA",
  "ENAM",
  "TUJUH",
  "DELAPAN",
  "SEMBILAN",
  "SEPULUH",
  "SEBELAS",
] as const;

function terbilangSegment(n: number): string {
  if (n === 0) return "";
  if (n < 12) return TERBILANG_WORDS[n] ?? "";
  if (n < 20) return `${terbilangSegment(n - 10)} BELAS`;
  if (n < 100) {
    const tens = terbilangSegment(Math.floor(n / 10));
    const rem = terbilangSegment(n % 10);
    return rem ? `${tens} PULUH ${rem}` : `${tens} PULUH`;
  }
  if (n < 200) {
    const rem = terbilangSegment(n - 100);
    return rem ? `SERATUS ${rem}` : "SERATUS";
  }
  if (n < 1000) {
    const hundreds = terbilangSegment(Math.floor(n / 100));
    const rem = terbilangSegment(n % 100);
    return rem ? `${hundreds} RATUS ${rem}` : `${hundreds} RATUS`;
  }
  if (n < 2000) {
    const rem = terbilangSegment(n - 1000);
    return rem ? `SERIBU ${rem}` : "SERIBU";
  }
  if (n < 1_000_000) {
    const thousands = terbilangSegment(Math.floor(n / 1000));
    const rem = terbilangSegment(n % 1000);
    return rem ? `${thousands} RIBU ${rem}` : `${thousands} RIBU`;
  }
  if (n < 1_000_000_000) {
    const millions = terbilangSegment(Math.floor(n / 1_000_000));
    const rem = terbilangSegment(n % 1_000_000);
    return rem ? `${millions} JUTA ${rem}` : `${millions} JUTA`;
  }
  if (n < 1_000_000_000_000) {
    const billions = terbilangSegment(Math.floor(n / 1_000_000_000));
    const rem = terbilangSegment(n % 1_000_000_000);
    return rem ? `${billions} MILIAR ${rem}` : `${billions} MILIAR`;
  }
  const trillions = terbilangSegment(Math.floor(n / 1_000_000_000_000));
  const rem = terbilangSegment(n % 1_000_000_000_000);
  return rem ? `${trillions} TRILIUN ${rem}` : `${trillions} TRILIUN`;
}

export function formatTerbilangIdr(amount: number): string {
  const rounded = Math.round(Math.abs(Number.isFinite(amount) ? amount : 0));
  if (rounded === 0) return "NOL RUPIAH";
  const words = terbilangSegment(rounded).replace(/\s+/g, " ").trim();
  const prefix = amount < 0 ? "MINUS " : "";
  return `${prefix}${words} RUPIAH`;
}