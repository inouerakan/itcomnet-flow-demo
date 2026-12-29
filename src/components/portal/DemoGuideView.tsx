"use client";

import {
  ArrowRight,
  Bank,
  ChartBar,
  CheckCircle,
  FileText,
  GitBranch,
  Package,
  ShoppingCartSimple,
  Wallet,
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
    stepRange: "Steps 1–4",
    role: "Sales",
    targetTab: "order-requests" as const,
    buttonLabel: "Open Sales",
    Icon: ChartBar,
    steps: [
      "Step 1 — Add or select Prospects & Clients (including Address and Regular vs Contract type).",
      "Step 2 — Draft Quotation: picking an inventory item auto-fills Default Sell Price & shows COGS.",
      "Step 3 — Edit Draft or Sent quotations freely (Revised badge added), preview PDF, and click Send Quotation.",
      "Step 4 — Click Receive Client PO to hand the order off to Procurement & Warehouse.",
    ],
  },
  {
    id: "procurement" as const,
    stepRange: "Steps 5–9",
    role: "Procurement",
    targetTab: "purchasing" as const,
    buttonLabel: "Open Procurement",
    Icon: ShoppingCartSimple,
    steps: [
      "Step 5 — Review incoming Client POs in Order Fulfillment and check warehouse stock.",
      "Step 6 — If Shortage: issue Supplier PO from Draft Requests (auto-fills last Buy Unit Price).",
      "Step 7 — Confirm goods arrival (partial or full) in PO Supplier Tracking & check QC OK.",
      "Step 8 — Assign courier/PIC and click Prepare & Issue DO (SJ).",
      "Step 9 — Choose BAST, BASP, or Both (auto-detected), then click Deliver & Mark Completed.",
    ],
  },
  {
    id: "finance" as const,
    stepRange: "Steps 10–13 & COMPLETED",
    role: "Finance",
    targetTab: "finance" as const,
    buttonLabel: "Open Finance",
    Icon: Bank,
    steps: [
      "Step 10 — Open Order Queue, inspect DO/BAST/BASP/PO, and click Confirm Completion.",
      "Step 11 — Click Issue Invoice (client, address, reserved stock & prices pre-filled).",
      "Step 12 — Open Invoices and record client payment (or issue direct invoices for Contract clients).",
      "Step 13 — Pay Supplier Bill (active ONLY when a Supplier PO exists; skipped if In Stock).",
      "COMPLETED — Order settles & flows into Cash In / Cash Out alongside manual cashflow entries.",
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
    <div className="min-w-0 space-y-4">
      {/* Intro Banner */}
      <section className="p-card p-card-warm flex flex-wrap items-center justify-between gap-4 p-5">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <GitBranch
              size={18}
              style={{ color: "var(--p-accent)" }}
              className="shrink-0"
              aria-hidden="true"
            />
            <h2 className="p-t16 p-ink font-semibold">
              B2B &amp; Order Management Flow Guide
            </h2>
            <span className={demoLoaded ? "p-badge-ok" : "p-badge-muted"}>
              {demoLoaded ? "Demo Data Ready" : "Not Loaded Yet"}
            </span>
          </div>
          <p className="p-t12 p-charcoal max-w-2xl leading-relaxed">
            This simulation runs 100% in the browser (mock state +{" "}
            <code className="font-mono">localStorage</code>) with no backend or
            database changes. Follow the sidebar from top to bottom:{" "}
            <strong>Sales → Procurement → Finance</strong>.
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
            <span>Open Inventory / Warehouse</span>
          </button>
        </div>
      </section>

      {/* 3 Role Flow Cards */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {ROLE_CARDS.map(
          ({ id, stepRange, role, targetTab, buttonLabel, Icon, steps }) => {
            const activeCount = counts[id];
            return (
              <article
                key={id}
                className="p-card p-card-accent flex flex-col justify-between p-5"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border"
                        style={{
                          borderColor: "var(--p-accent-soft)",
                          backgroundColor: "var(--p-accent-wash)",
                        }}
                      >
                        <Icon
                          size={18}
                          style={{ color: "var(--p-accent)" }}
                          aria-hidden="true"
                        />
                      </span>
                      <div>
                        <p className="p-t11 p-muted font-medium">{stepRange}</p>
                        <h3 className="p-t15 p-ink font-semibold">{role}</h3>
                      </div>
                    </div>
                    <span
                      className={
                        activeCount > 0
                          ? "p-chip tabular-nums"
                          : "p-badge-muted tabular-nums"
                      }
                    >
                      {activeCount} active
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
                            backgroundColor: "var(--p-accent-soft)",
                            color: "var(--p-accent-hover)",
                          }}
                        >
                          {idx + 1}
                        </span>
                        <span>{text}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                <div
                  className="mt-5 border-t pt-3.5"
                  style={{ borderColor: "var(--p-border)" }}
                >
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
          }
        )}
      </div>

      {/* 2 Branch Scenarios */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <article className="p-card space-y-2.5 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="p-t14 p-ink font-semibold">
              Scenario 1 — In-Stock Branch (Goods → BAST)
            </h3>
            <span className="p-badge-ok">No Supplier PO</span>
          </div>
          <p className="p-t12 p-charcoal leading-relaxed">
            Order <strong>SM/2026/12/SIM-1</strong> (<code>PO-SIM-OK-001</code>)
            — <em>RSUD Al-Ihsan Jawa Barat</em> · 4 units{" "}
            <strong>MikroTik RB4011iGS+RM</strong> (10 available in warehouse,
            Default Sell Price Rp 4.500.000).
          </p>
          <div className="p-t11 p-muted flex flex-wrap items-center gap-1.5 pt-0.5">
            <CheckCircle
              size={13}
              weight="fill"
              style={{ color: "var(--p-status-ok-text)" }}
              aria-hidden="true"
            />
            <span>
              Send Quotation → Receive Client PO → Direct Step 8 (DO) → Step 9
              (BAST) → Invoice &amp; Paid →{" "}
              <strong>Step 13 Skipped</strong> → COMPLETED
            </span>
          </div>
        </article>

        <article className="p-card space-y-2.5 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="p-t14 p-ink font-semibold">
              Scenario 2 — Shortage Branch (Goods + Service → BAST + BASP)
            </h3>
            <span className="p-badge-warn">Steps 6, 7 &amp; 13 Active</span>
          </div>
          <p className="p-t12 p-charcoal leading-relaxed">
            Order <strong>SM/2026/12/SIM-2</strong> (<code>PO-SIM-PO-002</code>)
            — <em>PT Karya Telekomunikasi Bandung</em> · 5 units{" "}
            <strong>Switch Cisco Catalyst 2960-X 24P</strong> (only 2 in stock,
            short 3) + installation service.
          </p>
          <div className="p-t11 p-muted flex flex-wrap items-center gap-1.5 pt-0.5">
            <CheckCircle
              size={13}
              weight="fill"
              style={{ color: "var(--p-accent)" }}
              aria-hidden="true"
            />
            <span>
              Receive Client PO → Step 6 (Supplier PO) → Step 7 (Receive &amp;
              QC OK) → Step 8 (DO) → Step 9 (BAST + BASP) → Invoice &amp; Paid →{" "}
              <strong>Step 13 Pay Supplier</strong> → COMPLETED
            </span>
          </div>
        </article>
      </div>

      {/* New Capabilities Highlights */}
      <section className="p-card grid grid-cols-1 gap-4 p-4 md:grid-cols-3">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5">
            <Package
              size={15}
              style={{ color: "var(--p-accent)" }}
              aria-hidden="true"
            />
            <p className="p-t13 p-ink font-semibold">
              Default Sell Price &amp; Currency Formatting
            </p>
          </div>
          <p className="p-t12 p-charcoal leading-relaxed">
            Edit Default Sell Price inline in{" "}
            <strong>Inventory / Warehouse</strong> or on a Supplier PO. Picking
            an item auto-fills prices across Quotation &amp; Invoice forms with
            live dot-thousand formatting (<code>1.500.000</code>).
          </p>
        </div>

        <div className="space-y-1">
          <div className="flex items-center gap-1.5">
            <FileText
              size={15}
              style={{ color: "var(--p-accent)" }}
              aria-hidden="true"
            />
            <p className="p-t13 p-ink font-semibold">
              Contract Clients &amp; Handover Docs
            </p>
          </div>
          <p className="p-t12 p-charcoal leading-relaxed">
            <strong>Contract</strong> clients (such as{" "}
            <em>INDONESIA COMNET PLUS, PT</em> and{" "}
            <em>PT Nusantara Fiber Mandiri</em>) support{" "}
            <strong>+ Create Invoice</strong> directly without Quotation. BAST
            &amp; BASP certificates auto-generate at Step 9.
          </p>
        </div>

        <div className="space-y-1">
          <div className="flex items-center gap-1.5">
            <Wallet
              size={15}
              style={{ color: "var(--p-accent)" }}
              aria-hidden="true"
            />
            <p className="p-t13 p-ink font-semibold">
              Manual Cash In &amp; Cash Out
            </p>
          </div>
          <p className="p-t12 p-charcoal leading-relaxed">
            Finance includes <strong>+ Add Cash In</strong> and{" "}
            <strong>+ Add Cash Out</strong> forms (preset operational
            categories) merged directly into totals with{" "}
            <strong>Manual</strong> vs <strong>Project / PO</strong> source
            badges.
          </p>
        </div>
      </section>
    </div>
  );
}
