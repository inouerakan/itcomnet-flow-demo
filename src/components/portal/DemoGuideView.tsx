"use client";

import {
  ArrowRight,
  Bank,
  ChartBar,
  CheckCircle,
  GitBranch,
  Package,
  ShoppingCartSimple,
} from "@phosphor-icons/react";

interface DemoGuideViewProps {
  salesDraftCount: number;
  procurementActiveCount: number;
  financeActiveCount: number;
  demoLoaded: boolean;
  onLoadOrResetDemo: () => void;
  onOpenRole: (tab: "order-requests" | "purchasing" | "finance" | "inventory") => void;
}

const ROLE_CARDS = [
  {
    id: "sales" as const,
    stepRange: "Step 1–4",
    role: "Sales",
    targetTab: "order-requests" as const,
    buttonLabel: "Buka Sales",
    Icon: ChartBar,
    steps: [
      "Step 1 — Pilih atau tambah Prospek & Client di tab Prospek & Client.",
      "Step 2 — Buat Draft SPH dan cek ketersediaan stok & estimasi HPP dari Inventory.",
      "Step 3 — Gunakan Preview SPH untuk cek dokumen, lalu klik Kirim SPH.",
      "Step 4 — Saat PO diterima, klik Terima PO Client untuk meneruskan ke Procurement.",
    ],
  },
  {
    id: "procurement" as const,
    stepRange: "Step 5–9",
    role: "Procurement",
    targetTab: "purchasing" as const,
    buttonLabel: "Buka Procurement",
    Icon: ShoppingCartSimple,
    steps: [
      "Step 5 — Cek Order Fulfillment & verifikasi kecukupan stok gudang.",
      "Step 6 — Jika Stok Kurang: buat & terbitkan PO Supplier dari Draft Requests.",
      "Step 7 — Terima barang (parsial/penuh) di PO Supplier Tracking & centang QC OK.",
      "Step 8 — Siapkan barang & klik Siapkan & Terbitkan SJ (bisa Preview SJ).",
      "Step 9 — Kirim barang & klik Tandai 'Beres' agar masuk ke antrean Finance.",
    ],
  },
  {
    id: "finance" as const,
    stepRange: "Step 10–13 & SELESAI",
    role: "Finance",
    targetTab: "finance" as const,
    buttonLabel: "Buka Finance",
    Icon: Bank,
    steps: [
      "Step 10 — Buka Order Queue, cek SJ/PO, lalu klik Konfirmasi 'Beres'.",
      "Step 11 — Klik Terbitkan Invoice (data ter-prefill otomatis dari PO Client).",
      "Step 12 — Catat pembayaran client lewat menu Invoices / tombol Catat Pembayaran.",
      "Step 13 — Bayar Tagihan Supplier (HANYA aktif jika ada PO Supplier; dilewati jika stok cukup).",
      "SELESAI — Order lunas & otomatis terekam di Cash In / Cash Out.",
    ],
  },
] as const;

