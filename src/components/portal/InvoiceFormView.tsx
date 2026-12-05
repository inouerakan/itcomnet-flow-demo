"use client";

import { useMemo, useRef, useState } from "react";
import {
  Check,
  ClipboardText,
  Info,
  Minus,
  Plus,
  Trash,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import {
  ACCOUNT_OPTIONS,
  PAYMENT_TERMS_OPTIONS,
  SALES_CHANNEL_OPTIONS,
  TAX_OPTIONS,
  TTD_OPTIONS,
  UOM_OPTIONS,
  computeInvoiceTotals,
  computeLineSubtotal,
  extractInvoiceFormOptions,
  formatIdr,
  invoiceDraftSchema,
  type InvoiceDraft,
  type InvoiceLineDraft,
  type PortalData,
} from "@/lib/portal/data";
import { type MissionOrderRecord } from "@/lib/portal/mission-orders";
import {
  doesLotMatchItem,
  formatInventoryLotPickerLabel,
  type InventoryLot,
} from "@/lib/portal/purchasing-inventory";
import { PORTAL_EASE, PORTAL_TRANSITION, m } from "./PortalMotion";
import { ResizableTh, TableColGroup, useResizableColumns } from "./ResizableTable";
import { useFormAutoAdvance } from "./useFormAutoAdvance";

interface InvoiceFormViewProps {
  data: PortalData;
  inventoryLots?: InventoryLot[];
  preselectedLot?: InventoryLot | null;
  completedMissions?: MissionOrderRecord[];
  preselectedMission?: MissionOrderRecord | null;
  onSaveDraft: (draft: InvoiceDraft) => void;
  onDiscard: () => void;
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const mIdx = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${mIdx}-${d}`;
}

function addDaysToIso(isoDate: string, days: number): string {
  if (!isoDate) return "";
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return "";
  parsed.setDate(parsed.getDate() + days);
  const y = parsed.getFullYear();
  const mIdx = String(parsed.getMonth() + 1).padStart(2, "0");
  const d = String(parsed.getDate()).padStart(2, "0");
  return `${y}-${mIdx}-${d}`;
}

function createEmptyLine(index: number): InvoiceLineDraft {
  return {
    id: `line-${Date.now()}-${index}`,
    product: "",
    description: "",
    account: ACCOUNT_OPTIONS[0],
    analyticAccount: "",
    analyticTags: [],
    quantity: 1,
    uom: UOM_OPTIONS[0],
    unitPrice: 0,
    discountPercent: 0,
    taxes: ["PPN 11%"],
  };
}

function createDraftFromMission(
  mission: MissionOrderRecord,
  lots: readonly InventoryLot[],
  defaultSalesperson: string
): InvoiceDraft {
  const today = getTodayIso();
  const reservedForMission = lots.filter(
    (lot) =>
      lot.source === "po" &&
      lot.allocationStatus === "reserved" &&
      lot.reservedMissionId === mission.id &&
      lot.remainingQty > 0
  );
  const poolQtyByLot = new Map(
    reservedForMission.map((lot) => [lot.id, lot.remainingQty])
  );

  const generatedLines: InvoiceLineDraft[] = [];

  for (const mLine of mission.lines) {
    if (mLine.kind === "service") {
      generatedLines.push({
        id: `inv-line-${Date.now()}-${generatedLines.length + 1}`,
        product: mLine.itemName,
        description: mission.projectName || "Project Installation / Service",
        account: ACCOUNT_OPTIONS[0],
        analyticAccount: mission.division,
        analyticTags: mission.projectSite ? [mission.projectSite] : [],
        quantity: mLine.qtyRequested,
        uom: mLine.uom,
        unitPrice: Math.max(1, mLine.unitSellPrice || 1),
        discountPercent: 0,
        taxes: ["PPN 11%"],
      });
      continue;
    }

    // Consume matching reserved stock lots (supports split arrivals across multiple POs)
    let remainingToAssign = mLine.qtyRequested;
    for (const lot of reservedForMission) {
      if (remainingToAssign <= 0) break;
      const leftInLot = poolQtyByLot.get(lot.id) ?? 0;
      if (leftInLot <= 0) continue;
      if (!doesLotMatchItem(lot, mLine.itemName, mLine.sku)) continue;

      const take = Math.min(leftInLot, remainingToAssign);
      poolQtyByLot.set(lot.id, leftInLot - take);
      remainingToAssign -= take;

      generatedLines.push({
        id: `inv-line-${Date.now()}-${generatedLines.length + 1}`,
        inventoryLotId: lot.id,
        supplierName: lot.supplier,
        buyUnitPrice: lot.buyUnitPrice,
        product: lot.itemName,
        description: `Reserved · PO Client ${mission.clientPoNo}`,
        account: ACCOUNT_OPTIONS[0],
        analyticAccount: mission.division,
        analyticTags: mission.projectSite ? [mission.projectSite] : [],
        quantity: take,
        uom: lot.uom,
        unitPrice: Math.max(
          1,
          mLine.unitSellPrice > 0 ? mLine.unitSellPrice : lot.buyUnitPrice
        ),
        discountPercent: 0,
        taxes: ["PPN 11%"],
      });
    }

    if (remainingToAssign > 0) {
      generatedLines.push({
        id: `inv-line-${Date.now()}-${generatedLines.length + 1}`,
        product: mLine.itemName,
        description: `PO Client ${mission.clientPoNo}`,
        account: ACCOUNT_OPTIONS[0],
        analyticAccount: mission.division,
        analyticTags: mission.projectSite ? [mission.projectSite] : [],
        quantity: remainingToAssign,
        uom: mLine.uom,
        unitPrice: Math.max(1, mLine.unitSellPrice || 1),
        discountPercent: 0,
        taxes: ["PPN 11%"],
      });
    }
  }

  return {
    customer: mission.clientName,
    paymentTerms: "30 Days",
    noFakturPajak: "",
    tglFakturPajak: "",
    invoiceDate: today,
    dueDate: addDaysToIso(today, 30),
    salesperson: mission.salesPerson || defaultSalesperson,
    salesChannel: mission.division,
    ttd: TTD_OPTIONS[0],
    lines: generatedLines.length > 0 ? generatedLines : [createEmptyLine(1)],
    reference: "",
    journal: "Customer Invoices (IDR)",
    paymentReference: `PO Client ${mission.clientPoNo}`,
    internalNote: `Converted from ${mission.missionNo} (PO Client ${mission.clientPoNo})`,
    missionOrderId: mission.id,
    clientPoNo: mission.clientPoNo,
  };
}

function createInitialDraft(
  defaultSalesperson: string,
  preselectedLot?: InventoryLot | null,
  preselectedMission?: MissionOrderRecord | null,
  inventoryLots: readonly InventoryLot[] = []
): InvoiceDraft {
  if (preselectedMission) {
    return createDraftFromMission(
      preselectedMission,
      inventoryLots,
      defaultSalesperson
    );
  }
  const today = getTodayIso();
  const initialLine = createEmptyLine(1);
  if (preselectedLot && preselectedLot.allocationStatus !== "reserved") {
    initialLine.inventoryLotId = preselectedLot.id;
    initialLine.product = preselectedLot.itemName;
    initialLine.uom = preselectedLot.uom;
    initialLine.unitPrice = preselectedLot.buyUnitPrice;
    initialLine.supplierName = preselectedLot.supplier;
    initialLine.buyUnitPrice = preselectedLot.buyUnitPrice;
    if (preselectedLot.category !== "General") {
      initialLine.analyticAccount = preselectedLot.category;
    }
  }
  return {
    customer: "",
    paymentTerms: "30 Days",
    noFakturPajak: "",
    tglFakturPajak: "",
    invoiceDate: today,
    dueDate: addDaysToIso(today, 30),
    salesperson: defaultSalesperson,
    salesChannel:
      preselectedLot &&
      preselectedLot.allocationStatus !== "reserved" &&
      preselectedLot.category !== "General"
        ? preselectedLot.category
        : SALES_CHANNEL_OPTIONS[0],
    ttd: TTD_OPTIONS[0],
    lines: [initialLine],
    reference: "",
    journal: "Customer Invoices (IDR)",
    paymentReference: "",
    internalNote: "",
    missionOrderId: "",
    clientPoNo: "",
  };
}

function FieldLabel({
  htmlFor,
  label,
  hint,
  required = false,
}: {
  htmlFor: string;
  label: string;
  hint?: string;
  required?: boolean;
}) {
  return (
    <div className="mb-1.5 flex min-h-[20px] items-center justify-between gap-2">
      <label htmlFor={htmlFor} className="p-t12 p-ink font-semibold">
        {label}
        {required && (
          <span className="ml-0.5" style={{ color: "var(--p-accent)" }}>
            *
          </span>
        )}
      </label>
      {hint && (
        <span title={hint} className="p-muted inline-flex shrink-0 items-center">
          <Info size={13} aria-hidden="true" />
        </span>
      )}
    </div>
  );
}

export function InvoiceFormView({
  data,
  inventoryLots = [],
  preselectedLot = null,
  completedMissions = [],
  preselectedMission = null,
  onSaveDraft,
  onDiscard,
}: InvoiceFormViewProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const { handleKeyDown, handlePointerDown, handleChange } =
    useFormAutoAdvance(formRef);

  const options = useMemo(() => extractInvoiceFormOptions(data), [data]);
  const salespersonChoices = useMemo(() => {
    const list = new Set([...options.salespersons, "Bono"]);
    return Array.from(list).sort((a, b) => a.localeCompare(b));
  }, [options.salespersons]);

  const [draft, setDraft] = useState<InvoiceDraft>(() =>
    createInitialDraft(
      salespersonChoices[0] ?? "Bono",
      preselectedLot,
      preselectedMission,
      inventoryLots
    )
  );

  // Reserved stock is strictly locked to its matching Client PO / Surat Misi
  const availableLots = useMemo(
    () =>
      inventoryLots.filter((lot) => {
        if (lot.source !== "po" || lot.remainingQty <= 0) return false;
        if (lot.allocationStatus === "reserved") {
          return Boolean(
            draft.missionOrderId &&
              lot.reservedMissionId === draft.missionOrderId
          );
        }
        return true;
      }),
    [inventoryLots, draft.missionOrderId]
  );
  const lotById = useMemo(
    () => new Map(inventoryLots.map((lot) => [lot.id, lot])),
    [inventoryLots]
  );
  const [activeTab, setActiveTab] = useState<"lines" | "other">("lines");
  const [manualModeByRow, setManualModeByRow] = useState<Record<string, boolean>>({});
  const [tagInputByRow, setTagInputByRow] = useState<Record<string, string>>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const {
    colWidths: lineCols,
    customTotalWidth: lineTableWidth,
    defaultMinWidth: lineDefaultMinWidth,
    startResize: startLineResize,
    resetColumn: resetLineCol,
  } = useResizableColumns(
    [238, 200, 195, 160, 175, 126, 122, 142, 96, 190, 134, 46],
    64
  );

  const totals = useMemo(() => computeInvoiceTotals(draft.lines), [draft.lines]);

  function updateHeader<K extends keyof InvoiceDraft>(
    field: K,
    value: InvoiceDraft[K]
  ) {
    setErrorMessage(null);
    setDraft((prev) => {
      const next = { ...prev, [field]: value };
      if (field === "paymentTerms" || field === "invoiceDate") {
        const term = PAYMENT_TERMS_OPTIONS.find(
          (t) => t.label === (field === "paymentTerms" ? value : prev.paymentTerms)
        );
        const baseDate =
          field === "invoiceDate" ? String(value) : prev.invoiceDate;
        if (term && baseDate) {
          next.dueDate = addDaysToIso(baseDate, term.days);
        }
      }
      return next;
    });
  }

  function updateLine(
    lineId: string,
    patch: Partial<InvoiceLineDraft>
  ) {
    setErrorMessage(null);
    setDraft((prev) => ({
      ...prev,
      lines: prev.lines.map((line) =>
        line.id === lineId ? { ...line, ...patch } : line
      ),
    }));
  }

  function handleAddLine() {
    setErrorMessage(null);
    const nextIndex = draft.lines.length + 1;
    const newLine = createEmptyLine(nextIndex);
    setDraft((prev) => ({
      ...prev,
      lines: [...prev.lines, newLine],
    }));
    window.requestAnimationFrame(() => {
      const input = formRef.current?.querySelector<HTMLInputElement>(
        `[data-product-line="${newLine.id}"]`
      );
      input?.focus();
    });
  }

  function handleRemoveLine(lineId: string) {
    setErrorMessage(null);
    setDraft((prev) => {
      if (prev.lines.length <= 1) return prev;
      return {
        ...prev,
        lines: prev.lines.filter((l) => l.id !== lineId),
      };
    });
  }

  function handleAddAnalyticTag(lineId: string, rawTag: string) {
    const clean = rawTag.trim();
    if (!clean) return;
    setDraft((prev) => ({
      ...prev,
      lines: prev.lines.map((line) => {
        if (line.id !== lineId || line.analyticTags.includes(clean)) return line;
        return { ...line, analyticTags: [...line.analyticTags, clean] };
      }),
    }));
    setTagInputByRow((prev) => ({ ...prev, [lineId]: "" }));
  }

  function handleRemoveAnalyticTag(lineId: string, tag: string) {
    setDraft((prev) => ({
      ...prev,
      lines: prev.lines.map((line) =>
        line.id === lineId
          ? {
              ...line,
              analyticTags: line.analyticTags.filter((t) => t !== tag),
            }
          : line
      ),
    }));
  }

  function handleToggleTax(lineId: string, taxId: string) {
    if (!taxId) return;
    setDraft((prev) => ({
      ...prev,
      lines: prev.lines.map((line) => {
        if (line.id !== lineId) return line;
        if (taxId === "Non-Pajak") {
          return { ...line, taxes: [] };
        }
        if (line.taxes.includes(taxId)) return line;
        return { ...line, taxes: [...line.taxes, taxId] };
      }),
    }));
  }

  function handleRemoveTax(lineId: string, taxId: string) {
    setDraft((prev) => ({
      ...prev,
      lines: prev.lines.map((line) =>
        line.id === lineId
          ? { ...line, taxes: line.taxes.filter((t) => t !== taxId) }
          : line
      ),
    }));
  }

  function handleSave(event: React.FormEvent) {
    event.preventDefault();
    const parsed = invoiceDraftSchema.safeParse(draft);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      setErrorMessage(
        firstIssue?.message ?? "Please complete all required fields before saving."
      );
      return;
    }

    const requestedByLot = new Map<string, number>();
    for (const line of parsed.data.lines) {
      if (!line.inventoryLotId) continue;
      requestedByLot.set(
        line.inventoryLotId,
        (requestedByLot.get(line.inventoryLotId) ?? 0) + line.quantity
      );
    }
    for (const [lotId, reqQty] of requestedByLot.entries()) {
      const lot = lotById.get(lotId);
      if (!lot) continue;
      if (
        lot.allocationStatus === "reserved" &&
        (!parsed.data.missionOrderId ||
          lot.reservedMissionId !== parsed.data.missionOrderId)
      ) {
        setErrorMessage(
          `Stock batch "${lot.itemName}" is Reserved for PO Client ${lot.reservedForClientPoNo} and cannot be used for another invoice.`
        );
        return;
      }
      if (reqQty > lot.remainingQty) {
        setErrorMessage(
          `Total quantity (${reqQty} ${lot.uom}) for "${lot.itemName}" exceeds remaining stock (${lot.remainingQty} ${lot.uom}).`
        );
        return;
      }
    }

    setErrorMessage(null);
    onSaveDraft(parsed.data);
  }

  function handleDiscard() {
    setDraft(createInitialDraft(salespersonChoices[0] ?? "Bono"));
    setErrorMessage(null);
    onDiscard();
  }

  return (
    <form
      ref={formRef}
      onSubmit={handleSave}
      onKeyDown={handleKeyDown}
      onPointerDown={handlePointerDown}
      onChange={handleChange}
      className="min-w-0 space-y-4"
    >
      {/* Top Action Bar */}
      <div className="p-card flex min-w-0 flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="p-t14 p-ink font-semibold">
            Customer Invoices / New
          </span>
          {draft.missionOrderId ? (
            <span className="p-badge-ok tabular-nums">
              From Surat Misi · PO Client {draft.clientPoNo}
            </span>
          ) : (
            <span className="p-badge-muted">Direct / Draft Invoice</span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <m.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={handleDiscard}
            className="p-btn-discard"
          >
            Discard
          </m.button>
          <m.button
            type="submit"
            whileTap={{ scale: 0.97 }}
            className="p-btn-save"
          >
            <Check size={14} weight="bold" aria-hidden="true" />
            <span>Save</span>
          </m.button>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="p-t12 flex items-center gap-2.5 px-4 py-3"
          style={{
            borderRadius: "12px",
            backgroundColor: "var(--p-heat-1)",
            border: "1px solid var(--p-bar-hover-stripe)",
            color: "var(--p-accent-hover)",
          }}
        >
          <WarningCircle size={17} weight="fill" aria-hidden="true" />
          <span className="font-medium">{errorMessage}</span>
        </div>
      )}

      {(completedMissions.length > 0 || Boolean(draft.missionOrderId)) && (
        <section
          aria-label="Surat Misi invoice conversion source"
          className="p-card flex flex-wrap items-center justify-between gap-3 px-5 py-3.5"
        >
          <div className="flex items-center gap-2.5">
            <ClipboardText size={17} className="p-ink shrink-0" aria-hidden="true" />
            <div>
              <p className="p-t12 p-ink font-semibold">
                Convert from Completed Surat Misi (Order Request)
              </p>
              <p className="p-t11 p-muted">
                Unlocks &amp; pre-fills Reserved Stock tagged to the selected Client PO.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="sr-only" htmlFor="inv-mission-source">
              Select Completed Surat Misi
            </label>
            <select
              id="inv-mission-source"
              value={draft.missionOrderId ?? ""}
              onChange={(e) => {
                const nextId = e.target.value;
                setErrorMessage(null);
                setManualModeByRow({});
                if (!nextId) {
                  setDraft(
                    createInitialDraft(salespersonChoices[0] ?? "Bono")
                  );
                  return;
                }
                const picked = completedMissions.find((m) => m.id === nextId);
                if (picked) {
                  setDraft(
                    createDraftFromMission(
                      picked,
                      inventoryLots,
                      salespersonChoices[0] ?? "Bono"
                    )
                  );
                }
              }}
              className="p-t12 p-ink min-w-[260px] cursor-pointer rounded-full border px-3.5 py-1.5 font-medium focus:outline-none"
              style={{
                borderColor: draft.missionOrderId
                  ? "var(--p-status-ok-border)"
                  : "var(--p-border)",
                backgroundColor: "var(--p-surface-subtle)",
              }}
            >
              <option value="">
                Direct / Manual Invoice (Free Available Stock Only)
              </option>
              {completedMissions.map((mItem) => (
                <option key={mItem.id} value={mItem.id}>
                  {mItem.missionNo} · PO {mItem.clientPoNo} · {mItem.clientName}
                </option>
              ))}
            </select>
          </div>
        </section>
      )}

      {/* Row-aligned 2-Column Header Form Card so every left/right dropdown & input aligns horizontally */}
      <section aria-label="Invoice header details" className="p-card p-5 sm:p-6">
        <div className="grid grid-cols-1 items-start gap-x-8 gap-y-4 md:grid-cols-2">
          {/* Row 1 Left: Customer (plain text input — history saved automatically to cache database) */}
          <div>
            <FieldLabel
              htmlFor="inv-customer"
              label="Customer"
              hint="Enter customer name; saved automatically to customer history cache"
              required
            />
            <input
              id="inv-customer"
              type="text"
              autoComplete="off"
              data-required-field="true"
              value={draft.customer}
              onChange={(e) => updateHeader("customer", e.target.value)}
              placeholder="Enter customer name..."
              className="p-field-pill"
            />
            <p className="p-t11 p-muted mt-1.5">
              Plain text entry — customer history is saved to cache on submit.
            </p>
          </div>

          {/* Row 1 Right: Invoice Date & Due Date */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel
                htmlFor="inv-date"
                label="Invoice Date"
                required
              />
              <input
                id="inv-date"
                type="date"
                data-required-field="true"
                value={draft.invoiceDate}
                onChange={(e) => updateHeader("invoiceDate", e.target.value)}
                className="p-field-pill tabular-nums"
              />
            </div>
            <div>
              <FieldLabel htmlFor="inv-due-date" label="Due Date" />
              <input
                id="inv-due-date"
                type="date"
                value={draft.dueDate}
                onChange={(e) => updateHeader("dueDate", e.target.value)}
                className="p-field-pill tabular-nums"
              />
            </div>
          </div>

          {/* Row 2 Left: Payment Terms | Row 2 Right: Salesperson */}
          <div>
            <FieldLabel
              htmlFor="inv-payment-terms"
              label="Payment Terms"
              hint="Automatically calculates Due Date from Invoice Date"
            />
            <select
              id="inv-payment-terms"
              value={draft.paymentTerms}
              onChange={(e) => updateHeader("paymentTerms", e.target.value)}
              className="p-field-pill"
            >
              {PAYMENT_TERMS_OPTIONS.map((term) => (
                <option key={term.label} value={term.label}>
                  {term.label}
                </option>
              ))}
            </select>
            <p className="p-t11 p-muted mt-1.5">
              Payment term used to compute automatic due date.
            </p>
          </div>

          <div>
            <FieldLabel
              htmlFor="inv-salesperson"
              label="Salesperson"
              hint="Assigned sales representative for this invoice"
              required
            />
            <select
              id="inv-salesperson"
              data-required-field="true"
              value={draft.salesperson}
              onChange={(e) => updateHeader("salesperson", e.target.value)}
              className="p-field-pill"
            >
              {salespersonChoices.map((rep) => (
                <option key={rep} value={rep}>
                  {rep}
                </option>
              ))}
            </select>
          </div>

          {/* Row 3 Left: Tax Invoice No. | Row 3 Right: Sales Channel */}
          <div>
            <FieldLabel
              htmlFor="inv-faktur-no"
              label="Tax Invoice No."
            />
            <input
              id="inv-faktur-no"
              type="text"
              value={draft.noFakturPajak}
              onChange={(e) => updateHeader("noFakturPajak", e.target.value)}
              placeholder="Example: 010.000-26.00000000"
              className="p-field-pill tabular-nums"
            />
          </div>

          <div>
            <FieldLabel
              htmlFor="inv-sales-channel"
              label="Sales Channel"
              hint="Division or sales channel for this transaction"
              required
            />
            <select
              id="inv-sales-channel"
              data-required-field="true"
              value={draft.salesChannel}
              onChange={(e) => updateHeader("salesChannel", e.target.value)}
              className="p-field-pill"
            >
              {SALES_CHANNEL_OPTIONS.map((ch) => (
                <option key={ch} value={ch}>
                  {ch}
                </option>
              ))}
            </select>
          </div>

          {/* Row 4 Left: Tax Invoice Date | Row 4 Right: Authorized Signatory */}
          <div>
            <FieldLabel
              htmlFor="inv-faktur-date"
              label="Tax Invoice Date"
            />
            <input
              id="inv-faktur-date"
              type="date"
              value={draft.tglFakturPajak}
              onChange={(e) => updateHeader("tglFakturPajak", e.target.value)}
              className="p-field-pill tabular-nums"
            />
          </div>

          <div>
            <FieldLabel
              htmlFor="inv-ttd"
              label="Authorized Signatory (TTD)"
              hint="Official signatory printed on the invoice document"
              required
            />
            <select
              id="inv-ttd"
              data-required-field="true"
              value={draft.ttd}
              onChange={(e) => updateHeader("ttd", e.target.value)}
              className="p-field-pill"
            >
              {TTD_OPTIONS.map((person) => (
                <option key={person} value={person}>
                  {person}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Bottom Tabbed Section (Invoice Lines | Other Info) */}
      <section aria-label="Invoice items and additional details" className="p-card min-w-0 overflow-hidden p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="p-seg-tabs" role="tablist" aria-label="Invoice details section">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "lines"}
              data-active={activeTab === "lines"}
              onClick={() => setActiveTab("lines")}
              className="p-seg-tab"
            >
              Invoice Lines ({draft.lines.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "other"}
              data-active={activeTab === "other"}
              onClick={() => setActiveTab("other")}
              className="p-seg-tab"
            >
              Other Info
            </button>
          </div>
          {activeTab === "lines" && (
            <span className="p-t11 p-muted">
              Product column stays pinned — scroll left to edit remaining columns
            </span>
          )}
        </div>

        {activeTab === "lines" ? (
          <m.div
            key="lines-tab"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16, ease: PORTAL_EASE }}
          >
            <div className="min-w-0 overflow-x-auto pb-2">
              <table
                className="w-full table-fixed border-collapse text-left"
                style={{
                  width: lineTableWidth ? `${lineTableWidth}px` : "100%",
                  minWidth: `${lineTableWidth ?? lineDefaultMinWidth}px`,
                }}
              >
                <TableColGroup widths={lineCols} />
                <thead>
                  <tr
                    className="p-table-head border-b"
                    style={{ borderColor: "var(--p-border)" }}
                  >
                    <ResizableTh
                      index={0}
                      stickyLeft
                      onStartResize={startLineResize}
                      onReset={resetLineCol}
                      className="px-2.5 py-2.5 font-medium"
                    >
                      Product
                    </ResizableTh>
                    <ResizableTh
                      index={1}
                      onStartResize={startLineResize}
                      onReset={resetLineCol}
                      className="px-2.5 py-2.5 font-medium"
                    >
                      Description
                    </ResizableTh>
                    <ResizableTh
                      index={2}
                      onStartResize={startLineResize}
                      onReset={resetLineCol}
                      className="px-2.5 py-2.5 font-medium"
                    >
                      Account
                    </ResizableTh>
                    <ResizableTh
                      index={3}
                      onStartResize={startLineResize}
                      onReset={resetLineCol}
                      className="px-2.5 py-2.5 font-medium"
                    >
                      Analytic Account
                    </ResizableTh>
                    <ResizableTh
                      index={4}
                      onStartResize={startLineResize}
                      onReset={resetLineCol}
                      className="px-2.5 py-2.5 font-medium"
                    >
                      Analytic Tags
                    </ResizableTh>
                    <ResizableTh
                      index={5}
                      onStartResize={startLineResize}
                      onReset={resetLineCol}
                      className="px-2.5 py-2.5 font-medium"
                    >
                      Quantity
                    </ResizableTh>
                    <ResizableTh
                      index={6}
                      onStartResize={startLineResize}
                      onReset={resetLineCol}
                      className="px-2.5 py-2.5 font-medium"
                    >
                      Unit of Measure
                    </ResizableTh>
                    <ResizableTh
                      index={7}
                      onStartResize={startLineResize}
                      onReset={resetLineCol}
                      className="px-2.5 py-2.5 text-right font-medium"
                    >
                      Unit Price
                    </ResizableTh>
                    <ResizableTh
                      index={8}
                      onStartResize={startLineResize}
                      onReset={resetLineCol}
                      className="px-2.5 py-2.5 text-right font-medium"
                    >
                      Discount (%)
                    </ResizableTh>
                    <ResizableTh
                      index={9}
                      onStartResize={startLineResize}
                      onReset={resetLineCol}
                      className="px-2.5 py-2.5 font-medium"
                    >
                      Taxes
                    </ResizableTh>
                    <ResizableTh
                      index={10}
                      onStartResize={startLineResize}
                      onReset={resetLineCol}
                      className="px-2.5 py-2.5 text-right font-medium"
                    >
                      Subtotal
                    </ResizableTh>
                    <ResizableTh
                      index={11}
                      resizable={false}
                      onStartResize={startLineResize}
                      onReset={resetLineCol}
                      className="px-1 py-2.5 text-center font-medium"
                    >
                      <span className="sr-only">Delete</span>
                    </ResizableTh>
                  </tr>
                </thead>
                <tbody className="p-table-body">
                  {draft.lines.map((line) => {
                    const subtotal = computeLineSubtotal(line);
                    const tagDraft = tagInputByRow[line.id] ?? "";
                    return (
                      <tr key={line.id}>
                        <td className="p-sticky-col-cell px-2 py-2.5 align-top">
                          {(() => {
                            const selectedLot = line.inventoryLotId
                              ? lotById.get(line.inventoryLotId)
                              : undefined;
                            const isManualMode =
                              manualModeByRow[line.id] ||
                              availableLots.length === 0 ||
                              (!line.inventoryLotId && line.product.trim().length > 0);
                            const pickerValue = selectedLot
                              ? selectedLot.id
                              : isManualMode
                                ? "__manual__"
                                : "";

                            return (
                              <div className="space-y-1.5">
                                {availableLots.length > 0 && (
                                  <select
                                    aria-label="Select inventory product"
                                    value={pickerValue}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      if (val === "__manual__") {
                                        setManualModeByRow((prev) => ({
                                          ...prev,
                                          [line.id]: true,
                                        }));
                                        updateLine(line.id, {
                                          inventoryLotId: undefined,
                                          supplierName: undefined,
                                          buyUnitPrice: undefined,
                                        });
                                        window.requestAnimationFrame(() => {
                                          const input =
                                            formRef.current?.querySelector<HTMLInputElement>(
                                              `[data-product-line="${line.id}"]`
                                            );
                                          input?.focus();
                                        });
                                        return;
                                      }
                                      if (!val) {
                                        setManualModeByRow((prev) => ({
                                          ...prev,
                                          [line.id]: false,
                                        }));
                                        updateLine(line.id, {
                                          inventoryLotId: undefined,
                                          product: "",
                                          supplierName: undefined,
                                          buyUnitPrice: undefined,
                                        });
                                        return;
                                      }
                                      const lot = lotById.get(val);
                                      if (!lot) return;
                                      setManualModeByRow((prev) => ({
                                        ...prev,
                                        [line.id]: false,
                                      }));
                                      updateLine(line.id, {
                                        inventoryLotId: lot.id,
                                        product: lot.itemName,
                                        uom: lot.uom,
                                        unitPrice: lot.buyUnitPrice,
                                        supplierName: lot.supplier,
                                        buyUnitPrice: lot.buyUnitPrice,
                                        analyticAccount:
                                          line.analyticAccount ||
                                          (lot.category !== "General"
                                            ? lot.category
                                            : ""),
                                      });
                                    }}
                                    className="p-cell-pill"
                                  >
                                    <option value="">
                                      Choose from inventory...
                                    </option>
                                    {availableLots.map((lot) => (
                                      <option key={lot.id} value={lot.id}>
                                        {formatInventoryLotPickerLabel(lot)}
                                      </option>
                                    ))}
                                    <option value="__manual__">
                                      + Manual / Custom Item (syncs to Inventory)
                                    </option>
                                  </select>
                                )}

                                {isManualMode && (
                                  <input
                                    type="text"
                                    aria-label="Product"
                                    data-required-field="true"
                                    data-product-line={line.id}
                                    value={line.product}
                                    onChange={(e) =>
                                      updateLine(line.id, {
                                        product: e.target.value,
                                        inventoryLotId: undefined,
                                      })
                                    }
                                    placeholder="Product / service name"
                                    className="p-cell-pill"
                                  />
                                )}

                                {selectedLot ? (
                                  <p className="p-t10 p-muted px-1 leading-snug">
                                    <span>
                                      {selectedLot.supplier} · Buy{" "}
                                      {formatIdr(selectedLot.buyUnitPrice)} ·{" "}
                                      Stock {selectedLot.remainingQty}{" "}
                                      {selectedLot.uom}
                                    </span>
                                    {line.quantity > selectedLot.remainingQty && (
                                      <span
                                        className="block font-medium"
                                        style={{ color: "var(--p-accent)" }}
                                      >
                                        Qty exceeds remaining stock
                                      </span>
                                    )}
                                  </p>
                                ) : (
                                  isManualMode && (
                                    <p className="p-t10 p-muted px-1 leading-snug">
                                      Manual items record to Inventory history on save
                                    </p>
                                  )
                                )}
                              </div>
                            );
                          })()}
                        </td>
                        <td className="px-2 py-2.5 align-top">
                          <input
                            type="text"
                            aria-label="Description"
                            value={line.description}
                            onChange={(e) =>
                              updateLine(line.id, { description: e.target.value })
                            }
                            placeholder="Short description..."
                            className="p-cell-pill"
                          />
                        </td>
                        <td className="px-2 py-2.5 align-top">
                          <select
                            aria-label="Account"
                            value={line.account}
                            onChange={(e) =>
                              updateLine(line.id, { account: e.target.value })
                            }
                            className="p-cell-pill"
                          >
                            {ACCOUNT_OPTIONS.map((acc) => (
                              <option key={acc} value={acc}>
                                {acc}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-2 py-2.5 align-top">
                          <input
                            type="text"
                            aria-label="Analytic Account"
                            value={line.analyticAccount}
                            onChange={(e) =>
                              updateLine(line.id, {
                                analyticAccount: e.target.value,
                              })
                            }
                            placeholder="Project / Division"
                            className="p-cell-pill"
                          />
                        </td>
                        <td className="px-2 py-2.5 align-top">
                          <div className="p-tag-box">
                            {line.analyticTags.map((tag) => (
                              <span key={tag} className="p-tag-chip">
                                <span>{tag}</span>
                                <button
                                  type="button"
                                  aria-label={`Remove tag ${tag}`}
                                  onClick={() =>
                                    handleRemoveAnalyticTag(line.id, tag)
                                  }
                                  className="p-muted hover:text-inherit"
                                >
                                  <X size={10} weight="bold" aria-hidden="true" />
                                </button>
                              </span>
                            ))}
                            <input
                              type="text"
                              data-tag-input="true"
                              aria-label="Add analytic tag"
                              value={tagDraft}
                              onChange={(e) =>
                                setTagInputByRow((prev) => ({
                                  ...prev,
                                  [line.id]: e.target.value,
                                }))
                              }
                              onKeyDown={(e) => {
                                if (
                                  (e.key === "Enter" && tagDraft.trim().length > 0) ||
                                  e.key === ","
                                ) {
                                  e.preventDefault();
                                  handleAddAnalyticTag(line.id, tagDraft);
                                }
                              }}
                              onBlur={() =>
                                tagDraft.trim() &&
                                handleAddAnalyticTag(line.id, tagDraft)
                              }
                              placeholder="+ Tag"
                              className="p-t11 p-ink min-w-[46px] flex-1 bg-transparent px-1 focus:outline-none"
                            />
                          </div>
                        </td>
                        <td className="px-2 py-2.5 align-top">
                          <div className="p-stepper w-full">
                            <button
                              type="button"
                              aria-label="Decrease quantity"
                              disabled={line.quantity <= 1}
                              onClick={() =>
                                updateLine(line.id, {
                                  quantity: Math.max(1, line.quantity - 1),
                                })
                              }
                              className="p-stepper-btn"
                            >
                              <Minus size={11} weight="bold" aria-hidden="true" />
                            </button>
                            <input
                              type="number"
                              min={1}
                              aria-label="Quantity"
                              value={line.quantity}
                              onChange={(e) =>
                                updateLine(line.id, {
                                  quantity: Math.max(
                                    1,
                                    Number(e.target.value) || 1
                                  ),
                                })
                              }
                              className="p-t12 p-ink w-10 bg-transparent text-center font-semibold tabular-nums focus:outline-none"
                            />
                            <button
                              type="button"
                              aria-label="Increase quantity"
                              onClick={() =>
                                updateLine(line.id, {
                                  quantity: line.quantity + 1,
                                })
                              }
                              className="p-stepper-btn"
                            >
                              <Plus size={11} weight="bold" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                        <td className="px-2 py-2.5 align-top">
                          <select
                            aria-label="Unit of Measure"
                            value={line.uom}
                            onChange={(e) =>
                              updateLine(line.id, { uom: e.target.value })
                            }
                            className="p-cell-pill"
                          >
                            {UOM_OPTIONS.map((uom) => (
                              <option key={uom} value={uom}>
                                {uom}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-2 py-2.5 align-top">
                          <input
                            type="number"
                            min={0}
                            step="1000"
                            aria-label="Unit Price"
                            data-required-field="true"
                            value={line.unitPrice || ""}
                            onChange={(e) =>
                              updateLine(line.id, {
                                unitPrice: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            placeholder="0"
                            className="p-cell-pill text-right tabular-nums"
                          />
                        </td>
                        <td className="px-2 py-2.5 align-top">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            aria-label="Discount (%)"
                            value={line.discountPercent || ""}
                            onChange={(e) =>
                              updateLine(line.id, {
                                discountPercent: Math.min(
                                  100,
                                  Math.max(0, Number(e.target.value) || 0)
                                ),
                              })
                            }
                            placeholder="0"
                            className="p-cell-pill text-right tabular-nums"
                          />
                        </td>
                        <td className="px-2 py-2.5 align-top">
                          <div className="p-tag-box">
                            {line.taxes.map((taxId) => (
                              <span key={taxId} className="p-tag-chip">
                                <span>{taxId}</span>
                                <button
                                  type="button"
                                  aria-label={`Remove tax ${taxId}`}
                                  onClick={() => handleRemoveTax(line.id, taxId)}
                                  className="p-muted hover:text-inherit"
                                >
                                  <X size={10} weight="bold" aria-hidden="true" />
                                </button>
                              </span>
                            ))}
                            <select
                              aria-label="Add tax"
                              value=""
                              onChange={(e) =>
                                handleToggleTax(line.id, e.target.value)
                              }
                              className="p-t11 p-muted bg-transparent focus:outline-none"
                            >
                              <option value="">+ Tax</option>
                              {TAX_OPTIONS.map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        </td>
                        <td className="p-t12 p-ink px-2.5 py-4 text-right font-semibold whitespace-nowrap tabular-nums">
                          {formatIdr(subtotal)}
                        </td>
                        <td className="px-1 py-2.5 text-center align-top">
                          <button
                            type="button"
                            onClick={() => handleRemoveLine(line.id)}
                            disabled={draft.lines.length <= 1}
                            aria-label="Delete item row"
                            className="p-stepper-btn mt-1 disabled:opacity-25"
                          >
                            <Trash size={14} aria-hidden="true" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex flex-wrap items-start justify-between gap-4 border-t pt-4" style={{ borderColor: "var(--p-border)" }}>
              <button
                type="button"
                data-auto-advance="include"
                onClick={handleAddLine}
                className="p-btn-sm gap-1.5"
              >
                <Plus size={12} weight="bold" aria-hidden="true" />
                <span>Add an item</span>
              </button>

              {/* Right-aligned totals summary */}
              <div className="ml-auto w-full max-w-xs space-y-2">
                <div className="p-t12 flex items-center justify-between gap-4">
                  <span className="p-muted">Untaxed Amount:</span>
                  <span className="p-ink font-medium tabular-nums">
                    {formatIdr(totals.untaxedAmount)}
                  </span>
                </div>
                <div className="p-t12 flex items-center justify-between gap-4">
                  <span className="p-muted">Tax:</span>
                  <span className="p-ink font-medium tabular-nums">
                    {formatIdr(totals.taxAmount)}
                  </span>
                </div>
                <div
                  className="flex items-center justify-between gap-4 border-t pt-2"
                  style={{ borderColor: "var(--p-border)" }}
                >
                  <span className="p-t14 p-ink font-semibold">Total:</span>
                  <span className="p-t18 p-ink font-bold tabular-nums">
                    {formatIdr(totals.total)}
                  </span>
                </div>
              </div>
            </div>
          </m.div>
        ) : (
          <m.div
            key="other-tab"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={PORTAL_TRANSITION}
            className="grid grid-cols-1 gap-5 md:grid-cols-2"
          >
            <div>
              <FieldLabel
                htmlFor="inv-ref"
                label="Invoice No. / Reference"
                hint="Leave blank for automatic INV/2026/... numbering"
              />
              <input
                id="inv-ref"
                type="text"
                value={draft.reference}
                onChange={(e) => updateHeader("reference", e.target.value)}
                placeholder="Optional (auto-generated if empty)"
                className="p-field-pill"
              />
            </div>

            <div>
              <FieldLabel htmlFor="inv-journal" label="Journal" />
              <input
                id="inv-journal"
                type="text"
                value={draft.journal}
                onChange={(e) => updateHeader("journal", e.target.value)}
                className="p-field-pill"
              />
            </div>

            <div>
              <FieldLabel
                htmlFor="inv-pay-ref"
                label="Payment Reference"
              />
              <input
                id="inv-pay-ref"
                type="text"
                value={draft.paymentReference}
                onChange={(e) =>
                  updateHeader("paymentReference", e.target.value)
                }
                placeholder="PO number / payment reference..."
                className="p-field-pill"
              />
            </div>

            <div className="md:col-span-2">
              <FieldLabel
                htmlFor="inv-note"
                label="Internal Note"
                hint="Additional notes on the invoice"
              />
              <textarea
                id="inv-note"
                rows={3}
                maxLength={200}
                value={draft.internalNote}
                onChange={(e) => updateHeader("internalNote", e.target.value)}
                placeholder="Write internal notes or term remarks..."
                className="p-textarea-soft resize-y"
              />
              <p className="p-t11 p-muted mt-1">
                Max 200 characters ({draft.internalNote.length}/200).
              </p>
            </div>
          </m.div>
        )}
      </section>

      {/* Bottom Action Pair */}
      <div className="flex items-center justify-end gap-2.5 pt-1">
        <m.button
          type="button"
          whileTap={{ scale: 0.97 }}
          onClick={handleDiscard}
          className="p-btn-discard"
        >
          Discard
        </m.button>
        <m.button
          type="submit"
          whileTap={{ scale: 0.97 }}
          className="p-btn-save"
        >
          <Check size={14} weight="bold" aria-hidden="true" />
          <span>Save</span>
        </m.button>
      </div>
    </form>
  );
}
