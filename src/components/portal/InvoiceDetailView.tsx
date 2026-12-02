"use client";

import Image from "next/image";
import {
  Buildings,
  CheckCircle,
  CurrencyDollar,
  FileText,
  Printer,
  Receipt,
  User,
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
  type InvoiceRecord,
} from "@/lib/portal/data";

interface InvoiceDetailViewProps {
  invoice: InvoiceRecord;
  draft?: InvoiceDraft;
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
      title: invoice.projectName || `Layanan Divisi ${invoice.product}`,
      description: invoice.projectSite
        ? `Divisi ${invoice.product} · Lokasi: ${invoice.projectSite}`
        : `Divisi ${invoice.product}`,
      qty: 1,
      uom: "Paket",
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
}: InvoiceDetailViewProps) {
  const headOffice = getHeadOffice();
  const statusMeta = getInvoiceStatusMeta(invoice);
  const lineItems = buildDisplayLines(invoice, draft);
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
  const noFakturPajak = draft?.noFakturPajak?.trim() || "—";
  const tglFakturPajak = draft?.tglFakturPajak?.trim() || "—";
  const paymentTerms = draft?.paymentTerms?.trim() || "—";
  const dueDate = draft?.dueDate?.trim() || "—";
  const ttdName = draft?.ttd?.trim() || "—";
  const referenceNo = draft?.reference?.trim() || invoice.invNo;

  const steps = [
    {
      step: 1,
      label: "Invoice Dicatat",
      caption: invoice.invDate || "—",
      Icon: FileText,
    },
    {
      step: 2,
      label: "Faktur Terbit",
      caption: invoice.totalPiutang > 0 ? formatIdr(invoice.totalPiutang) : "Draft",
      Icon: Receipt,
    },
    {
      step: 3,
      label: "Pembayaran Masuk",
      caption:
        invoice.totalDiterima > 0
          ? formatIdr(invoice.totalDiterima)
          : "Belum ada pembayaran",
      Icon: CurrencyDollar,
    },
    {
      step: 4,
      label: "Lunas",
      caption:
        statusMeta.activeStep === 4
          ? "Tagihan selesai"
          : `Sisa ${formatIdr(remainingDue)}`,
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
                Detail Invoice
              </span>
              <span className="p-pill-tag">{invoice.product}</span>
            </div>
            <h2 className="p-t22 p-ink p-mono mt-1 break-all font-semibold">
              {invoice.invNo}
            </h2>
            <p className="p-t12 p-muted mt-0.5">
              {invoice.clientName} · Tanggal {invoice.invDate || "—"} · Sales{" "}
              {invoice.salesPerson || "—"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => window.print()}
              className="p-btn-save cursor-pointer"
            >
              <Printer size={14} weight="bold" aria-hidden="true" />
              <span>Print Faktur</span>
            </button>
          </div>
        </div>

        {/* Main 12-col Content Grid (Image 3 structure: 8 cols left + 4 cols right) */}
        <div className="grid gap-5 lg:grid-cols-12">
          {/* LEFT 8 COLS */}
          <div className="space-y-5 lg:col-span-8">
            {/* Card 1: Clean Status + 4-Step Progress */}
            <div className="p-card p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className={statusMeta.badgeClass}>
                    {statusMeta.label}
                  </span>
                  <span className="p-t12 p-muted">
                    {paidPercent}% diterima dari total tagihan
                  </span>
                </div>
                <div className="p-t12 p-charcoal">
                  <span className="p-muted">No. Faktur Pajak: </span>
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
                      Identitas Penerbit (Seller)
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
                      Telp {headOffice.phone} · {company.contact.email}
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
                      <p className="p-t11 p-muted">Penanda Tangan</p>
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
                      Detail Klien & Penagihan (Buyer)
                    </h3>
                  </div>
                  <div className="space-y-1 pl-0.5">
                    <p className="p-t13 p-ink font-semibold">
                      {invoice.clientName}
                    </p>
                    <p className="p-t12 p-charcoal">
                      Proyek: {invoice.projectName || "—"}
                    </p>
                    <p className="p-t12 p-muted">
                      Lokasi / Site: {invoice.projectSite || "—"}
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
                      <p className="p-t11 p-muted">Jatuh Tempo</p>
                      <p className="p-t12 p-ink font-medium">{dueDate}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Card 3: Item Breakdown & Financial Summary */}
            <div className="p-card p-5 space-y-5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="p-t15 p-ink font-semibold">
                  Rincian Item Invoice
                </h3>
                <span className="p-t12 p-muted">
                  {lineItems.length} item tercatat
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] border-collapse">
                  <thead>
                    <tr
                      className="border-b"
                      style={{ borderColor: "var(--p-border)" }}
                    >
                      <th className="p-t11 p-muted px-2 py-2.5 text-left font-medium">
                        Produk / Jasa
                      </th>
                      <th className="p-t11 p-muted px-2 py-2.5 text-right font-medium">
                        Qty
                      </th>
                      <th className="p-t11 p-muted px-2 py-2.5 text-right font-medium">
                        Harga Satuan
                      </th>
                      <th className="p-t11 p-muted px-2 py-2.5 text-right font-medium">
                        Diskon
                      </th>
                      <th className="p-t11 p-muted px-2 py-2.5 text-left font-medium">
                        Pajak
                      </th>
                      <th className="p-t11 p-muted px-2 py-2.5 text-right font-medium">
                        Subtotal
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {lineItems.map((item) => (
                      <tr
                        key={item.id}
                        className="border-b last:border-b-0"
                        style={{ borderColor: "var(--p-border)" }}
                      >
                        <td className="px-2 py-3 align-top">
                          <p className="p-t13 p-ink font-medium">
                            {item.title}
                          </p>
                          {item.description && (
                            <p className="p-t11 p-muted mt-0.5">
                              {item.description}
                            </p>
                          )}
                        </td>
                        <td className="p-t12 p-charcoal p-mono whitespace-nowrap px-2 py-3 text-right align-top">
                          {item.qty} {item.uom}
                        </td>
                        <td className="p-t12 p-charcoal p-mono whitespace-nowrap px-2 py-3 text-right align-top">
                          {formatIdr(item.unitPrice)}
                        </td>
                        <td className="p-t12 p-charcoal p-mono whitespace-nowrap px-2 py-3 text-right align-top">
                          {item.discountPercent > 0
                            ? `${item.discountPercent}%`
                            : "0%"}
                        </td>
                        <td className="px-2 py-3 align-top">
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
                        <td className="p-t13 p-ink p-mono whitespace-nowrap px-2 py-3 text-right align-top font-semibold">
                          {formatIdr(item.subtotal)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Order Summary Section */}
              <div
                className="grid gap-4 border-t pt-4 sm:grid-cols-2"
                style={{ borderColor: "var(--p-border)" }}
              >
                <div className="space-y-1.5">
                  <h4 className="p-t13 p-ink font-semibold">
                    Ringkasan Nilai
                  </h4>
                  <p className="p-t12 p-muted">
                    {lineItems.length} item ·{" "}
                    {draft?.journal || "Pencatatan Finance Portal"}
                  </p>
                  <p className="p-t11 p-muted pt-1 leading-relaxed">
                    Terbilang: {formatTerbilangIdr(invoice.totalPiutang)}
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-4">
                    <span className="p-t12 p-muted">Nett Sales / DPP</span>
                    <span className="p-t13 p-ink p-mono font-medium">
                      {formatIdr(dppValue)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="p-t12 p-muted">PPN</span>
                    <span className="p-t13 p-charcoal p-mono">
                      {formatIdr(invoice.ppn)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="p-t12 p-muted">PPh</span>
                    <span className="p-t13 p-charcoal p-mono">
                      {formatIdr(invoice.pph)}
                    </span>
                  </div>
                  <div
                    className="flex items-center justify-between gap-4 border-t pt-2.5"
                    style={{ borderColor: "var(--p-border)" }}
                  >
                    <span className="p-t14 p-ink font-semibold">
                      Total Piutang
                    </span>
                    <span className="p-t16 p-ink p-mono font-semibold">
                      {formatIdr(invoice.totalPiutang)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT 4 COLS — Real Payment & Tax Summary ONLY (no fake timestamps) */}
          <div className="space-y-5 lg:col-span-4">
            <div className="p-card p-5 space-y-5">
              <div>
                <h3 className="p-t15 p-ink font-semibold">
                  Ringkasan Pembayaran & Pajak
                </h3>
                <p className="p-t12 p-muted mt-0.5">
                  Status pelunasan dan rincian administrasi faktur
                </p>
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
                    Progres Pelunasan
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
                    <span className="p-t12 p-muted">Total Diterima</span>
                    <span className="p-t12 p-ink p-mono font-semibold">
                      {formatIdr(invoice.totalDiterima)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="p-t12 p-muted">Sisa Piutang</span>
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

              {/* Administrative & Tax Metadata */}
              <dl className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <dt className="p-t12 p-muted">Referensi</dt>
                  <dd className="p-t12 p-ink p-mono text-right font-medium">
                    {referenceNo}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="p-t12 p-muted">No. Faktur Pajak</dt>
                  <dd className="p-t12 p-ink p-mono text-right font-medium">
                    {noFakturPajak}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="p-t12 p-muted">Tgl. Faktur Pajak</dt>
                  <dd className="p-t12 p-ink p-mono text-right">
                    {tglFakturPajak}
                  </dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="p-t12 p-muted">Divisi</dt>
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
                  <dt className="p-t12 p-muted">Jatuh Tempo</dt>
                  <dd className="p-t12 p-ink p-mono text-right">{dueDate}</dd>
                </div>
                <div className="flex items-start justify-between gap-3">
                  <dt className="p-t12 p-muted">Penanda Tangan</dt>
                  <dd className="p-t12 p-ink text-right">{ttdName}</dd>
                </div>

                {draft?.paymentReference && (
                  <div
                    className="border-t pt-3"
                    style={{ borderColor: "var(--p-border)" }}
                  >
                    <dt className="p-t11 p-muted">Referensi Pembayaran</dt>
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
                    <dt className="p-t11 p-muted">Catatan Internal</dt>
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
          FAKTUR
        </h1>

        {/* Client & Invoice Metadata Grid */}
        <table className="p-faktur-table">
          <tbody>
            <tr>
              <td className="p-faktur-meta-label">Nomor Pelanggan</td>
              <td className="p-faktur-meta-val">—</td>
              <td className="p-faktur-meta-label">Nomor Faktur</td>
              <td className="p-faktur-meta-val font-semibold">
                {invoice.invNo}
              </td>
            </tr>
            <tr>
              <td className="p-faktur-meta-label">Kepada Yth.</td>
              <td className="p-faktur-meta-val">{invoice.clientName}</td>
              <td className="p-faktur-meta-label">Referensi</td>
              <td className="p-faktur-meta-val">{referenceNo}</td>
            </tr>
            <tr>
              <td className="p-faktur-meta-label">Perusahaan/Instansi</td>
              <td className="p-faktur-meta-val font-semibold">
                {invoice.clientName}
              </td>
              <td className="p-faktur-meta-label">Tgl Faktur</td>
              <td className="p-faktur-meta-val">{invoice.invDate || "—"}</td>
            </tr>
            <tr>
              <td className="p-faktur-meta-label">No. Faktur Pajak</td>
              <td className="p-faktur-meta-val">{noFakturPajak}</td>
              <td className="p-faktur-meta-label">Tgl. Jatuh Tempo</td>
              <td className="p-faktur-meta-val">{dueDate}</td>
            </tr>
            <tr>
              <td className="p-faktur-meta-label">Proyek / Lokasi</td>
              <td className="p-faktur-meta-val">
                {invoice.projectName || "—"}
                {invoice.projectSite && invoice.projectSite !== "—"
                  ? ` — ${invoice.projectSite}`
                  : ""}
              </td>
              <td className="p-faktur-meta-label">Sales / Divisi</td>
              <td className="p-faktur-meta-val">
                {invoice.salesPerson || "—"} ({invoice.product})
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
                PERINCIAN BARANG JASA
              </th>
              <th rowSpan={2} style={{ width: "11%" }}>
                JUMLAH
              </th>
              <th rowSpan={2} style={{ width: "13%" }}>
                HARGA SATUAN
              </th>
              <th colSpan={2} style={{ width: "14%" }}>
                POTONGAN HARGA
              </th>
              <th rowSpan={2} style={{ width: "17%" }}>
                JUMLAH HARGA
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
                Jumlah
              </td>
              <td className="text-right whitespace-nowrap">
                {formatIdr(grossBeforeDiscount)}
              </td>
            </tr>
            <tr>
              <td colSpan={6} className="text-right font-medium">
                Potongan Harga
              </td>
              <td className="text-right whitespace-nowrap">
                {formatIdr(totalDiscount)}
              </td>
            </tr>
            <tr>
              <td colSpan={6} className="text-right font-medium">
                Dasar Pengenaan Pajak
              </td>
              <td className="text-right whitespace-nowrap">
                {formatIdr(dppValue)}
              </td>
            </tr>
            <tr>
              <td colSpan={6} className="text-right font-medium">
                PPN
              </td>
              <td className="text-right whitespace-nowrap">
                {formatIdr(invoice.ppn)}
              </td>
            </tr>
            {invoice.pph > 0 && (
              <tr>
                <td colSpan={6} className="text-right font-medium">
                  PPh
                </td>
                <td className="text-right whitespace-nowrap">
                  {formatIdr(invoice.pph)}
                </td>
              </tr>
            )}
            <tr>
              <td colSpan={6} className="text-right font-bold">
                TOTAL TAGIHAN (Rp)
              </td>
              <td className="text-right font-bold whitespace-nowrap">
                {formatIdr(invoice.totalPiutang)}
              </td>
            </tr>
          </tbody>
        </table>

        {/* Terbilang */}
        <p className="mt-2.5 text-[9.5px]">
          <span className="font-medium">Terbilang :</span>{" "}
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
              Penerima
            </p>
            <p className="p-faktur-sig-sub pt-0.5 text-[8.5px]">
              (Tanda tangan, Cap &amp; Nama)
            </p>
          </div>
        </div>

        <div className="p-faktur-footer-note mt-4 flex items-center justify-between gap-4">
          <span>Terima Kasih atas pembayaran dan kepercayaan anda</span>
          <span>Page 1 of 1</span>
          <span>{company.closing.headline}</span>
        </div>
      </div>
    </>
  );
}
