"use client";

import Image from "next/image";
import { useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, Printer, X } from "@phosphor-icons/react";
import { BRAND_LOGO } from "@/components/layout/BrandLogo";
import { company, getHeadOffice } from "@/lib/content";
import { formatIdr, formatTerbilangIdr } from "@/lib/portal/data";
import {
  generateReceiptNo,
  type SimulationOrderMeta,
} from "@/lib/portal/b2b-simulation";
import type { MissionOrderLine, MissionOrderRecord } from "@/lib/portal/mission-orders";
import type { PurchaseOrderRecord } from "@/lib/portal/purchasing-inventory";

export type PreviewDocKind =
  | "sph"
  | "po-supplier"
  | "sj"
  | "bast"
  | "basp"
  | "receipt";

export interface PreviewDocLine {
  id: string;
  description: string;
  subText?: string;
  uom: string;
  qty: number;
  unitPrice?: number;
  amount?: number;
  note?: string;
}

export interface PreviewDocPayload {
  kind: PreviewDocKind;
  docNo: string;
  date: string;
  statusLabel?: string;
  statusTone?: "ok" | "warn" | "muted";
  metaRows: Array<{ label: string; value: string }>;
  recipientHeading: string;
  recipientLines: string[];
  introText?: string;
  projectTitle?: string;
  lines: PreviewDocLine[];
  subtotal?: number;
  taxRateLabel?: string;
  taxAmount?: number;
  otherAmount?: number;
  grandTotal?: number;
  termsHeading?: string;
  termsLines?: string[];
  contactLine?: string;
  closingText?: string;
  signatoryTitle?: string;
  signatoryName?: string;
  secondPartyName?: string;
  secondPartyTitle?: string;
  receiptDetails?: {
    receivedFrom: string;
    clientAddress: string;
    amountReceived: number;
    totalBilled: number;
    isPaidInFull: boolean;
    paymentFor: string;
    invoiceNo: string;
    clientPoNo?: string;
    paymentNote?: string;
  };
  primaryAction?: {
    label: string;
    onClick: () => void;
  };
}

interface DocumentPreviewModalProps {
  doc: PreviewDocPayload | null;
  onClose: () => void;
}

const DOC_TITLES: Record<PreviewDocKind, string> = {
  sph: "Quotation",
  "po-supplier": "Purchase Order (PO Supplier)",
  sj: "Delivery Order (SJ)",
  bast: "Goods Handover Certificate (BAST)",
  basp: "Work Completion Certificate (BASP)",
  receipt: "Payment Receipt (Kwitansi)",
};

