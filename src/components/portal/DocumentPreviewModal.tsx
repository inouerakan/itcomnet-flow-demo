"use client";

import Image from "next/image";
import { useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, Printer, X } from "@phosphor-icons/react";
import { BRAND_LOGO } from "@/components/layout/BrandLogo";
import { company, getHeadOffice } from "@/lib/content";
import { formatIdr, formatTerbilangIdr } from "@/lib/portal/data";
import type { SimulationOrderMeta } from "@/lib/portal/b2b-simulation";
import type { MissionOrderLine, MissionOrderRecord } from "@/lib/portal/mission-orders";
import type { PurchaseOrderRecord } from "@/lib/portal/purchasing-inventory";

export type PreviewDocKind = "sph" | "po-supplier" | "sj";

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
  /** Key-value rows displayed in the top-right boxed metadata table */
  metaRows: Array<{ label: string; value: string }>;
  /** Header label on recipient block (e.g. "Kepada Yth", "Vendor / Supplier") */
  recipientHeading: string;
  recipientLines: string[];
  /** Optional introductory line below recipient block */
  introText?: string;
  /** Optional grouping row displayed inside table header body */
  projectTitle?: string;
  lines: PreviewDocLine[];
  /** Totals section (ignored for "sj" Delivery Note) */
  subtotal?: number;
  taxRateLabel?: string;
  taxAmount?: number;
  otherAmount?: number;
  grandTotal?: number;
  /** Terms / notes box on bottom-left */
  termsHeading?: string;
  termsLines?: string[];
  contactLine?: string;
  /** Footer closing tagline & signatory block */
  closingText?: string;
  signatoryTitle?: string;
  signatoryName?: string;
  /** Optional extra action button in toolbar (e.g. "Kirim SPH") */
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
  sph: "Surat Penawaran Harga (SPH)",
  "po-supplier": "Purchase Order (PO Supplier)",
  sj: "Surat Jalan (Delivery Note)",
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

  const isDeliveryNote = doc.kind === "sj";
  const subtotal =
    doc.subtotal ??
    doc.lines.reduce(
      (sum, l) => sum + (l.amount ?? Math.max(0, l.qty) * Math.max(0, l.unitPrice ?? 0)),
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
        backgroundColor: "rgba(17, 24, 39, 0.45)",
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
            backgroundColor: "var(--p-surface-subtle)",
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
              <span>Cetak / PDF</span>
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
              aria-label="Tutup preview dokumen"
              className="p-btn-circle inline-flex shrink-0 cursor-pointer items-center justify-center p-0"
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Printable Document Sheet (mirrors IT-Com Net real letterhead layout) */}
        <div
          className="doc-print-sheet space-y-5 p-6 sm:p-10"
          style={{ backgroundColor: "var(--p-surface)" }}
        >
          {/* 1. Letterhead Row: Company Info (Left) + Boxed Meta Table (Right) */}
          <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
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

            <div className="w-full shrink-0 sm:w-[270px]">
              <div className="mb-1.5 text-left sm:text-right">
                <span className="p-t10 p-muted font-semibold uppercase tracking-widest">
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
                          backgroundColor: "var(--p-surface-subtle)",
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

          {/* 2. Recipient Block (solid header bar matching letterhead reference) */}
          <div className="space-y-1.5">
            <div className="w-full sm:max-w-[62%]">
              <div
                className="p-t11 px-3 py-1 font-semibold"
                style={{
                  backgroundColor: "var(--p-ink)",
                  color: "var(--p-surface)",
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
                    backgroundColor: "var(--p-ink)",
                    color: "var(--p-surface)",
                  }}
                >
                  <th
                    className="p-t11 w-11 border px-2.5 py-1.5 text-center font-semibold"
                    style={{ borderColor: "var(--p-ink)" }}
                  >
                    No
                  </th>
                  <th
                    className="p-t11 border px-2.5 py-1.5 font-semibold"
                    style={{ borderColor: "var(--p-ink)" }}
                  >
                    Description
                  </th>
                  <th
                    className="p-t11 w-20 border px-2.5 py-1.5 text-center font-semibold"
                    style={{ borderColor: "var(--p-ink)" }}
                  >
                    Uom
                  </th>
                  <th
                    className="p-t11 w-16 border px-2.5 py-1.5 text-center font-semibold"
                    style={{ borderColor: "var(--p-ink)" }}
                  >
                    Qty
                  </th>
                  {isDeliveryNote ? (
                    <th
                      className="p-t11 w-36 border px-2.5 py-1.5 text-center font-semibold"
                      style={{ borderColor: "var(--p-ink)" }}
                    >
                      Keterangan / Kondisi
                    </th>
                  ) : (
                    <>
                      <th
                        className="p-t11 w-32 border px-2.5 py-1.5 text-right font-semibold"
                        style={{ borderColor: "var(--p-ink)" }}
                      >
                        Price
                      </th>
                      <th
                        className="p-t11 w-32 border px-2.5 py-1.5 text-right font-semibold"
                        style={{ borderColor: "var(--p-ink)" }}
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
                      colSpan={isDeliveryNote ? 4 : 5}
                      className="p-t11 p-ink border px-2.5 py-1.5 font-semibold"
                      style={{
                        borderColor: "var(--p-border-strong)",
                        backgroundColor: "var(--p-surface-subtle)",
                      }}
                    >
                      {doc.projectTitle}
                    </td>
                  </tr>
                )}

                {doc.lines.map((line, idx) => {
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
                          {line.description || "(Item belum diisi)"}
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
                      {isDeliveryNote ? (
                        <td
                          className="p-t11 p-charcoal border px-2.5 py-2 text-center"
                          style={{ borderColor: "var(--p-border-strong)" }}
                        >
                          {line.note || "Baik / Lengkap"}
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
                })}
              </tbody>
            </table>
          </div>

          {/* 4. Bottom Section: Terms (Left) + Totals Summary (Right, non-SJ) */}
          <div className="doc-print-avoid-break grid grid-cols-1 gap-6 pt-1 sm:grid-cols-12">
            <div className={isDeliveryNote ? "sm:col-span-12" : "sm:col-span-7"}>
              <div
                className="p-t10 px-3 py-1 font-semibold uppercase tracking-wide"
                style={{
                  backgroundColor: "var(--p-ink)",
                  color: "var(--p-surface)",
                }}
              >
                {doc.termsHeading ||
                  (isDeliveryNote
                    ? "Catatan Pengiriman"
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
                      ? "Harap periksa jumlah dan kondisi barang saat diterima. Complain maksimal 2×24 jam setelah serah terima."
                      : "Harga & ketersediaan barang sesuai ketentuan yang berlaku pada saat konfirmasi PO."}
                  </p>
                )}
              </div>

              {!isDeliveryNote && (
                <p className="p-t10 p-muted mt-2.5 leading-relaxed">
                  <span className="p-ink font-medium">Terbilang: </span>
                  {formatTerbilangIdr(grandTotal)}
                </p>
              )}

              {doc.contactLine && (
                <p className="p-t10 p-charcoal mt-2.5 leading-relaxed">
                  {doc.contactLine}
                </p>
              )}
            </div>

            {!isDeliveryNote && (
              <div className="sm:col-span-5">
                <table className="w-full border-collapse">
                  <tbody className="p-t11">
                    <tr>
                      <td className="p-charcoal py-1 pr-3 font-medium">
                        Grand Total
                      </td>
                      <td className="p-ink py-1 text-right font-medium tabular-nums">
                        {formatIdr(subtotal)}
                      </td>
                    </tr>
                    <tr>
                      <td className="p-charcoal py-1 pr-3">Taxable</td>
                      <td className="p-charcoal py-1 text-right tabular-nums">
                        {taxAmount > 0 ? formatIdr(subtotal) : "—"}
                      </td>
                    </tr>
                    <tr>
                      <td className="p-charcoal py-1 pr-3">Tax rate</td>
                      <td className="p-charcoal py-1 text-right tabular-nums">
                        {doc.taxRateLabel ?? (taxAmount > 0 ? "11%" : "0%")}
                      </td>
                    </tr>
                    <tr>
                      <td className="p-charcoal py-1 pr-3">Tax due</td>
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
                        borderTop: "1px solid var(--p-border-strong)",
                        backgroundColor: "var(--p-surface-subtle)",
                      }}
                    >
                      <td className="p-t12 p-ink px-2 py-2 font-bold uppercase">
                        TOTAL Due
                      </td>
                      <td className="p-t12 p-ink px-2 py-2 text-right font-bold tabular-nums">
                        {formatIdr(grandTotal)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* 5. Footer: Closing Tagline + Signature Area */}
          {isDeliveryNote ? (
            <div className="doc-print-avoid-break grid grid-cols-1 gap-6 pt-8 text-center sm:grid-cols-3">
              {[
                { label: "Pengirim / Gudang", name: company.brand },
                { label: "Supir / Kurir", name: doc.signatoryName || "........................" },
                { label: "Penerima / Client", name: "........................" },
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
        </div>
      </div>
    </div>,
    document.body
  );
}

/* ── Typed Document Payload Builders (SPH, PO Supplier, Surat Jalan) ─── */

export function buildSphPreviewDoc(params: {
  sphNo: string;
  sphStatus: "draft" | "sent" | "po_received";
  requestDate: string;
  clientName: string;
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
      ? "SPH Draft"
      : params.sphStatus === "sent"
        ? "SPH Terkirim"
        : "PO Diterima";

  return {
    kind: "sph",
    docNo: params.sphNo,
    date: params.requestDate || "—",
    statusLabel,
    statusTone: params.sphStatus === "draft" ? "muted" : "ok",
    metaRows: [
      { label: "DATE", value: params.requestDate || "—" },
      { label: "QUOTE", value: params.sphNo },
      { label: "DIVISI", value: params.division },
      { label: "REF. PO", value: params.clientPoNo || "—" },
    ],
    recipientHeading: "Kepada Yth",
    recipientLines: [
      params.clientName || "(Belum diisi)",
      params.projectSite ? `Lokasi: ${params.projectSite}` : "",
    ],
    introText:
      `Terima kasih atas kesempatan yang diberikan, berikut kami lampirkan Surat Penawaran Harga (SPH)${params.projectName ? ` untuk ${params.projectName}` : ""}.`,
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
      params.notes?.trim() || "Pembayaran sesuai kesepakatan pada Purchase Order (PO) resmi.",
      "Harga di atas belum termasuk biaya di luar ruang lingkup penawaran ini.",
    ],
    contactLine: `If you have any questions about this price quote, please contact ${params.salesPerson} · ${company.contact.email}`,
    closingText: "Thank You For Your Business!",
    signatoryName: params.salesPerson,
    signatoryTitle: `Sales — Divisi ${params.division}`,
    primaryAction: params.primaryAction,
  };
}

export function buildPoSupplierPreviewDoc(
  order: PurchaseOrderRecord
): PreviewDocPayload {
  const isDraft = order.isDraftRequest;
  const statusLabel = isDraft
    ? "Draft Request (Shortfall)"
    : order.deliveryStatus === "received"
      ? "Sudah Datang"
      : order.deliveryStatus === "partial"
        ? "Partial Received"
        : "Belum Dikirim";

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
      { label: "REF. CLIENT", value: order.clientPoNo || "General Stock" },
      { label: "DUE DATE", value: order.dueDate || "—" },
    ],
    recipientHeading: "Kepada Yth (Supplier / Vendor)",
    recipientLines: [
      order.supplier || "Pending Supplier Selection",
      order.reference ? `Ref: ${order.reference}` : "",
    ],
    introText:
      "Berikut kami sampaikan Purchase Order (PO) pengadaan barang/jasa sesuai rincian di bawah ini:",
    projectTitle: order.clientPoNo
      ? `Kebutuhan PO Client: ${order.clientPoNo} (${order.category})`
      : `Pengadaan Divisi ${order.category}`,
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
    taxRateLabel: order.taxTotal > 0 ? "PPN" : "0%",
    taxAmount: order.taxTotal,
    otherAmount: 0,
    grandTotal: order.grandTotal,
    termsHeading: "Terms and Conditions",
    termsLines: [
      order.notes?.trim() || "Mohon konfirmasi ketersediaan stok dan jadwal pengiriman barang.",
      `Status Pembayaran: ${order.paymentStatus === "paid" ? "PAID (Lunas)" : "UNPAID (Menunggu Pembayaran)"}`,
    ],
    contactLine: `If you have any questions about this purchase order, please contact Procurement · ${company.contact.email}`,
    closingText: "Thank You For Your Cooperation!",
    signatoryName: company.brand,
    signatoryTitle: "Procurement / Purchasing",
  };
}

export function buildSjPreviewDoc(
  mission: MissionOrderRecord,
  meta?: SimulationOrderMeta
): PreviewDocPayload {
  const sjNo = meta?.sjNo || `SJ/DRAFT/${mission.missionNo.split("/").pop() ?? "001"}`;
  const isBeres = mission.status === "completed" || mission.status === "invoiced";

  return {
    kind: "sj",
    docNo: sjNo,
    date: (meta?.sjIssuedAt || mission.requestDate || "").slice(0, 10) || "—",
    statusLabel: isBeres ? "Beres (Terkirim)" : meta?.sjNo ? "SJ Terbit" : "Draft SJ",
    statusTone: isBeres ? "ok" : "muted",
    metaRows: [
      { label: "DATE", value: (meta?.sjIssuedAt || mission.requestDate || "").slice(0, 10) || "—" },
      { label: "SJ NO.", value: sjNo },
      { label: "PO CLIENT", value: mission.clientPoNo || "—" },
      { label: "KURIR / PIC", value: meta?.deliveryPic || "—" },
    ],
    recipientHeading: "Kepada Yth (Penerima)",
    recipientLines: [
      mission.clientName,
      mission.projectSite ? `Alamat / Site: ${mission.projectSite}` : "",
    ],
    introText:
      "Bersama ini kami kirimkan barang/perangkat sesuai daftar di bawah ini dalam kondisi baik dan lengkap:",
    projectTitle: mission.projectName || `Pengiriman Divisi ${mission.division}`,
    lines: mission.lines.map((l) => ({
      id: l.id,
      description: l.itemName,
      subText: l.sku ? `SKU: ${l.sku}` : undefined,
      uom: l.uom,
      qty: l.qtyRequested,
      note: meta?.qcPassed ? "QC OK / Lengkap" : "Baik / Lengkap",
    })),
    termsHeading: "Catatan Pengiriman",
    termsLines: [
      mission.notes?.trim() || "Harap periksa jumlah dan kondisi fisik barang pada saat serah terima.",
      meta?.deliveredAt ? `Status pengiriman: Beres (${meta.deliveredAt.slice(0, 10)})` : "Barang telah dicek sebelum pengiriman dari gudang.",
    ],
    contactLine: `Untuk informasi pengiriman, hubungi ${company.contact.phone} · ${company.contact.email}`,
    signatoryName: meta?.deliveryPic || "",
  };
}