export function DemoGuideView({
  salesDraftCount,
  procurementActiveCount,
  financeActiveCount,
  demoLoaded,
  onLoadOrResetDemo,
  onOpenRole,
}: DemoGuideViewProps) {
  const counts = {
    sales: salesDraftCount,
    procurement: procurementActiveCount,
    finance: financeActiveCount,
  };

  return (
    <div className="min-w-0 space-y-5">
      {/* Intro Banner */}
      <section className="p-card flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <GitBranch size={18} className="p-ink shrink-0" aria-hidden="true" />
            <h2 className="p-t16 p-ink font-semibold">
              Panduan Simulasi Alur B2B &amp; Order Management
            </h2>
            <span className={demoLoaded ? "p-badge-ok" : "p-badge-muted"}>
              {demoLoaded ? "Data Demo Siap" : "Belum Load Demo"}
            </span>
          </div>
          <p className="p-t12 p-charcoal max-w-2xl leading-relaxed">
            Simulasi ini berjalan 100% di browser (mock state + <code className="font-mono">localStorage</code>) tanpa mengubah database maupun backend. Ikuti urutan navigasi sidebar dari atas ke bawah: <strong>Sales → Procurement → Finance</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onLoadOrResetDemo}
            className="p-btn-save cursor-pointer"
          >
            <span>{demoLoaded ? "Reset Demo Data" : "Load Demo Data"}</span>
            <ArrowRight size={14} weight="bold" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onOpenRole("inventory")}
            className="p-btn-sm inline-flex cursor-pointer items-center gap-1.5"
          >
            <Package size={13} aria-hidden="true" />
            <span>Cek Inventory / Gudang</span>
          </button>
        </div>
      </section>

      {/* 3 Role Flow Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {ROLE_CARDS.map(({ id, stepRange, role, targetTab, buttonLabel, Icon, steps }) => {
          const activeCount = counts[id];
          return (
            <article key={id} className="p-card flex flex-col justify-between p-5">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border"
                      style={{
                        borderColor: "var(--p-border)",
                        backgroundColor: "var(--p-surface-subtle)",
                      }}
                    >
                      <Icon size={18} style={{ color: "var(--p-accent)" }} aria-hidden="true" />
                    </span>
                    <div>
                      <p className="p-t11 p-muted font-medium">{stepRange}</p>
                      <h3 className="p-t15 p-ink font-semibold">{role}</h3>
                    </div>
                  </div>
                  <span className={activeCount > 0 ? "p-chip tabular-nums" : "p-badge-muted tabular-nums"}>
                    {activeCount} aktif
                  </span>
                </div>

                <ol className="space-y-2 pt-1">
                  {steps.map((text, idx) => (
                    <li
                      key={text}
                      className="p-t12 p-charcoal flex items-start gap-2 leading-relaxed"
                    >
                      <span
                        className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold"
                        style={{
                          backgroundColor: "var(--p-bar-bg)",
                          color: "var(--p-ink)",
                        }}
                      >
                        {idx + 1}
                      </span>
                      <span>{text}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="mt-5 border-t pt-3.5" style={{ borderColor: "var(--p-border)" }}>
                <button
                  type="button"
                  onClick={() => onOpenRole(targetTab)}
                  className="p-btn-sm inline-flex w-full cursor-pointer items-center justify-center gap-1.5"
                >
                  <span>{buttonLabel}</span>
                  <ArrowRight size={12} weight="bold" aria-hidden="true" />
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* 2 Branch Scenarios */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <article className="p-card space-y-2.5 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="p-t14 p-ink font-semibold">
              Skenario 1 — Cabang Stok Cukup
            </h3>
            <span className="p-badge-ok">Tanpa PO Supplier</span>
          </div>
          <p className="p-t12 p-charcoal leading-relaxed">
            Order <strong>SM/2026/12/SIM-1</strong> (<code>PO-SIM-OK-001</code>) — <em>RSUD Al-Ihsan Jawa Barat</em> · 4 unit <strong>MikroTik RB4011iGS+RM</strong> (stok gudang 10 unit).
          </p>
          <div className="p-t11 p-muted flex flex-wrap items-center gap-1.5 pt-1">
            <CheckCircle size={13} weight="fill" style={{ color: "var(--p-status-ok-text)" }} aria-hidden="true" />
            <span>
              Kirim SPH → Terima PO Client → Langsung Step 8 (SJ) → Step 9 (Beres) → Invoice &amp; Lunas → <strong>Step 13 Dilewati</strong> → SELESAI
            </span>
          </div>
        </article>

        <article className="p-card space-y-2.5 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="p-t14 p-ink font-semibold">
              Skenario 2 — Cabang Stok Tidak Cukup
            </h3>
            <span className="p-badge-warn">Step 6, 7 &amp; 13 Aktif</span>
          </div>
          <p className="p-t12 p-charcoal leading-relaxed">
            Order <strong>SM/2026/12/SIM-2</strong> (<code>PO-SIM-PO-002</code>) — <em>PT Karya Telekomunikasi Bandung</em> · 5 unit <strong>Switch Cisco Catalyst 2960-X 24P</strong> (stok gudang 2 unit, kurang 3 unit).
          </p>
          <div className="p-t11 p-muted flex flex-wrap items-center gap-1.5 pt-1">
            <CheckCircle size={13} weight="fill" style={{ color: "var(--p-accent)" }} aria-hidden="true" />
            <span>
              Terima PO Client → Step 6 (PO Supplier) → Step 7 (Terima &amp; QC OK) → Step 8 (SJ) → Step 9 (Beres) → Invoice &amp; Lunas → <strong>Step 13 Bayar Supplier</strong> → SELESAI
            </span>
          </div>
        </article>
      </div>

      {/* Global Modules & Document Preview Note */}
      <section className="p-card grid grid-cols-1 gap-4 p-5 md:grid-cols-2">
        <div className="space-y-1">
          <p className="p-t13 p-ink font-semibold">
            Modul Global: Inventory / Gudang
          </p>
          <p className="p-t12 p-charcoal leading-relaxed">
            Diletakkan terpisah di bagian <strong>Modules</strong> agar dapat diakses kapan saja oleh <strong>Sales</strong> (cek stok &amp; HPP), <strong>Procurement</strong> (stok <em>Available</em> vs <em>Reserved</em>), maupun <strong>Finance</strong>.
          </p>
        </div>
        <div className="space-y-1">
          <p className="p-t13 p-ink font-semibold">
            Preview Dokumen Resmi &amp; Persistensi
          </p>
          <p className="p-t12 p-charcoal leading-relaxed">
            Setiap dokumen (<strong>SPH</strong>, <strong>PO Supplier</strong>, <strong>Surat Jalan</strong>, dan <strong>Invoice</strong>) memiliki tombol Preview / Cetak. Semua progres tersimpan di browser dan tetap aman saat refresh (<code>F5</code>).
          </p>
        </div>
      </section>
    </div>
  );
}
