import { describe, expect, it } from "vitest";
import {
  buildInvoiceRecordFromDraft,
  buildInvoicesCsv,
  computeClientSummary,
  computeDashboardMetrics,
  computeDivisionOverview,
  computeFleetSummary,
  computeInvoiceTotals,
  computeSalesLeaderboard,
  computeSalesPersonDetail,
  formatCompactIdr,
  formatIdr,
  formatTerbilangIdr,
  getInvoiceStatusMeta,
  getPortalData,
  getUpcomingDueInvoices,
  INVOICE_STATUS_LEGEND,
  invoiceDraftSchema,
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
    for (let i = 1; i < leaderboard.length; i += 1) {
      expect(leaderboard[i - 1]!.ytdProgress).toBeGreaterThanOrEqual(
        leaderboard[i]!.ytdProgress
      );
    }
    expect(leaderboard[0]?.salesPerson).toBe("Luthfi Humaidi A., S.T");
    expect(leaderboard[1]?.salesPerson).toBe("Ronald Prakoso Putra");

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

  it("validates invoice draft schema, computes taxes/totals, and converts to InvoiceRecord", () => {
    const sampleDraft = invoiceDraftSchema.parse({
      customer: "INDONESIA COMNET PLUS, PT",
      paymentTerms: "30 Days",
      noFakturPajak: "010.000-26.00000123",
      tglFakturPajak: "2026-12-02",
      invoiceDate: "2026-12-02",
      dueDate: "2027-01-01",
      salesperson: "Ronald Prakoso Putra",
      salesChannel: "ICT",
      ttd: "Yuzda Aulia Azhar, S.E",
      lines: [
        {
          id: "line-1",
          product: "Cisco Switch Catalyst",
          description: "Pengadaan perangkat jaringan",
          account: "410000 Pendapatan Jasa ICT",
          analyticAccount: "ICT",
          analyticTags: ["Core", "Bandung"],
          quantity: 2,
          uom: "Unit(s)",
          unitPrice: 5_000_000,
          discountPercent: 10,
          taxes: ["PPN 11%"],
        },
      ],
    });

    const totals = computeInvoiceTotals(sampleDraft.lines);
    expect(totals.untaxedAmount).toBe(9_000_000);
    expect(totals.ppnAmount).toBe(990_000);
    expect(totals.total).toBe(9_990_000);

    const record = buildInvoiceRecordFromDraft(sampleDraft, data.invoices.length);
    expect(record.product).toBe("ICT");
    expect(record.nettSales).toBe(9_000_000);
    expect(record.totalPiutang).toBe(9_990_000);
    expect(record.clientName).toBe("INDONESIA COMNET PLUS, PT");

    // Rejects incomplete invoice items (missing product or zero unitPrice)
    const invalidDraft = invoiceDraftSchema.safeParse({
      customer: "PT Contoh Invalid",
      invoiceDate: "2026-12-02",
      salesperson: "Bono",
      salesChannel: "Sales",
      ttd: "Yuzda Aulia Azhar, S.E",
      lines: [
        {
          id: "line-empty",
          product: "",
          account: "400000 Pendapatan Usaha",
          quantity: 1,
          uom: "Unit(s)",
          unitPrice: 0,
          discountPercent: 0,
        },
      ],
    });
    expect(invalidDraft.success).toBe(false);
  });

  it("formats Indonesian terbilang words accurately", () => {
    expect(formatTerbilangIdr(0)).toBe("NOL RUPIAH");
    expect(formatTerbilangIdr(1_000)).toBe("SERIBU RUPIAH");
    expect(formatTerbilangIdr(11_500)).toBe("SEBELAS RIBU LIMA RATUS RUPIAH");
    expect(formatTerbilangIdr(4_983_900)).toBe(
      "EMPAT JUTA SEMBILAN RATUS DELAPAN PULUH TIGA RIBU SEMBILAN RATUS RUPIAH"
    );
    expect(formatTerbilangIdr(1_200_000_000)).toBe("SATU MILIAR DUA RATUS JUTA RUPIAH");
  });

  it("derives clean invoice status metadata and workflow steps", () => {
    const base = {
      invNo: "INV/2026/01/001",
      invDate: "2026-01-15",
      clientName: "PT Klien",
      projectSite: "Bandung",
      projectName: "Proyek",
      product: "ICT" as const,
      salesPerson: "Ronald Prakoso Putra",
      nettSales: 10_000_000,
      dpp: 10_000_000,
      ppn: 1_100_000,
      pph: 0,
      totalPiutang: 11_100_000,
      totalDiterima: 0,
    };

    expect(getInvoiceStatusMeta({ ...base, nettSales: 0, totalPiutang: 0 })).toMatchObject({
      label: "Draft",
      badgeClass: "p-badge-warn",
      rowClass: "p-row-draft",
      activeStep: 1,
    });
    expect(getInvoiceStatusMeta(base)).toMatchObject({
      label: "Terbit",
      badgeClass: "p-badge-muted",
      rowClass: "p-row-terbit",
      activeStep: 2,
    });
    expect(getInvoiceStatusMeta({ ...base, totalDiterima: 5_000_000 })).toMatchObject({
      label: "Tercatat",
      badgeClass: "p-badge-ok",
      rowClass: "",
      activeStep: 3,
    });
    expect(getInvoiceStatusMeta({ ...base, totalDiterima: 11_100_000 })).toMatchObject({
      label: "Lunas",
      badgeClass: "p-badge-ok",
      rowClass: "p-row-lunas",
      activeStep: 4,
      progressRatio: 1,
    });
    expect(INVOICE_STATUS_LEGEND.map((item) => item.status)).toEqual([
      "Tercatat",
      "Lunas",
      "Terbit",
      "Draft",
    ]);
  });

  it("prioritizes explicit due dates nearest first, then unpaid invoices without due date", () => {
    const base = {
      invDate: "2026-12-01",
      clientName: "PT Klien",
      projectSite: "Bandung",
      projectName: "Proyek",
      product: "ICT" as const,
      salesPerson: "Bono",
      nettSales: 10_000_000,
      dpp: 10_000_000,
      ppn: 1_100_000,
      pph: 0,
      totalPiutang: 11_100_000,
      totalDiterima: 0,
    };

    const upcoming = getUpcomingDueInvoices([
      { ...base, invNo: "INV-LATER", dueDate: "2027-02-01" },
      { ...base, invNo: "INV-PAID", dueDate: "2026-12-10", totalDiterima: 11_100_000 },
      { ...base, invNo: "INV-SOON", dueDate: "2026-12-20", totalDiterima: 1_100_000 },
      { ...base, invNo: "INV-TERBIT-NO-DUE", invDate: "2026-11-15" },
      { ...base, invNo: "INV-PARTIAL-NO-DUE", totalDiterima: 6_100_000 },
    ]);

    expect(upcoming.map((item) => item.invoice.invNo)).toEqual([
      "INV-SOON",
      "INV-LATER",
      "INV-TERBIT-NO-DUE",
      "INV-PARTIAL-NO-DUE",
    ]);
    expect(upcoming.map((item) => item.hasExplicitDueDate)).toEqual([
      true,
      true,
      false,
      false,
    ]);
    expect(upcoming.map((item) => item.remainingDue)).toEqual([
      10_000_000,
      11_100_000,
      11_100_000,
      5_000_000,
    ]);
  });

  it("filters dashboard metrics and leaderboard accurately using PeriodScope presets and custom date range", () => {
    const q1 = computeDashboardMetrics(data, "ALL", { preset: "q1" });
    expect(q1.activeMonthLabel).toBe("Q1 2026 (Jan–Mar)");
    expect(q1.annualTarget).toBe(3_000_000_000);
    expect(
      q1.filteredInvoices.every(
        (i) => i.invDate >= "2026-01-01" && i.invDate <= "2026-03-31"
      )
    ).toBe(true);

    const customScope = computeSalesLeaderboard(data, {
      preset: "custom",
      startDate: "2026-04-01",
      endDate: "2026-05-31",
    });
    expect(customScope).toHaveLength(5);
    // 2 months covered (Apr + May): monthlyTarget * 2
    const foaRow = customScope.find((r) => r.product === "FOA");
    expect(foaRow?.ytdTarget).toBe(700_000_000);
    for (let i = 1; i < customScope.length; i += 1) {
      expect(customScope[i - 1]!.ytdProgress).toBeGreaterThanOrEqual(
        customScope[i]!.ytdProgress
      );
    }
  });

  it("scopes activity chart bars and heatmap columns to Q4, month (daily), and custom ranges", () => {
    const q4 = computeDashboardMetrics(data, "ALL", { preset: "q4" });
    expect(q4.scopedGranularity).toBe("month");
    expect(q4.scopedBars.map((b) => b.label)).toEqual(["Oct", "Nov", "Dec"]);
    expect(q4.heatmapColumns).toEqual(["Oct", "Nov", "Dec"]);

    const octDaily = computeDashboardMetrics(data, "ALL", {
      preset: "month",
      monthKey: "2026-10",
    });
    expect(octDaily.scopedGranularity).toBe("day");
    expect(octDaily.scopedBars).toHaveLength(31);
    expect(octDaily.scopedBars[0]?.key).toBe("2026-10-01");
    expect(octDaily.scopedBars[30]?.key).toBe("2026-10-31");
    expect(octDaily.heatmapColumns).toHaveLength(5);

    const weekCustom = computeSalesPersonDetail(data, "Luthfi Humaidi A., S.T", {
      preset: "custom",
      startDate: "2026-10-01",
      endDate: "2026-10-07",
    });
    expect(weekCustom.scopedGranularity).toBe("day");
    expect(weekCustom.scopedBars).toHaveLength(7);
    expect(weekCustom.targetForScope).toBe(350_000_000);

    const multiMonthSales = computeSalesPersonDetail(
      data,
      "Luthfi Humaidi A., S.T",
      {
        preset: "custom",
        startDate: "2026-03-01",
        endDate: "2026-05-31",
      }
    );
    expect(multiMonthSales.scopedGranularity).toBe("month");
    expect(multiMonthSales.scopedBars.map((b) => b.label)).toEqual([
      "Mar",
      "Apr",
      "May",
    ]);
    expect(multiMonthSales.targetForScope).toBe(1_050_000_000);
  });
});
