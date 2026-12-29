import { describe, expect, it } from "vitest";
import {
  applyInvoiceToInventoryLots,
  applyPurchaseArrivalToOrdersAndLots,
  approveDraftPurchaseRequest,
  buildPurchaseOrderAndLots,
  calculateVendorOnTimeDeliveryRate,
  computePurchaseCashOutSummary,
  computePurchaseTotals,
  createRestockDraftPurchaseRequest,
  formatInventoryLotPickerLabel,
  getInventoryLotsSnapshot,
  getLowStockItems,
  getPurchaseOrdersSnapshot,
  getWarehouseDistribution,
  parseSerialNumbersInput,
  persistInventoryLots,
  persistPurchaseOrders,
  purchaseOrderDraftSchema,
  rejectDraftPurchaseRequest,
  reopenDraftPurchaseRequest,
  resolvePrApprovalStatus,
  transferInventoryLotLocation,
} from "@/lib/portal/purchasing-inventory";
import type { InvoiceLineDraft } from "@/lib/portal/data";

describe("PO/Purchasing & Inventory Integration", () => {
  it("separates identical items bought from different suppliers or prices into distinct stock lots", () => {
    const draftA = purchaseOrderDraftSchema.parse({
      purchaseDate: "2026-12-03",
      supplier: "Toko Jaya Fiber",
      paymentStatus: "paid",
      category: "FOA",
      lines: [
        {
          id: "l1",
          itemName: "Kabel Fiber Optic 24 Core",
          sku: "FO-24C",
          category: "FOA",
          quantity: 500,
          uom: "Meter",
          buyUnitPrice: 12_000,
          taxes: ["PPN 11%"],
        },
      ],
    });

    const draftB = purchaseOrderDraftSchema.parse({
      purchaseDate: "2026-12-03",
      supplier: "CV Mitra Telko",
      paymentStatus: "unpaid",
      category: "FOA",
      lines: [
        {
          id: "l2",
          itemName: "Kabel Fiber Optic 24 Core",
          sku: "FO-24C",
          category: "FOA",
          quantity: 300,
          uom: "Meter",
          buyUnitPrice: 14_500,
          taxes: ["PPN 11%"],
        },
      ],
    });

    const resA = buildPurchaseOrderAndLots(draftA, 0);
    const resB = buildPurchaseOrderAndLots(draftB, 1);

    expect(resA.order.grandTotal).toBe(6_660_000);
    expect(resB.order.grandTotal).toBe(4_828_500);

    const lotA = resA.lots[0]!;
    const lotB = resB.lots[0]!;
    expect(lotA.id).not.toBe(lotB.id);
    expect(lotA.supplier).toBe("Toko Jaya Fiber");
    expect(lotA.buyUnitPrice).toBe(12_000);
    expect(lotB.supplier).toBe("CV Mitra Telko");
    expect(lotB.buyUnitPrice).toBe(14_500);

    expect(formatInventoryLotPickerLabel(lotA)).toContain("Toko Jaya Fiber");
    expect(formatInventoryLotPickerLabel(lotA)).toContain("12.000");
    expect(formatInventoryLotPickerLabel(lotB)).toContain("CV Mitra Telko");
    expect(formatInventoryLotPickerLabel(lotB)).toContain("14.500");
  });

  it("includes only Paid purchase orders in Cash Out summary and respects filters", () => {
    const paidPo = buildPurchaseOrderAndLots(
      purchaseOrderDraftSchema.parse({
        purchaseDate: "2026-12-03",
        supplier: "Vendor A",
        paymentStatus: "paid",
        category: "ICT",
        lines: [
          {
            id: "1",
            itemName: "Router",
            category: "ICT",
            quantity: 2,
            uom: "Unit(s)",
            buyUnitPrice: 2_000_000,
            taxes: [],
          },
        ],
      }),
      0
    ).order;

    const unpaidPo = buildPurchaseOrderAndLots(
      purchaseOrderDraftSchema.parse({
        purchaseDate: "2026-11-18",
        supplier: "Vendor B",
        paymentStatus: "unpaid",
        category: "ICT",
        lines: [
          {
            id: "2",
            itemName: "Switch",
            category: "ICT",
            quantity: 1,
            uom: "Unit(s)",
            buyUnitPrice: 5_000_000,
            taxes: [],
          },
        ],
      }),
      1
    ).order;

    const allSummary = computePurchaseCashOutSummary([paidPo, unpaidPo], "ALL", null);
    expect(allSummary.paidTotal).toBe(4_000_000);
    expect(allSummary.paidCount).toBe(1);
    expect(allSummary.unpaidTotal).toBe(5_000_000);
    expect(allSummary.unpaidCount).toBe(1);

    const novSummary = computePurchaseCashOutSummary(
      [paidPo, unpaidPo],
      "ALL",
      ["2026-11"]
    );
    expect(novSummary.paidTotal).toBe(0);
    expect(novSummary.unpaidTotal).toBe(5_000_000);

    const foaSummary = computePurchaseCashOutSummary([paidPo, unpaidPo], "FOA", null);
    expect(foaSummary.paidTotal).toBe(0);
  });

  it("deducts selected lot remaining stock and records manual invoice lines into Inventory", () => {
    const totals = computePurchaseTotals([
      {
        id: "l1",
        itemName: "MikroTik RB4011",
        sku: "RB4011",
        category: "ICT",
        quantity: 5,
        uom: "Unit(s)",
        buyUnitPrice: 2_800_000,
        taxes: [],
      },
    ]);
    expect(totals.grandTotal).toBe(14_000_000);

    const { lots } = buildPurchaseOrderAndLots(
      purchaseOrderDraftSchema.parse({
        purchaseDate: "2026-12-03",
        supplier: "PT Distribusi Jaringan",
        paymentStatus: "paid",
        category: "ICT",
        lines: [
          {
            id: "l1",
            itemName: "MikroTik RB4011",
            sku: "RB4011",
            category: "ICT",
            quantity: 5,
            uom: "Unit(s)",
            buyUnitPrice: 2_800_000,
            taxes: [],
          },
        ],
      }),
      0
    );

    const invoiceLines: InvoiceLineDraft[] = [
      {
        id: "inv-1",
        inventoryLotId: lots[0]!.id,
        product: "MikroTik RB4011",
        description: "",
        account: "410000 Pendapatan Jasa ICT",
        analyticAccount: "ICT",
        analyticTags: [],
        quantity: 2,
        uom: "Unit(s)",
        unitPrice: 3_200_000,
        discountPercent: 0,
        taxes: ["PPN 11%"],
      },
      {
        id: "inv-2",
        product: "Jasa Konfigurasi & Rack Setup",
        description: "Manual line item",
        account: "410000 Pendapatan Jasa ICT",
        analyticAccount: "ICT",
        analyticTags: [],
        quantity: 1,
        uom: "Paket",
        unitPrice: 1_500_000,
        discountPercent: 0,
        taxes: ["PPN 11%"],
      },
    ];

    const impact = applyInvoiceToInventoryLots(
      lots,
      invoiceLines,
      "INV/2026/12/455",
      "2026-12-03"
    );

    expect(impact.deductedCount).toBe(1);
    expect(impact.manualRecordedCount).toBe(1);

    const updatedPoLot = impact.nextLots.find((l) => l.id === lots[0]!.id);
    expect(updatedPoLot?.remainingQty).toBe(3);
    expect(updatedPoLot?.soldQty).toBe(2);

    const manualLot = impact.nextLots.find(
      (l) => l.source === "invoice-manual"
    );
    expect(manualLot).toBeDefined();
    expect(manualLot?.itemName).toBe("Jasa Konfigurasi & Rack Setup");
    expect(manualLot?.remainingQty).toBe(0);
    expect(manualLot?.soldQty).toBe(1);
    expect(manualLot?.buyUnitPrice).toBe(1_500_000);
    expect(manualLot?.poNo).toBe("INV/2026/12/455");
  });

  it("preserves optional dueDate on purchase orders while defaulting older entries safely", () => {
    const withDue = buildPurchaseOrderAndLots(
      purchaseOrderDraftSchema.parse({
        purchaseDate: "2026-12-04",
        dueDate: "2026-12-20",
        supplier: "PT Sumber Kabel",
        paymentStatus: "unpaid",
        category: "FOA",
        lines: [
          {
            id: "d1",
            itemName: "ODP 16 Core",
            category: "FOA",
            quantity: 4,
            uom: "Unit(s)",
            buyUnitPrice: 250_000,
            taxes: [],
          },
        ],
      }),
      0
    ).order;

    const withoutDue = purchaseOrderDraftSchema.parse({
      purchaseDate: "2026-12-04",
      supplier: "PT Tanpa Due",
      paymentStatus: "unpaid",
      category: "ICT",
      lines: [
        {
          id: "d2",
          itemName: "Patchcord",
          category: "ICT",
          quantity: 10,
          uom: "Pcs",
          buyUnitPrice: 25_000,
          taxes: [],
        },
      ],
    });

    expect(withDue.dueDate).toBe("2026-12-20");
    expect(withoutDue.dueDate).toBe("");
  });

  it("handles Draft PR approval, rejection, reopen, and legacy undefined fallback", () => {
    const legacyDraft = {
      ...buildPurchaseOrderAndLots(
        purchaseOrderDraftSchema.parse({
          purchaseDate: "2026-12-05",
          supplier: "Pending Supplier Selection",
          paymentStatus: "unpaid",
          category: "ICT",
          markReceivedNow: false,
          lines: [
            {
              id: "pr1",
              itemName: "Switch 24P",
              category: "ICT",
              quantity: 3,
              uom: "Unit(s)",
              buyUnitPrice: 1_000_000,
              taxes: [],
            },
          ],
        }),
        0
      ).order,
      id: "pr-test-001",
      isDraftRequest: true,
      prApprovalStatus: undefined,
    };

    expect(resolvePrApprovalStatus(legacyDraft)).toBe("pending_approval");
    persistPurchaseOrders([legacyDraft]);

    const approved = approveDraftPurchaseRequest("pr-test-001");
    expect(approved?.prApprovalStatus).toBe("approved");
    expect(approved?.prApprovedAt).toBeTruthy();
    expect(getPurchaseOrdersSnapshot()[0]?.prApprovalStatus).toBe("approved");

    const rejected = rejectDraftPurchaseRequest("pr-test-001", "Check vendor quote");
    expect(rejected?.prApprovalStatus).toBe("rejected");
    expect(rejected?.prRejectionReason).toBe("Check vendor quote");

    const reopened = reopenDraftPurchaseRequest("pr-test-001");
    expect(reopened?.prApprovalStatus).toBe("pending_approval");
    expect(reopened?.prRejectionReason).toBe("");
    persistPurchaseOrders([]);
  });

  it("records receivedAt on full arrival and calculates Vendor On-Time Delivery Rate (OTDR)", () => {
    const onTimePo = {
      ...buildPurchaseOrderAndLots(
        purchaseOrderDraftSchema.parse({
          purchaseDate: "2026-12-01",
          dueDate: "2026-12-10",
          supplier: "Vendor A",
          paymentStatus: "paid",
          category: "ICT",
          markReceivedNow: true,
          lines: [
            {
              id: "ot1",
              itemName: "Router A",
              category: "ICT",
              quantity: 2,
              uom: "Unit(s)",
              buyUnitPrice: 500_000,
              taxes: [],
            },
          ],
        }),
        0
      ).order,
      receivedAt: "2026-12-09",
    };

    const latePendingPo = buildPurchaseOrderAndLots(
      purchaseOrderDraftSchema.parse({
        purchaseDate: "2026-12-01",
        dueDate: "2026-12-05",
        supplier: "Vendor B",
        paymentStatus: "unpaid",
        category: "ICT",
        markReceivedNow: false,
        lines: [
          {
            id: "lt1",
            itemName: "Router B",
            category: "ICT",
            quantity: 1,
            uom: "Unit(s)",
            buyUnitPrice: 500_000,
            taxes: [],
          },
        ],
      }),
      1
    ).order;

    const arrived = applyPurchaseArrivalToOrdersAndLots(
      [latePendingPo],
      [],
      latePendingPo.id,
      { lt1: 1 }
    );
    expect(arrived.updatedOrder?.deliveryStatus).toBe("received");
    expect(arrived.updatedOrder?.receivedAt).toBeTruthy();

    const lateReceivedPo = {
      ...arrived.updatedOrder!,
      receivedAt: "2026-12-12",
    };

    const noDuePo = buildPurchaseOrderAndLots(
      purchaseOrderDraftSchema.parse({
        purchaseDate: "2026-12-02",
        supplier: "Vendor C",
        paymentStatus: "paid",
        category: "FOA",
        markReceivedNow: true,
        lines: [
          {
            id: "nd1",
            itemName: "Patchcord",
            category: "FOA",
            quantity: 5,
            uom: "Pcs",
            buyUnitPrice: 50_000,
            taxes: [],
          },
        ],
      }),
      2
    ).order;
    expect(noDuePo.receivedAt).toBeTruthy();

    const otdr = calculateVendorOnTimeDeliveryRate([
      onTimePo,
      lateReceivedPo,
      noDuePo,
    ]);
    expect(otdr.evaluatedCount).toBe(2);
    expect(otdr.onTimeCount).toBe(1);
    expect(otdr.ratePct).toBe(50);

    const emptyOtdr = calculateVendorOnTimeDeliveryRate([noDuePo]);
    expect(emptyOtdr.ratePct).toBeNull();
    expect(emptyOtdr.evaluatedCount).toBe(0);
  });

  it("parses serial numbers cleanly and deduplicates case-insensitively", () => {
    expect(
      parseSerialNumbersInput(" SN-001, sn-002\nSN-001; AA:BB:CC:DD  , ")
    ).toEqual(["SN-001", "sn-002", "AA:BB:CC:DD"]);
    expect(parseSerialNumbersInput("   ")).toEqual([]);
  });

  it("transfers inventory lots (partial split & full move) while preserving price and serial subsets", () => {
    const baseLot = {
      ...buildPurchaseOrderAndLots(
        purchaseOrderDraftSchema.parse({
          purchaseDate: "2026-12-06",
          supplier: "PT Distribusi",
          paymentStatus: "paid",
          category: "ICT",
          markReceivedNow: true,
          lines: [
            {
              id: "tr1",
              itemName: "MikroTik RB4011",
              sku: "MTK-4011",
              category: "ICT",
              quantity: 5,
              uom: "Unit(s)",
              buyUnitPrice: 3_200_000,
              defaultSellPrice: 4_500_000,
              taxes: [],
            },
          ],
        }),
        0
      ).lots[0]!,
      id: "lot-tr-test",
      warehouseLocation: "main" as const,
      serialNumbers: ["MTK-1", "MTK-2", "MTK-3", "MTK-4", "MTK-5"],
    };

    persistInventoryLots([baseLot]);

    const partial = transferInventoryLotLocation(
      "lot-tr-test",
      "retail",
      2,
      ["MTK-2", "MTK-4"],
      "Showroom stock"
    );
    expect(partial.movedLot?.warehouseLocation).toBe("retail");
    expect(partial.movedLot?.remainingQty).toBe(2);
    expect(partial.movedLot?.defaultSellPrice).toBe(4_500_000);
    expect(partial.movedLot?.serialNumbers).toEqual(["MTK-2", "MTK-4"]);
    expect(partial.sourceLot?.remainingQty).toBe(3);
    expect(partial.sourceLot?.serialNumbers).toEqual(["MTK-1", "MTK-3", "MTK-5"]);

    const fullMove = transferInventoryLotLocation(
      partial.movedLot!.id,
      "project",
      2
    );
    expect(fullMove.sourceLot).toBeNull();
    expect(fullMove.movedLot?.warehouseLocation).toBe("project");

    const dist = getWarehouseDistribution(getInventoryLotsSnapshot());
    expect(dist.find((d) => d.location === "main")?.availableUnits).toBe(3);
    expect(dist.find((d) => d.location === "project")?.availableUnits).toBe(2);
    expect(dist.find((d) => d.location === "retail")?.availableUnits).toBe(0);
    persistInventoryLots([]);
  });

  it("detects low stock items and creates restock Draft PR pending approval", () => {
    const lowLot = {
      ...buildPurchaseOrderAndLots(
        purchaseOrderDraftSchema.parse({
          purchaseDate: "2026-12-07",
          supplier: "PT Kabel",
          paymentStatus: "paid",
          category: "FOA",
          markReceivedNow: true,
          lines: [
            {
              id: "lw1",
              itemName: "SFP+ 10G Module",
              sku: "SFP-10G",
              category: "FOA",
              quantity: 2,
              uom: "Pcs",
              buyUnitPrice: 450_000,
              taxes: [],
            },
          ],
        }),
        0
      ).lots[0]!,
      minStockThreshold: 3,
    };

    const lowItems = getLowStockItems([lowLot]);
    expect(lowItems).toHaveLength(1);
    expect(lowItems[0]?.status).toBe("low_stock");
    expect(lowItems[0]?.availableQty).toBe(2);

    persistPurchaseOrders([]);
    const restockPr = createRestockDraftPurchaseRequest(
      "SFP+ 10G Module",
      "SFP-10G",
      4,
      "FOA",
      450_000,
      "Pcs"
    );
    expect(restockPr.isDraftRequest).toBe(true);
    expect(restockPr.poOrigin).toBe("restock-alert");
    expect(restockPr.prApprovalStatus).toBe("pending_approval");
    expect(getPurchaseOrdersSnapshot()[0]?.id).toBe(restockPr.id);
    persistPurchaseOrders([]);
  });
});
