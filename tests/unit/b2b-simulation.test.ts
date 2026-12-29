import { describe, expect, it } from "vitest";
import {
  formatDotThousands,
  parseDotThousands,
} from "@/components/portal/CurrencyInput";
import {
  MIN_MARGIN_THRESHOLD_PCT,
  approveOrderMargin,
  buildWarehouseCatalogWithHpp,
  calculateQuotationMargin,
  deriveB2bOrderFlowState,
  evaluateMarginGate,
  generateReceiptNo,
  getOrderMetaSnapshot,
  inferHandoverDocType,
  rejectOrderMargin,
  resolveClientMeta,
  upsertOrderMeta,
  type ClientOverrideMap,
  type ProspectRecord,
  type SimulationOrderMeta,
} from "@/lib/portal/b2b-simulation";
import type { InvoiceRecord, PortalData } from "@/lib/portal/data";
import {
  buildCashInReceiptsLedger,
  buildUnifiedCashOutLedger,
  computeFinanceOverview,
} from "@/lib/portal/finance";
import type { ManualCashflowEntry } from "@/lib/portal/manual-cashflow";
import {
  createMissionOrderRecord,
  missionOrderDraftSchema,
  takeMissionOrderWithStockAndProcurement,
} from "@/lib/portal/mission-orders";
import {
  buildPurchaseOrderAndLots,
  purchaseOrderDraftSchema,
} from "@/lib/portal/purchasing-inventory";

function makeBaseMeta(
  missionId: string,
  patch: Partial<SimulationOrderMeta> = {}
): SimulationOrderMeta {
  return {
    missionId,
    sphNo: "SPH/2026/12/001",
    sphStatus: "po_received",
    sphSentAt: "2026-12-10T08:00:00Z",
    revisedCount: 0,
    revisedAt: "",
    poReceivedAt: "2026-12-10T09:00:00Z",
    qcPassed: false,
    qcPassedAt: "",
    sjNo: "SJ/2026/12/001",
    sjIssuedAt: "2026-12-11T07:00:00Z",
    deliveryPic: "Internal Courier",
    deliveredAt: "2026-12-11T08:00:00Z",
    bastNo: "",
    baspNo: "",
    handoverIssuedAt: "",
    handoverNotes: "",
    financeConfirmedAt: "2026-12-11T09:00:00Z",
    isDemo: false,
    ...patch,
  };
}

describe("CurrencyInput dot-thousand formatter & parser", () => {
  it("formats numbers with dot thousands separators and clears 0/empty", () => {
    expect(formatDotThousands(0)).toBe("");
    expect(formatDotThousands(undefined)).toBe("");
    expect(formatDotThousands("")).toBe("");
    expect(formatDotThousands(1500)).toBe("1.500");
    expect(formatDotThousands(1500000)).toBe("1.500.000");
    expect(formatDotThousands("004500000")).toBe("4.500.000");
  });

  it("parses formatted strings back to clean integers", () => {
    expect(parseDotThousands("1.500.000")).toBe(1500000);
    expect(parseDotThousands("Rp 9.200.000")).toBe(9200000);
    expect(parseDotThousands("")).toBe(0);
    expect(parseDotThousands("abc")).toBe(0);
  });
});

