"use client";

import Image from "next/image";
import { useState } from "react";
import {
  Buildings,
  Check,
  CheckCircle,
  CurrencyDollar,
  FileText,
  Plus,
  Printer,
  Receipt,
  Trash,
  User,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import { BRAND_LOGO } from "@/components/layout/BrandLogo";
import { company, getHeadOffice } from "@/lib/content";
import {
  computeLineSubtotal,
  formatIdr,
  formatTerbilangIdr,
  getInvoiceStatusMeta,
  TAX_OPTIONS,
  type InvoiceDraft,
  type InvoicePaymentEntry,
  type InvoicePaymentLog,
  type InvoiceRecord,
} from "@/lib/portal/data";
import {
  DocumentPreviewModal,
  buildReceiptPreviewDoc,
  type PreviewDocPayload,
} from "./DocumentPreviewModal";
import { CurrencyInput } from "./CurrencyInput";
import { getEnglishInvoiceStatusLabel } from "./PortalSubViews";
import { ResizableTh, TableColGroup, useResizableColumns } from "./ResizableTable";

interface InvoiceDetailViewProps {
  invoice: InvoiceRecord;
  draft?: InvoiceDraft;
  paymentLog?: InvoicePaymentLog;
  clientAddress?: string;
  onRecordPayment?: (
    entry: Omit<InvoicePaymentEntry, "id">,
    taxPatch?: { noFakturPajak?: string; tglFakturPajak?: string }
  ) => void;
  onDeletePayment?: (paymentId: string) => void;
  onBack: () => void;
}

interface NormalizedLineItem {
  id: string;
  title: string;
  description: string;
  qty: number;
  uom: string;
  unitPrice: number;
  discountPercent: number;
  discountAmount: number;
  taxLabels: string[];
  subtotal: number;
}

function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function buildDisplayLines(
  invoice: InvoiceRecord,
  draft?: InvoiceDraft
): NormalizedLineItem[] {
  if (draft && draft.lines.length > 0) {
    return draft.lines.map((line) => {
      const gross = Math.max(0, line.quantity) * Math.max(0, line.unitPrice);
      const subtotal = computeLineSubtotal(line);
      const discountAmount = Math.max(0, Math.round(gross - subtotal));
      const taxLabels = line.taxes
        .map((id) => TAX_OPTIONS.find((t) => t.id === id)?.label ?? id)
        .filter(Boolean);
      return {
        id: line.id,
        title: line.product,
        description: line.description || line.analyticAccount || "",
        qty: line.quantity,
        uom: line.uom || "Unit",
        unitPrice: line.unitPrice,
        discountPercent: line.discountPercent,
        discountAmount,
        taxLabels,
        subtotal,
      };
    });
  }

  const taxLabels: string[] = [];
  if (invoice.ppn > 0) taxLabels.push("PPN");
  if (invoice.pph > 0) taxLabels.push("PPh");

  return [
    {
      id: `${invoice.invNo}-summary`,
      title: invoice.projectName || `${invoice.product} Division Services`,
      description: invoice.projectSite
        ? `Division ${invoice.product} · Location: ${invoice.projectSite}`
        : `Division ${invoice.product}`,
      qty: 1,
      uom: "Package",
      unitPrice: invoice.nettSales,
      discountPercent: 0,
      discountAmount: 0,
      taxLabels,
      subtotal: invoice.nettSales,
    },
  ];
}

function formatPlainNumber(value: number): string {
  return Math.round(value).toLocaleString("id-ID");
}

export function InvoiceDetailView({
  invoice,
  draft,
  paymentLog,
  clientAddress = "",
  onRecordPayment,
  onDeletePayment,
}: InvoiceDetailViewProps) {
  const resolvedAddress =
    clientAddress.trim() ||
    (invoice.projectSite && invoice.projectSite !== "—"
      ? invoice.projectSite.trim()
      : "");
  const headOffice = getHeadOffice();
  const statusMeta = getInvoiceStatusMeta(invoice);
  const statusLabelEn = getEnglishInvoiceStatusLabel(statusMeta.label);
  const lineItems = buildDisplayLines(invoice, draft);
  const {
    colWidths: itemCols,
    customTotalWidth: itemTableWidth,
    defaultMinWidth: itemDefaultMinWidth,
    startResize: startItemResize,
    resetColumn: resetItemCol,
  } = useResizableColumns([230, 112, 128, 76, 118, 132]);

  const dppValue = invoice.dpp > 0 ? invoice.dpp : invoice.nettSales;
  const grossBeforeDiscount = lineItems.reduce(
    (sum, item) => sum + Math.round(item.qty * item.unitPrice),
    0
  );
  const totalDiscount = lineItems.reduce(
    (sum, item) => sum + item.discountAmount,
    0
  );
  const remainingDue = Math.max(
    0,
    invoice.totalPiutang - invoice.totalDiterima
  );
  const paidPercent = Math.round(statusMeta.progressRatio * 100);
  const noFakturPajak =
    paymentLog?.noFakturPajak?.trim() || draft?.noFakturPajak?.trim() || "—";
  const tglFakturPajak =
    paymentLog?.tglFakturPajak?.trim() || draft?.tglFakturPajak?.trim() || "—";
  const paymentTerms = draft?.paymentTerms?.trim() || "—";
  const dueDate = invoice.dueDate?.trim() || draft?.dueDate?.trim() || "—";
  const ttdName = draft?.ttd?.trim() || "—";
  const referenceNo = draft?.reference?.trim() || invoice.invNo;

  const paymentEntries = paymentLog?.entries ?? [];
  const recordedEntriesSum = paymentEntries.reduce((s, e) => s + e.amount, 0);
  const priorImportedReceived = Math.max(
    0,
    Math.round(invoice.totalDiterima - recordedEntriesSum)
  );

  // Record Payment Modal State
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [receiptPreviewDoc, setReceiptPreviewDoc] =
    useState<PreviewDocPayload | null>(null);
  const [payAmount, setPayAmount] = useState<number>(0);
  const [payDate, setPayDate] = useState<string>(getTodayIso);
  const [payNote, setPayNote] = useState("");
  const [payFakturNo, setPayFakturNo] = useState("");
  const [payFakturDate, setPayFakturDate] = useState("");
  const [payError, setPayError] = useState<string | null>(null);

  function openPaymentModal() {
    setPayAmount(remainingDue);
    setPayDate(getTodayIso());
    setPayNote("");
    setPayFakturNo(noFakturPajak !== "—" ? noFakturPajak : "");
    setPayFakturDate(tglFakturPajak !== "—" ? tglFakturPajak : "");
    setPayError(null);
    setShowPaymentModal(true);
  }

  function handleSavePayment(e: React.FormEvent) {
    e.preventDefault();
    if (!onRecordPayment) return;

    const cleanAmount = Math.round(Number(payAmount) || 0);
    if (cleanAmount <= 0) {
      setPayError("Payment amount must be greater than Rp 0.");
      return;
    }
    if (remainingDue > 0 && cleanAmount > remainingDue) {
      setPayError(
        `Amount exceeds remaining due (${formatIdr(remainingDue)}).`
      );
      return;
    }
    if (!payDate.trim()) {
      setPayError("Please select a payment date.");
      return;
    }

    onRecordPayment(
      {
        date: payDate.trim(),
        amount: cleanAmount,
        note: payNote.trim(),
      },
      {
        noFakturPajak: payFakturNo.trim(),
        tglFakturPajak: payFakturDate.trim(),
      }
    );
    setShowPaymentModal(false);
  }

  const steps = [
    {
      step: 1,
      label: "Invoice Recorded",
      caption: invoice.invDate || "—",
      Icon: FileText,
    },
    {
      step: 2,
      label: "Invoice Issued",
      caption: invoice.totalPiutang > 0 ? formatIdr(invoice.totalPiutang) : "Draft",
      Icon: Receipt,
    },
    {
      step: 3,
      label: "Payment Received",
      caption:
        invoice.totalDiterima > 0
          ? formatIdr(invoice.totalDiterima)
          : "No payments yet",
      Icon: CurrencyDollar,
    },
    {
      step: 4,
      label: "Paid",
      caption:
        statusMeta.activeStep === 4
          ? "Settled"
          : `Remaining ${formatIdr(remainingDue)}`,
      Icon: CheckCircle,
    },
  ] as const;

  return (
    <>
      {/* ═══════════════════════════════════════════════════════════
          SCREEN UI (Hidden during print via .p-screen-only)
          ═══════════════════════════════════════════════════════════ */}
      <div className="p-screen-only space-y-5">
        {/* Top Action Bar */}
        <div className="p-card flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="p-t11 p-muted uppercase tracking-wider font-medium">
                Invoice Detail
              </span>
              <span className="p-pill-tag">{invoice.product}</span>
            </div>
            <h2 className="p-t22 p-ink p-mono mt-1 break-all font-semibold">
              {invoice.invNo}
            </h2>
            <p className="p-t12 p-muted mt-0.5">
              {invoice.clientName} · Date {invoice.invDate || "—"} · Sales{" "}
              {invoice.salesPerson || "—"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {onRecordPayment && remainingDue > 0 && (
              <button
                type="button"
                onClick={openPaymentModal}
                className="p-btn-save cursor-pointer"
              >
                <Plus size={14} weight="bold" aria-hidden="true" />
                <span>Record Payment</span>
              </button>
            )}
            {invoice.totalDiterima > 0 && (
              <button
                type="button"
                onClick={() => {
                  const latestEntry = paymentEntries[paymentEntries.length - 1];
                  setReceiptPreviewDoc(
                    buildReceiptPreviewDoc({
                      invoiceNo: invoice.invNo,
                      paymentDate: latestEntry?.date || invoice.invDate,
                      clientName: invoice.clientName,
                      clientAddress: resolvedAddress,
                      projectName: invoice.projectName,
                      clientPoNo:
                        referenceNo !== invoice.invNo ? referenceNo : undefined,
                      amountReceived: invoice.totalDiterima,
                      totalBilled:
                        invoice.totalPiutang > 0
                          ? invoice.totalPiutang
                          : invoice.nettSales,
                      paymentNote: latestEntry?.note || undefined,
                    })
                  );
                }}
                className="p-btn-sm inline-flex cursor-pointer items-center gap-1.5 px-4 py-2 font-medium"
              >
                <Receipt size={14} weight="bold" aria-hidden="true" />
                <span>Preview Receipt</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => window.print()}
              className="p-t12 p-ink inline-flex cursor-pointer items-center gap-1.5 border px-4 py-2 font-medium transition hover:opacity-85"
              style={{
                borderRadius: "9999px",
                borderColor: "var(--p-border)",
                backgroundColor: "var(--p-surface)",
              }}
            >
              <Printer size={14} weight="bold" aria-hidden="true" />
              <span>Print Invoice</span>
            </button>
          </div>
        </div>

        {/* Main 12-col Content Grid */}
        <div className="grid gap-5 lg:grid-cols-12">
          {/* LEFT 8 COLS */}
          <div className="space-y-5 lg:col-span-8">
            {/* Card 1: Clean Status + 4-Step Progress */}
            <div className="p-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className={statusMeta.badgeClass}>
                    {statusLabelEn}
                  </span>
                  <span className="p-t12 p-muted">
                    {paidPercent}% received of total receivable
                  </span>
                </div>
                <div className="p-t12 p-charcoal">
                  <span className="p-muted">Tax Invoice No.: </span>
                  <span className="p-mono font-medium">{noFakturPajak}</span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {steps.map(({ step, label, caption, Icon }) => {
                  const isActive = step === statusMeta.activeStep;
                  const isDone = step < statusMeta.activeStep;
                  return (
                    <div
                      key={step}
                      className="p-step-card"
                      data-active={isActive ? "true" : undefined}
                      data-done={isDone ? "true" : undefined}
                    >
                      <span className="p-step-icon">
                        <Icon
                          size={16}
                          weight={isActive || isDone ? "fill" : "regular"}
                          aria-hidden="true"
                        />
                      </span>
                      <div className="min-w-0">
                        <p className="p-t12 p-ink truncate font-semibold">
                          {label}
                        </p>
                        <p className="p-t11 p-muted truncate mt-0.5">
                          {caption}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Card 2: Seller & Buyer 2-Column Identity Card */}
            <div className="p-card p-5">
              <div className="grid gap-6 md:grid-cols-2">
                {/* Seller */}
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <Buildings
                      size={15}
                      className="p-muted shrink-0"
                      aria-hidden="true"
                    />
                    <h3 className="p-t13 p-ink font-semibold">
                      Issuer Details (Seller)
                    </h3>
                  </div>
                  <div className="space-y-1 pl-0.5">
                    <p className="p-t13 p-ink font-semibold">
                      {company.legalName}
                    </p>
                    <p className="p-t12 p-charcoal leading-relaxed">
                      {headOffice.address}
                    </p>
                    <p className="p-t12 p-muted">
                      Phone {headOffice.phone} · {company.contact.email}
                    </p>
                  </div>
                  <div
                    className="grid grid-cols-2 gap-2 border-t pt-2.5"
                    style={{ borderColor: "var(--p-border)" }}
                  >
                    <div>
                      <p className="p-t11 p-muted">Salesperson</p>
                      <p className="p-t12 p-ink font-medium">
                        {invoice.salesPerson || "—"}
                      </p>
                    </div>
                    <div>
                      <p className="p-t11 p-muted">Authorized Signatory</p>
                      <p className="p-t12 p-ink font-medium">{ttdName}</p>
                    </div>
                  </div>
                </div>

                {/* Buyer */}
                <div
                  className="space-y-2.5 border-t pt-5 md:border-t-0 md:border-l md:pt-0 md:pl-6"
                  style={{ borderColor: "var(--p-border)" }}
                >
                  <div className="flex items-center gap-2">
                    <User
                      size={15}
                      className="p-muted shrink-0"
                      aria-hidden="true"
                    />
                    <h3 className="p-t13 p-ink font-semibold">
                      Client &amp; Billing Details (Buyer)
                    </h3>
                  </div>
                  <div className="space-y-1 pl-0.5">
                    <p className="p-t13 p-ink font-semibold">
                      {invoice.clientName}
                    </p>
                    {resolvedAddress && (
                      <p className="p-t12 p-charcoal leading-relaxed">
                        {resolvedAddress}
                      </p>
                    )}
                    <p className="p-t12 p-charcoal">
                      Project: {invoice.projectName || "—"}
                    </p>
                    <p className="p-t12 p-muted">
                      Location / Site: {invoice.projectSite || "—"}
                    </p>
                  </div>
                  <div
                    className="grid grid-cols-2 gap-2 border-t pt-2.5"
                    style={{ borderColor: "var(--p-border)" }}
                  >
                    <div>
                      <p className="p-t11 p-muted">Payment Terms</p>
                      <p className="p-t12 p-ink font-medium">{paymentTerms}</p>
                    </div>
                    <div>
                      <p className="p-t11 p-muted">Due Date</p>
                      <p className="p-t12 p-ink font-medium">{dueDate}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Card 3: Item Breakdown & Financial Summary */}
            <div className="p-card overflow-hidden">
              <div className="flex items-center justify-between gap-2 p-5 pb-3">
                <h3 className="p-t15 p-ink font-semibold">
                  Invoice Line Items
                </h3>
                <span className="p-t12 p-muted">
                  {lineItems.length} items recorded
                </span>
              </div>

              <div className="max-h-[340px] overflow-auto">
                <table
                  className="w-full table-fixed border-collapse text-left"
                  style={{
                    width: itemTableWidth ? `${itemTableWidth}px` : "100%",
                    minWidth: `${itemTableWidth ?? itemDefaultMinWidth}px`,
                  }}
                >
                  <TableColGroup widths={itemCols} />
                  <thead>
                    <tr
                      className="p-table-head sticky top-0 z-10 border-y"
                      style={{ borderColor: "var(--p-border)" }}
                    >
                      <ResizableTh
                        index={0}
                        onStartResize={startItemResize}
                        onReset={resetItemCol}
                        className="px-3 py-2.5 text-left font-medium"
                      >
                        Product / Service
                      </ResizableTh>
                      <ResizableTh
                        index={1}
                        onStartResize={startItemResize}
                        onReset={resetItemCol}
                        className="px-3 py-2.5 text-right font-medium"
                      >
                        Qty
                      </ResizableTh>
                      <ResizableTh
                        index={2}
                        onStartResize={startItemResize}
                        onReset={resetItemCol}
                        className="px-3 py-2.5 text-right font-medium"
                      >
                        Unit Price
                      </ResizableTh>
                      <ResizableTh
                        index={3}
                        onStartResize={startItemResize}
                        onReset={resetItemCol}
                        className="px-3 py-2.5 text-right font-medium"
                      >
                        Discount
                      </ResizableTh>
                      <ResizableTh
                        index={4}
                        onStartResize={startItemResize}
                        onReset={resetItemCol}
                        className="px-3 py-2.5 text-left font-medium"
                      >
                        Tax
                      </ResizableTh>
                      <ResizableTh
                        index={5}
                        resizable={false}
                        onStartResize={startItemResize}
                        onReset={resetItemCol}
                        className="px-3 py-2.5 text-right font-medium"
                      >
                        Subtotal
                      </ResizableTh>
                    </tr>
                  </thead>
                  <tbody className="p-table-body">
                    {lineItems.map((item) => (
                      <tr key={item.id}>
                        <td className="px-3 py-3 align-top">
                          <p className="p-t13 p-ink truncate font-medium">
                            {item.title}
                          </p>
                          {item.description && (
                            <p className="p-t11 p-muted mt-0.5 truncate">
                              {item.description}
                            </p>
                          )}
                        </td>
                        <td className="p-t12 p-charcoal p-mono whitespace-nowrap px-3 py-3 text-right align-top">
                          {item.qty} {item.uom}
                        </td>
                        <td className="p-t12 p-charcoal p-mono whitespace-nowrap px-3 py-3 text-right align-top">
                          {formatIdr(item.unitPrice)}
                        </td>
                        <td className="p-t12 p-charcoal p-mono whitespace-nowrap px-3 py-3 text-right align-top">
                          {item.discountPercent > 0
                            ? `${item.discountPercent}%`
                            : "0%"}
                        </td>
                        <td className="px-3 py-3 align-top">
                          {item.taxLabels.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {item.taxLabels.map((lbl) => (
                                <span key={lbl} className="p-pill-tag">
                                  {lbl}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="p-t12 p-muted">—</span>
                          )}
                        </td>
                        <td className="p-t13 p-ink p-mono whitespace-nowrap px-3 py-3 text-right align-top font-semibold">
                          {formatIdr(item.subtotal)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Order Summary Section */}
              <div
                className="grid gap-4 border-t p-5 sm:grid-cols-2"
                style={{ borderColor: "var(--p-border)" }}
              >
                <div className="space-y-1.5">
                  <h4 className="p-t13 p-ink font-semibold">
                    Value Summary
                  </h4>
                  <p className="p-t12 p-muted">
                    {lineItems.length} item(s) ·{" "}
                    {draft?.journal || "Finance Portal Entry"}
                  </p>
                  <p className="p-t11 p-muted pt-1 leading-relaxed">
                    In words: {formatTerbilangIdr(invoice.totalPiutang)}
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-4">
                    <span className="p-t12 p-muted">Nett Sales / Tax Base</span>
                    <span className="p-t13 p-ink p-mono font-medium">
                      {formatIdr(dppValue)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="p-t12 p-muted">VAT (PPN)</span>
                    <span className="p-t13 p-charcoal p-mono">
                      {formatIdr(invoice.ppn)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="p-t12 p-muted">Withholding (PPh)</span>
                    <span className="p-t13 p-charcoal p-mono">
                      {formatIdr(invoice.pph)}
                    </span>
                  </div>
                  <div
                    className="flex items-center justify-between gap-4 border-t pt-2.5"
                    style={{ borderColor: "var(--p-border)" }}
                  >
                    <span className="p-t14 p-ink font-semibold">
                      Total Receivable
                    </span>
                    <span className="p-t16 p-ink p-mono font-semibold">
                      {formatIdr(invoice.totalPiutang)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT 4 COLS — Payment & Tax Summary + Simple Payment History */}
          <div className="space-y-5 lg:col-span-4">
            <div className="p-card p-5 space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="p-t15 p-ink font-semibold">
                    Payment &amp; Tax Summary
                  </h3>
                  <p className="p-t12 p-muted mt-0.5">
                    Settlement status and administrative details
                  </p>
                </div>
                {onRecordPayment && remainingDue > 0 && (
                  <button
                    type="button"
                    onClick={openPaymentModal}
                    className="p-btn-sm inline-flex shrink-0 cursor-pointer items-center gap-1 font-medium"
                  >
                    <Plus size={12} weight="bold" aria-hidden="true" />
                    <span>Payment</span>
                  </button>
                )}
              </div>

              {/* Settlement Progress Box */}
              <div
                className="rounded-2xl border p-4 space-y-3"
                style={{
                  borderColor: "var(--p-border)",
                  backgroundColor: "var(--p-surface-subtle)",
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="p-t12 p-charcoal font-medium">
                    Collection Progress
                  </span>
                  <span className="p-t13 p-ink p-mono font-semibold">
                    {paidPercent}%
                  </span>
                </div>
                <div
                  className="h-2 w-full overflow-hidden rounded-full"
                  style={{ backgroundColor: "var(--p-bg)" }}
                >
                  <div
                    className="h-full rounded-full transition-[width] duration-300"
                    style={{
                      width: `${paidPercent}%`,
                      backgroundColor:
                        statusMeta.activeStep === 4
                          ? "var(--p-status-ok-text)"
                          : "var(--p-accent)",
                    }}
                  />
                </div>
                <div className="space-y-1.5 pt-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="p-t12 p-muted">Total Received</span>
                    <span className="p-t12 p-ink p-mono font-semibold">
                      {formatIdr(invoice.totalDiterima)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="p-t12 p-muted">Remaining Due</span>
                    <span
                      className="p-t12 p-mono font-semibold"
                      style={{
                        color:
                          remainingDue > 0
                            ? "var(--p-accent)"
                            : "var(--p-status-ok-text)",
                      }}
                    >
                      {formatIdr(remainingDue)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Simple Payment History */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="p-t12 p-ink font-semibold">Payment History</h4>
                  <span className="p-t11 p-muted tabular-nums">
                    {paymentEntries.length + (priorImportedReceived > 0 ? 1 : 0)}{" "}
                    record(s)
                  </span>
                </div>

                {paymentEntries.length === 0 && priorImportedReceived === 0 ? (
                  <p
                    className="p-t11 p-muted rounded-xl border px-3.5 py-2.5"
                    style={{ borderColor: "var(--p-border)" }}
                  >
                    No payments recorded yet.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {paymentEntries.map((entry) => (
                      <li
                        key={entry.id}
                        className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2"
                        style={{ borderColor: "var(--p-border)" }}
                      >
                        <div className="min-w-0">
                          <p className="p-t12 p-ink p-mono font-medium">
                            {entry.date}
                          </p>
                          <p className="p-t11 p-muted truncate">
                            {entry.note || "Payment received"}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <span
                            className="p-t12 p-mono font-semibold"
                            style={{ color: "var(--p-status-ok-text)" }}
                          >
                            +{formatIdr(entry.amount)}
                          </span>
                          {onDeletePayment && (
                            <button
                              type="button"
                              onClick={() => onDeletePayment(entry.id)}
                              title="Remove payment entry"
                              aria-label={`Remove payment of ${formatIdr(entry.amount)}`}
                              className="p-muted inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-full transition hover:text-inherit"
                            >
                              <Trash size={13} aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </li>
                    ))}

                    {priorImportedReceived > 0 && (
                      <li
                        className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2"
                        style={{
                          borderColor: "var(--p-border)",
                          backgroundColor: "var(--p-surface-subtle)",
                        }}
                      >
                        <div className="min-w-0">
                          <p className="p-t11 p-ink font-medium">
                            Initial Recorded Balance
                          </p>
                          <p className="p-t10 p-muted">
                            Imported from sales recap
                          </p>
                        </div>
                        <span className="p-t12 p-ink p-mono font-semibold">
                          {formatIdr(priorImportedReceived)}
                        </span>
                      </li>
                    )}
                  </ul>
                )}
              </div>

              {/* Administrative & Tax Metadata */}
              <dl
                className="space-y-3 border-t pt-4"
                style={{ borderColor: "var(--p-border)" }}
              >
                <div className="flex items-start justify-between gap-3">
                  <dt className="p-t12 p-muted">Reference</dt>
                  <dd className="p-t12 p-ink p-mono text-right font-medium">
                    {referenceNo}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="p-t12 p-muted">Tax Invoice No.</dt>
                  <dd className="p-t12 p-ink p-mono text-right font-medium">
                    {noFakturPajak}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="p-t12 p-muted">Tax Invoice Date</dt>
                  <dd className="p-t12 p-ink p-mono text-right">
                    {tglFakturPajak}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="p-t12 p-muted">Category</dt>
                  <dd className="p-t12 p-ink text-right font-medium">
                    {invoice.product}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="p-t12 p-muted">Salesperson</dt>
                  <dd className="p-t12 p-ink text-right font-medium">
                    {invoice.salesPerson || "—"}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="p-t12 p-muted">Due Date</dt>
                  <dd className="p-t12 p-ink p-mono text-right">{dueDate}</dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="p-t12 p-muted">Signatory</dt>
                  <dd className="p-t12 p-ink text-right">{ttdName}</dd>
                </div>

                {draft?.paymentReference && (
                  <div
                    className="border-t pt-3"
                    style={{ borderColor: "var(--p-border)" }}
                  >
                    <dt className="p-t11 p-muted">Payment Reference</dt>
                    <dd className="p-t12 p-ink mt-0.5 break-words">
                      {draft.paymentReference}
                    </dd>
                  </div>
                )}

                {draft?.internalNote && (
                  <div
                    className="border-t pt-3"
                    style={{ borderColor: "var(--p-border)" }}
                  >
                    <dt className="p-t11 p-muted">Internal Note</dt>
                    <dd className="p-t12 p-charcoal mt-0.5 whitespace-pre-line break-words">
                      {draft.internalNote}
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          </div>
        </div>
      </div>

      {/* Record Payment Modal */}
      {showPaymentModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Record Invoice Payment"
          className="p-screen-only fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: "rgba(17, 24, 39, 0.45)" }}
          onClick={() => setShowPaymentModal(false)}
        >
          <form
            onSubmit={handleSavePayment}
            className="p-card w-full max-w-md space-y-4 p-5 sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="p-t15 p-ink font-semibold">Record Payment</h2>
                <p className="p-t11 p-muted">
                  {invoice.invNo} · Remaining {formatIdr(remainingDue)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPaymentModal(false)}
                aria-label="Close record payment modal"
                className="p-btn-circle inline-flex shrink-0 items-center justify-center p-0"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>

            {payError && (
              <div
                role="alert"
                className="p-t12 flex items-center gap-2 px-3.5 py-2.5"
                style={{
                  borderRadius: "10px",
                  backgroundColor: "var(--p-heat-1)",
                  border: "1px solid var(--p-bar-hover-stripe)",
                  color: "var(--p-accent-hover)",
                }}
              >
                <WarningCircle size={15} weight="fill" aria-hidden="true" />
                <span>{payError}</span>
              </div>
            )}

            <div className="space-y-3">
              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label
                    htmlFor="inv-pay-amount"
                    className="p-t12 p-ink font-semibold"
                  >
                    Amount Received (Rp){" "}
                    <span style={{ color: "var(--p-accent)" }}>*</span>
                  </label>
                  {remainingDue > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setPayAmount(remainingDue);
                        setPayError(null);
                      }}
                      className="p-t11 p-ink cursor-pointer font-medium underline hover:opacity-80"
                    >
                      Pay Full Remaining
                    </button>
                  )}
                </div>
                <CurrencyInput
                  id="inv-pay-amount"
                  showPrefix
                  value={payAmount}
                  onValueChange={(nextVal) => {
                    setPayAmount(
                      remainingDue > 0 ? Math.min(remainingDue, nextVal) : nextVal
                    );
                    setPayError(null);
                  }}
                  placeholder="0"
                  className="p-field-pill text-right tabular-nums"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="inv-pay-date"
                    className="p-t12 p-ink mb-1 block font-semibold"
                  >
                    Payment Date{" "}
                    <span style={{ color: "var(--p-accent)" }}>*</span>
                  </label>
                  <input
                    id="inv-pay-date"
                    type="date"
                    value={payDate}
                    onChange={(e) => setPayDate(e.target.value)}
                    className="p-field-pill tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor="inv-pay-note"
                    className="p-t12 p-ink mb-1 block font-semibold"
                  >
                    Note / Ref
                  </label>
                  <input
                    id="inv-pay-note"
                    type="text"
                    value={payNote}
                    onChange={(e) => setPayNote(e.target.value)}
                    placeholder="e.g. DP 50% / Transfer BCA"
                    className="p-field-pill"
                  />
                </div>
              </div>

              <div
                className="grid grid-cols-1 gap-3 border-t pt-3 sm:grid-cols-2"
                style={{ borderColor: "var(--p-border)" }}
              >
                <div>
                  <label
                    htmlFor="inv-pay-faktur"
                    className="p-t11 p-muted mb-1 block font-medium"
                  >
                    Tax Invoice No. (Optional)
                  </label>
                  <input
                    id="inv-pay-faktur"
                    type="text"
                    value={payFakturNo}
                    onChange={(e) => setPayFakturNo(e.target.value)}
                    placeholder="e.g. 010.004-26..."
                    className="p-field-pill tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor="inv-pay-faktur-date"
                    className="p-t11 p-muted mb-1 block font-medium"
                  >
                    Tax Invoice Date
                  </label>
                  <input
                    id="inv-pay-faktur-date"
                    type="date"
                    value={payFakturDate}
                    onChange={(e) => setPayFakturDate(e.target.value)}
                    className="p-field-pill tabular-nums"
                  />
                </div>
              </div>
            </div>

            <div
              className="flex items-center justify-end gap-2 border-t pt-4"
              style={{ borderColor: "var(--p-border)" }}
            >
              <button
                type="button"
                onClick={() => setShowPaymentModal(false)}
                className="p-btn-discard cursor-pointer"
              >
                Cancel
              </button>
              <button type="submit" className="p-btn-save cursor-pointer">
                <Check size={14} weight="bold" aria-hidden="true" />
                <span>Save Payment</span>
              </button>
            </div>
          </form>
        </div>
      )}

      <DocumentPreviewModal
        doc={receiptPreviewDoc}
        onClose={() => setReceiptPreviewDoc(null)}
      />

      {/* ═══════════════════════════════════════════════════════════
          PRINT A4 FAKTUR LAYOUT (Visible ONLY during window.print())
          ═══════════════════════════════════════════════════════════ */}
      <div className="p-print-only p-faktur-sheet">
        {/* Top Company Header */}
        <div className="flex items-center gap-3 pb-2">
          <Image
            src={BRAND_LOGO.src}
            width={BRAND_LOGO.width}
            height={BRAND_LOGO.height}
            alt={company.legalName}
            sizes="48px"
            className="h-12 w-auto shrink-0"
          />
          <div>
            <p className="text-[19px] font-bold leading-tight">
              {company.legalName}
            </p>
            <p className="p-faktur-tagline text-[10px] font-medium">
              {company.tagline}
            </p>
          </div>
        </div>

        {/* 3-Column Header Info Table */}
        <div className="p-faktur-info-bar">
          <div>Commercial Head Office</div>
          <div>Tax Register &amp; Bank Detail</div>
          <div>E-Address</div>
        </div>
        <div className="p-faktur-info-body">
          <div>
            <p>{headOffice.address}</p>
            <p>Indonesia</p>
            <p>Phone : {headOffice.phone}</p>
          </div>
          <div>
            <p>NPWP : —</p>
            <p>Bank Account : —</p>
          </div>
          <div>
            <p>E-mail : {company.contact.email}</p>
          </div>
        </div>

        {/* Document Title */}
        <h1 className="p-faktur-title my-2 text-center text-[18px] font-bold">
          INVOICE (FAKTUR)
        </h1>

        {/* Client & Invoice Metadata Grid */}
        <table className="p-faktur-table">
          <tbody>
            <tr>
              <td className="p-faktur-meta-label">Customer No.</td>
              <td className="p-faktur-meta-val">—</td>
              <td className="p-faktur-meta-label">Invoice No.</td>
              <td className="p-faktur-meta-val font-semibold">
                {invoice.invNo}
              </td>
            </tr>
            <tr>
              <td className="p-faktur-meta-label">Bill To</td>
              <td className="p-faktur-meta-val">{invoice.clientName}</td>
              <td className="p-faktur-meta-label">Reference</td>
              <td className="p-faktur-meta-val">{referenceNo}</td>
            </tr>
            <tr>
              <td className="p-faktur-meta-label">Company / Client</td>
              <td className="p-faktur-meta-val font-semibold">
                {invoice.clientName}
              </td>
              <td className="p-faktur-meta-label">Invoice Date</td>
              <td className="p-faktur-meta-val">{invoice.invDate || "—"}</td>
            </tr>
            <tr>
              <td className="p-faktur-meta-label">Client Address</td>
              <td className="p-faktur-meta-val">{resolvedAddress || "—"}</td>
              <td className="p-faktur-meta-label">Due Date</td>
              <td className="p-faktur-meta-val">{dueDate}</td>
            </tr>
            <tr>
              <td className="p-faktur-meta-label">Tax Invoice No.</td>
              <td className="p-faktur-meta-val">{noFakturPajak}</td>
              <td className="p-faktur-meta-label">Sales / Division</td>
              <td className="p-faktur-meta-val">
                {invoice.salesPerson || "—"} ({invoice.product})
              </td>
            </tr>
            <tr>
              <td className="p-faktur-meta-label">Project / Site</td>
              <td className="p-faktur-meta-val" colSpan={3}>
                {invoice.projectName || "—"}
                {invoice.projectSite && invoice.projectSite !== "—"
                  ? ` — ${invoice.projectSite}`
                  : ""}
              </td>
            </tr>
          </tbody>
        </table>

        {/* Item Table + Totals */}
        <table className="p-faktur-table mt-3">
          <thead>
            <tr>
              <th rowSpan={2} style={{ width: "4%" }}>
                NO
              </th>
              <th rowSpan={2} style={{ width: "41%" }}>
                ITEM / SERVICE DESCRIPTION
              </th>
              <th rowSpan={2} style={{ width: "11%" }}>
                QTY
              </th>
              <th rowSpan={2} style={{ width: "13%" }}>
                UNIT PRICE
              </th>
              <th colSpan={2} style={{ width: "14%" }}>
                DISCOUNT
              </th>
              <th rowSpan={2} style={{ width: "17%" }}>
                AMOUNT
              </th>
            </tr>
            <tr>
              <th style={{ width: "6%" }}>%</th>
              <th style={{ width: "8%" }}>Rp</th>
            </tr>
          </thead>
          <tbody>
            {lineItems.map((item, idx) => (
              <tr key={item.id}>
                <td className="text-center">{idx + 1}</td>
                <td>
                  <p className="font-semibold">{item.title}</p>
                  {item.description && (
                    <p className="text-[8.5px] opacity-80">
                      {item.description}
                    </p>
                  )}
                </td>
                <td className="text-center whitespace-nowrap">
                  {item.qty} {item.uom.toUpperCase()}
                </td>
                <td className="text-right whitespace-nowrap">
                  {formatPlainNumber(item.unitPrice)}
                </td>
                <td className="text-right whitespace-nowrap">
                  {item.discountPercent.toFixed(2)}
                </td>
                <td className="text-right whitespace-nowrap">
                  {formatPlainNumber(item.discountAmount)}
                </td>
                <td className="text-right whitespace-nowrap">
                  {formatIdr(item.subtotal)}
                </td>
              </tr>
            ))}

            {/* Totals Rows */}
            <tr>
              <td colSpan={6} className="text-right font-medium">
                Subtotal
              </td>
              <td className="text-right whitespace-nowrap">
                {formatIdr(grossBeforeDiscount)}
              </td>
            </tr>
            <tr>
              <td colSpan={6} className="text-right font-medium">
                Discount
              </td>
              <td className="text-right whitespace-nowrap">
                {formatIdr(totalDiscount)}
              </td>
            </tr>
            <tr>
              <td colSpan={6} className="text-right font-medium">
                Tax Base (DPP)
              </td>
              <td className="text-right whitespace-nowrap">
                {formatIdr(dppValue)}
              </td>
            </tr>
            <tr>
              <td colSpan={6} className="text-right font-medium">
                VAT (PPN)
              </td>
              <td className="text-right whitespace-nowrap">
                {formatIdr(invoice.ppn)}
              </td>
            </tr>
            {invoice.pph > 0 && (
              <tr>
                <td colSpan={6} className="text-right font-medium">
                  Withholding (PPh)
                </td>
                <td className="text-right whitespace-nowrap">
                  {formatIdr(invoice.pph)}
                </td>
              </tr>
            )}
            <tr>
              <td colSpan={6} className="text-right font-bold">
                TOTAL DUE (Rp)
              </td>
              <td className="text-right font-bold whitespace-nowrap">
                {formatIdr(invoice.totalPiutang)}
              </td>
            </tr>
          </tbody>
        </table>

        {/* In Words */}
        <p className="mt-2.5 text-[9.5px]">
          <span className="font-medium">In words:</span>{" "}
          <span className="font-bold">
            {formatTerbilangIdr(invoice.totalPiutang)}
          </span>
        </p>

        {/* Signatures & Footer */}
        <div className="mt-16 grid grid-cols-2 gap-16 text-[9.5px]">
          <div>
            <p className="p-faktur-sig-line font-medium">
              {ttdName !== "—"
                ? ttdName
                : invoice.salesPerson || company.legalName}
            </p>
          </div>
          <div>
            <p className="p-faktur-sig-line p-faktur-sig-sub font-medium">
              Received By
            </p>
            <p className="p-faktur-sig-sub pt-0.5 text-[8.5px]">
              (Signature, Stamp &amp; Name)
            </p>
          </div>
        </div>

        <div className="p-faktur-footer-note mt-4 flex items-center justify-between gap-4">
          <span>Thank you for your payment and trust</span>
          <span>Page 1 of 1</span>
          <span>{company.closing.headline}</span>
        </div>
      </div>
    </>
  );
}