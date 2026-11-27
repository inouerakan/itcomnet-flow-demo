import { describe, expect, it } from "vitest";
import {
  buildInvoicesCsv,
  computeClientSummary,
  computeDashboardMetrics,
  computeDivisionOverview,
  computeFleetSummary,
  computeSalesLeaderboard,
  computeSalesPersonDetail,
  formatCompactIdr,
  formatIdr,
  getPortalData,
} from "@/lib/portal/data";

describe("Portal Sales Recap & Fleet Data", () => {
  const data = getPortalData();

  it("loads exact Excel record counts without schema errors", () => {
    expect(data.invoices).toHaveLength(450);
    expect(data.fleetRecords).toHaveLength(158);
    expect(data.monthlySummary).toHaveLength(12);
    expect(data.salesTargets).toHaveLength(5);
    expect(data.annualSummary.targetYear).toBe(12_000_000_000);
    expect(data.annualSummary.achievedYear).toBe(2_325_440_233);
  });

  it("aggregates ALL categories consistently with individual category totals", () => {
    const all = computeDashboardMetrics(data, "ALL");
    const ict = computeDashboardMetrics(data, "ICT");
    const ms = computeDashboardMetrics(data, "MS");
    const foa = computeDashboardMetrics(data, "FOA");

    expect(ict.invoiceCount + ms.invoiceCount + foa.invoiceCount).toBe(all.invoiceCount);
    expect(Math.round(ict.totalNettSales + ms.totalNettSales + foa.totalNettSales)).toBe(
      Math.round(all.totalNettSales)
    );
    expect(all.monthlyBars).toHaveLength(12);
    expect(all.heatmapRows).toHaveLength(5);
    expect(all.heatmapColumns).toHaveLength(6);
    const newest = all.recentInvoices[0];
    const oldest = all.recentInvoices[all.recentInvoices.length - 1];
    expect(newest).toBeDefined();
    expect(oldest).toBeDefined();
    expect((newest?.invDate ?? "") >= (oldest?.invDate ?? "")).toBe(true);
  });

  it("computes sales leaderboard, clients, and fleet summary", () => {
    const leaderboard = computeSalesLeaderboard(data);
    expect(leaderboard).toHaveLength(5);
    const firstLeader = leaderboard[0];
    const lastLeader = leaderboard[4];
    expect(firstLeader?.achievedNettSales ?? 0).toBeGreaterThanOrEqual(
      lastLeader?.achievedNettSales ?? 0
    );

    const clients = computeClientSummary(data.invoices);
    expect(clients.length).toBeGreaterThan(5);
    const topClient = clients[0];
    expect(topClient?.clientName.toUpperCase()).toContain("INDONESIA COMNET PLUS");

    const fleet = computeFleetSummary(data.fleetRecords);
    expect(fleet.recordCount).toBe(158);
    expect(fleet.totalBiaya).toBeGreaterThan(0);
    expect(fleet.uniqueVehicles).toBeGreaterThan(10);
  });

  it("formats IDR cleanly and exports valid CSV rows", () => {
    expect(formatIdr(1_500_000)).toContain("1.500.000");
    const compact = formatCompactIdr(4_570_000_000);
    expect(compact.prefix).toBe("Rp ");
    expect(compact.main).toBe("4");
    expect(compact.suffix).toBe(",57 M");

    const csv = buildInvoicesCsv(data.invoices.slice(0, 3));
    const lines = csv.split("\n");
    expect(lines).toHaveLength(4);
    expect(lines[0]).toContain("No Invoice,Tanggal,Klien");
  });

  it("computes per-division overview accurately for ICT, MS, and FOA", () => {
    const ict = computeDivisionOverview(data, "ICT");
    const ms = computeDivisionOverview(data, "MS");
    const foa = computeDivisionOverview(data, "FOA");

    expect(ict.invoiceCount).toBe(75);
    expect(ms.invoiceCount).toBe(32);
    expect(foa.invoiceCount).toBe(343);

    expect(ict.salesTeam).toHaveLength(4);
    expect(ms.salesTeam).toHaveLength(1);
    expect(foa.salesTeam).toHaveLength(1);

    for (const div of [ict, ms, foa]) {
      expect(div.quarters).toHaveLength(4);
      const qCountSum = div.quarters.reduce((s, q) => s + q.invoiceCount, 0);
      expect(qCountSum).toBe(div.invoiceCount);
      const projTotal = div.projectBreakdown.reduce((s, p) => s + p.nettSales, 0);
      expect(Math.round(projTotal)).toBe(Math.round(div.totalNettSales));
      expect(div.topClients.length).toBeGreaterThan(0);
    }

    const ictQ2 = computeDivisionOverview(data, "ICT", "Q2");
    expect(ictQ2.quarters).toHaveLength(4);
    expect(ictQ2.invoiceCount).toBe(ict.quarters[1]?.invoiceCount);
    expect(Math.round(ictQ2.totalNettSales)).toBe(
      Math.round(ict.quarters[1]?.nettSales ?? 0)
    );
  });

  it("filters main dashboard metrics by selectedMonth while preserving 12-month bars", () => {
    const allYear = computeDashboardMetrics(data, "ALL");
    const mayOnly = computeDashboardMetrics(data, "ALL", "2026-05");

    expect(mayOnly.monthlyBars).toHaveLength(12);
    expect(mayOnly.activeMonthLabel).toBe("May 2026");
    expect(mayOnly.annualTarget).toBe(1_000_000_000);
    expect(allYear.annualTarget).toBe(12_000_000_000);

    const mayBar = allYear.monthlyBars[4];
    expect(mayOnly.invoiceCount).toBe(mayBar?.invoiceCount);
    expect(Math.round(mayOnly.totalNettSales)).toBe(Math.round(mayBar?.nettSales ?? 0));
    expect(mayOnly.recentInvoices.every((i) => i.invDate.startsWith("2026-05"))).toBe(true);
    expect(allYear.cashOutFleetTotal).toBe(97_048_374);
    expect(mayOnly.cashOutFleetTotal).toBe(17_403_500);
  });

  it("computes per-salesperson detail with 12-month activity and month focus", () => {
    const ronald = computeSalesPersonDetail(data, "Ronald Prakoso Putra");
    expect(ronald.division).toBe("ICT");
    expect(ronald.monthlyTarget).toBe(100_000_000);
    expect(ronald.monthlyBars).toHaveLength(12);
    expect(ronald.invoiceCount).toBeGreaterThan(10);
    expect(ronald.projects.length).toBeGreaterThan(0);

    const ronaldMay = computeSalesPersonDetail(data, "Ronald Prakoso Putra", "2026-05");
    expect(ronaldMay.targetForScope).toBe(100_000_000);
    expect(ronaldMay.activeMonthLabel).toBe("May 2026");
  });
});
