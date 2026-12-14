"use client";

import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  Briefcase,
  CalendarBlank,
  ChartPieSlice,
  Check,
  CheckCircle,
  Clock,
  Copy,
  EnvelopeSimple,
  MapPin,
  Phone,
  WarningCircle,
} from "@phosphor-icons/react";
import {
  formatHrDate,
  getInitials,
  type EmployeeRecord,
  type OvertimeRequestRecord,
  type PresenceRecord,
} from "@/lib/portal/hr-data";
import {
  PORTAL_STAGGER_CONTAINER,
  PORTAL_STAGGER_ITEM,
  m,
} from "./PortalMotion";

export interface EmployeeAssignedMission {
  id: string;
  missionNo: string;
  clientName: string;
  projectName: string;
  salesPerson: string;
  status: string;
  dueDate: string;
}

interface EmployeeDetailViewProps {
  employee: EmployeeRecord;
  presences: PresenceRecord[];
  overtimeRequests: OvertimeRequestRecord[];
  assignedMissions: EmployeeAssignedMission[];
  onOpenPresencesTab: () => void;
  onOpenOvertimeTab: () => void;
  onOpenOrderRequests?: () => void;
}

const WEEK_DAYS = [
  { key: "2026-12-09", shortDay: "Wed", dayNum: "09", axisLabel: "W" },
  { key: "2026-12-10", shortDay: "Thu", dayNum: "10", axisLabel: "T" },
  { key: "2026-12-11", shortDay: "Fri", dayNum: "11", axisLabel: "F" },
  { key: "2026-12-12", shortDay: "Sat", dayNum: "12", axisLabel: "S" },
  { key: "2026-12-13", shortDay: "Sun", dayNum: "13", axisLabel: "S" },
  { key: "2026-12-14", shortDay: "Mon", dayNum: "14", axisLabel: "M" },
] as const;

const EXP_TICK_COLORS = [
  "#818cf8",
  "#60a5fa",
  "#38bdf8",
  "#2dd4bf",
  "#34d399",
  "#a3e635",
  "#facc15",
  "#fb923c",
  "#f97316",
  "#fb7185",
  "#c084fc",
  "#818cf8",
  "#38bdf8",
  "#34d399",
  "#facc15",
  "#fb923c",
  "#f97316",
  "#22c55e",
];

function getEmployeeStatusStyle(status: EmployeeRecord["status"]) {
  if (status === "Active") {
    return {
      bg: "var(--p-status-ok-bg)",
      border: "var(--p-status-ok-border)",
      text: "var(--p-status-ok-text)",
    };
  }
  if (status === "On Field") {
    return {
      bg: "var(--p-status-warn-bg)",
      border: "var(--p-status-warn-border)",
      text: "var(--p-status-warn-text)",
    };
  }
  return {
    bg: "var(--p-surface-subtle)",
    border: "var(--p-border)",
    text: "var(--p-muted)",
  };
}

function getPresenceBadgeStyle(status: PresenceRecord["status"]) {
  if (status === "Present") {
    return {
      bg: "var(--p-status-ok-bg)",
      border: "var(--p-status-ok-border)",
      text: "var(--p-status-ok-text)",
    };
  }
  if (status === "On Field") {
    return {
      bg: "var(--p-status-warn-bg)",
      border: "var(--p-status-warn-border)",
      text: "var(--p-status-warn-text)",
    };
  }
  if (status === "Late") {
    return {
      bg: "rgba(239, 68, 68, 0.10)",
      border: "rgba(239, 68, 68, 0.25)",
      text: "#b91c1c",
    };
  }
  return {
    bg: "var(--p-surface-subtle)",
    border: "var(--p-border)",
    text: "var(--p-muted)",
  };
}

function parseExperienceYears(label: string): number {
  const match = label.match(/(\d+)/);
  if (!match) return 2;
  return Math.min(6, Math.max(1, Number(match[1])));
}

