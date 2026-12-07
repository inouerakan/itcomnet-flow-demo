import { z } from "zod";
import type { DivisionCode, PortalData } from "./data";

export const DIVISION_NAMES = ["ICT", "MS", "FOA"] as const;
export type DivisionName = DivisionCode;

export const MONTH_KEYS = [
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
export type MonthKey = (typeof MONTH_KEYS)[number];

const divisionCodeSchema = z.preprocess(
  (v) => (v === "Managed Service" ? "MS" : v),
  z.enum(DIVISION_NAMES)
);

const divisionTargetsSchema = z.preprocess(
  (raw) => {
    if (!raw || typeof raw !== "object") return raw;
    const obj = raw as Record<string, unknown>;
    return {
      ICT: obj.ICT ?? 6_000_000_000,
      MS: obj.MS ?? obj["Managed Service"] ?? 3_500_000_000,
      FOA: obj.FOA ?? 2_500_000_000,
    };
  },
  z.object({
    ICT: z.number().min(0).default(6_000_000_000),
    MS: z.number().min(0).default(3_500_000_000),
    FOA: z.number().min(0).default(2_500_000_000),
  })
);

export const salesQuotaSchema = z.object({
  salesPerson: z.string().trim().min(1),
  division: divisionCodeSchema.default("ICT"),
  annualTarget: z.number().min(0),
  active: z.boolean().default(true),
});

export const masterAdminConfigSchema = z.object({
  fiscalYear: z.number().int().min(2020).max(2099).default(2026),
  companyAnnualTarget: z.number().min(0).default(12_000_000_000),
  divisionTargets: divisionTargetsSchema.default({
    ICT: 6_000_000_000,
    MS: 3_500_000_000,
    FOA: 2_500_000_000,
  }),
  monthlyTargets: z.record(z.string(), z.number().min(0)).default({}),
  salesQuotas: z.array(salesQuotaSchema).default([]),
  signatories: z
    .array(z.string().trim().min(1))
    .default([
      "Yuzda Aulia Azhar, S.E",
      "Ardian",
      "Ronald Prakoso Putra",
      "M Azhar Ramadhan",
    ]),
  paymentTerms: z
    .array(z.string().trim().min(1))
    .default([
      "Immediate Payment",
      "15 Days",
      "30 Days",
      "45 Days",
      "60 Days",
      "End of Following Month",
    ]),
  defaultPpnPercent: z.number().min(0).max(100).default(11),
  defaultPphPercent: z.number().min(0).max(100).default(2),
});

export type SalesQuotaConfig = z.infer<typeof salesQuotaSchema>;
export type MasterAdminConfig = z.infer<typeof masterAdminConfigSchema>;

export function distributeEvenly(total: number): Record<MonthKey, number> {
  const cleanTotal = Math.max(0, Math.round(total));
  const base = Math.floor(cleanTotal / 12);
  const remainder = cleanTotal - base * 12;
  const result = {} as Record<MonthKey, number>;
  for (const key of MONTH_KEYS) {
    result[key] = key === "12" ? base + remainder : base;
  }
  return result;
}

export const DEFAULT_MASTER_ADMIN_CONFIG: MasterAdminConfig = {
  fiscalYear: 2026,
  companyAnnualTarget: 12_000_000_000,
  divisionTargets: {
    ICT: 6_000_000_000,
    MS: 3_500_000_000,
    FOA: 2_500_000_000,
  },
  monthlyTargets: distributeEvenly(12_000_000_000),
  salesQuotas: [],
  signatories: [
    "Yuzda Aulia Azhar, S.E",
    "Ardian",
    "Ronald Prakoso Putra",
    "M Azhar Ramadhan",
  ],
  paymentTerms: [
    "Immediate Payment",
    "15 Days",
    "30 Days",
    "45 Days",
    "60 Days",
    "End of Following Month",
  ],
  defaultPpnPercent: 11,
  defaultPphPercent: 2,
};

const MASTER_ADMIN_STORAGE_KEY = "itcom-portal-master-admin";
const MASTER_ADMIN_EVENT = "itcom-portal-master-admin-change";

let memoryFallback: MasterAdminConfig = DEFAULT_MASTER_ADMIN_CONFIG;
let cachedRaw: string | null = null;
let cachedParsed: MasterAdminConfig = DEFAULT_MASTER_ADMIN_CONFIG;

export function subscribeMasterAdminConfig(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(MASTER_ADMIN_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(MASTER_ADMIN_EVENT, callback);
  };
}

export function getMasterAdminConfigSnapshot(): MasterAdminConfig {
  if (typeof window === "undefined") return DEFAULT_MASTER_ADMIN_CONFIG;
  try {
    const raw = window.localStorage.getItem(MASTER_ADMIN_STORAGE_KEY);
    if (!raw) return DEFAULT_MASTER_ADMIN_CONFIG;
    if (raw === cachedRaw) return cachedParsed;
    const parsed = masterAdminConfigSchema.safeParse(JSON.parse(raw));
    cachedRaw = raw;
    cachedParsed = parsed.success ? parsed.data : DEFAULT_MASTER_ADMIN_CONFIG;
    return cachedParsed;
  } catch {
    return memoryFallback;
  }
}

export function getMasterAdminConfigServerSnapshot(): MasterAdminConfig {
  return DEFAULT_MASTER_ADMIN_CONFIG;
}

export function saveMasterAdminConfig(next: MasterAdminConfig) {
  const validated = masterAdminConfigSchema.parse(next);
  memoryFallback = validated;
  if (typeof window === "undefined") return;
  try {
    const serialized = JSON.stringify(validated);
    cachedRaw = serialized;
    cachedParsed = validated;
    window.localStorage.setItem(MASTER_ADMIN_STORAGE_KEY, serialized);
  } catch {
    // Fallback relies on memoryFallback
  }
  window.dispatchEvent(new Event(MASTER_ADMIN_EVENT));
}

export function resetMasterAdminConfig() {
  memoryFallback = DEFAULT_MASTER_ADMIN_CONFIG;
  cachedRaw = null;
  cachedParsed = DEFAULT_MASTER_ADMIN_CONFIG;
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(MASTER_ADMIN_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  window.dispatchEvent(new Event(MASTER_ADMIN_EVENT));
}

export function applyMasterAdminConfig(
  data: PortalData,
  config: MasterAdminConfig
): PortalData {
  const salesTargets =
    config.salesQuotas.length > 0
      ? config.salesQuotas
          .filter((q) => q.active)
          .map((q) => ({
            salesPerson: q.salesPerson,
            product: q.division,
            monthlyTarget: q.annualTarget / 12,
          }))
      : data.salesTargets;

  return {
    ...data,
    salesTargets,
    annualSummary: {
      ...data.annualSummary,
      year: String(config.fiscalYear),
      targetYear: config.companyAnnualTarget,
      percentYear:
        config.companyAnnualTarget > 0
          ? data.annualSummary.achievedYear / config.companyAnnualTarget
          : 0,
    },
    targetConfig: {
      fiscalYear: config.fiscalYear,
      companyAnnualTarget: config.companyAnnualTarget,
      divisionTargets: config.divisionTargets,
      monthlyTargets: config.monthlyTargets,
    },
  };
}