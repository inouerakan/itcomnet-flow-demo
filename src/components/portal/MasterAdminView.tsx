"use client";

import { useRef, useState } from "react";
import {
  ArrowCounterClockwise,
  Buildings,
  Check,
  DownloadSimple,
  Plus,
  SlidersHorizontal,
  Trash,
  UploadSimple,
  Users,
  WarningCircle,
} from "@phosphor-icons/react";
import { formatIdr } from "@/lib/portal/data";
import {
  distributeEvenly,
  DIVISION_NAMES,
  masterAdminConfigSchema,
  MONTH_KEYS,
  type DivisionName,
  type MasterAdminConfig,
  type SalesQuotaConfig,
} from "@/lib/portal/master-admin";

type AdminSection = "company" | "people" | "references";

const MONTH_LABELS: Record<(typeof MONTH_KEYS)[number], string> = {
  "01": "Jan",
  "02": "Feb",
  "03": "Mar",
  "04": "Apr",
  "05": "Mei",
  "06": "Jun",
  "07": "Jul",
  "08": "Agu",
  "09": "Sep",
  "10": "Okt",
  "11": "Nov",
  "12": "Des",
};

const DIVISION_LABELS: Record<DivisionName, string> = {
  ICT: "ICT",
  MS: "Managed Service (MS)",
  FOA: "FOA",
};

interface MasterAdminViewProps {
  config: MasterAdminConfig;
  seedSalesQuotas: Array<{
    salesPerson: string;
    division: DivisionName;
    annualTarget: number;
  }>;
  onChange: (next: MasterAdminConfig) => void;
  onReset: () => void;
}

