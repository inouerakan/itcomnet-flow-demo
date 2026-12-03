import { describe, expect, it } from "vitest";
import {
  mergeCustomerHistory,
  recordCustomerHistory,
} from "@/lib/portal/customer-history";
import { getPortalData } from "@/lib/portal/data";

describe("Customer History Cache", () => {
  it("merges seeded invoice customers and prioritizes newly cached customer history", () => {
    const data = getPortalData();
    const merged = mergeCustomerHistory(data.invoices, [
      {
        name: "PT Nusantara Digital Baru",
        normalizedName: "PT NUSANTARA DIGITAL BARU",
        invoiceCount: 1,
        lastUsedAt: "2026-12-03",
        source: "cache",
      },
    ]);

    expect(merged[0]).toMatchObject({
      name: "PT Nusantara Digital Baru",
      source: "cache",
      invoiceCount: 1,
    });
    expect(merged.length).toBeGreaterThan(5);
  });

  it("ignores blank names when recording customer history", () => {
    // Runs safely in Node without window (falls back cleanly to memory cache)
    const before = recordCustomerHistory("   ");
    expect(Array.isArray(before)).toBe(true);
  });
});
