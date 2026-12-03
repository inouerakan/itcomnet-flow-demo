"use client";

import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  Briefcase,
  CheckCircle,
  Receipt,
  Target,
} from "@phosphor-icons/react";
import {
  computeSalesPersonDetail,
  formatCompactIdr,
  formatIdr,
  formatPercent,
  getInvoiceStatusMeta,
  type InvoiceRecord,
  type PortalData,
} from "@/lib/portal/data";
import { PORTAL_EASE, PORTAL_STAGGER_CONTAINER, PORTAL_STAGGER_ITEM, m } from "./PortalMotion";
import { getEnglishInvoiceStatusLabel, InvoiceStatusLegend, NumberedPagination } from "./PortalSubViews";
import { SalesActivityChart } from "./SalesCharts";

interface SalesDetailViewProps {
  data: PortalData;
  salesPerson: string;
  onOpenInvoicesForSales: (salesPerson: string) => void;
  onSelectInvoice?: (invoice: InvoiceRecord) => void;
}

export function SalesDetailView({
  data,
  salesPerson,
  onOpenInvoicesForSales,
  onSelectInvoice,
}: SalesDetailViewProps) {
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);
  const [recentPage, setRecentPage] = useState(1);
  const recentPageSize = 5;

  const detail = useMemo(
    () => computeSalesPersonDetail(data, salesPerson, selectedMonth),
    [data, salesPerson, selectedMonth]
  );

  const recentTotalPages = Math.max(
    1,
    Math.ceil(detail.recentInvoices.length / recentPageSize)
  );
  const safeRecentPage = Math.min(recentPage, recentTotalPages);
  const visibleRecentInvoices = detail.recentInvoices.slice(
    (safeRecentPage - 1) * recentPageSize,
    safeRecentPage * recentPageSize
  );

  const ringRadius = 38;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringClamped = Math.min(1, Math.max(0, detail.ytdProgress));
  const ringOffset = ringCircumference * (1 - ringClamped);

  const nettCompact = formatCompactIdr(detail.totalNettSales);
  const targetCompact = formatCompactIdr(detail.targetForScope);
  const cashInCompact = formatCompactIdr(detail.totalCashIn);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left/Center Main Area */}
        <div className="space-y-4 lg:col-span-8">
          {/* Upper Row: Profile Card (5 cols) + 2 Metric Cards & Project Strip (7 cols) */}
          <m.div
            variants={PORTAL_STAGGER_CONTAINER}
            initial="hidden"
            animate="visible"
            className="grid grid-cols-1 gap-4 md:grid-cols-12"
          >
            {/* Profile Card */}
            <m.section
              variants={PORTAL_STAGGER_ITEM}
              aria-label="Profil sales"
              className="p-card-mesh flex flex-col items-center justify-between p-5 text-center md:col-span-5"
            >
              <div className="flex w-full items-center justify-between">
                <span className="p-t13 p-ink font-semibold">Profile</span>
                <span
                  className="p-chip"
                  style={{ backgroundColor: "var(--p-surface)" }}
                >
                  {detail.division}
                </span>
              </div>

              {/* Avatar with circular target progress ring */}
              <div className="my-4 flex flex-col items-center">
                <div className="relative flex h-24 w-24 items-center justify-center">
                  <svg
                    viewBox="0 0 92 92"
                    className="h-full w-full -rotate-90"
                    aria-hidden="true"
                  >
                    <circle
                      cx="46"
                      cy="46"
                      r={ringRadius}
                      fill="none"
                      stroke="var(--p-bg)"
                      strokeWidth="5"
                    />
                    <m.circle
                      cx="46"
                      cy="46"
                      r={ringRadius}
                      fill="none"
                      stroke="var(--p-accent)"
                      strokeWidth="5"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      initial={{ strokeDashoffset: ringCircumference }}
                      animate={{ strokeDashoffset: ringOffset }}
                      transition={{ duration: 0.45, ease: PORTAL_EASE }}
                    />
                  </svg>
                  <div
                    className="p-t18 p-ink absolute flex h-16 w-16 items-center justify-center font-bold"
                    style={{
                      borderRadius: "9999px",
                      backgroundColor: "var(--p-surface)",
                      border: "1px solid var(--p-border)",
                    }}
                  >
                    {detail.initials}
                  </div>
                </div>
                <p className="p-t14 p-ink mt-2.5 font-semibold">
                  {detail.salesPerson}
                </p>
                <p className="p-t11 p-muted">Sales · {detail.division} Division</p>
              </div>

              {/* 3 compact stat chips */}
              <div className="grid w-full grid-cols-3 gap-2">
                <div className="p-stat-frosted py-2 text-center">
                  <p className="p-t12 p-ink font-bold tabular-nums">
                    {detail.invoiceCount}
                  </p>
                  <p className="p-t10 p-muted">Invoices</p>
                </div>
                <div className="p-stat-frosted py-2 text-center">
                  <p className="p-t12 p-ink font-bold tabular-nums">
                    {detail.activeMonthsCount}
                  </p>
                  <p className="p-t10 p-muted">Active Mos</p>
                </div>
                <div className="p-stat-frosted py-2 text-center">
                  <p className="p-t12 p-ink font-bold tabular-nums">
                    {detail.uniqueClientsCount}
                  </p>
                  <p className="p-t10 p-muted">Clients</p>
                </div>
              </div>

              <div
                className="mt-3 flex w-full items-center justify-between border-t pt-3"
                style={{ borderColor: "var(--p-border)" }}
              >
                <span className="p-t11 p-muted">Monthly Target</span>
                <span className="p-t12 p-ink font-semibold tabular-nums">
                  {detail.monthlyTarget > 0 ? formatIdr(detail.monthlyTarget) : "—"}
                </span>
              </div>
            </m.section>

            {/* Right 2 Percentage Cards + Tracked Projects Strip */}
            <m.div
              variants={PORTAL_STAGGER_ITEM}
              className="flex flex-col justify-between gap-4 md:col-span-7"
            >
              <div className="grid flex-1 grid-cols-1 gap-4 sm:grid-cols-2">
                {/* Metric A: Target Progress */}
                <article className="p-card flex flex-col justify-between p-5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="p-t13 p-ink font-medium">
                      Target Realization{" "}
                      {detail.activeMonthLabel ? detail.activeMonthLabel : "YTD"}
                    </p>
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center"
                      style={{
                        borderRadius: "10px",
                        backgroundColor: "var(--p-heat-1)",
                        color: "var(--p-accent-hover)",
                      }}
                      aria-hidden="true"
                    >
                      <Target size={16} weight="bold" />
                    </span>
                  </div>

                  <div className="mt-4">
                    <p className="p-t32 p-ink font-bold tabular-nums">
                      {formatPercent(detail.ytdProgress)}
                    </p>
                    <p className="p-t11 p-muted mt-1.5 tabular-nums">
                      {nettCompact.prefix}
                      {nettCompact.main}
                      {nettCompact.suffix} of {targetCompact.prefix}
                      {targetCompact.main}
                      {targetCompact.suffix}
                    </p>
                  </div>
                </article>

                {/* Metric B: Cash In Ratio */}
                <article className="p-card flex flex-col justify-between p-5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="p-t13 p-ink font-medium">Cash In (Received)</p>
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center"
                      style={{
                        borderRadius: "10px",
                        backgroundColor: "var(--p-status-ok-bg)",
                        color: "var(--p-status-ok-text)",
                      }}
                      aria-hidden="true"
                    >
                      <CheckCircle size={16} weight="bold" />
                    </span>
                  </div>

                  <div className="mt-4">
                    <p className="p-t32 p-ink font-bold tabular-nums">
                      {formatPercent(detail.collectionRate)}
                    </p>
                    <p className="p-t11 p-muted mt-1.5 tabular-nums">
                      {cashInCompact.prefix}
                      {cashInCompact.main}
                      {cashInCompact.suffix} received from receivables
                    </p>
                  </div>
                </article>
              </div>

              {/* Trackers/Projects Horizontal Strip */}
              <div className="p-card flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                <div className="flex items-center gap-2.5">
                  <Briefcase
                    size={16}
                    style={{ color: "var(--p-muted)" }}
                    aria-hidden="true"
                  />
                  <div>
                    <p className="p-t12 p-ink font-semibold">Handled Projects</p>
                    <p className="p-t10 p-muted">
                      {detail.projects.length} project categories recorded
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {detail.projects.slice(0, 4).map((proj) => (
                    <span key={proj.projectName} className="p-chip">
                      {proj.projectName}
                    </span>
                  ))}
                </div>
              </div>
            </m.div>
          </m.div>

          {/* Bottom Full-Width Graph using SalesActivityChart (Image 5 style!) */}
          <SalesActivityChart
            bars={detail.monthlyBars}
            avgMonthlySales={detail.avgMonthlySales}
            totalNettSales={detail.totalNettSales}
            peakMonthLabel={detail.peakMonthLabel}
            selectedMonth={selectedMonth}
            activeMonthLabel={detail.activeMonthLabel}
            onSelectMonth={setSelectedMonth}
            compact
          />
        </div>

        {/* Right Column (4 cols): Recent Invoices + Project/Client Progress Bars */}
        <div className="space-y-4 lg:col-span-4">
          {/* Top Right Card: Recent Invoices (mirrors My meetings) */}
          <section
            aria-label="Recent sales transactions"
            className="p-card overflow-hidden"
          >
            <div className="p-5 pb-3">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 className="p-t14 p-ink font-semibold">Recent Transactions</h3>
                <span className="p-chip">{detail.invoiceCount} Inv</span>
              </div>

              <div className="space-y-1.5">
                {visibleRecentInvoices.map((inv, idx) => {
                  const statusMeta = getInvoiceStatusMeta(inv);
                  return (
                    <button
                      key={`${inv.invNo}-${idx}`}
                      type="button"
                      title={`Status: ${getEnglishInvoiceStatusLabel(statusMeta.label)}`}
                      onClick={() => onSelectInvoice?.(inv)}
                      className={[
                        "p-list-row flex w-full items-center justify-between gap-2.5 py-2 text-left",
                        onSelectInvoice ? "cursor-pointer" : "",
                        statusMeta.rowClass,
                      ]
                        .filter(Boolean)
                        .join(" ")}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className="flex h-7 w-7 shrink-0 items-center justify-center"
                          style={{
                            borderRadius: "9999px",
                            backgroundColor: "var(--p-bg)",
                            color: "var(--p-charcoal)",
                          }}
                          aria-hidden="true"
                        >
                          <Receipt size={13} />
                        </span>
                        <div className="min-w-0">
                          <p className="p-t12 p-ink truncate font-medium">
                            {inv.clientName}
                          </p>
                          <p className="p-t10 p-muted truncate tabular-nums">
                            {inv.invDate} · {inv.projectName || "General"}
                          </p>
                        </div>
                      </div>
                      <span className="p-t11 p-ink shrink-0 font-semibold tabular-nums">
                        {formatIdr(inv.nettSales)}
                      </span>
                    </button>
                  );
                })}
                {detail.recentInvoices.length === 0 && (
                  <p className="p-t12 p-muted py-6 text-center">
                    No transactions in this month.
                  </p>
                )}
              </div>

              <div
                className="mt-3 border-t pt-2.5"
                style={{ borderColor: "var(--p-border)" }}
              >
                <InvoiceStatusLegend compact />
              </div>

              <button
                type="button"
                onClick={() => onOpenInvoicesForSales(detail.salesPerson)}
                className="p-t12 p-charcoal mt-3 inline-flex w-full items-center justify-center gap-1 border-t pt-3 font-medium hover:underline"
                style={{ borderColor: "var(--p-border)" }}
              >
                <span>View all transactions</span>
                <ArrowUpRight size={13} aria-hidden="true" />
              </button>
            </div>

            <NumberedPagination
              currentPage={safeRecentPage}
              totalPages={recentTotalPages}
              summaryText={`Page ${safeRecentPage} / ${recentTotalPages}`}
              onPageChange={setRecentPage}
            />
          </section>

          {/* Bottom Right Card: Top Clients / Projects */}
          <section
            aria-label="Sales top clients"
            className="p-card p-5"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <div>
                <h3 className="p-t14 p-ink font-semibold">Top Clients</h3>
                <p className="p-t11 p-muted mt-0.5">
                  Revenue contribution per client entity
                </p>
              </div>
              <span className="p-chip">{detail.uniqueClientsCount} Clients</span>
            </div>

            <div className="space-y-3">
              {detail.topClients.map((client, idx) => {
                const share =
                  detail.totalNettSales > 0
                    ? client.totalNettSales / detail.totalNettSales
                    : 0;
                const widthPct = Math.min(100, Math.max(4, Math.round(share * 100)));
                return (
                  <div key={client.clientName} className="space-y-1.5">
                    <div className="p-t12 flex items-center justify-between gap-2">
                      <span className="p-ink truncate font-medium">
                        {client.clientName}
                      </span>
                      <span className="p-ink shrink-0 font-semibold tabular-nums">
                        {formatPercent(share)}
                      </span>
                    </div>
                    <div
                      className="h-2 w-full overflow-hidden"
                      style={{
                        backgroundColor: "var(--p-bar-bg)",
                        borderRadius: "9999px",
                      }}
                    >
                      <div
                        className="h-full"
                        style={{
                          width: `${widthPct}%`,
                          borderRadius: "9999px",
                          backgroundColor:
                            idx === 0 ? "var(--p-accent)" : "var(--p-heat-3)",
                        }}
                      />
                    </div>
                  </div>
                );
              })}
              {detail.topClients.length === 0 && (
                <p className="p-t12 p-muted py-6 text-center">
                  No client data for this period.
                </p>
              )}
            </div>
          </section>
        </div>
      </div>
  );
}
