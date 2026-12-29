import { describe, expect, it } from "vitest";
import { getPortalData } from "@/lib/portal/data";
import {
  buildCashInReceiptsLedger,
  buildUnifiedCashOutLedger,
  computeFinanceOverview,
  computeTaxComplianceSummary,
  getDueStatus,
} from "@/lib/portal/finance";
import {
  getDefaultCostCenterForCategory,
  resolveManualCostCenter,
} from "@/lib/portal/manual-cashflow";
import {
  buildPurchaseOrderAndLots,
  purchaseOrderDraftSchema,
} from "@/lib/portal/purchasing-inventory";

describe("Finance Cash In & Cash Out Overview", () => {
  const data = getPortalData();

  it("computes full-year Cash In, Fleet + Paid PO Cash Out, Net Cash, and unpaid commitments", () => {
    const paidPo = buildPurchaseOrderAndLots(
      purchaseOrderDraftSchema.parse({
        purchaseDate: "2026-05-12",
        supplier: "Toko Jaya Fiber",
        paymentStatus: "paid",
        category: "FOA",
        lines: [
          {
            id: "p1",
            itemName: "Kabel FO 24 Core",
            category: "FOA",
            quantity: 100,
            uom: "Meter",
            buyUnitPrice: 10_000,
            taxes: ["PPN 11%"],
          },
        ],
      }),
      0
    ).order;

    const unpaidPo = buildPurchaseOrderAndLots(
      purchaseOrderDraftSchema.parse({
        purchaseDate: "2026-06-05",
        supplier: "CV Mitra Telko",
        paymentStatus: "unpaid",
        category: "ICT",
        lines: [
          {
            id: "p2",
            itemName: "MikroTik",
            category: "ICT",
            quantity: 1,
            uom: "Unit(s)",
            buyUnitPrice: 2_000_000,
            taxes: [],
          },
        ],
      }),
      1
    ).order;

    const overview = computeFinanceOverview(data, [paidPo, unpaidPo], null);

    const expectedFleetTotal = data.fleetRecords.reduce(
      (sum, rec) => sum + rec.biaya,
      0
    );
    const expectedCashIn = data.invoices.reduce(
      (sum, inv) => sum + inv.totalDiterima,
      0
    );

    expect(overview.totalCashIn).toBeCloseTo(expectedCashIn, 2);
    expect(overview.cashOutPoPaid).toBe(1_110_000);
    expect(overview.cashOutPoPaidCount).toBe(1);
    expect(overview.unpaidPoTotal).toBe(2_000_000);
    expect(overview.unpaidPoCount).toBe(1);
    expect(overview.totalCashOut).toBe(expectedFleetTotal + 1_110_000);
    expect(overview.netCash).toBeCloseTo(
      expectedCashIn - (expectedFleetTotal + 1_110_000),
      2
    );
    expect(overview.monthlyCashFlow).toHaveLength(12);
    expect(overview.monthlyCashFlow[4]?.monthKey).toBe("2026-05");
    expect(overview.monthlyCashFlow[4]?.cashOutPo).toBe(1_110_000);
  });

  it("filters KPIs by selectedMonth while preserving all 12 chart points", () => {
    const mayOverview = computeFinanceOverview(data, [], "2026-05");
    expect(mayOverview.activeMonthLabel).toBe("May 2026");
    expect(mayOverview.monthlyCashFlow).toHaveLength(12);
    expect(mayOverview.totalCashIn).toBeCloseTo(
      mayOverview.monthlyCashFlow[4]?.cashIn ?? 0,
      2
    );
    expect(mayOverview.totalCashOut).toBe(
      mayOverview.monthlyCashFlow[4]?.cashOutTotal ?? 0
    );
  });

  it("merges and sorts unified Cash Out ledger from fleet logs and purchase orders", () => {
    const po = buildPurchaseOrderAndLots(
      purchaseOrderDraftSchema.parse({
        purchaseDate: "2026-12-03",
        supplier: "Vendor Terbaru",
        paymentStatus: "unpaid",
        category: "ICT",
        lines: [
          {
            id: "1",
            itemName: "Access Point",
            category: "ICT",
            quantity: 2,
            uom: "Unit(s)",
            buyUnitPrice: 1_500_000,
            taxes: [],
          },
        ],
      }),
      0
    ).order;

    const ledger = buildUnifiedCashOutLedger(data.fleetRecords, [po]);
    expect(ledger).toHaveLength(data.fleetRecords.length + 1);
    expect(ledger[0]?.kind).toBe("purchasing-po");
    expect(ledger[0]?.status).toBe("unpaid");
    expect(ledger[0]?.amount).toBe(3_000_000);
    expect(
      ledger.some(
        (entry) =>
          entry.kind === "fleet-service" || entry.kind === "fleet-tax"
      )
    ).toBe(true);
  });

  it("builds Cash In ledger focused on received amounts and supports settlement classification", () => {
    const ledger = buildCashInReceiptsLedger(data.invoices);
    expect(ledger).toHaveLength(data.invoices.length);

    const receivedOnly = ledger.filter((entry) => entry.cashInAmount > 0);
    expect(receivedOnly.length).toBeGreaterThan(0);
    expect(
      receivedOnly.every(
        (entry) =>
          entry.settlementKind === "settled" ||
          entry.settlementKind === "partial"
      )
    ).toBe(true);

    // Check descending date order
    for (let i = 1; i < ledger.length; i += 1) {
      expect(ledger[i - 1]!.date >= ledger[i]!.date).toBe(true);
    }

    const unpaidOnly = ledger.filter((entry) => entry.settlementKind === "unpaid");
    expect(unpaidOnly.every((entry) => entry.cashInAmount === 0)).toBe(true);
  });

  it("supports PeriodScope presets (e.g. Q2) in computeFinanceOverview", () => {
    const q2 = computeFinanceOverview(data, [], { preset: "q2" });
    expect(q2.activeMonthLabel).toBe("Q2 2026 (Apr–Jun)");
    const expectedQ2In =
      (q2.monthlyCashFlow[3]?.cashIn ?? 0) +
      (q2.monthlyCashFlow[4]?.cashIn ?? 0) +
      (q2.monthlyCashFlow[5]?.cashIn ?? 0);
    expect(q2.totalCashIn).toBeCloseTo(expectedQ2In, 2);
    expect(q2.scopedGranularity).toBe("month");
    expect(q2.scopedCashFlow.map((pt) => pt.label)).toEqual([
      "Apr",
      "May",
      "Jun",
    ]);

    const oct = computeFinanceOverview(data, [], {
      preset: "month",
      monthKey: "2026-10",
    });
    expect(oct.scopedGranularity).toBe("day");
    expect(oct.scopedCashFlow).toHaveLength(31);
    const octDailyCashIn = oct.scopedCashFlow.reduce(
      (sum, pt) => sum + pt.cashIn,
      0
    );
    expect(octDailyCashIn).toBeCloseTo(oct.totalCashIn, 2);

    const shortCustom = computeFinanceOverview(data, [], {
      preset: "custom",
      startDate: "2026-05-01",
      endDate: "2026-05-10",
    });
    expect(shortCustom.scopedGranularity).toBe("day");
    expect(shortCustom.scopedCashFlow).toHaveLength(10);
  });

  it("maps Cost Centers automatically and separates Project COGS vs Office Opex", () => {
    expect(getDefaultCostCenterForCategory("Incidental Procurement")).toBe(
      "project_cogs"
    );
    expect(getDefaultCostCenterForCategory("Office Operations")).toBe(
      "office_opex"
    );
    expect(getDefaultCostCenterForCategory("Utilities")).toBe("office_opex");

    expect(
      resolveManualCostCenter({
        category: "Office Operations",
        costCenter: "project_cogs",
      })
    ).toBe("project_cogs");
    expect(
      resolveManualCostCenter({
        category: "Incidental Procurement",
        costCenter: undefined,
      })
    ).toBe("project_cogs");

    const paidPo = buildPurchaseOrderAndLots(
      purchaseOrderDraftSchema.parse({
        purchaseDate: "2026-12-01",
        supplier: "PT Vendor",
        paymentStatus: "paid",
        category: "ICT",
        lines: [
          {
            id: "c1",
            itemName: "Switch",
            category: "ICT",
            quantity: 1,
            uom: "Unit(s)",
            buyUnitPrice: 2_000_000,
            taxes: [],
          },
        ],
      }),
      0
    ).order;

    const ledger = buildUnifiedCashOutLedger([], [paidPo], [
      {
        id: "m1",
        type: "out",
        date: "2026-12-02",
        category: "Office Operations",
        description: "Office Rent",
        amount: 3_000_000,
        referenceNo: "OPEX-1",
        createdAt: "2026-12-02T00:00:00Z",
      },
      {
        id: "m2",
        type: "out",
        date: "2026-12-03",
        category: "Incidental Procurement",
        description: "Site cables",
        amount: 500_000,
        referenceNo: "COGS-1",
        createdAt: "2026-12-03T00:00:00Z",
      },
    ]);

    expect(ledger.find((e) => e.poId === paidPo.id)?.costCenter).toBe(
      "project_cogs"
    );
    expect(ledger.find((e) => e.manualEntryId === "m1")?.costCenter).toBe(
      "office_opex"
    );
    expect(ledger.find((e) => e.manualEntryId === "m2")?.costCenter).toBe(
      "project_cogs"
    );

    const ov = computeFinanceOverview(
      { ...data, invoices: [], fleetRecords: [] },
      [paidPo],
      null,
      [
        {
          id: "m1",
          type: "out",
          date: "2026-12-02",
          category: "Office Operations",
          description: "Office Rent",
          amount: 3_000_000,
          referenceNo: "OPEX-1",
          createdAt: "2026-12-02T00:00:00Z",
        },
        {
          id: "m2",
          type: "out",
          date: "2026-12-03",
          category: "Incidental Procurement",
          description: "Site cables",
          amount: 500_000,
          referenceNo: "COGS-1",
          createdAt: "2026-12-03T00:00:00Z",
        },
      ]
    );
    expect(ov.projectCogsTotal).toBe(2_500_000);
    expect(ov.officeOpexTotal).toBe(3_000_000);
  });

  it("evaluates AR/AP due statuses accurately (settled, overdue, due_soon, upcoming)", () => {
    expect(getDueStatus("2026-12-01", true, "2026-12-20")).toBe("settled");
    expect(getDueStatus("2026-12-10", false, "2026-12-20")).toBe("overdue");
    expect(getDueStatus("2026-12-27", false, "2026-12-20")).toBe("due_soon");
    expect(getDueStatus("2026-12-20", false, "2026-12-20")).toBe("due_soon");
    expect(getDueStatus("2026-12-28", false, "2026-12-20")).toBe("upcoming");
    expect(getDueStatus("", false, "2026-12-20")).toBe("upcoming");
  });

  it("computes non-ledger Tax Compliance Summary (PPN Output, Input, and PPh 23 service)", () => {
    const samplePo = buildPurchaseOrderAndLots(
      purchaseOrderDraftSchema.parse({
        purchaseDate: "2026-12-05",
        supplier: "PT Kabel",
        paymentStatus: "paid",
        category: "ICT",
        lines: [
          {
            id: "tx1",
            itemName: "Switch",
            category: "ICT",
            quantity: 1,
            uom: "Unit(s)",
            buyUnitPrice: 10_000_000,
            taxes: ["PPN 11%"],
          },
        ],
      }),
      0
    ).order;

    const summary = computeTaxComplianceSummary(
      [
        {
          invNo: "INV/2026/12/001",
          invDate: "2026-12-10",
          clientName: "PT Test",
          projectSite: "Bandung",
          projectName: "Rollout",
          product: "ICT",
          salesPerson: "Ardian",
          nettSales: 20_000_000,
          dpp: 20_000_000,
          ppn: 2_200_000,
          pph: 0,
          totalPiutang: 22_200_000,
          totalDiterima: 0,
        },
      ],
      [samplePo],
      [
        {
          id: "ms-1",
          missionNo: "SM/2026/12/001",
          clientPoNo: "PO-1",
          clientPoAttachmentName: "",
          clientPoAttachmentDataUrl: "",
          clientName: "PT Test",
          projectName: "Rollout",
          projectSite: "Bandung",
          division: "ICT",
          salesPerson: "Ardian",
          requestDate: "2026-12-01",
          targetDeadline: "",
          notes: "",
          status: "completed",
          progressNotes: "",
          takenAt: "",
          completedAt: "",
          convertedInvoiceNo: "",
          createdAt: "2026-12-01T00:00:00Z",
          updatedAt: "2026-12-01T00:00:00Z",
          lines: [
            {
              id: "ml-1",
              kind: "service",
              itemName: "Install",
              sku: "SVC",
              uom: "Lot",
              qtyRequested: 1,
              unitSellPrice: 5_000_000,
              qtyReserved: 0,
              qtyShortfall: 0,
              reservedLotIds: [],
              linkedPoId: "",
            },
          ],
        },
      ]
    );

    expect(summary.outputVatPpn).toBe(2_200_000);
    expect(summary.inputVatPpn).toBe(1_100_000);
    expect(summary.netVatPosition).toBe(1_100_000);
    expect(summary.withholdingPph23).toBe(100_000);
  });
});
