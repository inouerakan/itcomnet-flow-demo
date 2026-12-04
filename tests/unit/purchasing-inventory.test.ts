import { describe, expect, it } from "vitest";
import {
  applyInvoiceToInventoryLots,
  buildPurchaseOrderAndLots,
  computePurchaseCashOutSummary,
  computePurchaseTotals,
  formatInventoryLotPickerLabel,
  purchaseOrderDraftSchema,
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
});