export function DocumentPreviewModal({
  doc,
  onClose,
}: DocumentPreviewModalProps) {
  const headOffice = useMemo(() => getHeadOffice(), []);

  useEffect(() => {
    if (!doc) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [doc, onClose]);

  if (!doc || typeof document === "undefined") return null;

  const portalThemeClass =
    document.querySelector(".portal-theme")?.className || "portal-theme";

  const isNonPricedDoc =
    doc.kind === "sj" || doc.kind === "bast" || doc.kind === "basp";
  const isHandoverDoc = doc.kind === "bast" || doc.kind === "basp";
  const isDeliveryNote = doc.kind === "sj";
  const isReceiptDoc = doc.kind === "receipt" && Boolean(doc.receiptDetails);

  const subtotal =
    doc.subtotal ??
    doc.lines.reduce(
      (sum, l) =>
        sum + (l.amount ?? Math.max(0, l.qty) * Math.max(0, l.unitPrice ?? 0)),
      0
    );
  const taxAmount = doc.taxAmount ?? 0;
  const otherAmount = doc.otherAmount ?? 0;
  const grandTotal = doc.grandTotal ?? subtotal + taxAmount + otherAmount;

  const badgeClass =
    doc.statusTone === "ok"
      ? "p-badge-ok"
      : doc.statusTone === "warn"
        ? "p-badge-warn"
        : "p-badge-muted";

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Preview ${DOC_TITLES[doc.kind]}`}
      className={`${portalThemeClass} doc-print-portal fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-4 sm:p-6`}
      style={{
        backgroundColor: "var(--p-backdrop)",
        minHeight: "100dvh",
      }}
      onClick={onClose}
    >
      <style>{`
        @media print {
          html,
          body {
            height: auto !important;
            min-height: 0 !important;
            overflow: visible !important;
            margin: 0 !important;
            padding: 0 !important;
            background: transparent !important;
          }
          body > *:not(.doc-print-portal) {
            display: none !important;
          }
          .doc-print-portal {
            position: static !important;
            inset: auto !important;
            display: block !important;
            width: 100% !important;
            height: auto !important;
            min-height: 0 !important;
            margin: 0 !important;
            padding: 0 !important;
            overflow: visible !important;
            background: var(--p-surface) !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .doc-print-portal * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .doc-print-portal .doc-print-card {
            width: 100% !important;
            max-width: none !important;
            margin: 0 !important;
            padding: 0 !important;
            border: 0 !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            overflow: visible !important;
          }
          .doc-print-portal .doc-print-sheet {
            padding: 0 !important;
            background: var(--p-surface) !important;
          }
          .doc-print-portal .doc-print-avoid-break {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
          .doc-print-portal .doc-print-toolbar {
            display: none !important;
          }
        }
      `}</style>
      <div
        className="doc-print-card p-card my-auto w-full max-w-[820px] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Toolbar (hidden when printing) */}
        <div
          className="doc-print-toolbar flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3 print:hidden"
          style={{
            borderColor: "var(--p-border)",
            backgroundColor: "var(--p-accent-wash)",
          }}
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="p-t13 p-ink font-semibold">
              Preview — {DOC_TITLES[doc.kind]}
            </span>
            {doc.statusLabel && (
              <span className={badgeClass}>{doc.statusLabel}</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="p-btn-sm inline-flex cursor-pointer items-center gap-1.5"
            >
              <Printer size={13} aria-hidden="true" />
              <span>Print / PDF</span>
            </button>
            {doc.primaryAction && (
              <button
                type="button"
                onClick={doc.primaryAction.onClick}
                className="p-btn-save cursor-pointer"
              >
                <ArrowRight size={13} weight="bold" aria-hidden="true" />
                <span>{doc.primaryAction.label}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close document preview"
              className="p-btn-circle inline-flex shrink-0 cursor-pointer items-center justify-center p-0"
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Printable Document Sheet */}
        <div
          className="doc-print-sheet space-y-5 p-6 sm:p-9"
          style={{ backgroundColor: "var(--p-surface)" }}
        >
          {/* 1. Letterhead Row */}
          <div
            className="flex flex-col justify-between gap-5 border-b-2 pb-4 sm:flex-row sm:items-start"
            style={{ borderColor: "var(--p-accent)" }}
          >
            <div className="space-y-2">
              <div className="flex items-center gap-2.5">
                <Image
                  src={BRAND_LOGO.src}
                  alt={company.brand}
                  width={36}
                  height={36}
                  className="h-9 w-9 shrink-0 object-contain"
                />
                <h2 className="p-t18 p-ink font-bold tracking-tight uppercase">
                  {company.legalName}
                </h2>
              </div>
              <div className="p-t11 p-charcoal max-w-[300px] leading-relaxed">
                <p>{headOffice.address}</p>
                <p className="tabular-nums">Phone: {headOffice.phone}</p>
                <p>{company.contact.email}</p>
              </div>
            </div>

            <div className="w-full shrink-0 sm:w-[276px]">
              <div className="mb-1.5 text-left sm:text-right">
                <span
                  className="p-t10 font-bold uppercase tracking-widest"
                  style={{ color: "var(--p-accent-text)" }}
                >
                  {DOC_TITLES[doc.kind]}
                </span>
              </div>
              <table
                className="w-full border-collapse text-left"
                style={{ borderColor: "var(--p-border-strong)" }}
              >
                <tbody>
                  {doc.metaRows.map((row) => (
                    <tr key={row.label}>
                      <th
                        className="p-t10 p-charcoal w-[108px] border px-2.5 py-1 font-medium uppercase"
                        style={{
                          borderColor: "var(--p-border-strong)",
                          backgroundColor: "var(--p-accent-wash)",
                        }}
                      >
                        {row.label}
                      </th>
                      <td
                        className="p-t11 p-ink border px-2.5 py-1 text-center font-medium tabular-nums"
                        style={{ borderColor: "var(--p-border-strong)" }}
                      >
                        {row.value || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {isReceiptDoc && doc.receiptDetails ? (
            <div className="space-y-5">
              <div
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3"
                style={{
                  borderColor: "var(--p-accent-border)",
                  backgroundColor: "var(--p-accent-soft)",
                }}
              >
                <div>
                  <p
                    className="p-t10 font-bold uppercase tracking-widest"
                    style={{ color: "var(--p-accent-text)" }}
                  >
                    Official Payment Receipt
                  </p>
                  <p className="p-t18 p-ink font-bold tabular-nums">
                    {doc.docNo}
                  </p>
                </div>
                <span
                  className={
                    doc.receiptDetails.isPaidInFull
                      ? "p-badge-ok font-bold uppercase tracking-wider"
                      : "p-badge-warn font-bold uppercase tracking-wider"
                  }
                >
                  <span className="p-status-dot" aria-hidden="true" />
                  <span>
                    {doc.receiptDetails.isPaidInFull
                      ? "Paid in Full"
                      : "Partial Payment"}
                  </span>
                </span>
              </div>

              <table className="w-full border-collapse text-left">
                <tbody className="p-t12">
                  <tr>
                    <th
                      className="p-charcoal w-[180px] border px-3.5 py-2.5 font-semibold"
                      style={{
                        borderColor: "var(--p-border-strong)",
                        backgroundColor: "var(--p-surface-subtle)",
                      }}
                    >
                      Received From
                    </th>
                    <td
                      className="p-ink border px-3.5 py-2.5"
                      style={{ borderColor: "var(--p-border-strong)" }}
                    >
                      <p className="font-semibold">
                        {doc.receiptDetails.receivedFrom}
                      </p>
                      {doc.receiptDetails.clientAddress && (
                        <p className="p-t11 p-muted mt-0.5">
                          {doc.receiptDetails.clientAddress}
                        </p>
                      )}
                    </td>
                  </tr>
                  <tr>
                    <th
                      className="p-charcoal border px-3.5 py-2.5 font-semibold"
                      style={{
                        borderColor: "var(--p-border-strong)",
                        backgroundColor: "var(--p-surface-subtle)",
                      }}
                    >
                      Amount Received
                    </th>
                    <td
                      className="border px-3.5 py-3"
                      style={{
                        borderColor: "var(--p-accent-border)",
                        backgroundColor: "var(--p-accent-soft)",
                      }}
                    >
                      <p
                        className="p-t22 font-bold tabular-nums"
                        style={{ color: "var(--p-hero-bg)" }}
                      >
                        {formatIdr(doc.receiptDetails.amountReceived)}
                      </p>
                      <p className="p-t11 p-charcoal mt-1 italic">
                        {formatTerbilangIdr(doc.receiptDetails.amountReceived)}
                      </p>
                    </td>
                  </tr>
                  <tr>
                    <th
                      className="p-charcoal border px-3.5 py-2.5 font-semibold"
                      style={{
                        borderColor: "var(--p-border-strong)",
                        backgroundColor: "var(--p-surface-subtle)",
                      }}
                    >
                      Payment For
                    </th>
                    <td
                      className="p-ink border px-3.5 py-2.5"
                      style={{ borderColor: "var(--p-border-strong)" }}
                    >
                      {doc.receiptDetails.paymentFor}
                    </td>
                  </tr>
                  <tr>
                    <th
                      className="p-charcoal border px-3.5 py-2.5 font-semibold"
                      style={{
                        borderColor: "var(--p-border-strong)",
                        backgroundColor: "var(--p-surface-subtle)",
                      }}
                    >
                      Reference Documents
                    </th>
                    <td
                      className="p-ink border px-3.5 py-2.5 tabular-nums"
                      style={{ borderColor: "var(--p-border-strong)" }}
                    >
                      Invoice: <strong>{doc.receiptDetails.invoiceNo}</strong>
                      {doc.receiptDetails.clientPoNo
                        ? ` · Client PO: ${doc.receiptDetails.clientPoNo}`
                        : ""}
                      <span className="p-muted block pt-0.5 text-[11px]">
                        Total Billed: {formatIdr(doc.receiptDetails.totalBilled)}
                        {!doc.receiptDetails.isPaidInFull &&
                          ` · Remaining Balance: ${formatIdr(Math.max(0, doc.receiptDetails.totalBilled - doc.receiptDetails.amountReceived))}`}
                      </span>
                    </td>
                  </tr>
                  <tr>
                    <th
                      className="p-charcoal border px-3.5 py-2.5 font-semibold"
                      style={{
                        borderColor: "var(--p-border-strong)",
                        backgroundColor: "var(--p-surface-subtle)",
                      }}
                    >
                      Payment Method / Notes
                    </th>
                    <td
                      className="p-charcoal border px-3.5 py-2.5"
                      style={{ borderColor: "var(--p-border-strong)" }}
                    >
                      {doc.receiptDetails.paymentNote || "Bank Transfer / Verified by Finance"}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="doc-print-avoid-break flex items-end justify-between gap-6 pt-6">
                <div
                  className="rounded-xl border-2 px-5 py-2.5 text-center"
                  style={{
                    borderColor: doc.receiptDetails.isPaidInFull
                      ? "var(--p-success-border)"
                      : "var(--p-warning-border)",
                    backgroundColor: doc.receiptDetails.isPaidInFull
                      ? "var(--p-success-soft)"
                      : "var(--p-warning-soft)",
                    color: doc.receiptDetails.isPaidInFull
                      ? "var(--p-success-text)"
                      : "var(--p-warning-text)",
                  }}
                >
                  <p className="p-t14 font-bold tracking-widest uppercase">
                    {doc.receiptDetails.isPaidInFull ? "PAID" : "PARTIAL"}
                  </p>
                  <p className="p-t10 tabular-nums">{doc.date}</p>
                </div>

                <div className="w-52 text-center">
                  <p className="p-t11 p-muted">{headOffice.city}, {doc.date}</p>
                  <p className="p-t11 p-ink mt-0.5 font-medium">
                    Authorized Signatory,
                  </p>
                  <div className="my-5 flex justify-center">
                    <Image
                      src={BRAND_LOGO.src}
                      alt=""
                      width={34}
                      height={34}
                      aria-hidden="true"
                      className="h-8 w-8 object-contain opacity-25"
                    />
                  </div>
                  <div
                    className="mx-auto w-44 border-b"
                    style={{ borderColor: "var(--p-border-strong)" }}
                  />
                  <p className="p-t11 p-ink mt-1 font-semibold">
                    {doc.signatoryName || `${company.brand} Finance`}
                  </p>
                  <p className="p-t10 p-muted">
                    {doc.signatoryTitle || "Finance & Accounting"}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <>
          {/* 2. Recipient Block */}
          <div className="space-y-1.5">
            <div className="w-full sm:max-w-[66%]">
              <div
                className="p-t11 px-3 py-1 font-semibold"
                style={{
                  backgroundColor: "var(--p-hero-bg)",
                  color: "var(--p-hero-text)",
                }}
              >
                {doc.recipientHeading}
              </div>
              <div className="p-t12 p-ink space-y-0.5 pt-2">
                {doc.recipientLines.filter(Boolean).map((line, i) => (
                  <p
                    key={`${line}-${i}`}
                    className={i === 0 ? "font-semibold" : "p-charcoal"}
                  >
                    {line}
                  </p>
                ))}
              </div>
            </div>

            {doc.introText && (
              <p className="p-t11 p-charcoal pt-2 leading-relaxed">
                {doc.introText}
              </p>
            )}
          </div>

          {/* 3. Line Items Table */}
          <div className="overflow-x-auto print:overflow-visible">
            <table className="w-full min-w-[520px] border-collapse text-left print:min-w-0">
              <thead>
                <tr
                  style={{
                    backgroundColor: "var(--p-hero-bg)",
                    color: "var(--p-hero-text)",
                  }}
                >
                  <th
                    className="p-t11 w-11 border px-2.5 py-1.5 text-center font-semibold"
                    style={{ borderColor: "var(--p-hero-bg)" }}
                  >
                    No
                  </th>
                  <th
                    className="p-t11 border px-2.5 py-1.5 font-semibold"
                    style={{ borderColor: "var(--p-hero-bg)" }}
                  >
                    Description
                  </th>
                  <th
                    className="p-t11 w-20 border px-2.5 py-1.5 text-center font-semibold"
                    style={{ borderColor: "var(--p-hero-bg)" }}
                  >
                    UoM
                  </th>
                  <th
                    className="p-t11 w-16 border px-2.5 py-1.5 text-center font-semibold"
                    style={{ borderColor: "var(--p-hero-bg)" }}
                  >
                    Qty
                  </th>
                  {isNonPricedDoc ? (
                    <th
                      className="p-t11 w-40 border px-2.5 py-1.5 text-center font-semibold"
                      style={{ borderColor: "var(--p-hero-bg)" }}
                    >
                      Condition / Notes
                    </th>
                  ) : (
                    <>
                      <th
                        className="p-t11 w-32 border px-2.5 py-1.5 text-right font-semibold"
                        style={{ borderColor: "var(--p-hero-bg)" }}
                      >
                        Price
                      </th>
                      <th
                        className="p-t11 w-32 border px-2.5 py-1.5 text-right font-semibold"
                        style={{ borderColor: "var(--p-hero-bg)" }}
                      >
                        Amount
                      </th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody>
                {doc.projectTitle && (
                  <tr>
                    <td
                      className="p-t11 border px-2.5 py-1.5"
                      style={{ borderColor: "var(--p-border-strong)" }}
                    />
                    <td
                      colSpan={isNonPricedDoc ? 4 : 5}
                      className="p-t11 p-ink border px-2.5 py-1.5 font-semibold"
                      style={{
                        borderColor: "var(--p-border-strong)",
                        backgroundColor: "var(--p-accent-wash)",
                      }}
                    >
                      {doc.projectTitle}
                    </td>
                  </tr>
                )}

                {doc.lines.length === 0 ? (
                  <tr>
                    <td
                      colSpan={isNonPricedDoc ? 5 : 6}
                      className="p-t11 p-muted border px-3 py-4 text-center"
                      style={{ borderColor: "var(--p-border-strong)" }}
                    >
                      No line items recorded for this document type.
                    </td>
                  </tr>
                ) : (
                  doc.lines.map((line, idx) => {
                    const rowAmount =
                      line.amount ??
                      Math.max(0, line.qty) * Math.max(0, line.unitPrice ?? 0);
                    return (
                      <tr key={line.id}>
                        <td
                          className="p-t11 p-charcoal border px-2.5 py-2 text-center tabular-nums"
                          style={{ borderColor: "var(--p-border-strong)" }}
                        >
                          {idx + 1}
                        </td>
                        <td
                          className="p-t11 p-ink border px-2.5 py-2"
                          style={{ borderColor: "var(--p-border-strong)" }}
                        >
                          <p className="font-medium">
                            {line.description || "(Untitled item)"}
                          </p>
                          {line.subText && (
                            <p className="p-t10 p-muted mt-0.5 tabular-nums">
                              {line.subText}
                            </p>
                          )}
                        </td>
                        <td
                          className="p-t11 p-charcoal border px-2.5 py-2 text-center"
                          style={{ borderColor: "var(--p-border-strong)" }}
                        >
                          {line.uom}
                        </td>
                        <td
                          className="p-t11 p-ink border px-2.5 py-2 text-center font-medium tabular-nums"
                          style={{ borderColor: "var(--p-border-strong)" }}
                        >
                          {line.qty}
                        </td>
                        {isNonPricedDoc ? (
                          <td
                            className="p-t11 p-charcoal border px-2.5 py-2 text-center"
                            style={{ borderColor: "var(--p-border-strong)" }}
                          >
                            {line.note || "Good / Complete"}
                          </td>
                        ) : (
                          <>
                            <td
                              className="p-t11 p-ink border px-2.5 py-2 text-right tabular-nums"
                              style={{ borderColor: "var(--p-border-strong)" }}
                            >
                              {formatIdr(line.unitPrice ?? 0)}
                            </td>
                            <td
                              className="p-t11 p-ink border px-2.5 py-2 text-right font-medium tabular-nums"
                              style={{ borderColor: "var(--p-border-strong)" }}
                            >
                              {formatIdr(rowAmount)}
                            </td>
                          </>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* 4. Bottom Section: Terms (Left) + Totals Summary (Right, priced docs only) */}
          <div className="doc-print-avoid-break grid grid-cols-1 gap-6 pt-1 sm:grid-cols-12">
            <div className={isNonPricedDoc ? "sm:col-span-12" : "sm:col-span-7"}>
              <div
                className="p-t10 px-3 py-1 font-semibold uppercase tracking-wide"
                style={{
                  backgroundColor: "var(--p-hero-bg)",
                  color: "var(--p-hero-text)",
                }}
              >
                {doc.termsHeading ||
                  (isHandoverDoc
                    ? "Handover Statement"
                    : isDeliveryNote
                      ? "Delivery Notes"
                      : "Terms and Conditions")}
              </div>
              <div
                className="p-t11 p-charcoal space-y-1 border border-t-0 px-3 py-2.5"
                style={{ borderColor: "var(--p-border-strong)" }}
              >
                {doc.termsLines && doc.termsLines.length > 0 ? (
                  doc.termsLines.map((t, i) => <p key={`${t}-${i}`}>{t}</p>)
                ) : (
                  <p>
                    {isDeliveryNote
                      ? "Please inspect quantities and physical condition upon delivery. Report discrepancies within 2×24 hours."
                      : isHandoverDoc
                        ? "Both parties hereby confirm that the items/services listed above have been received and inspected in accordance with the agreed Purchase Order specifications."
                        : "Pricing and stock availability remain valid according to the terms confirmed on the official Purchase Order."}
                  </p>
                )}
              </div>

              {!isNonPricedDoc && (
                <p className="p-t10 p-muted mt-2.5 leading-relaxed">
                  <span className="p-ink font-medium">In words: </span>
                  {formatTerbilangIdr(grandTotal)}
                </p>
              )}

              {doc.contactLine && (
                <p className="p-t10 p-charcoal mt-2.5 leading-relaxed">
                  {doc.contactLine}
                </p>
              )}
            </div>

            {!isNonPricedDoc && (
              <div className="sm:col-span-5">
                <table className="w-full border-collapse">
                  <tbody className="p-t11">
                    <tr>
                      <td className="p-charcoal py-1 pr-3 font-medium">
                        Subtotal
                      </td>
                      <td className="p-ink py-1 text-right font-medium tabular-nums">
                        {formatIdr(subtotal)}
                      </td>
                    </tr>
                    <tr>
                      <td className="p-charcoal py-1 pr-3">Taxable Amount</td>
                      <td className="p-charcoal py-1 text-right tabular-nums">
                        {taxAmount > 0 ? formatIdr(subtotal) : "—"}
                      </td>
                    </tr>
                    <tr>
                      <td className="p-charcoal py-1 pr-3">Tax Rate</td>
                      <td className="p-charcoal py-1 text-right tabular-nums">
                        {doc.taxRateLabel ?? (taxAmount > 0 ? "11%" : "0%")}
                      </td>
                    </tr>
                    <tr>
                      <td className="p-charcoal py-1 pr-3">Tax Due</td>
                      <td className="p-ink py-1 text-right tabular-nums">
                        {formatIdr(taxAmount)}
                      </td>
                    </tr>
                    <tr>
                      <td className="p-charcoal py-1 pr-3">Other</td>
                      <td className="p-charcoal py-1 text-right tabular-nums">
                        {formatIdr(otherAmount)}
                      </td>
                    </tr>
                    <tr
                      style={{
                        borderTop: "1px solid var(--p-accent-border)",
                        backgroundColor: "var(--p-accent-soft)",
                      }}
                    >
                      <td
                        className="p-t12 px-2 py-2 font-bold uppercase"
                        style={{ color: "var(--p-accent-text)" }}
                      >
                        TOTAL DUE
                      </td>
                      <td
                        className="p-t12 px-2 py-2 text-right font-bold tabular-nums"
                        style={{ color: "var(--p-hero-bg)" }}
                      >
                        {formatIdr(grandTotal)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* 5. Footer Signature Block */}
          {isHandoverDoc ? (
            <div className="doc-print-avoid-break grid grid-cols-1 gap-8 pt-8 text-center sm:grid-cols-2">
              <div className="space-y-12">
                <div>
                  <p className="p-t10 p-muted uppercase tracking-wider">
                    First Party
                  </p>
                  <p className="p-t11 p-ink mt-0.5 font-semibold">
                    {company.legalName}
                  </p>
                </div>
                <div>
                  <div
                    className="mx-auto w-44 border-b"
                    style={{ borderColor: "var(--p-border-strong)" }}
                  />
                  <p className="p-t11 p-ink mt-1 font-medium">
                    {doc.signatoryName || company.brand}
                  </p>
                  <p className="p-t10 p-muted">
                    {doc.signatoryTitle || "Authorized Representative"}
                  </p>
                </div>
              </div>

              <div className="space-y-12">
                <div>
                  <p className="p-t10 p-muted uppercase tracking-wider">
                    Second Party
                  </p>
                  <p className="p-t11 p-ink mt-0.5 font-semibold">
                    {doc.secondPartyName || "Client Representative"}
                  </p>
                </div>
                <div>
                  <div
                    className="mx-auto w-44 border-b"
                    style={{ borderColor: "var(--p-border-strong)" }}
                  />
                  <p className="p-t11 p-ink mt-1 font-medium">
                    ( ........................................ )
                  </p>
                  <p className="p-t10 p-muted">
                    {doc.secondPartyTitle || "Name, Position & Stamp"}
                  </p>
                </div>
              </div>
            </div>
          ) : isDeliveryNote ? (
            <div className="doc-print-avoid-break grid grid-cols-1 gap-6 pt-8 text-center sm:grid-cols-3">
              {[
                { label: "Sender / Warehouse", name: company.brand },
                {
                  label: "Driver / Courier",
                  name: doc.signatoryName || "........................",
                },
                { label: "Receiver / Client", name: "........................" },
              ].map((sig) => (
                <div key={sig.label} className="space-y-12">
                  <p className="p-t11 p-ink font-medium">{sig.label}</p>
                  <div>
                    <div
                      className="mx-auto w-36 border-b"
                      style={{ borderColor: "var(--p-border-strong)" }}
                    />
                    <p className="p-t11 p-charcoal mt-1">{sig.name}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="doc-print-avoid-break flex flex-col items-center justify-between gap-6 pt-8 sm:flex-row sm:items-end">
              <div className="flex-1 text-center">
                <p className="p-t14 p-ink font-semibold italic">
                  {doc.closingText || "Thank You For Your Business!"}
                </p>
              </div>
              <div className="w-48 text-center">
                <p className="p-t11 p-ink font-medium">Best Regards,</p>
                <div className="my-4 flex justify-center">
                  <Image
                    src={BRAND_LOGO.src}
                    alt=""
                    width={36}
                    height={36}
                    aria-hidden="true"
                    className="h-9 w-9 object-contain opacity-25"
                  />
                </div>
                <div
                  className="mx-auto w-40 border-b"
                  style={{ borderColor: "var(--p-border-strong)" }}
                />
                <p className="p-t11 p-ink mt-1 font-semibold">
                  {doc.signatoryName || company.brand}
                </p>
                <p className="p-t10 p-muted">
                  {doc.signatoryTitle || "Authorized Signature"}
                </p>
              </div>
            </div>
          )}
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}

/* ── Typed Document Payload Builders ─────────────────────────────────── */

export function buildSphPreviewDoc(params: {
  sphNo: string;
  sphStatus: "draft" | "sent" | "po_received";
  revisedCount?: number;
  requestDate: string;
  clientName: string;
  clientAddress?: string;
  clientPoNo?: string;
  projectName?: string;
  projectSite?: string;
  division: string;
  salesPerson: string;
  notes?: string;
  lines: readonly MissionOrderLine[];
  primaryAction?: { label: string; onClick: () => void };
}): PreviewDocPayload {
  const dpp = params.lines.reduce(
    (sum, l) => sum + Math.max(0, l.qtyRequested) * Math.max(0, l.unitSellPrice),
    0
  );
  const ppn = Math.round(dpp * 0.11);
  const statusLabel =
    params.sphStatus === "draft"
      ? "Draft"
      : params.sphStatus === "sent"
        ? params.revisedCount && params.revisedCount > 0
          ? "Sent · Revised"
          : "Sent"
        : "PO Received";

  const addressLine = (params.clientAddress || params.projectSite || "").trim();

  return {
    kind: "sph",
    docNo: params.sphNo,
    date: params.requestDate || "—",
    statusLabel,
    statusTone: params.sphStatus === "draft" ? "muted" : "ok",
    metaRows: [
      { label: "DATE", value: params.requestDate || "—" },
      { label: "QUOTE NO.", value: params.sphNo },
      { label: "DIVISION", value: params.division },
      { label: "CLIENT PO", value: params.clientPoNo || "—" },
    ],
    recipientHeading: "To / Client",
    recipientLines: [
      params.clientName || "(Not specified)",
      addressLine,
    ],
    introText: `Thank you for the opportunity. Please find attached our Quotation${params.projectName ? ` for ${params.projectName}` : ""}.`,
    projectTitle: params.projectName || undefined,
    lines: params.lines.map((l) => ({
      id: l.id,
      description: l.itemName,
      subText: l.sku ? `SKU: ${l.sku}` : undefined,
      uom: l.uom,
      qty: l.qtyRequested,
      unitPrice: l.unitSellPrice,
      amount: Math.max(0, l.qtyRequested) * Math.max(0, l.unitSellPrice),
    })),
    subtotal: dpp,
    taxRateLabel: "11%",
    taxAmount: ppn,
    otherAmount: 0,
    grandTotal: dpp + ppn,
    termsHeading: "Terms and Conditions",
    termsLines: [
      params.notes?.trim() ||
        "Payment terms follow the agreement stated on the official Purchase Order (PO).",
      "Prices above exclude any work or items outside the listed scope.",
    ],
    contactLine: `If you have any questions about this quotation, please contact ${params.salesPerson} · ${company.contact.email}`,
    closingText: "Thank You For Your Business!",
    signatoryName: params.salesPerson,
    signatoryTitle: `Sales — ${params.division} Division`,
    primaryAction: params.primaryAction,
  };
}

export function buildPoSupplierPreviewDoc(
  order: PurchaseOrderRecord
): PreviewDocPayload {
  const isDraft = order.isDraftRequest;
  const statusLabel = isDraft
    ? "Draft Request (Shortage)"
    : order.deliveryStatus === "received"
      ? "Received"
      : order.deliveryStatus === "partial"
        ? "Partial"
        : "Pending";

  return {
    kind: "po-supplier",
    docNo: order.poNo,
    date: order.purchaseDate,
    statusLabel,
    statusTone: isDraft
      ? "warn"
      : order.deliveryStatus === "received"
        ? "ok"
        : "muted",
    metaRows: [
      { label: "DATE", value: order.purchaseDate || "—" },
      { label: "PO NO.", value: order.poNo },
      { label: "CLIENT PO", value: order.clientPoNo || "General Stock" },
      { label: "DUE DATE", value: order.dueDate || "—" },
    ],
    recipientHeading: "To / Supplier",
    recipientLines: [
      order.supplier || "Pending Supplier Selection",
      order.reference ? `Ref: ${order.reference}` : "",
    ],
    introText:
      "Please find below our official Purchase Order (PO) for the goods/services listed:",
    projectTitle: order.clientPoNo
      ? `Fulfillment for Client PO: ${order.clientPoNo} (${order.category})`
      : `Procurement — ${order.category}`,
    lines: order.lines.map((l) => ({
      id: l.id,
      description: l.itemName,
      subText: l.sku ? `SKU: ${l.sku}` : undefined,
      uom: l.uom,
      qty: l.quantity,
      unitPrice: l.buyUnitPrice,
      amount: Math.max(0, l.quantity) * Math.max(0, l.buyUnitPrice),
    })),
    subtotal: order.untaxedTotal,
    taxRateLabel: order.taxTotal > 0 ? "VAT" : "0%",
    taxAmount: order.taxTotal,
    otherAmount: 0,
    grandTotal: order.grandTotal,
    termsHeading: "Terms and Conditions",
    termsLines: [
      order.notes?.trim() ||
        "Please confirm stock availability and estimated delivery schedule.",
      `Payment Status: ${order.paymentStatus === "paid" ? "Paid" : "Unpaid"}`,
    ],
    contactLine: `If you have any questions about this purchase order, please contact Procurement · ${company.contact.email}`,
    closingText: "Thank You For Your Cooperation!",
    signatoryName: company.brand,
    signatoryTitle: "Procurement & Warehouse",
  };
}

export function buildSjPreviewDoc(
  mission: MissionOrderRecord,
  meta?: SimulationOrderMeta,
  clientAddress?: string
): PreviewDocPayload {
  const sjNo = meta?.sjNo || `SJ/DRAFT/${mission.missionNo.split("/").pop() ?? "001"}`;
  const isCompleted =
    mission.status === "completed" || mission.status === "invoiced";
  const resolvedAddress = (clientAddress || mission.projectSite || "").trim();

  return {
    kind: "sj",
    docNo: sjNo,
    date: (meta?.sjIssuedAt || mission.requestDate || "").slice(0, 10) || "—",
    statusLabel: isCompleted ? "Delivered" : meta?.sjNo ? "Issued" : "Draft",
    statusTone: isCompleted ? "ok" : "muted",
    metaRows: [
      {
        label: "DATE",
        value: (meta?.sjIssuedAt || mission.requestDate || "").slice(0, 10) || "—",
      },
      { label: "DO NO. (SJ)", value: sjNo },
      { label: "CLIENT PO", value: mission.clientPoNo || "—" },
      { label: "COURIER / PIC", value: meta?.deliveryPic || "—" },
    ],
    recipientHeading: "Deliver To / Client",
    recipientLines: [
      mission.clientName,
      resolvedAddress,
    ],
    introText:
      "We hereby deliver the items/equipment listed below in good and complete condition:",
    projectTitle: mission.projectName || `Delivery — ${mission.division} Division`,
    lines: mission.lines.map((l) => {
      const assigned =
        meta?.assignedSerialNumbers?.[l.id] ??
        meta?.assignedSerialNumbers?.[l.itemName] ??
        [];
      const parts = [
        l.sku ? `SKU: ${l.sku}` : "",
        assigned.length > 0 ? `SN/MAC: ${assigned.join(", ")}` : "",
      ].filter(Boolean);
      return {
        id: l.id,
        description: l.itemName,
        subText: parts.length > 0 ? parts.join(" · ") : undefined,
        uom: l.uom,
        qty: l.qtyRequested,
        note: meta?.qcPassed ? "QC OK / Complete" : "Good / Complete",
      };
    }),
    termsHeading: "Delivery Notes",
    termsLines: [
      mission.notes?.trim() ||
        "Please verify item quantities and physical condition upon handover.",
      meta?.deliveredAt
        ? `Delivery status: Completed (${meta.deliveredAt.slice(0, 10)})`
        : "Items have been inspected prior to dispatch from warehouse.",
    ],
    contactLine: `For delivery inquiries, contact ${company.contact.phone} · ${company.contact.email}`,
    signatoryName: meta?.deliveryPic || "",
  };
}

export function buildBastPreviewDoc(
  mission: MissionOrderRecord,
  meta?: SimulationOrderMeta,
  clientAddress?: string
): PreviewDocPayload {
  const bastNo =
    meta?.bastNo || `BAST/DRAFT/${mission.missionNo.split("/").pop() ?? "001"}`;
  const goodsLines = mission.lines.filter((l) => l.kind === "goods");
  const displayLines = goodsLines.length > 0 ? goodsLines : mission.lines;
  const issueDate =
    (meta?.handoverIssuedAt || meta?.deliveredAt || mission.requestDate || "").slice(
      0,
      10
    ) || "—";
  const resolvedAddress = (clientAddress || mission.projectSite || "").trim();

  return {
    kind: "bast",
    docNo: bastNo,
    date: issueDate,
    statusLabel: "Completed",
    statusTone: "ok",
    metaRows: [
      { label: "DATE", value: issueDate },
      { label: "BAST NO.", value: bastNo },
      { label: "CLIENT PO", value: mission.clientPoNo || "—" },
      { label: "DO NO. (SJ)", value: meta?.sjNo || "—" },
    ],
    recipientHeading: "Client / Second Party",
    recipientLines: [
      mission.clientName,
      resolvedAddress,
    ],
    introText: `On ${issueDate}, ${company.legalName} (First Party) has handed over the goods listed below to ${mission.clientName} (Second Party) in complete and satisfactory condition:`,
    projectTitle: mission.projectName || `Goods Handover — ${mission.division} Division`,
    lines: displayLines.map((l) => {
      const assigned =
        meta?.assignedSerialNumbers?.[l.id] ??
        meta?.assignedSerialNumbers?.[l.itemName] ??
        [];
      const parts = [
        l.sku ? `SKU: ${l.sku}` : "",
        assigned.length > 0 ? `SN/MAC: ${assigned.join(", ")}` : "",
      ].filter(Boolean);
      return {
        id: l.id,
        description: l.itemName,
        subText: parts.length > 0 ? parts.join(" · ") : undefined,
        uom: l.uom,
        qty: l.qtyRequested,
        note: meta?.qcPassed ? "QC OK / Accepted" : "Complete / Accepted",
      };
    }),
    termsHeading: "Handover Statement",
    termsLines: [
      meta?.handoverNotes?.trim() ||
        "Both parties confirm that all goods delivered match the specifications and quantities stated in the Client Purchase Order.",
      "This Goods Handover Certificate (BAST) is issued as formal proof of project delivery completion.",
    ],
    contactLine: `For document inquiries, contact ${company.contact.phone} · ${company.contact.email}`,
    signatoryName: company.brand,
    signatoryTitle: "First Party Representative",
    secondPartyName: mission.clientName,
    secondPartyTitle: "Name, Position & Stamp",
  };
}

export function buildBaspPreviewDoc(
  mission: MissionOrderRecord,
  meta?: SimulationOrderMeta,
  clientAddress?: string
): PreviewDocPayload {
  const baspNo =
    meta?.baspNo || `BASP/DRAFT/${mission.missionNo.split("/").pop() ?? "001"}`;
  const serviceLines = mission.lines.filter((l) => l.kind === "service");
  const displayLines = serviceLines.length > 0 ? serviceLines : mission.lines;
  const issueDate =
    (meta?.handoverIssuedAt || meta?.deliveredAt || mission.requestDate || "").slice(
      0,
      10
    ) || "—";
  const resolvedAddress = (clientAddress || mission.projectSite || "").trim();

  return {
    kind: "basp",
    docNo: baspNo,
    date: issueDate,
    statusLabel: "Completed",
    statusTone: "ok",
    metaRows: [
      { label: "DATE", value: issueDate },
      { label: "BASP NO.", value: baspNo },
      { label: "CLIENT PO", value: mission.clientPoNo || "—" },
      { label: "DIVISION", value: mission.division },
    ],
    recipientHeading: "Client / Second Party",
    recipientLines: [
      mission.clientName,
      resolvedAddress,
    ],
    introText: `On ${issueDate}, ${company.legalName} (First Party) confirms that the service / installation works listed below for ${mission.clientName} (Second Party) have been completed satisfactorily:`,
    projectTitle:
      mission.projectName || `Work Completion — ${mission.division} Division`,
    lines: displayLines.map((l) => ({
      id: l.id,
      description: l.itemName,
      subText: l.sku ? `Code: ${l.sku}` : undefined,
      uom: l.uom,
      qty: l.qtyRequested,
      note: "100% Completed",
    })),
    termsHeading: "Completion Statement",
    termsLines: [
      meta?.handoverNotes?.trim() ||
        "Both parties confirm that all scope-of-work activities have been executed, tested, and accepted in full accordance with the Client Purchase Order.",
      "This Work Completion Certificate (BASP) serves as official verification of completed services.",
    ],
    contactLine: `For document inquiries, contact ${company.contact.phone} · ${company.contact.email}`,
    signatoryName: company.brand,
    signatoryTitle: "First Party Representative",
    secondPartyName: mission.clientName,
    secondPartyTitle: "Name, Position & Stamp",
  };
}

export function buildReceiptPreviewDoc(params: {
  invoiceNo: string;
  paymentDate: string;
  clientName: string;
  clientAddress?: string;
  projectName?: string;
  clientPoNo?: string;
  amountReceived: number;
  totalBilled: number;
  paymentNote?: string;
}): PreviewDocPayload {
  const receiptNo = generateReceiptNo(params.invoiceNo);
  const isPaidInFull =
    params.totalBilled > 0 && params.amountReceived >= params.totalBilled;
  const dateStr = params.paymentDate || new Date().toISOString().slice(0, 10);

  return {
    kind: "receipt",
    docNo: receiptNo,
    date: dateStr,
    statusLabel: isPaidInFull ? "Paid in Full" : "Partial Payment",
    statusTone: isPaidInFull ? "ok" : "warn",
    metaRows: [
      { label: "RECEIPT NO.", value: receiptNo },
      { label: "PAY DATE", value: dateStr },
      { label: "INVOICE NO.", value: params.invoiceNo },
      { label: "CLIENT PO", value: params.clientPoNo || "—" },
    ],
    recipientHeading: "Received From",
    recipientLines: [params.clientName, params.clientAddress || ""],
    lines: [],
    receiptDetails: {
      receivedFrom: params.clientName,
      clientAddress: (params.clientAddress || "").trim(),
      amountReceived: params.amountReceived,
      totalBilled: params.totalBilled,
      isPaidInFull,
      paymentFor:
        params.projectName?.trim() ||
        `Settlement for Invoice ${params.invoiceNo}`,
      invoiceNo: params.invoiceNo,
      clientPoNo: params.clientPoNo?.trim() || undefined,
      paymentNote: params.paymentNote?.trim() || undefined,
    },
    signatoryName: `${company.brand} Finance`,
    signatoryTitle: "Finance & Accounting",
  };
}