export function MasterAdminView({
  config,
  seedSalesQuotas,
  onChange,
  onReset,
}: MasterAdminViewProps) {
  const [section, setSection] = useState<AdminSection>("company");
  const [newSalesName, setNewSalesName] = useState("");
  const [newSalesDivision, setNewSalesDivision] = useState<DivisionName>("ICT");
  const [newSalesTarget, setNewSalesTarget] = useState<number>(1_000_000_000);
  const [newSignatory, setNewSignatory] = useState("");
  const [newTerm, setNewTerm] = useState("");
  const [feedback, setFeedback] = useState<{
    kind: "ok" | "error";
    text: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const divisionTotal = DIVISION_NAMES.reduce(
    (sum, div) => sum + (config.divisionTargets[div] ?? 0),
    0
  );
  const divisionDelta = divisionTotal - config.companyAnnualTarget;

  const monthlyTotal = MONTH_KEYS.reduce(
    (sum, key) => sum + (config.monthlyTargets[key] ?? 0),
    0
  );
  const monthlyDelta = monthlyTotal - config.companyAnnualTarget;

  const activeQuotaTotal = config.salesQuotas
    .filter((q) => q.active)
    .reduce((sum, q) => sum + q.annualTarget, 0);

  const missingSalesQuotas = seedSalesQuotas.filter(
    (seed) =>
      !config.salesQuotas.some(
        (q) => q.salesPerson.toLowerCase() === seed.salesPerson.toLowerCase()
      )
  );

  function updateQuota(index: number, patch: Partial<SalesQuotaConfig>) {
    const nextQuotas = config.salesQuotas.map((item, idx) =>
      idx === index ? { ...item, ...patch } : item
    );
    onChange({ ...config, salesQuotas: nextQuotas });
  }

  function removeQuota(index: number) {
    onChange({
      ...config,
      salesQuotas: config.salesQuotas.filter((_, idx) => idx !== index),
    });
  }

  function handleAddSalesQuota(e: React.FormEvent) {
    e.preventDefault();
    const cleanName = newSalesName.trim();
    if (!cleanName) {
      setFeedback({ kind: "error", text: "Nama sales wajib diisi." });
      return;
    }
    const exists = config.salesQuotas.some(
      (q) => q.salesPerson.toLowerCase() === cleanName.toLowerCase()
    );
    if (exists) {
      setFeedback({
        kind: "error",
        text: `${cleanName} sudah ada di daftar target.`,
      });
      return;
    }
    onChange({
      ...config,
      salesQuotas: [
        ...config.salesQuotas,
        {
          salesPerson: cleanName,
          division: newSalesDivision,
          annualTarget: Math.max(0, Math.round(newSalesTarget)),
          active: true,
        },
      ],
    });
    setNewSalesName("");
    setFeedback({ kind: "ok", text: `Target ${cleanName} ditambahkan.` });
  }

  function handleSyncKnownSales() {
    if (missingSalesQuotas.length === 0) return;
    const added: SalesQuotaConfig[] = missingSalesQuotas.map((seed) => ({
      salesPerson: seed.salesPerson,
      division: seed.division,
      annualTarget: seed.annualTarget,
      active: true,
    }));
    onChange({
      ...config,
      salesQuotas: [...config.salesQuotas, ...added],
    });
    setFeedback({
      kind: "ok",
      text: `${added.length} sales ditarik beserta divisi & target bawaan.`,
    });
  }

  function handleExportJson() {
    const blob = new Blob([JSON.stringify(config, null, 2)], {
      type: "application/json;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `itcom-master-admin-${config.fiscalYear}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  async function handleImportJson(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const parsed = masterAdminConfigSchema.safeParse(
        JSON.parse(await file.text())
      );
      if (!parsed.success) {
        setFeedback({
          kind: "error",
          text: "Struktur JSON tidak sesuai skema master admin.",
        });
        return;
      }
      onChange(parsed.data);
      setFeedback({ kind: "ok", text: `Konfigurasi dari ${file.name} dimuat.` });
    } catch {
      setFeedback({ kind: "error", text: "File JSON gagal dibaca." });
    }
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="p-card flex flex-wrap items-center justify-between gap-3 p-4">
        <div
          className="p-seg-tabs"
          role="tablist"
          aria-label="Master admin sections"
        >
          <button
            type="button"
            role="tab"
            aria-selected={section === "company"}
            data-active={section === "company"}
            onClick={() => setSection("company")}
            className="p-seg-tab inline-flex items-center gap-1.5"
          >
            <Buildings size={14} aria-hidden="true" />
            <span>Target Perusahaan</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={section === "people"}
            data-active={section === "people"}
            onClick={() => setSection("people")}
            className="p-seg-tab inline-flex items-center gap-1.5"
          >
            <Users size={14} aria-hidden="true" />
            <span>Target Per Orang ({config.salesQuotas.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={section === "references"}
            data-active={section === "references"}
            onClick={() => setSection("references")}
            className="p-seg-tab inline-flex items-center gap-1.5"
          >
            <SlidersHorizontal size={14} aria-hidden="true" />
            <span>Referensi &amp; Pajak</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportJson}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="p-btn-discard inline-flex cursor-pointer items-center gap-1.5"
          >
            <UploadSimple size={14} aria-hidden="true" />
            <span>Import JSON</span>
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="p-btn-discard inline-flex cursor-pointer items-center gap-1.5"
          >
            <DownloadSimple size={14} aria-hidden="true" />
            <span>Export JSON</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onReset();
              setFeedback({
                kind: "ok",
                text: "Konfigurasi dikembalikan ke nilai bawaan.",
              });
            }}
            className="p-btn-discard inline-flex cursor-pointer items-center gap-1.5"
          >
            <ArrowCounterClockwise size={14} aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role={feedback.kind === "error" ? "alert" : "status"}
          className="p-t12 flex items-center gap-2 px-4 py-3 font-medium"
          style={{
            borderRadius: "12px",
            backgroundColor:
              feedback.kind === "ok"
                ? "var(--p-status-ok-bg)"
                : "var(--p-surface-subtle)",
            border: `1px solid ${
              feedback.kind === "ok"
                ? "var(--p-status-ok-border)"
                : "var(--p-accent)"
            }`,
            color:
              feedback.kind === "ok"
                ? "var(--p-status-ok-text)"
                : "var(--p-accent)",
          }}
        >
          {feedback.kind === "ok" ? (
            <Check size={15} weight="bold" aria-hidden="true" />
          ) : (
            <WarningCircle size={15} weight="fill" aria-hidden="true" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {section === "company" && (
        <div className="grid gap-4 lg:grid-cols-12">
          <section className="p-card space-y-4 p-5 lg:col-span-5">
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="ma-fy"
                  className="p-t12 p-ink mb-1 block font-semibold"
                >
                  Tahun Buku
                </label>
                <input
                  id="ma-fy"
                  type="number"
                  min={2020}
                  max={2099}
                  value={config.fiscalYear}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      fiscalYear: Number(e.target.value) || 2026,
                    })
                  }
                  className="p-field-pill tabular-nums"
                />
              </div>
              <div className="col-span-2">
                <label
                  htmlFor="ma-company-target"
                  className="p-t12 p-ink mb-1 block font-semibold"
                >
                  Target Tahunan Perusahaan (Rp)
                </label>
                <input
                  id="ma-company-target"
                  type="number"
                  min={0}
                  step={50_000_000}
                  value={config.companyAnnualTarget}
                  onChange={(e) =>
                    onChange({
                      ...config,
                      companyAnnualTarget: Math.max(
                        0,
                        Math.round(Number(e.target.value) || 0)
                      ),
                    })
                  }
                  className="p-field-pill text-right tabular-nums"
                />
                <p className="p-t11 p-muted p-mono mt-1 text-right">
                  {formatIdr(config.companyAnnualTarget)}
                </p>
              </div>
            </div>

            <div
              className="space-y-3 border-t pt-4"
              style={{ borderColor: "var(--p-border)" }}
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="p-t13 p-ink font-semibold">Target by Division</h2>
                <span
                  className="p-t11 p-mono font-medium"
                  style={{
                    color:
                      divisionDelta === 0
                        ? "var(--p-status-ok-text)"
                        : "var(--p-accent)",
                  }}
                >
                  {divisionDelta === 0
                    ? "100% Match"
                    : `Variance ${formatIdr(divisionDelta)}`}
                </span>
              </div>

              {DIVISION_NAMES.map((div) => (
                <div key={div} className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={`ma-div-${div}`}
                      className="p-t12 p-charcoal font-medium"
                    >
                      {DIVISION_LABELS[div]}
                    </label>
                    <span className="p-t11 p-muted p-mono">
                      {formatIdr(config.divisionTargets[div] ?? 0)}
                    </span>
                  </div>
                  <input
                    id={`ma-div-${div}`}
                    type="number"
                    min={0}
                    step={50_000_000}
                    value={config.divisionTargets[div] ?? 0}
                    onChange={(e) =>
                      onChange({
                        ...config,
                        divisionTargets: {
                          ...config.divisionTargets,
                          [div]: Math.max(
                            0,
                            Math.round(Number(e.target.value) || 0)
                          ),
                        },
                      })
                    }
                    className="p-field-pill text-right tabular-nums"
                  />
                </div>
              ))}
            </div>
          </section>

          <section className="p-card space-y-4 p-5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="p-t14 p-ink font-semibold">
                  Monthly Target Distribution ({config.fiscalYear})
                </h2>
                <p
                  className="p-t11 p-mono mt-0.5"
                  style={{
                    color:
                      monthlyDelta === 0
                        ? "var(--p-muted)"
                        : "var(--p-accent)",
                  }}
                >
                  12-Month Total: {formatIdr(monthlyTotal)}
                  {monthlyDelta !== 0
                    ? ` (variance ${formatIdr(monthlyDelta)})`
                    : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...config,
                    monthlyTargets: distributeEvenly(
                      config.companyAnnualTarget
                    ),
                  })
                }
                className="p-btn-sm cursor-pointer font-medium"
              >
                Split Evenly (12 Months)
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {MONTH_KEYS.map((key) => {
                const value = config.monthlyTargets[key] ?? 0;
                return (
                  <div
                    key={key}
                    className="rounded-xl border p-3"
                    style={{
                      borderColor: "var(--p-border)",
                      backgroundColor: "var(--p-surface-subtle)",
                    }}
                  >
                    <label
                      htmlFor={`ma-month-${key}`}
                      className="p-t11 p-muted mb-1 block font-semibold"
                    >
                      {MONTH_LABELS[key]} {config.fiscalYear}
                    </label>
                    <input
                      id={`ma-month-${key}`}
                      type="number"
                      min={0}
                      step={25_000_000}
                      value={value}
                      onChange={(e) =>
                        onChange({
                          ...config,
                          monthlyTargets: {
                            ...config.monthlyTargets,
                            [key]: Math.max(
                              0,
                              Math.round(Number(e.target.value) || 0)
                            ),
                          },
                        })
                      }
                      className="p-field-pill text-right tabular-nums"
                    />
                    <p className="p-t10 p-muted p-mono mt-1 text-right">
                      {formatIdr(value)}
                    </p>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {section === "people" && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddSalesQuota}
            className="p-card grid grid-cols-1 items-end gap-3 p-5 md:grid-cols-12"
          >
            <div className="md:col-span-4">
              <label
                htmlFor="ma-sales-name"
                className="p-t12 p-ink mb-1 block font-semibold"
              >
                Sales Name
              </label>
              <input
                id="ma-sales-name"
                type="text"
                value={newSalesName}
                onChange={(e) => setNewSalesName(e.target.value)}
                placeholder="Full name or nickname"
                className="p-field-pill"
              />
            </div>

            <div className="md:col-span-3">
              <label
                htmlFor="ma-sales-div"
                className="p-t12 p-ink mb-1 block font-semibold"
              >
                Primary Division
              </label>
              <select
                id="ma-sales-div"
                value={newSalesDivision}
                onChange={(e) =>
                  setNewSalesDivision(e.target.value as DivisionName)
                }
                className="p-field-pill"
              >
                {DIVISION_NAMES.map((div) => (
                  <option key={div} value={div}>
                    {DIVISION_LABELS[div]}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label
                htmlFor="ma-sales-target"
                className="p-t12 p-ink mb-1 block font-semibold"
              >
                Annual Target (Rp)
              </label>
              <input
                id="ma-sales-target"
                type="number"
                min={0}
                step={50_000_000}
                value={newSalesTarget}
                onChange={(e) =>
                  setNewSalesTarget(
                    Math.max(0, Math.round(Number(e.target.value) || 0))
                  )
                }
                className="p-field-pill text-right tabular-nums"
              />
            </div>

            <div className="md:col-span-2">
              <button
                type="submit"
                className="p-btn-save w-full cursor-pointer justify-center"
              >
                <Plus size={14} weight="bold" aria-hidden="true" />
                <span>Add</span>
              </button>
            </div>
          </form>

          <section className="p-card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 p-5 pb-3">
              <div>
                <h2 className="p-t14 p-ink font-semibold">
                  Active Sales Quotas
                </h2>
                <p className="p-t11 p-muted p-mono mt-0.5">
                  Total active quota: {formatIdr(activeQuotaTotal)} vs company
                  target {formatIdr(config.companyAnnualTarget)}
                </p>
              </div>
              {missingSalesQuotas.length > 0 && (
                <button
                  type="button"
                  onClick={handleSyncKnownSales}
                  className="p-btn-sm cursor-pointer font-medium"
                >
                  Import {missingSalesQuotas.length} names from invoices
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr
                    className="p-table-head border-y"
                    style={{ borderColor: "var(--p-border)" }}
                  >
                    <th className="px-4 py-2.5 font-medium">Sales</th>
                    <th className="px-4 py-2.5 font-medium">Division</th>
                    <th className="px-4 py-2.5 text-right font-medium">
                      Annual Target (Rp)
                    </th>
                    <th className="px-4 py-2.5 font-medium">Status</th>
                    <th className="px-4 py-2.5 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="p-table-body">
                  {config.salesQuotas.map((row, idx) => (
                    <tr key={row.salesPerson}>
                      <td className="p-t12 p-ink px-4 py-2.5 font-medium">
                        {row.salesPerson}
                      </td>
                      <td className="px-4 py-2.5">
                        <select
                          aria-label={`Division ${row.salesPerson}`}
                          value={row.division}
                          onChange={(e) =>
                            updateQuota(idx, {
                              division: e.target.value as DivisionName,
                            })
                          }
                          className="p-field-pill"
                        >
                          {DIVISION_NAMES.map((div) => (
                            <option key={div} value={div}>
                              {DIVISION_LABELS[div]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <input
                          aria-label={`Target ${row.salesPerson}`}
                          type="number"
                          min={0}
                          step={50_000_000}
                          value={row.annualTarget}
                          onChange={(e) =>
                            updateQuota(idx, {
                              annualTarget: Math.max(
                                0,
                                Math.round(Number(e.target.value) || 0)
                              ),
                            })
                          }
                          className="p-field-pill max-w-[200px] text-right tabular-nums"
                        />
                      </td>
                      <td className="px-4 py-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            updateQuota(idx, { active: !row.active })
                          }
                          className="p-chip cursor-pointer"
                        >
                          {row.active ? "Active" : "Inactive"}
                        </button>
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => removeQuota(idx)}
                          aria-label={`Remove ${row.salesPerson}`}
                          className="p-muted inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full hover:text-inherit"
                        >
                          <Trash size={14} aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {config.salesQuotas.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="p-t12 p-muted px-4 py-10 text-center"
                      >
                        No individual quotas yet. Add manually or import from
                        invoice history.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {section === "references" && (
        <div className="grid gap-4 lg:grid-cols-3">
          {/* Signatories */}
          <section className="p-card space-y-3 p-5">
            <h2 className="p-t14 p-ink font-semibold">Penanda Tangan (TTD)</h2>
            <div className="flex gap-2">
              <input
                type="text"
                value={newSignatory}
                onChange={(e) => setNewSignatory(e.target.value)}
                placeholder="Mis. Yuzda Aulia Azhar, S.E"
                className="p-field-pill"
              />
              <button
                type="button"
                onClick={() => {
                  const val = newSignatory.trim();
                  if (!val || config.signatories.includes(val)) return;
                  onChange({
                    ...config,
                    signatories: [...config.signatories, val],
                  });
                  setNewSignatory("");
                }}
                className="p-btn-save shrink-0 cursor-pointer"
              >
                <Plus size={14} weight="bold" aria-hidden="true" />
              </button>
            </div>
            <ul className="space-y-1.5">
              {config.signatories.map((name) => (
                <li
                  key={name}
                  className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2"
                  style={{ borderColor: "var(--p-border)" }}
                >
                  <span className="p-t12 p-ink truncate">{name}</span>
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        ...config,
                        signatories: config.signatories.filter((n) => n !== name),
                      })
                    }
                    aria-label={`Hapus ${name}`}
                    className="p-muted cursor-pointer"
                  >
                    <Trash size={13} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </section>

          {/* Payment Terms */}
          <section className="p-card space-y-3 p-5">
            <h2 className="p-t14 p-ink font-semibold">Termin Pembayaran</h2>
            <div className="flex gap-2">
              <input
                type="text"
                value={newTerm}
                onChange={(e) => setNewTerm(e.target.value)}
                placeholder="Mis. 60 Days"
                className="p-field-pill"
              />
              <button
                type="button"
                onClick={() => {
                  const val = newTerm.trim();
                  if (!val || config.paymentTerms.includes(val)) return;
                  onChange({
                    ...config,
                    paymentTerms: [...config.paymentTerms, val],
                  });
                  setNewTerm("");
                }}
                className="p-btn-save shrink-0 cursor-pointer"
              >
                <Plus size={14} weight="bold" aria-hidden="true" />
              </button>
            </div>
            <ul className="space-y-1.5">
              {config.paymentTerms.map((term) => (
                <li
                  key={term}
                  className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2"
                  style={{ borderColor: "var(--p-border)" }}
                >
                  <span className="p-t12 p-ink truncate">{term}</span>
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        ...config,
                        paymentTerms: config.paymentTerms.filter(
                          (t) => t !== term
                        ),
                      })
                    }
                    aria-label={`Hapus ${term}`}
                    className="p-muted cursor-pointer"
                  >
                    <Trash size={13} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </section>

          {/* Default Taxes */}
          <section className="p-card space-y-3 p-5">
            <h2 className="p-t14 p-ink font-semibold">Default Pajak Faktur</h2>
            <div>
              <label
                htmlFor="ma-ppn"
                className="p-t12 p-ink mb-1 block font-semibold"
              >
                PPN Default (%)
              </label>
              <input
                id="ma-ppn"
                type="number"
                min={0}
                max={100}
                step={0.5}
                value={config.defaultPpnPercent}
                onChange={(e) =>
                  onChange({
                    ...config,
                    defaultPpnPercent: Math.min(
                      100,
                      Math.max(0, Number(e.target.value) || 0)
                    ),
                  })
                }
                className="p-field-pill text-right tabular-nums"
              />
            </div>
            <div>
              <label
                htmlFor="ma-pph"
                className="p-t12 p-ink mb-1 block font-semibold"
              >
                PPh Default (%)
              </label>
              <input
                id="ma-pph"
                type="number"
                min={0}
                max={100}
                step={0.5}
                value={config.defaultPphPercent}
                onChange={(e) =>
                  onChange({
                    ...config,
                    defaultPphPercent: Math.min(
                      100,
                      Math.max(0, Number(e.target.value) || 0)
                    ),
                  })
                }
                className="p-field-pill text-right tabular-nums"
              />
            </div>
          </section>
        </div>
      )}
    </div>
  );
}