export function EmployeeDetailView({
  employee,
  presences,
  overtimeRequests,
  assignedMissions,
  onOpenPresencesTab,
  onOpenOvertimeTab,
  onOpenOrderRequests,
}: EmployeeDetailViewProps) {
  const [selectedDayKey, setSelectedDayKey] = useState<string>("2026-12-14");
  const [selectedChartIdx, setSelectedChartIdx] = useState<number>(3);
  const [copiedContact, setCopiedContact] = useState(false);

  const employeePresences = useMemo(
    () =>
      presences
        .filter(
          (p) =>
            p.employeeId === employee.id ||
            p.employeeName.toLowerCase() === employee.name.toLowerCase()
        )
        .sort((a, b) => b.reportedAt.localeCompare(a.reportedAt)),
    [presences, employee.id, employee.name]
  );

  const employeeOvertime = useMemo(
    () =>
      overtimeRequests
        .filter(
          (o) =>
            o.employeeId === employee.id ||
            o.employeeName.toLowerCase() === employee.name.toLowerCase()
        )
        .sort((a, b) => b.overtimeDate.localeCompare(a.overtimeDate)),
    [overtimeRequests, employee.id, employee.name]
  );

  const primaryMission = assignedMissions[0] ?? null;

  const selectedDayPresence = useMemo(
    () =>
      employeePresences.find((p) => p.reportedAt === selectedDayKey) ?? null,
    [employeePresences, selectedDayKey]
  );

  const selectedDayOvertime = useMemo(
    () =>
      employeeOvertime.find((o) => o.overtimeDate === selectedDayKey) ?? null,
    [employeeOvertime, selectedDayKey]
  );

  const weeklyHours = useMemo(() => {
    const padded = [...employee.weeklyHours];
    while (padded.length < 6) padded.push(0);
    return padded.slice(0, 6);
  }, [employee.weeklyHours]);

  const totalWeeklyHours = useMemo(
    () => weeklyHours.reduce((sum, h) => sum + h, 0),
    [weeklyHours]
  );

  const approvedOvertimeHours = useMemo(
    () =>
      employeeOvertime
        .filter((o) => o.status === "Approved")
        .reduce((sum, o) => sum + o.hours, 0),
    [employeeOvertime]
  );

  const attendanceBreakdown = useMemo(() => {
    if (employeePresences.length === 0) {
      return {
        presentPct: 75,
        onFieldPct: 25,
        otherPct: 0,
        overallRate: 100,
      };
    }
    const total = employeePresences.length;
    const presentCount = employeePresences.filter(
      (p) => p.status === "Present"
    ).length;
    const onFieldCount = employeePresences.filter(
      (p) => p.status === "On Field"
    ).length;
    const otherCount = Math.max(0, total - presentCount - onFieldCount);

    const presentPct = Math.round((presentCount / total) * 100);
    const onFieldPct = Math.round((onFieldCount / total) * 100);
    const otherPct = Math.max(0, 100 - presentPct - onFieldPct);
    const activeCount = employeePresences.filter(
      (p) =>
        p.status === "Present" ||
        p.status === "On Field" ||
        p.status === "Late"
    ).length;
    const overallRate = Math.round((activeCount / total) * 100);

    return {
      presentPct:
        otherCount === 0 && presentPct + onFieldPct < 100
          ? 100 - onFieldPct
          : presentPct,
      onFieldPct,
      otherPct,
      overallRate,
    };
  }, [employeePresences]);

  const combinedActivityLogs = useMemo(() => {
    const logs: Array<{
      id: string;
      title: string;
      subtitle: string;
      badge: string;
      isDone: boolean;
      kind: "presence" | "overtime";
    }> = [];

    for (const p of employeePresences.slice(0, 3)) {
      logs.push({
        id: p.id,
        title: `${p.locationMode} · ${p.status}`,
        subtitle: `${formatHrDate(p.reportedAt)} · ${
          p.checkInTime !== "-" ? `In ${p.checkInTime}` : p.durationLabel
        }`,
        badge: p.status,
        isDone: p.status === "Present" || p.status === "On Field",
        kind: "presence",
      });
    }

    for (const o of employeeOvertime.slice(0, 3)) {
      logs.push({
        id: o.id,
        title: `Overtime ${o.hours}h (${o.startTime}–${o.endTime})`,
        subtitle: `${formatHrDate(o.overtimeDate)} · ${o.status}`,
        badge: o.status,
        isDone: o.status === "Approved",
        kind: "overtime",
      });
    }

    return logs.slice(0, 5);
  }, [employeePresences, employeeOvertime]);

  const chartGeometry = useMemo(() => {
    const width = 340;
    const height = 92;
    const padX = 18;
    const padTop = 16;
    const padBottom = 14;
    const maxVal = Math.max(10, ...weeklyHours);
    const stepX = (width - padX * 2) / Math.max(1, weeklyHours.length - 1);

    const points = weeklyHours.map((val, idx) => {
      const x = padX + idx * stepX;
      const ratio = val / maxVal;
      const y = height - padBottom - ratio * (height - padTop - padBottom);
      return { x, y, val };
    });

    const baselinePoints = weeklyHours.map((val, idx) => {
      const x = padX + idx * stepX;
      const targetVal = val > 0 ? 8 : 0;
      const ratio = targetVal / maxVal;
      const y = height - padBottom - ratio * (height - padTop - padBottom);
      return { x, y };
    });

    const linePath = points
      .map(
        (pt, i) =>
          `${i === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`
      )
      .join(" ");

    const baselinePath = baselinePoints
      .map(
        (pt, i) =>
          `${i === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`
      )
      .join(" ");

    return { width, height, points, linePath, baselinePath };
  }, [weeklyHours]);

  const statusStyle = getEmployeeStatusStyle(employee.status);
  const remainingLeave = Math.max(
    0,
    employee.annualLeaveQuota - employee.annualLeaveUsed
  );
  const activePoint =
    chartGeometry.points[selectedChartIdx] ?? chartGeometry.points[0];

  const filledExpTicks = Math.min(
    18,
    Math.max(4, parseExperienceYears(employee.experienceLabel) * 3)
  );

  function handleCopyContact() {
    const summary = `${employee.name} (${employee.employeeCode}) · ${employee.email} · ${employee.phone}`;
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(summary).catch(() => {});
    }
    setCopiedContact(true);
    window.setTimeout(() => setCopiedContact(false), 1800);
  }

  return (
    <m.div
      variants={PORTAL_STAGGER_CONTAINER}
      initial="hidden"
      animate="visible"
      className="grid grid-cols-1 gap-4 lg:grid-cols-12"
    >
      {/* LEFT COLUMN (4 cols): Redesigned Profile Card + Assigned Project */}
      <div className="flex flex-col gap-4 lg:col-span-4">
        {/* Card 1: Modern Profile Identity Card */}
        <m.section
          variants={PORTAL_STAGGER_ITEM}
          className="p-card overflow-hidden p-3"
        >
          {/* Warm Blush-Cream-Peach Banner matching Target & Realization card */}
          <div
            className="p-card-mesh relative h-20 w-full rounded-2xl px-3.5 pt-3"
            style={{
              background:
                "linear-gradient(135deg, #ffefe8 0%, #fffaf5 50%, #ffe6d1 100%)",
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className="p-t10 rounded-full px-2.5 py-0.5 font-semibold tabular-nums"
                style={{
                  backgroundColor: "rgba(255, 255, 255, 0.85)",
                  color: "var(--p-charcoal)",
                }}
              >
                {employee.employeeCode}
              </span>

              <span
                className="p-t11 inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-medium"
                style={{
                  backgroundColor: statusStyle.bg,
                  border: `1px solid ${statusStyle.border}`,
                  color: statusStyle.text,
                }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: statusStyle.text }}
                />
                {employee.status}
              </span>
            </div>
          </div>

          {/* Avatar Overlapping Banner + Experience Tick Meter */}
          <div className="px-2.5">
            <div className="-mt-8 flex items-end justify-between gap-2">
              <div
                className="relative z-10 flex h-16 w-16 shrink-0 items-center justify-center rounded-full text-base font-bold tracking-tight shadow-xs"
                style={{
                  backgroundColor: "var(--p-surface-subtle)",
                  border: "4px solid var(--p-surface)",
                  boxShadow: "0 0 0 1px var(--p-border)",
                  color: "var(--p-ink)",
                }}
              >
                {getInitials(employee.name)}
              </div>

              <div className="mb-1 flex items-center gap-1.5">
                <span className="p-t10 p-muted font-medium">exp.</span>
                <div
                  className="flex items-center gap-[2px]"
                  title={employee.experienceLabel}
                  aria-label={`Experience ${employee.experienceLabel}`}
                >
                  {EXP_TICK_COLORS.map((color, idx) => (
                    <span
                      key={idx}
                      className="h-3 w-[2px] rounded-full"
                      style={{
                        backgroundColor:
                          idx < filledExpTicks ? color : "var(--p-border)",
                      }}
                    />
                  ))}
                </div>
                <span className="p-t10 p-charcoal ml-0.5 font-semibold tabular-nums">
                  {employee.experienceLabel}
                </span>
              </div>
            </div>

            {/* Name & Role */}
            <div className="mt-3">
              <h2 className="p-t18 p-ink font-bold">{employee.name}</h2>
              <p className="p-t12 p-muted mt-0.5">{employee.role}</p>
            </div>

            {/* 3-Column Rounded Metric Box */}
            <div
              className="mt-4 grid grid-cols-3 divide-x rounded-2xl border py-3 text-center"
              style={{
                backgroundColor: "var(--p-surface-subtle)",
                borderColor: "var(--p-border)",
              }}
            >
              <div className="px-2">
                <p className="p-t12 p-ink truncate font-bold">
                  {employee.division}
                </p>
                <p className="p-t10 p-muted mt-0.5">Division</p>
              </div>
              <div
                className="px-2"
                style={{ borderColor: "var(--p-border)" }}
              >
                <p className="p-t12 p-ink truncate font-bold tabular-nums">
                  {formatHrDate(employee.joinedDate)}
                </p>
                <p className="p-t10 p-muted mt-0.5">Joined</p>
              </div>
              <div
                className="px-2"
                style={{ borderColor: "var(--p-border)" }}
              >
                <p className="p-t12 p-ink truncate font-bold tabular-nums">
                  {remainingLeave}/{employee.annualLeaveQuota}d
                </p>
                <p className="p-t10 p-muted mt-0.5">Leave Left</p>
              </div>
            </div>

            {/* Bottom Symmetric Contact Action Slots */}
            <div
              className="mt-3 grid grid-cols-3 divide-x border-t pt-2.5 pb-1"
              style={{ borderColor: "var(--p-border)" }}
            >
              <a
                href={`tel:${employee.phone.replace(/\s+/g, "")}`}
                title={employee.phone}
                aria-label={`Call ${employee.name}`}
                className="p-t11 p-charcoal flex items-center justify-center gap-1.5 py-1 font-medium transition-opacity hover:opacity-75"
              >
                <Phone size={15} aria-hidden="true" />
                <span>Call</span>
              </a>

              <a
                href={`mailto:${employee.email}`}
                title={employee.email}
                aria-label={`Email ${employee.name}`}
                className="p-t11 p-charcoal flex items-center justify-center gap-1.5 py-1 font-medium transition-opacity hover:opacity-75"
                style={{ borderColor: "var(--p-border)" }}
              >
                <EnvelopeSimple size={15} aria-hidden="true" />
                <span>Email</span>
              </a>

              <button
                type="button"
                onClick={handleCopyContact}
                title="Copy contact & ID"
                aria-label="Copy contact details"
                className="p-t11 p-charcoal flex cursor-pointer items-center justify-center gap-1.5 py-1 font-medium transition-opacity hover:opacity-75"
                style={{ borderColor: "var(--p-border)" }}
              >
                {copiedContact ? (
                  <>
                    <Check
                      size={14}
                      weight="bold"
                      style={{ color: "var(--p-status-ok-text)" }}
                      aria-hidden="true"
                    />
                    <span style={{ color: "var(--p-status-ok-text)" }}>
                      Copied
                    </span>
                  </>
                ) : (
                  <>
                    <Copy size={14} aria-hidden="true" />
                    <span>Copy ID</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </m.section>

        {/* Card 2: Assigned Project / Surat Misi */}
        <m.section
          variants={PORTAL_STAGGER_ITEM}
          className="p-card flex flex-1 flex-col justify-between p-5"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Briefcase
                  size={16}
                  style={{ color: "var(--p-accent)" }}
                  aria-hidden="true"
                />
                <h3 className="p-t14 p-ink font-semibold">Assigned Project</h3>
              </div>
              {onOpenOrderRequests && (
                <button
                  type="button"
                  onClick={onOpenOrderRequests}
                  className="p-t11 p-charcoal inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 font-medium hover:underline"
                  style={{ borderColor: "var(--p-border)" }}
                >
                  <span>See All ({assignedMissions.length})</span>
                </button>
              )}
            </div>

            {primaryMission ? (
              <div className="mt-4 space-y-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="p-t10 p-muted">Client / Project</p>
                    <p className="p-t14 p-ink mt-0.5 truncate font-semibold">
                      {primaryMission.clientName}
                    </p>
                    <p className="p-t11 p-muted truncate">
                      {primaryMission.projectName || "Field Deployment"}
                    </p>
                  </div>
                  <span className="p-chip shrink-0 capitalize">
                    {primaryMission.status.replace(/-/g, " ")}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div className="min-w-0">
                    <p className="p-t10 p-muted">Mission No.</p>
                    <p className="p-t12 p-ink mt-0.5 truncate font-medium tabular-nums">
                      {primaryMission.missionNo}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <p className="p-t10 p-muted">Sales PIC</p>
                    <p className="p-t12 p-ink mt-0.5 truncate font-medium">
                      {primaryMission.salesPerson}
                    </p>
                  </div>
                </div>

                <div
                  className="flex items-center justify-between border-t pt-3"
                  style={{ borderColor: "var(--p-border)" }}
                >
                  <span className="p-t11 p-muted inline-flex items-center gap-1.5">
                    <CalendarBlank size={13} aria-hidden="true" />
                    <span>Schedule</span>
                  </span>
                  <span className="p-t11 p-ink font-medium tabular-nums">
                    {formatHrDate(primaryMission.dueDate)}
                  </span>
                </div>
              </div>
            ) : (
              <div
                className="mt-4 rounded-xl border border-dashed p-4 text-center"
                style={{
                  borderColor: "var(--p-border)",
                  backgroundColor: "var(--p-surface-subtle)",
                }}
              >
                <p className="p-t12 p-ink font-medium">
                  Internal / Standby Duty
                </p>
                <p className="p-t11 p-muted mt-1">
                  No active client Surat Misi assigned to {employee.name} for
                  this period.
                </p>
              </div>
            )}
          </div>
        </m.section>
      </div>

      {/* MIDDLE COLUMN (4 cols): Weekly Presence Strip + Work Hours Chart */}
      <div className="flex flex-col gap-4 lg:col-span-4">
        {/* Card 3: Weekly Presence Schedule (Calm, relaxed border on selected date) */}
        <m.section variants={PORTAL_STAGGER_ITEM} className="p-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="p-t14 p-ink font-semibold">Presence Overview</h3>
              <p className="p-t11 p-muted mt-0.5">
                Daily check-in &amp; field deployment log
              </p>
            </div>
            <span className="p-chip tabular-nums">Dec 09 – 14</span>
          </div>

          {/* 6-Day Selector Strip */}
          <div className="mt-4 grid grid-cols-6 gap-1.5">
            {WEEK_DAYS.map((day) => {
              const isSelected = day.key === selectedDayKey;
              const dayLog = employeePresences.find(
                (p) => p.reportedAt === day.key
              );
              return (
                <button
                  key={day.key}
                  type="button"
                  onClick={() => setSelectedDayKey(day.key)}
                  className="flex cursor-pointer flex-col items-center rounded-xl border py-2 transition-colors"
                  style={{
                    backgroundColor: isSelected
                      ? "rgba(249, 115, 22, 0.05)"
                      : "var(--p-surface-subtle)",
                    borderColor: isSelected
                      ? "rgba(249, 115, 22, 0.28)"
                      : "var(--p-border)",
                    color: "var(--p-ink)",
                  }}
                >
                  <span
                    className="p-t10 font-medium"
                    style={{
                      color: isSelected ? "#c2410c" : "var(--p-muted)",
                    }}
                  >
                    {day.shortDay}
                  </span>
                  <span className="p-t13 mt-0.5 font-bold tabular-nums">
                    {day.dayNum}
                  </span>
                  <span
                    className="mt-1 h-1.5 w-1.5 rounded-full"
                    style={{
                      backgroundColor: dayLog
                        ? isSelected
                          ? "#ea580c"
                          : "var(--p-status-ok-text)"
                        : "transparent",
                    }}
                  />
                </button>
              );
            })}
          </div>

          {/* Selected Day Timeline Details */}
          <div className="mt-3.5 space-y-2">
            {selectedDayPresence ? (
              <div
                className="flex items-start justify-between gap-2.5 rounded-xl border px-3.5 py-3"
                style={{
                  backgroundColor: "var(--p-surface-subtle)",
                  borderColor: "var(--p-border)",
                }}
              >
                <div className="min-w-0">
                  <p className="p-t12 p-ink truncate font-semibold">
                    {selectedDayPresence.siteNote}
                  </p>
                  <p className="p-t11 p-muted mt-0.5 tabular-nums">
                    {selectedDayPresence.locationMode} · In{" "}
                    {selectedDayPresence.checkInTime}
                    {selectedDayPresence.checkOutTime
                      ? ` – Out ${selectedDayPresence.checkOutTime}`
                      : ""}{" "}
                    ({selectedDayPresence.durationLabel})
                  </p>
                </div>

                <span
                  className="p-t11 shrink-0 rounded-full px-2.5 py-0.5 font-medium"
                  style={{
                    backgroundColor: getPresenceBadgeStyle(
                      selectedDayPresence.status
                    ).bg,
                    border: `1px solid ${
                      getPresenceBadgeStyle(selectedDayPresence.status).border
                    }`,
                    color: getPresenceBadgeStyle(selectedDayPresence.status)
                      .text,
                  }}
                >
                  {selectedDayPresence.status}
                </span>
              </div>
            ) : (
              <div
                className="flex items-center justify-between gap-2 rounded-xl border px-3.5 py-3"
                style={{
                  borderColor: "var(--p-border)",
                  backgroundColor: "var(--p-surface-subtle)",
                }}
              >
                <div className="min-w-0">
                  <p className="p-t12 p-ink truncate font-medium">
                    Regular Shift · {employee.division}
                  </p>
                  <p className="p-t11 p-muted mt-0.5 truncate">
                    08:00 – 17:00 WIB ({formatHrDate(selectedDayKey)})
                  </p>
                </div>
                <span className="p-chip shrink-0">Scheduled</span>
              </div>
            )}

            {selectedDayOvertime && (
              <div
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5"
                style={{
                  borderColor: "var(--p-status-warn-border)",
                  backgroundColor: "var(--p-status-warn-bg)",
                  color: "var(--p-status-warn-text)",
                }}
              >
                <span className="p-t11 inline-flex items-center gap-1.5 font-medium">
                  <Clock size={13} weight="fill" aria-hidden="true" />
                  <span>
                    OT {selectedDayOvertime.startTime}–
                    {selectedDayOvertime.endTime} ({selectedDayOvertime.hours}h)
                  </span>
                </span>
                <span className="p-t10 font-semibold uppercase">
                  {selectedDayOvertime.status}
                </span>
              </div>
            )}
          </div>
        </m.section>

        {/* Card 4: Work Hours & Overtime Sparkline */}
        <m.section
          variants={PORTAL_STAGGER_ITEM}
          className="p-card flex flex-1 flex-col justify-between p-5"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="p-t14 p-ink font-semibold">Work Hours</h3>
              <div className="mt-2 flex items-baseline gap-2.5">
                <span className="p-t28 p-ink font-bold tabular-nums">
                  {totalWeeklyHours.toFixed(1)}h
                </span>
                <span className="p-t11 p-muted leading-tight">
                  Total logged
                  <br />
                  this week
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenPresencesTab}
              aria-label="Open full presence logs"
              className="p-btn-arrow"
            >
              <ArrowUpRight size={15} aria-hidden="true" />
            </button>
          </div>

          {/* Interactive SVG Curve */}
          <div className="mt-3">
            <div className="relative w-full">
              <svg
                viewBox={`0 0 ${chartGeometry.width} ${chartGeometry.height}`}
                className="h-[108px] w-full overflow-visible"
                role="img"
                aria-label="Weekly work hours trend chart"
              >
                {chartGeometry.points.map((pt, idx) => (
                  <line
                    key={WEEK_DAYS[idx]?.key ?? idx}
                    x1={pt.x}
                    y1={10}
                    x2={pt.x}
                    y2={chartGeometry.height - 6}
                    stroke={
                      idx === selectedChartIdx
                        ? "rgba(249, 115, 22, 0.45)"
                        : "var(--p-border)"
                    }
                    strokeWidth={idx === selectedChartIdx ? 1.5 : 1}
                    strokeDasharray="3 3"
                  />
                ))}

                <path
                  d={chartGeometry.baselinePath}
                  fill="none"
                  stroke="var(--p-border)"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                <path
                  d={chartGeometry.linePath}
                  fill="none"
                  stroke="var(--p-accent)"
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {activePoint && (
                  <circle
                    cx={activePoint.x}
                    cy={activePoint.y}
                    r={5}
                    fill="var(--p-accent)"
                    stroke="var(--p-surface)"
                    strokeWidth={2}
                  />
                )}
              </svg>
            </div>

            <div className="mt-2 grid grid-cols-6 gap-1 text-center">
              {WEEK_DAYS.map((day, idx) => {
                const isSelected = idx === selectedChartIdx;
                return (
                  <button
                    key={day.key}
                    type="button"
                    onClick={() => setSelectedChartIdx(idx)}
                    className="mx-auto flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border text-xs font-semibold transition-colors"
                    style={{
                      backgroundColor: isSelected
                        ? "rgba(249, 115, 22, 0.08)"
                        : "transparent",
                      borderColor: isSelected
                        ? "rgba(249, 115, 22, 0.32)"
                        : "transparent",
                      color: isSelected ? "#c2410c" : "var(--p-muted)",
                    }}
                    title={`${day.shortDay}: ${(weeklyHours[idx] ?? 0).toFixed(1)}h`}
                  >
                    {day.axisLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-2.5"
            style={{ borderColor: "var(--p-border)" }}
          >
            <span className="p-t11 p-muted tabular-nums">
              {WEEK_DAYS[selectedChartIdx]?.shortDay}:{" "}
              <strong className="p-ink font-semibold">
                {weeklyHours[selectedChartIdx]?.toFixed(1)}h
              </strong>
            </span>
            <span className="p-t11 p-muted tabular-nums">
              Approved OT: {approvedOvertimeHours.toFixed(1)}h
            </span>
          </div>
        </m.section>
      </div>

      {/* RIGHT COLUMN (4 cols): Striped Capsule Attendance Chart + Recent Logs */}
      <div className="flex flex-col gap-4 lg:col-span-4">
        {/* Card 5: Segmented Striped Capsule Attendance Chart */}
        <m.section variants={PORTAL_STAGGER_ITEM} className="p-card p-5">
          {/* Header with icon badge + KPI figure */}
          <div className="flex items-center gap-3">
            <div
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border"
              style={{
                backgroundColor: "rgba(249, 115, 22, 0.06)",
                borderColor: "rgba(249, 115, 22, 0.18)",
                color: "var(--p-accent)",
              }}
              aria-hidden="true"
            >
              <ChartPieSlice size={19} weight="duotone" />
            </div>

            <div>
              <p className="p-t11 p-muted font-medium">Attendance Rate</p>
              <div className="mt-0.5 flex items-center gap-2">
                <span className="p-t22 p-ink font-bold tabular-nums">
                  {attendanceBreakdown.overallRate}%
                </span>
                <span
                  className="p-t10 rounded-full px-2 py-0.5 font-semibold"
                  style={{
                    backgroundColor: "var(--p-status-ok-bg)",
                    color: "var(--p-status-ok-text)",
                  }}
                >
                  {employeePresences.length} logs
                </span>
              </div>
            </div>
          </div>

          {/* Split Legend Row with subtle left vertical guides */}
          <div
            className={`mt-4 grid gap-3 ${
              attendanceBreakdown.otherPct > 0 ? "grid-cols-3" : "grid-cols-2"
            }`}
          >
            <div
              className="border-l-2 pl-2.5"
              style={{ borderColor: "rgba(249, 115, 22, 0.55)" }}
            >
              <p className="p-t11 p-muted">
                Office{" "}
                <strong className="p-ink ml-0.5 font-semibold tabular-nums">
                  {attendanceBreakdown.presentPct}%
                </strong>
              </p>
            </div>

            <div
              className="border-l-2 pl-2.5"
              style={{ borderColor: "rgba(251, 146, 60, 0.35)" }}
            >
              <p className="p-t11 p-muted">
                Field{" "}
                <strong className="p-ink ml-0.5 font-semibold tabular-nums">
                  {attendanceBreakdown.onFieldPct}%
                </strong>
              </p>
            </div>

            {attendanceBreakdown.otherPct > 0 && (
              <div
                className="border-l-2 pl-2.5"
                style={{ borderColor: "var(--p-border)" }}
              >
                <p className="p-t11 p-muted">
                  Other{" "}
                  <strong className="p-ink ml-0.5 font-semibold tabular-nums">
                    {attendanceBreakdown.otherPct}%
                  </strong>
                </p>
              </div>
            )}
          </div>

          {/* Segmented Diagonal-Hatched Capsule Bar */}
          <div
            className="mt-3.5 flex h-11 w-full items-stretch gap-1.5"
            role="img"
            aria-label={`Attendance split: Office ${attendanceBreakdown.presentPct}%, Field ${attendanceBreakdown.onFieldPct}%`}
          >
            {attendanceBreakdown.presentPct > 0 && (
              <div
                className="flex items-center rounded-full p-1 transition-all duration-300"
                style={{
                  width: `${attendanceBreakdown.presentPct}%`,
                  minWidth: "64px",
                  background:
                    "repeating-linear-gradient(-45deg, #ea580c, #ea580c 4px, #f97316 4px, #f97316 8px)",
                }}
              >
                <div
                  className="flex h-full w-full items-center rounded-full px-3.5"
                  style={{
                    backgroundColor: "#fb713b",
                    color: "#ffffff",
                  }}
                >
                  <span className="p-t12 font-bold tabular-nums">
                    {attendanceBreakdown.presentPct}%
                  </span>
                </div>
              </div>
            )}

            {attendanceBreakdown.onFieldPct > 0 && (
              <div
                className="flex items-center rounded-full p-1 transition-all duration-300"
                style={{
                  width: `${attendanceBreakdown.onFieldPct}%`,
                  minWidth: "64px",
                  background:
                    "repeating-linear-gradient(-45deg, #fed7aa, #fed7aa 4px, #ffedd5 4px, #ffedd5 8px)",
                }}
              >
                <div
                  className="flex h-full w-full items-center rounded-full px-3.5"
                  style={{
                    backgroundColor: "#fff5ed",
                    color: "var(--p-ink)",
                  }}
                >
                  <span className="p-t12 font-bold tabular-nums">
                    {attendanceBreakdown.onFieldPct}%
                  </span>
                </div>
              </div>
            )}

            {attendanceBreakdown.otherPct > 0 && (
              <div
                className="flex items-center rounded-full p-1 transition-all duration-300"
                style={{
                  width: `${attendanceBreakdown.otherPct}%`,
                  minWidth: "52px",
                  background:
                    "repeating-linear-gradient(-45deg, #e5e7eb, #e5e7eb 4px, #f3f4f6 4px, #f3f4f6 8px)",
                }}
              >
                <div
                  className="flex h-full w-full items-center rounded-full px-2.5"
                  style={{
                    backgroundColor: "#f9fafb",
                    color: "var(--p-charcoal)",
                  }}
                >
                  <span className="p-t11 font-bold tabular-nums">
                    {attendanceBreakdown.otherPct}%
                  </span>
                </div>
              </div>
            )}
          </div>
        </m.section>

        {/* Card 6: Light Recent Activity & Overtime Log Card */}
        <m.section
          variants={PORTAL_STAGGER_ITEM}
          className="p-card flex flex-1 flex-col justify-between p-5"
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="p-t14 p-ink font-semibold">Recent Logs</h3>
                <p className="p-t11 p-muted mt-0.5">
                  Latest presence &amp; overtime records
                </p>
              </div>
              <span className="p-chip tabular-nums">
                {combinedActivityLogs.length} items
              </span>
            </div>

            <div className="mt-4 space-y-2.5">
              {combinedActivityLogs.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2.5"
                  style={{
                    borderColor: "var(--p-border)",
                    backgroundColor: "var(--p-surface-subtle)",
                  }}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border"
                      style={{
                        backgroundColor: "var(--p-surface)",
                        borderColor: "var(--p-border)",
                        color: "var(--p-charcoal)",
                      }}
                      aria-hidden="true"
                    >
                      {item.kind === "presence" ? (
                        <MapPin size={14} />
                      ) : (
                        <Clock size={14} />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="p-t12 p-ink truncate font-medium">
                        {item.title}
                      </p>
                      <p className="p-t10 p-muted truncate tabular-nums">
                        {item.subtitle}
                      </p>
                    </div>
                  </div>

                  {item.isDone ? (
                    <CheckCircle
                      size={16}
                      weight="fill"
                      className="shrink-0"
                      style={{ color: "var(--p-status-ok-text)" }}
                      aria-label={item.badge}
                    />
                  ) : (
                    <WarningCircle
                      size={16}
                      weight="fill"
                      className="shrink-0"
                      style={{ color: "var(--p-status-warn-text)" }}
                      aria-label={item.badge}
                    />
                  )}
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenOvertimeTab}
            className="p-t11 p-charcoal mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border py-2 font-medium transition-colors hover:underline"
            style={{
              borderColor: "var(--p-border)",
              backgroundColor: "var(--p-surface-subtle)",
            }}
          >
            <span>Open Overtime Requests</span>
            <ArrowUpRight size={13} aria-hidden="true" />
          </button>
        </m.section>
      </div>
    </m.div>
  );
}