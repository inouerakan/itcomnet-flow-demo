import { describe, expect, it } from "vitest";
import { getPortalData, type InvoiceLineDraft } from "@/lib/portal/data";
import { computeFinanceOverview } from "@/lib/portal/finance";
import {
  confirmPurchaseArrivalAndSyncMission,
  createMissionOrderRecord,
  missionOrderDraftSchema,
  takeMissionOrderWithStockAndProcurement,
} from "@/lib/portal/mission-orders";
import {
  applyInvoiceToInventoryLots,
  buildPurchaseOrderAndLots,
  computePurchaseCashOutSummary,
  purchaseOrderDraftSchema,
} from "@/lib/portal/purchasing-inventory";

describe("Surat Misi (Order Request), Reserved Stock & PO Supplier Tracking", () => {
  it("keeps pending PO Supplier out of Inventory until partial/full arrival is confirmed", () => {
    const pendingRes = buildPurchaseOrderAndLots(
      purchaseOrderDraftSchema.parse({
        purchaseDate: "2026-12-04",
        supplier: "PT Gudang Utama",
        paymentStatus: "unpaid",
        category: "ICT",
        markReceivedNow: false,
        lines: [
          {
            id: "po-l1",
            itemName: "Cisco Catalyst 2960",
            sku: "C2960-24",
            category: "ICT",
            quantity: 5,
            uom: "Unit(s)",
            buyUnitPrice: 4_000_000,
            taxes: [],
          },
        ],
      }),
      0
    );

    expect(pendingRes.order.deliveryStatus).toBe("pending");
    expect(pendingRes.order.lines[0]?.qtyReceived).toBe(0);
    expect(pendingRes.lots).toHaveLength(0);

    // Partial arrival: 3 of 5
    const partial = confirmPurchaseArrivalAndSyncMission({
      orders: [pendingRes.order],
      lots: pendingRes.lots,
      missions: [],
      poId: pendingRes.order.id,
      arrivedDeltaByLineId: { "po-l1": 3 },
    });

    expect(partial.updatedOrder?.deliveryStatus).toBe("partial");
    expect(partial.updatedOrder?.lines[0]?.qtyReceived).toBe(3);
    expect(partial.nextLots).toHaveLength(1);
    expect(partial.nextLots[0]?.remainingQty).toBe(3);
    expect(partial.nextLots[0]?.allocationStatus).toBe("available");

    // Final arrival: remaining 2
    const done = confirmPurchaseArrivalAndSyncMission({
      orders: partial.nextOrders,
      lots: partial.nextLots,
      missions: [],
      poId: pendingRes.order.id,
      arrivedDeltaByLineId: { "po-l1": 2 },
    });

    expect(done.updatedOrder?.deliveryStatus).toBe("received");
    expect(done.updatedOrder?.lines[0]?.qtyReceived).toBe(5);
    const totalAvail = done.nextLots.reduce((s, l) => s + l.remainingQty, 0);
    expect(totalAvail).toBe(5);
  });

  it("reserves matching stock with Client PO tag when Taken, auto-triggers Draft PO on shortfall, and locks reserved stock from unrelated invoices", () => {
    const initialStock = buildPurchaseOrderAndLots(
      purchaseOrderDraftSchema.parse({
        purchaseDate: "2026-12-01",
        supplier: "Vendor Stok Awal",
        paymentStatus: "paid",
        category: "ICT",
        markReceivedNow: true,
        lines: [
          {
            id: "s1",
            itemName: "MikroTik CRS326",
            sku: "CRS326",
            category: "ICT",
            quantity: 10,
            uom: "Unit(s)",
            buyUnitPrice: 2_500_000,
            taxes: [],
          },
        ],
      }),
      0
    );

    const mission = createMissionOrderRecord(
      missionOrderDraftSchema.parse({
        clientPoNo: "PO-CLIENT-088",
        clientPoAttachmentName: "po_client_088.pdf (240 KB)",
        clientName: "PT Sinar Terang",
        projectName: "Upgrade Core Switch",
        projectSite: "Bandung",
        division: "ICT",
        salesPerson: "Ronald Prakoso Putra",
        requestDate: "2026-12-04",
        lines: [
          {
            id: "ml-1",
            kind: "goods",
            itemName: "MikroTik CRS326",
            sku: "CRS326",
            uom: "Unit(s)",
            qtyRequested: 4,
            unitSellPrice: 3_300_000,
          },
          {
            id: "ml-2",
            kind: "goods",
            itemName: "Transceiver SFP+ 10G",
            sku: "SFP-10G",
            uom: "Unit(s)",
            qtyRequested: 6,
            unitSellPrice: 450_000,
          },
          {
            id: "ml-3",
            kind: "service",
            itemName: "Jasa Konfigurasi Switch",
            sku: "SVC",
            uom: "Paket",
            qtyRequested: 1,
            unitSellPrice: 2_000_000,
          },
        ],
      }),
      0
    );

    const taken = takeMissionOrderWithStockAndProcurement({
      mission,
      currentLots: initialStock.lots,
      currentOrdersCount: 1,
    });

    expect(taken.updatedMission.status).toBe("waiting_procurement");
    expect(taken.reservedLineCount).toBe(1);
    expect(taken.shortfallLineCount).toBe(1);
    expect(taken.createdDraftPo).not.toBeNull();
    expect(taken.createdDraftPo?.isDraftRequest).toBe(true);
    expect(taken.createdDraftPo?.clientPoNo).toBe("PO-CLIENT-088");
    expect(taken.createdDraftPo?.lines[0]?.itemName).toBe(
      "Transceiver SFP+ 10G"
    );
    expect(taken.createdDraftPo?.lines[0]?.quantity).toBe(6);

    // Stock split check: 4 reserved for PO-CLIENT-088, 6 remain available
    const reservedLot = taken.nextLots.find(
      (l) => l.allocationStatus === "reserved"
    );
    const freeLot = taken.nextLots.find(
      (l) => l.allocationStatus === "available"
    );
    expect(reservedLot?.remainingQty).toBe(4);
    expect(reservedLot?.reservedForClientPoNo).toBe("PO-CLIENT-088");
    expect(freeLot?.remainingQty).toBe(6);

    // Draft PO Request is excluded from Finance & Purchasing Cash Out summaries
    const data = getPortalData();
    const cashOutSum = computePurchaseCashOutSummary(
      [initialStock.order, taken.createdDraftPo!],
      "ALL",
      null
    );
    expect(cashOutSum.unpaidCount).toBe(0);
    const fin = computeFinanceOverview(data, [taken.createdDraftPo!], null);
    expect(fin.unpaidPoCount).toBe(0);

    // Guardrail: unrelated/direct invoice CANNOT deduct Client A's Reserved Stock
    const rogueInvoiceLine: InvoiceLineDraft = {
      id: "rogue-1",
      inventoryLotId: reservedLot!.id,
      product: "MikroTik CRS326",
      description: "",
      account: "410000 Pendapatan Jasa ICT",
      analyticAccount: "ICT",
      analyticTags: [],
      quantity: 2,
      uom: "Unit(s)",
      unitPrice: 3_300_000,
      discountPercent: 0,
      taxes: [],
    };
    const blockedImpact = applyInvoiceToInventoryLots(
      taken.nextLots,
      [rogueInvoiceLine],
      "INV/OTHER/001",
      "2026-12-04"
    );
    expect(blockedImpact.deductedCount).toBe(0);
    const reservedAfterRogue = blockedImpact.nextLots.find(
      (l) => l.id === reservedLot!.id
    );
    expect(reservedAfterRogue?.remainingQty).toBe(4);

    // Purchasing issues PO Supplier for the Draft Request & warehouse confirms arrival of all 6 SFP+
    const issuedPo = {
      ...taken.createdDraftPo!,
      isDraftRequest: false,
      supplier: "PT Optik Nusantara",
      deliveryStatus: "pending" as const,
      lines: taken.createdDraftPo!.lines.map((l) => ({
        ...l,
        buyUnitPrice: 280_000,
      })),
    };

    const syncedArrival = confirmPurchaseArrivalAndSyncMission({
      orders: [initialStock.order, issuedPo],
      lots: taken.nextLots,
      missions: [taken.updatedMission],
      poId: issuedPo.id,
      arrivedDeltaByLineId: { [issuedPo.lines[0]!.id]: 6 },
    });

    expect(syncedArrival.promotedToReady).toBe(true);
    expect(syncedArrival.updatedMission?.status).toBe("ready_to_install");
    const arrivedReserved = syncedArrival.nextLots.find(
      (l) =>
        l.itemName === "Transceiver SFP+ 10G" &&
        l.allocationStatus === "reserved"
    );
    expect(arrivedReserved?.remainingQty).toBe(6);
    expect(arrivedReserved?.reservedForClientPoNo).toBe("PO-CLIENT-088");

    // Matching mission invoice DOES deduct Reserved Stock accurately
    const matchedImpact = applyInvoiceToInventoryLots(
      syncedArrival.nextLots,
      [rogueInvoiceLine],
      "INV/CLIENT088/001",
      "2026-12-04",
      { missionOrderId: mission.id }
    );
    expect(matchedImpact.deductedCount).toBe(1);
    const reservedAfterMatch = matchedImpact.nextLots.find(
      (l) => l.id === reservedLot!.id
    );
    expect(reservedAfterMatch?.remainingQty).toBe(2);
    expect(reservedAfterMatch?.soldQty).toBe(2);
  });
});
