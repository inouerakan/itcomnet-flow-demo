"use client";

import { CalendarBlank, Equals, X } from "@phosphor-icons/react";
import {
  DEFAULT_PERIOD_SCOPE,
  formatPeriodScopeLabel,
  type PeriodScope,
} from "@/lib/portal/data";

interface PeriodFilterBarProps {
  scope: PeriodScope;
  onChange: (next: PeriodScope) => void;
}

const MONTH_OPTIONS = [
  { key: "2026-01", label: "Jan 2026" },
  { key: "2026-02", label: "Feb 2026" },
  { key: "2026-03", label: "Mar 2026" },
  { key: "2026-04", label: "Apr 2026" },
  { key: "2026-05", label: "May 2026" },
  { key: "2026-06", label: "Jun 2026" },
  { key: "2026-07", label: "Jul 2026" },
  { key: "2026-08", label: "Aug 2026" },
  { key: "2026-09", label: "Sep 2026" },
  { key: "2026-10", label: "Oct 2026" },
  { key: "2026-11", label: "Nov 2026" },
  { key: "2026-12", label: "Dec 2026" },
] as const;

export function PeriodFilterBar({ scope, onChange }: PeriodFilterBarProps) {
  const activeLabel = formatPeriodScopeLabel(scope);
  const isFiltered = scope.preset !== "all";
  const customStart = scope.startDate ?? "2026-01-01";
  const customEnd = scope.endDate ?? "2026-12-31";
  const isSameCustomDay = customStart === customEnd;

  return (
    <div
      role="region"
      aria-label="Time period filter"
      className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border px-3.5 py-2.5"
      style={{
        borderColor: "var(--p-border)",
        backgroundColor: "var(--p-surface)",
      }}
    >
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="p-t11 p-charcoal inline-flex items-center gap-1.5 font-medium">
          <CalendarBlank size={14} className="p-muted" aria-hidden="true" />
          <span>Period</span>
        </span>

        <div className="p-filter-group" role="group" aria-label="Period presets">
          {(
            [
              { preset: "all", label: "All (2026)" },
              { preset: "q1", label: "Q1" },
              { preset: "q2", label: "Q2" },
              { preset: "q3", label: "Q3" },
              { preset: "q4", label: "Q4" },
              { preset: "custom", label: "Custom" },
            ] as const
          ).map((item) => (
            <button
              key={item.preset}
              type="button"
              data-active={scope.preset === item.preset}
              onClick={() => {
                if (item.preset === "custom") {
                  onChange({
                    preset: "custom",
                    startDate: scope.startDate || "2026-01-01",
                    endDate: scope.endDate || "2026-12-31",
                  });
                } else {
                  onChange({ preset: item.preset });
                }
              }}
              className="p-filter-pill cursor-pointer"
            >
              {item.label}
            </button>
          ))}
        </div>

        <label className="sr-only" htmlFor="portal-month-filter">
          Select month
        </label>
        <select
          id="portal-month-filter"
          value={scope.preset === "month" ? (scope.monthKey ?? "") : ""}
          onChange={(e) => {
            const val = e.target.value;
            if (!val) {
              onChange(DEFAULT_PERIOD_SCOPE);
            } else {
              onChange({ preset: "month", monthKey: val });
            }
          }}
          className="p-t11 p-ink cursor-pointer rounded-full border px-3 py-1 font-medium focus:outline-none"
          style={{
            borderColor:
              scope.preset === "month" ? "var(--p-accent)" : "var(--p-border)",
            backgroundColor: "var(--p-surface-subtle)",
          }}
        >
          <option value="">Pick Month…</option>
          {MONTH_OPTIONS.map((m) => (
            <option key={m.key} value={m.key}>
              {m.label}
            </option>
          ))}
        </select>

        {scope.preset === "custom" && (
          <div className="flex flex-wrap items-center gap-1.5">
            <label className="sr-only" htmlFor="portal-custom-start">
              Start date
            </label>
            <input
              id="portal-custom-start"
              type="date"
              value={scope.startDate ?? "2026-01-01"}
              onChange={(e) =>
                onChange({
                  preset: "custom",
                  startDate: e.target.value,
                  endDate: scope.endDate ?? "2026-12-31",
                })
              }
              className="p-t11 p-ink rounded-full border px-2.5 py-1 tabular-nums focus:outline-none"
              style={{
                borderColor: "var(--p-border)",
                backgroundColor: "var(--p-surface-subtle)",
              }}
            />
            <span className="p-t11 p-muted">to</span>
            <label className="sr-only" htmlFor="portal-custom-end">
              End date
            </label>
            <input
              id="portal-custom-end"
              type="date"
              value={customEnd}
              onChange={(e) =>
                onChange({
                  preset: "custom",
                  startDate: customStart,
                  endDate: e.target.value,
                })
              }
              className="p-t11 p-ink rounded-full border px-2.5 py-1 tabular-nums focus:outline-none"
              style={{
                borderColor: "var(--p-border)",
                backgroundColor: "var(--p-surface-subtle)",
              }}
            />
            <button
              type="button"
              onClick={() =>
                onChange({
                  preset: "custom",
                  startDate: customStart,
                  endDate: customStart,
                })
              }
              disabled={isSameCustomDay}
              data-active={isSameCustomDay}
              aria-label="Single day (use left date for both)"
              title="Set end date equal to start date (1 day)"
              className="p-filter-pill inline-flex cursor-pointer items-center gap-1 border transition-colors disabled:cursor-default"
              style={
                isSameCustomDay
                  ? { borderColor: "var(--p-ink)" }
                  : {
                      borderColor: "var(--p-border)",
                      backgroundColor: "var(--p-surface-subtle)",
                    }
              }
            >
              <Equals size={11} weight="bold" aria-hidden="true" />
              <span>1 Day</span>
            </button>
          </div>
        )}
      </div>

      {isFiltered && activeLabel && (
        <div className="flex items-center gap-2">
          <span className="p-chip tabular-nums">{activeLabel}</span>
          <button
            type="button"
            onClick={() => onChange(DEFAULT_PERIOD_SCOPE)}
            className="p-btn-sm inline-flex cursor-pointer items-center gap-1"
            aria-label="Reset period filter"
          >
            <X size={11} weight="bold" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      )}
    </div>
  );
}
