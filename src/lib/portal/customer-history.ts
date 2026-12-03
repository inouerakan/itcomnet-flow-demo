import { z } from "zod";
import type { InvoiceRecord } from "./data";

export const customerHistoryEntrySchema = z.object({
  name: z.string().trim().min(1),
  normalizedName: z.string().trim().min(1),
  invoiceCount: z.number().int().min(1),
  lastUsedAt: z.string(),
  source: z.enum(["seed", "cache"]),
});

export type CustomerHistoryEntry = z.infer<typeof customerHistoryEntrySchema>;

const CUSTOMER_HISTORY_STORAGE_KEY = "itcom-portal-customer-history-cache";
const CUSTOMER_HISTORY_EVENT = "itcom-portal-customer-history-change";
const EMPTY_CUSTOMER_HISTORY: CustomerHistoryEntry[] = [];

let memoryFallback: CustomerHistoryEntry[] = EMPTY_CUSTOMER_HISTORY;
let cachedRawJson: string | null = null;
let cachedParsedEntries: CustomerHistoryEntry[] = EMPTY_CUSTOMER_HISTORY;

function normalizeCustomerName(name: string): string {
  return name.replace(/\s+/g, " ").trim().toUpperCase();
}

export function subscribeCustomerHistory(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(CUSTOMER_HISTORY_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(CUSTOMER_HISTORY_EVENT, callback);
  };
}

export function getCustomerHistorySnapshot(): CustomerHistoryEntry[] {
  try {
    const raw = window.localStorage.getItem(CUSTOMER_HISTORY_STORAGE_KEY);
    if (!raw) return EMPTY_CUSTOMER_HISTORY;
    if (raw === cachedRawJson) return cachedParsedEntries;
    const parsed = z.array(customerHistoryEntrySchema).safeParse(JSON.parse(raw));
    cachedRawJson = raw;
    cachedParsedEntries = parsed.success ? parsed.data : EMPTY_CUSTOMER_HISTORY;
    return cachedParsedEntries;
  } catch {
    return memoryFallback;
  }
}

export function getCustomerHistoryServerSnapshot(): CustomerHistoryEntry[] {
  return EMPTY_CUSTOMER_HISTORY;
}

/**
 * Records a customer name into the browser database-cache store so customer history
 * persists across sessions without rendering a dropdown on the plain text input.
 * Ready to sync to a PostgreSQL/Drizzle `customer_history` table in Phase 3.
 */
export function recordCustomerHistory(
  rawName: string,
  dateIso?: string
): CustomerHistoryEntry[] {
  const cleanName = rawName.replace(/\s+/g, " ").trim();
  if (!cleanName) return getCustomerHistorySnapshot();

  const normalizedName = normalizeCustomerName(cleanName);
  const usedAt = dateIso?.trim() || new Date().toISOString().slice(0, 10);
  const current = getCustomerHistorySnapshot();
  const existingIdx = current.findIndex(
    (entry) => entry.normalizedName === normalizedName
  );

  let nextList: CustomerHistoryEntry[];
  if (existingIdx >= 0) {
    const existing = current[existingIdx]!;
    const updated: CustomerHistoryEntry = {
      name: cleanName,
      normalizedName,
      invoiceCount: existing.invoiceCount + 1,
      lastUsedAt: usedAt >= existing.lastUsedAt ? usedAt : existing.lastUsedAt,
      source: "cache",
    };
    nextList = [
      updated,
      ...current.slice(0, existingIdx),
      ...current.slice(existingIdx + 1),
    ];
  } else {
    nextList = [
      {
        name: cleanName,
        normalizedName,
        invoiceCount: 1,
        lastUsedAt: usedAt,
        source: "cache",
      },
      ...current,
    ];
  }

  memoryFallback = nextList;
  const serialized = JSON.stringify(nextList);
  cachedRawJson = serialized;
  cachedParsedEntries = nextList;
  try {
    window.localStorage.setItem(CUSTOMER_HISTORY_STORAGE_KEY, serialized);
  } catch {
    // Fallback relies on in-memory cache when localStorage is unavailable.
  }
  window.dispatchEvent(new Event(CUSTOMER_HISTORY_EVENT));
  return nextList;
}

/**
 * Merges seeded invoice clients with cached customer history entries.
 */
export function mergeCustomerHistory(
  invoices: readonly InvoiceRecord[],
  cachedEntries: readonly CustomerHistoryEntry[]
): CustomerHistoryEntry[] {
  const map = new Map<string, CustomerHistoryEntry>();

  for (const inv of invoices) {
    const cleanName = inv.clientName.replace(/\s+/g, " ").trim();
    if (!cleanName) continue;
    const normalizedName = normalizeCustomerName(cleanName);
    const existing = map.get(normalizedName);
    if (!existing) {
      map.set(normalizedName, {
        name: cleanName,
        normalizedName,
        invoiceCount: 1,
        lastUsedAt: inv.invDate || "",
        source: "seed",
      });
    } else {
      existing.invoiceCount += 1;
      if (inv.invDate > existing.lastUsedAt) {
        existing.lastUsedAt = inv.invDate;
      }
    }
  }

  for (const cached of cachedEntries) {
    const existing = map.get(cached.normalizedName);
    if (!existing) {
      map.set(cached.normalizedName, cached);
    } else {
      map.set(cached.normalizedName, {
        name: cached.name,
        normalizedName: cached.normalizedName,
        invoiceCount: Math.max(existing.invoiceCount, cached.invoiceCount),
        lastUsedAt:
          cached.lastUsedAt >= existing.lastUsedAt
            ? cached.lastUsedAt
            : existing.lastUsedAt,
        source: "cache",
      });
    }
  }

  return Array.from(map.values()).sort(
    (a, b) =>
      b.lastUsedAt.localeCompare(a.lastUsedAt) || a.name.localeCompare(b.name)
  );
}