describe("B2B & Order Management Simulation Helpers", () => {
  it("computes COGS/HPP and defaultSellPrice from PO inventory lots", () => {
    const built = buildPurchaseOrderAndLots(
      purchaseOrderDraftSchema.parse({
        purchaseDate: "2026-12-01",
        supplier: "PT Distribusi Jaringan",
        paymentStatus: "paid",
        category: "ICT",
        markReceivedNow: true,
        lines: [
          {
            id: "l1",
            itemName: "MikroTik RB4011iGS+RM",
            sku: "MT-RB4011",
            category: "ICT",
            quantity: 10,
            uom: "Unit(s)",
            buyUnitPrice: 3_100_000,
            defaultSellPrice: 4_500_000,
            taxes: [],
          },
        ],
      }),
      0
    );

    const catalog = buildWarehouseCatalogWithHpp(built.lots);
    expect(catalog).toHaveLength(1);
    expect(catalog[0]?.availableQty).toBe(10);
    expect(catalog[0]?.avgHpp).toBe(3_100_000);
    expect(catalog[0]?.latestBuyPrice).toBe(3_100_000);
    expect(catalog[0]?.defaultSellPrice).toBe(4_500_000);
  });

  it("resolves client address and contract flag with override precedence", () => {
    const prospects: ProspectRecord[] = [
      {
        id: "prs-1",
        name: "PT Nusantara Fiber Mandiri",
        status: "client",
        clientType: "contract",
        picName: "Dedi",
        contact: "0811-0000-0000",
        address: "Jl. Asia Afrika No. 118, Bandung",
        division: "FOA",
        notes: "",
        createdAt: "2026-12-01",
      },
    ];
    const overrides: ClientOverrideMap = {
      "INDONESIA COMNET PLUS, PT": {
        clientType: "contract",
        address: "Jl. PHH. Mustofa No. 39, Bandung",
        division: "FOA",
      },
    };

    const prospectMeta = resolveClientMeta(
      "pt nusantara fiber mandiri",
      prospects,
      overrides
    );
    expect(prospectMeta.clientType).toBe("contract");
    expect(prospectMeta.address).toBe("Jl. Asia Afrika No. 118, Bandung");

    const overrideMeta = resolveClientMeta(
      "INDONESIA COMNET PLUS, PT",
      prospects,
      overrides
    );
    expect(overrideMeta.clientType).toBe("contract");
    expect(overrideMeta.address).toBe("Jl. PHH. Mustofa No. 39, Bandung");
    expect(overrideMeta.division).toBe("FOA");
  });

  it("infers handover certificate type (BAST / BASP / Both) from line kinds", () => {
    expect(inferHandoverDocType([{ kind: "goods" }])).toBe("bast");
    expect(inferHandoverDocType([{ kind: "service" }])).toBe("basp");
    expect(
      inferHandoverDocType([{ kind: "goods" }, { kind: "service" }])
    ).toBe("both");
  });

  it("handles stock-sufficient branch (skips Step 13 and reaches COMPLETED once client invoice is paid)", () => {
    const stock = buildPurchaseOrderAndLots(
      purchaseOrderDraftSchema.parse({
        purchaseDate: "2026-12-01",
        supplier: "PT Distribusi Jaringan",
        paymentStatus: "paid",
        category: "ICT",
        markReceivedNow: true,
        lines: [
          {
            id: "l1",
            itemName: "MikroTik RB4011iGS+RM",
            sku: "MT-RB4011",
            category: "ICT",
            quantity: 10,
            uom: "Unit(s)",
            buyUnitPrice: 3_100_000,
            defaultSellPrice: 4_500_000,
            taxes: [],
          },
        ],
      }),
      0
    );

    const missionDraft = createMissionOrderRecord(
      missionOrderDraftSchema.parse({
        clientPoNo: "PO-SIM-OK-001",
        clientName: "RSUD Al-Ihsan Jawa Barat",
        division: "ICT",
        salesPerson: "Ardian",
        requestDate: "2026-12-10",
        lines: [
          {
            id: "m1-l1",
            kind: "goods",
            itemName: "MikroTik RB4011iGS+RM",
            sku: "MT-RB4011",
            uom: "Unit(s)",
            qtyRequested: 4,
            unitSellPrice: 4_500_000,
          },
        ],
      }),
      0
    );

    const taken = takeMissionOrderWithStockAndProcurement({
      mission: missionDraft,
      currentLots: stock.lots,
      currentOrdersCount: 1,
    });
    expect(taken.createdDraftPo).toBeNull();
    expect(taken.updatedMission.status).toBe("ready_to_install");

    const invoicedMission = {
      ...taken.updatedMission,
      status: "invoiced" as const,
      convertedInvoiceNo: "INV/2026/12/901",
    };

    const paidInvoice: InvoiceRecord = {
      invNo: "INV/2026/12/901",
      invDate: "2026-12-11",
      clientName: "RSUD Al-Ihsan Jawa Barat",
      projectSite: "Bandung",
      projectName: "Router Core",
      product: "ICT",
      salesPerson: "Ardian",
      nettSales: 18_000_000,
      dpp: 18_000_000,
      ppn: 1_980_000,
      pph: 0,
      totalPiutang: 19_980_000,
      totalDiterima: 19_980_000,
    };

    const meta = makeBaseMeta(invoicedMission.id, {
      handoverDocType: "bast",
      bastNo: "BAST/2026/12/001",
      handoverIssuedAt: "2026-12-11T08:00:00Z",
    });

    const flow = deriveB2bOrderFlowState({
      mission: invoicedMission,
      meta,
      purchaseOrders: [stock.order],
      invoices: [paidInvoice],
    });

    expect(flow.branch).toBe("stock_sufficient");
    expect(flow.step13Required).toBe(false);
    expect(flow.hasHandoverDocs).toBe(true);
    expect(flow.clientInvoicePaid).toBe(true);
    expect(flow.isFinished).toBe(true);
    expect(flow.currentStepLabel).toContain("COMPLETED");
  });

  it("handles stock-shortfall branch (keeps Step 13 active until supplier PO is paid)", () => {
    const stock = buildPurchaseOrderAndLots(
      purchaseOrderDraftSchema.parse({
        purchaseDate: "2026-12-01",
        supplier: "PT Mitra Hardware",
        paymentStatus: "paid",
        category: "ICT",
        markReceivedNow: true,
        lines: [
          {
            id: "l1",
            itemName: "Switch Cisco Catalyst 2960-X 24P",
            sku: "C2960X-24P",
            category: "ICT",
            quantity: 2,
            uom: "Unit(s)",
            buyUnitPrice: 6_500_000,
            defaultSellPrice: 9_200_000,
            taxes: [],
          },
        ],
      }),
      0
    );

    const missionDraft = createMissionOrderRecord(
      missionOrderDraftSchema.parse({
        clientPoNo: "PO-SIM-PO-002",
        clientName: "PT Karya Telekomunikasi Bandung",
        division: "ICT",
        salesPerson: "Ronald Prakoso Putra",
        requestDate: "2026-12-10",
        lines: [
          {
            id: "m2-l1",
            kind: "goods",
            itemName: "Switch Cisco Catalyst 2960-X 24P",
            sku: "C2960X-24P",
            uom: "Unit(s)",
            qtyRequested: 5,
            unitSellPrice: 9_200_000,
          },
        ],
      }),
      1
    );

    const taken = takeMissionOrderWithStockAndProcurement({
      mission: missionDraft,
      currentLots: stock.lots,
      currentOrdersCount: 1,
    });
    expect(taken.createdDraftPo).not.toBeNull();
    expect(taken.updatedMission.status).toBe("waiting_procurement");

    const unpaidSupplierPo = {
      ...taken.createdDraftPo!,
      isDraftRequest: false,
      supplier: "PT Distributor Cisco",
      deliveryStatus: "received" as const,
      paymentStatus: "unpaid" as const,
      grandTotal: 21_645_000,
    };

    const invoicedMission = {
      ...taken.updatedMission,
      status: "invoiced" as const,
      convertedInvoiceNo: "INV/2026/12/902",
    };

    const paidInvoice: InvoiceRecord = {
      invNo: "INV/2026/12/902",
      invDate: "2026-12-12",
      clientName: "PT Karya Telekomunikasi Bandung",
      projectSite: "Bandung",
      projectName: "Distribution Switch",
      product: "ICT",
      salesPerson: "Ronald Prakoso Putra",
      nettSales: 46_000_000,
      dpp: 46_000_000,
      ppn: 5_060_000,
      pph: 0,
      totalPiutang: 51_060_000,
      totalDiterima: 51_060_000,
    };

    const flowUnpaid = deriveB2bOrderFlowState({
      mission: invoicedMission,
      purchaseOrders: [stock.order, unpaidSupplierPo],
      invoices: [paidInvoice],
    });
    expect(flowUnpaid.branch).toBe("stock_shortfall");
    expect(flowUnpaid.step13Required).toBe(true);
    expect(flowUnpaid.isFinished).toBe(false);
    expect(flowUnpaid.currentStepNumber).toBe(13);

    const flowPaid = deriveB2bOrderFlowState({
      mission: invoicedMission,
      purchaseOrders: [
        stock.order,
        { ...unpaidSupplierPo, paymentStatus: "paid" },
      ],
      invoices: [paidInvoice],
    });
    expect(flowPaid.isFinished).toBe(true);
    expect(flowPaid.currentStepLabel).toContain("COMPLETED");
  });

  it("merges manual cashflow entries into finance overview and ledgers", () => {
    const emptyPortalData: PortalData = {
      categories: ["ICT", "MS", "FOA"],
      projects: [],
      salesTargets: [],
      annualSummary: {
        year: "2026",
        targetYear: 100_000_000,
        achievedYear: 0,
        percentYear: 0,
      },
      monthlySummary: [],
      invoices: [
        {
          invNo: "INV/2026/12/001",
          invDate: "2026-12-10",
          clientName: "RSUD Al-Ihsan Jawa Barat",
          projectSite: "Bandung",
          projectName: "Router",
          product: "ICT",
          salesPerson: "Ardian",
          nettSales: 10_000_000,
          dpp: 10_000_000,
          ppn: 1_100_000,
          pph: 0,
          totalPiutang: 11_100_000,
          totalDiterima: 5_000_000,
        },
      ],
      fleetRecords: [],
    };

    const manualEntries: ManualCashflowEntry[] = [
      {
        id: "mcf-in-1",
        type: "in",
        date: "2026-12-11",
        category: "Refund / Reimbursement",
        description: "Vendor warranty refund",
        amount: 1_250_000,
        referenceNo: "MCF-001",
        createdAt: "2026-12-11T08:00:00Z",
      },
      {
        id: "mcf-out-1",
        type: "out",
        date: "2026-12-12",
        category: "Office Operations",
        description: "Packaging supplies",
        amount: 850_000,
        referenceNo: "MCF-002",
        createdAt: "2026-12-12T08:00:00Z",
      },
    ];

    const overview = computeFinanceOverview(
      emptyPortalData,
      [],
      null,
      manualEntries
    );
    expect(overview.cashInManual).toBe(1_250_000);
    expect(overview.cashInManualCount).toBe(1);
    expect(overview.totalCashIn).toBe(6_250_000);
    expect(overview.cashOutManual).toBe(850_000);
    expect(overview.cashOutManualCount).toBe(1);
    expect(overview.totalCashOut).toBe(850_000);
    expect(overview.netCash).toBe(5_400_000);

    const cashInRows = buildCashInReceiptsLedger(
      emptyPortalData.invoices,
      manualEntries
    );
    const manualInRow = cashInRows.find((r) => r.source === "manual");
    expect(manualInRow?.sourceInvoice).toBeUndefined();
    expect(manualInRow?.cashInAmount).toBe(1_250_000);

    const cashOutRows = buildUnifiedCashOutLedger([], [], manualEntries);
    expect(cashOutRows).toHaveLength(1);
    expect(cashOutRows[0]?.source).toBe("manual");
    expect(cashOutRows[0]?.kind).toBe("manual-out");
    expect(cashOutRows[0]?.amount).toBe(850_000);
  });

  it("calculates quotation margin accurately and evaluates the <20% approval gate", () => {
    const lowMargin = calculateQuotationMargin([
      { qtyRequested: 2, unitSellPrice: 1_000_000, estimatedCost: 850_000 },
    ]);
    expect(lowMargin.hasCogs).toBe(true);
    expect(lowMargin.estimatedValue).toBe(2_000_000);
    expect(lowMargin.estimatedCogs).toBe(1_700_000);
    expect(lowMargin.estimatedGrossProfit).toBe(300_000);
    expect(lowMargin.marginPct).toBeCloseTo(15, 2);

    const lowGate = evaluateMarginGate(lowMargin.marginPct, lowMargin.hasCogs);
    expect(lowGate.requiresApproval).toBe(true);
    expect(lowGate.thresholdPct).toBe(MIN_MARGIN_THRESHOLD_PCT);
    expect(lowGate.status).toBe("pending_approval");

    const healthyMargin = calculateQuotationMargin([
      { qtyRequested: 4, unitSellPrice: 4_500_000, estimatedCost: 3_200_000 },
    ]);
    expect(healthyMargin.marginPct).toBeGreaterThanOrEqual(20);
    expect(
      evaluateMarginGate(healthyMargin.marginPct, healthyMargin.hasCogs).status
    ).toBe("not_required");

    const noCogs = calculateQuotationMargin([
      { qtyRequested: 1, unitSellPrice: 5_000_000, estimatedCost: 0 },
    ]);
    expect(noCogs.hasCogs).toBe(false);
    expect(noCogs.marginPct).toBeNull();
    expect(evaluateMarginGate(noCogs.marginPct, noCogs.hasCogs).requiresApproval).toBe(
      false
    );
  });

  it("approves and rejects order margin in store and derives receipt numbers", () => {
    const missionId = "test-margin-gate-001";
    upsertOrderMeta(missionId, {
      workflowType: "direct_retail",
      estimatedCogs: 850_000,
      estimatedMarginPct: 15,
      marginApprovalStatus: "pending_approval",
    });

    const approved = approveOrderMargin(missionId);
    expect(approved.marginApprovalStatus).toBe("approved");
    expect(approved.marginApprovedAt).toBeTruthy();
    expect(getOrderMetaSnapshot()[missionId]?.marginApprovalStatus).toBe("approved");

    const rejected = rejectOrderMargin(missionId, "Increase sell price first");
    expect(rejected.marginApprovalStatus).toBe("rejected");
    expect(rejected.marginRejectionNote).toBe("Increase sell price first");
    expect(getOrderMetaSnapshot()[missionId]?.marginApprovalStatus).toBe("rejected");

    expect(generateReceiptNo("INV/2026/12/452")).toBe("KW/2026/12/452");
    expect(generateReceiptNo("INV-2026-001")).toBe("KW-2026-001");
    expect(generateReceiptNo("CUSTOM-99")).toBe("KW/CUSTOM-99");
  });
});
