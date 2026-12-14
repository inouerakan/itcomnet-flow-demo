"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, Check } from "@phosphor-icons/react";

type LocationMode = "Office" | "On-Site" | "Remote";
type AttendanceStep = "idle" | "checked-in" | "checked-out";

const STAFF = {
  initials: "BO",
  name: "Bono",
  division: "ICT",
  role: "Senior Account Executive",
};

const WEEK_DAYS = [
  { label: "MON", date: "09", status: "done" },
  { label: "TUE", date: "10", status: "done" },
  { label: "WED", date: "11", status: "done" },
  { label: "THU", date: "12", status: "done" },
  { label: "FRI", date: "13", status: "done" },
  { label: "SAT", date: "14", status: "today" },
  { label: "SUN", date: "15", status: "upcoming" },
] as const;

export default function PresensiPage() {
  const [mode, setMode] = useState<LocationMode>("Office");
  const [siteNote, setSiteNote] = useState("");
  const [step, setStep] = useState<AttendanceStep>("idle");

  function handleAction() {
    if (step === "idle") {
      setStep("checked-in");
      return;
    }
    if (step === "checked-in") {
      setStep("checked-out");
    }
  }

  return (
    <div
      className="flex min-h-dvh flex-col items-center justify-center px-4 py-10"
      style={{
        backgroundColor: "var(--p-bg, #f6f6f7)",
        color: "var(--p-ink, #111827)",
      }}
    >
      <div className="w-full max-w-[380px] space-y-3.5">
        {/* Card 1: Minimalist Check-In / Check-Out Card */}
        <main
          className="rounded-[28px] border px-6 pt-7 pb-6 text-center shadow-[0_10px_30px_rgba(17,24,39,0.04)]"
          style={{
            backgroundColor: "var(--p-surface, #ffffff)",
            borderColor: "var(--p-border, #e5e7eb)",
          }}
        >
          {/* Avatar Circle */}
          <div
            className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border text-sm font-bold tracking-tight"
            style={{
              backgroundColor: "rgba(249, 115, 22, 0.08)",
              borderColor: "rgba(249, 115, 22, 0.22)",
              color: "#c2410c",
            }}
          >
            {STAFF.initials}
          </div>

          {/* Title & Subtitle */}
          <h1
            className="mt-4 text-[19px] font-bold tracking-tight"
            style={{ color: "var(--p-ink, #111827)" }}
          >
            {step === "idle"
              ? `Halo, ${STAFF.name}`
              : step === "checked-in"
                ? "Sudah Check-In"
                : "Shift Selesai"}
          </h1>

          <p
            className="mt-1 text-[13px] leading-relaxed tabular-nums"
            style={{ color: "var(--p-muted, #6b7280)" }}
          >
            {STAFF.division} · Sen, 14 Des 2026 ·{" "}
            {step === "checked-out" ? "17:05 WIB" : "07:58 WIB"}
          </p>

          {/* Compact Segmented Mode Pill */}
          {step === "idle" && (
            <div className="mt-5">
              <div
                className="inline-flex w-full rounded-full border p-1"
                style={{
                  backgroundColor: "var(--p-surface-subtle, #f9fafb)",
                  borderColor: "var(--p-border, #e5e7eb)",
                }}
                role="radiogroup"
                aria-label="Pilih lokasi kerja"
              >
                {(["Office", "On-Site", "Remote"] as LocationMode[]).map(
                  (item) => {
                    const active = mode === item;
                    return (
                      <button
                        key={item}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setMode(item)}
                        className="flex-1 cursor-pointer rounded-full py-1.5 text-xs font-semibold transition-all"
                        style={
                          active
                            ? {
                                backgroundColor: "rgba(249, 115, 22, 0.12)",
                                color: "#c2410c",
                              }
                            : {
                                color: "var(--p-muted, #6b7280)",
                              }
                        }
                      >
                        {item}
                      </button>
                    );
                  }
                )}
              </div>

              {mode === "On-Site" && (
                <input
                  type="text"
                  value={siteNote}
                  onChange={(e) => setSiteNote(e.target.value)}
                  placeholder="Nama klien / lokasi site..."
                  aria-label="Nama klien atau lokasi site"
                  className="mt-2.5 w-full rounded-full border px-4 py-2 text-center text-xs outline-none transition-colors focus:border-[#ea580c]"
                  style={{
                    backgroundColor: "var(--p-surface-subtle, #f9fafb)",
                    borderColor: "var(--p-border, #e5e7eb)",
                    color: "var(--p-ink, #111827)",
                  }}
                />
              )}
            </div>
          )}

          {/* Primary Pill CTA Button(s) */}
          <div className="mt-5">
            {step === "idle" && (
              <button
                type="button"
                onClick={handleAction}
                className="w-full cursor-pointer rounded-full py-3.5 text-[13px] font-semibold !text-white transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: "var(--p-accent, #ea580c)",
                  color: "#ffffff",
                }}
              >
                Check-In
              </button>
            )}

            {step === "checked-in" && (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleAction}
                  className="cursor-pointer rounded-full py-3 text-[13px] font-semibold !text-white transition-opacity hover:opacity-90"
                  style={{
                    backgroundColor: "var(--p-ink, #111827)",
                    color: "#ffffff",
                  }}
                >
                  Check-Out
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setStep("idle");
                    setSiteNote("");
                  }}
                  className="cursor-pointer rounded-full border py-3 text-[13px] font-semibold transition-colors"
                  style={{
                    backgroundColor: "var(--p-surface, #ffffff)",
                    borderColor: "var(--p-border, #e5e7eb)",
                    color: "var(--p-charcoal, #374151)",
                  }}
                >
                  Batal
                </button>
              </div>
            )}

            {step === "checked-out" && (
              <button
                type="button"
                onClick={() => {
                  setStep("idle");
                  setSiteNote("");
                }}
                className="w-full cursor-pointer rounded-full border py-3 text-[13px] font-semibold transition-colors"
                style={{
                  backgroundColor: "var(--p-surface-subtle, #f9fafb)",
                  borderColor: "var(--p-border, #e5e7eb)",
                  color: "var(--p-charcoal, #374151)",
                }}
              >
                Reset Tampilan
              </button>
            )}
          </div>

          {/* Subtle Bottom Caption */}
          <p
            className="mt-3.5 text-[11px] tabular-nums"
            style={{ color: "var(--p-muted, #6b7280)" }}
          >
            {step === "idle"
              ? `Shift 08:00 – 17:00 WIB · ${mode}`
              : step === "checked-in"
                ? `Masuk 07:58 WIB · ${mode}${siteNote.trim() ? ` (${siteNote.trim()})` : ""}`
                : `Durasi kerja 09j 07m · ${mode}`}
          </p>
        </main>

        {/* Card 2: Compact Weekly Presence Strip */}
        <section
          aria-label="Kehadiran minggu ini"
          className="rounded-[24px] border px-5 py-4 shadow-[0_10px_30px_rgba(17,24,39,0.03)]"
          style={{
            backgroundColor: "var(--p-surface, #ffffff)",
            borderColor: "var(--p-border, #e5e7eb)",
          }}
        >
          <div className="flex items-center justify-between">
            <div>
              <h2
                className="text-[14px] font-bold"
                style={{ color: "var(--p-ink, #111827)" }}
              >
                Kehadiran Minggu Ini
              </h2>
              <p
                className="text-[11px]"
                style={{ color: "var(--p-muted, #6b7280)" }}
              >
                Desember 2026
              </p>
            </div>
            <Link
              href="/portal"
              className="inline-flex items-center gap-0.5 text-[11px] font-medium transition-opacity hover:opacity-75"
              style={{ color: "var(--p-charcoal, #374151)" }}
            >
              <span>Portal</span>
              <ArrowUpRight size={12} aria-hidden="true" />
            </Link>
          </div>

          {/* 7-Day Circle Row */}
          <div className="mt-3.5 grid grid-cols-7 gap-1.5 text-center">
            {WEEK_DAYS.map((d) => {
              const isTodayDone = d.status === "today" && step !== "idle";
              const isDone = d.status === "done" || isTodayDone;
              const isTodayPending = d.status === "today" && step === "idle";

              return (
                <div key={d.label} className="flex flex-col items-center gap-1">
                  <span
                    className="text-[10px] font-medium"
                    style={{
                      color: isTodayPending
                        ? "#c2410c"
                        : "var(--p-muted, #6b7280)",
                    }}
                  >
                    {d.label}
                  </span>
                  <div
                    className="flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-semibold tabular-nums transition-colors"
                    style={
                      isDone
                        ? {
                            backgroundColor: "#f97316",
                            color: "#ffffff",
                          }
                        : isTodayPending
                          ? {
                              backgroundColor: "rgba(249, 115, 22, 0.08)",
                              border: "1.5px solid #f97316",
                              color: "#c2410c",
                            }
                          : {
                              backgroundColor:
                                "var(--p-surface-subtle, #f9fafb)",
                              color: "var(--p-muted, #9ca3af)",
                            }
                    }
                  >
                    {isDone ? (
                      <Check size={14} weight="bold" aria-hidden="true" />
                    ) : (
                      d.date
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Muted Weekly Summary Caption */}
          <p
            className="mt-3.5 text-center text-[11px]"
            style={{ color: "var(--p-muted, #6b7280)" }}
          >
            {step === "idle"
              ? "5 hari hadir tepat waktu minggu ini"
              : "6 hari hadir tepat waktu minggu ini"}
          </p>
        </section>
      </div>
    </div>
  );
}