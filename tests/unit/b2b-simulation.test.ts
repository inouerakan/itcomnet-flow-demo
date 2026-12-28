import { describe, expect, it } from "vitest";
import {
  buildWarehouseCatalogWithHpp,
  deriveB2bOrderFlowState,
  type SimulationOrderMeta,
} from "@/lib/portal/b2b-simulation";
import type { InvoiceRecord } from "@/lib/portal/data";
import {
  createMissionOrderRecord,
  missionOrderDraftSchema,
  takeMissionOrderWithStockAndProcurement,
} from "@/lib/portal/mission-orders";
import {
  buildPurchaseOrderAndLots,
  purchaseOrderDraftSchema,
} from "@/lib/portal/purchasing-inventory";

describe("B2B & Order Management Simulation Helpers", () => {
  it("computes HPP estimates from PO inventory lots for Sales Step 2", () => {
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
  });

  it("handles stock-sufficient branch (skips Step 13 and reaches SELESAI once client invoice is paid)", () => {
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

    const meta: SimulationOrderMeta = {
      missionId: invoicedMission.id,
      sphNo: "SPH/2026/12/001",
      sphStatus: "po_received",
      sphSentAt: "2026-12-10T08:00:00Z",
      poReceivedAt: "2026-12-10T09:00:00Z",
      sjNo: "SJ/2026/12/001",
      sjIssuedAt: "2026-12-11T07:00:00Z",
      deliveryPic: "Kurir Internal",
      qcPassed: false,
      qcPassedAt: "",
      deliveredAt: "2026-12-11T08:00:00Z",
      financeConfirmedAt: "2026-12-11T09:00:00Z",
      isDemo: false,
    };

    const flow = deriveB2bOrderFlowState({
      mission: invoicedMission,
      meta,
      purchaseOrders: [stock.order],
      invoices: [paidInvoice],
    });

    expect(flow.branch).toBe("stock_sufficient");
    expect(flow.step13Required).toBe(false);
    expect(flow.clientInvoicePaid).toBe(true);
    expect(flow.isFinished).toBe(true);
    expect(flow.currentStepLabel).toContain("SELESAI");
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
      projectName: "Switch Distribusi",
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
      purchaseOrders: [stock.order, { ...unpaidSupplierPo, paymentStatus: "paid" }],
      invoices: [paidInvoice],
    });
    expect(flowPaid.isFinished).toBe(true);
    expect(flowPaid.currentStepLabel).toContain("SELESAI");
  });
});
