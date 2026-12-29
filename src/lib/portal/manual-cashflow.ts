import { z } from "zod";

export const MANUAL_CASHFLOW_TYPES = ["in", "out"] as const;
export type ManualCashflowType = (typeof MANUAL_CASHFLOW_TYPES)[number];

export const MANUAL_CASH_IN_CATEGORIES = [
  "Other Income",
  "Refund / Reimbursement",
  "Capital / Fund Deposit",
  "Other",
] as const;

export const MANUAL_CASH_OUT_CATEGORIES = [
  "Office Operations",
  "Transport & Survey",
  "Incidental Procurement",
  "Payroll & Overtime",
  "Utilities",
  "Other",
] as const;

export const COST_CENTER_TYPES = ["project_cogs", "office_opex"] as const;
export type CostCenterType = (typeof COST_CENTER_TYPES)[number];

export const COST_CENTER_LABELS: Record<CostCenterType, string> = {
  project_cogs: "Project COGS",
  office_opex: "Office Opex",
};

export function getDefaultCostCenterForCategory(
  category: string
): CostCenterType {
  return category.trim() === "Incidental Procurement"
    ? "project_cogs"
    : "office_opex";
}

export function resolveManualCostCenter(
  entry: Pick<ManualCashflowEntry, "category" | "costCenter">
): CostCenterType {
  return entry.costCenter ?? getDefaultCostCenterForCategory(entry.category);
}

export const manualCashflowDraftSchema = z.object({
  type: z.enum(MANUAL_CASHFLOW_TYPES),
  date: z.string().trim().min(1, "Transaction date is required"),
  category: z.string().trim().min(1, "Category is required"),
  description: z.string().trim().min(1, "Description is required"),
  amount: z.number().positive("Amount must be greater than Rp 0"),
  referenceNo: z.string().trim().optional().default(""),
  costCenter: z.enum(COST_CENTER_TYPES).optional(),
});

export const manualCashflowEntrySchema = manualCashflowDraftSchema.extend({
  id: z.string(),
  createdAt: z.string(),
});

export type ManualCashflowDraft = z.infer<typeof manualCashflowDraftSchema>;
export type ManualCashflowEntry = z.infer<typeof manualCashflowEntrySchema>;

const MANUAL_CASHFLOW_STORAGE_KEY = "itcom-portal-manual-cashflow";
const MANUAL_CASHFLOW_EVENT = "itcom-portal-manual-cashflow-change";
const EMPTY_ENTRIES: ManualCashflowEntry[] = [];

let memoryFallback: ManualCashflowEntry[] = EMPTY_ENTRIES;
let cachedRaw: string | null = null;
let cachedParsed: ManualCashflowEntry[] = EMPTY_ENTRIES;

export function subscribeManualCashflow(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(MANUAL_CASHFLOW_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(MANUAL_CASHFLOW_EVENT, callback);
  };
}

export function getManualCashflowSnapshot(): ManualCashflowEntry[] {
  try {
    const raw = window.localStorage.getItem(MANUAL_CASHFLOW_STORAGE_KEY);
    if (!raw) return EMPTY_ENTRIES;
    if (raw === cachedRaw) return cachedParsed;
    const parsed = z.array(manualCashflowEntrySchema).safeParse(JSON.parse(raw));
    cachedRaw = raw;
    cachedParsed = parsed.success ? parsed.data : EMPTY_ENTRIES;
    return cachedParsed;
  } catch {
    return memoryFallback;
  }
}

export function getManualCashflowServerSnapshot(): ManualCashflowEntry[] {
  return EMPTY_ENTRIES;
}

export function persistManualCashflow(entries: ManualCashflowEntry[]) {
  memoryFallback = entries;
  const serialized = JSON.stringify(entries);
  cachedRaw = serialized;
  cachedParsed = entries;
  try {
    window.localStorage.setItem(MANUAL_CASHFLOW_STORAGE_KEY, serialized);
  } catch {
    // Fallback relies on memoryFallback
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(MANUAL_CASHFLOW_EVENT));
  }
}

export function addManualCashflowEntry(
  draft: ManualCashflowDraft
): ManualCashflowEntry {
  const validated = manualCashflowDraftSchema.parse(draft);
  const current = getManualCashflowSnapshot();
  const nowIso = new Date().toISOString();
  const entry: ManualCashflowEntry = {
    ...validated,
    id: `mcf-${Date.now()}-${current.length + 1}`,
    createdAt: nowIso,
  };
  persistManualCashflow([entry, ...current]);
  return entry;
}

export function updateManualCashflowEntry(
  id: string,
  draft: ManualCashflowDraft
): ManualCashflowEntry | null {
  const validated = manualCashflowDraftSchema.parse(draft);
  const current = getManualCashflowSnapshot();
  let updated: ManualCashflowEntry | null = null;
  const next = current.map((item) => {
    if (item.id !== id) return item;
    updated = {
      ...item,
      ...validated,
    };
    return updated;
  });
  if (updated) {
    persistManualCashflow(next);
  }
  return updated;
}

export function deleteManualCashflowEntry(id: string): boolean {
  const current = getManualCashflowSnapshot();
  const next = current.filter((item) => item.id !== id);
  if (next.length === current.length) return false;
  persistManualCashflow(next);
  return true;
}
