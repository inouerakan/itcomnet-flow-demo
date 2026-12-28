"use client";

import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  CalendarBlank,
  Check,
  Clock,
  MagnifyingGlass,
  Plus,
  X,
} from "@phosphor-icons/react";
import {
  formatHrDate,
  getInitials,
  HR_DIVISIONS,
  type EmployeeRecord,
  type EmployeeStatus,
  type HrDivision,
  type HrDivisionFilter,
  type NewEmployeeDraft,
  type NewOvertimeDraft,
  type OvertimeRequestRecord,
  type OvertimeStatus,
  type PresenceRecord,
  type PresenceStatus,
} from "@/lib/portal/hr-data";
import {
  PORTAL_STAGGER_CONTAINER,
  PORTAL_STAGGER_ITEM,
  m,
} from "./PortalMotion";
import {
  ResizableTh,
  TableColGroup,
  useResizableColumns,
} from "./ResizableTable";

function getLocalTodayIso(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const EMPLOYEE_STATUS_LEGEND: Array<{
  status: EmployeeStatus;
  label: string;
  barColor: string;
}> = [
  { status: "Active", label: "Active (Office / Standby)", barColor: "#16a34a" },
  { status: "On Field", label: "On Field (Client Site)", barColor: "#f97316" },
  { status: "On Leave", label: "On Leave", barColor: "#94a3b8" },
];

function getEmployeeStatusAccent(status: EmployeeStatus) {
  if (status === "Active") {
    return { barColor: "#16a34a", label: "Active" };
  }
  if (status === "On Field") {
    return { barColor: "#f97316", label: "On Field" };
  }
  return { barColor: "#94a3b8", label: "On Leave" };
}

const PRESENCE_STATUS_LEGEND: Array<{
  status: PresenceStatus;
  label: string;
  barColor: string;
}> = [
  { status: "Present", label: "Present (On Time)", barColor: "#cbd5e1" },
  { status: "On Field", label: "On Field (Client Site)", barColor: "#f97316" },
  { status: "Late", label: "Late Check-In", barColor: "#ef4444" },
  { status: "Leave", label: "Leave", barColor: "#94a3b8" },
];

function getPresenceRowStyle(status: PresenceStatus): {
  rowBg?: string;
  stripeColor?: string;
} {
  if (status === "On Field") {
    return {
      rowBg: "rgba(249, 115, 22, 0.08)",
      stripeColor: "#f97316",
    };
  }
  if (status === "Late") {
    return {
      rowBg: "rgba(239, 68, 68, 0.07)",
      stripeColor: "#ef4444",
    };
  }
  if (status === "Leave") {
    return {
      rowBg: "rgba(148, 163, 184, 0.11)",
      stripeColor: "#94a3b8",
    };
  }
  return {};
}

function getOvertimeStatusPillStyle(status: OvertimeStatus) {
  if (status === "Approved") {
    return {
      bg: "#dcfce7",
      border: "#bbf7d0",
      text: "#15803d",
    };
  }
  if (status === "Pending") {
    return {
      bg: "#ffedd5",
      border: "#fed7aa",
      text: "#c2410c",
    };
  }
  return {
    bg: "#fee2e2",
    border: "#fecaca",
    text: "#b91c1c",
  };
}

// ============================================================================
// 1. EMPLOYEES GRID VIEW
// ============================================================================

interface EmployeesGridViewProps {
  employees: EmployeeRecord[];
  onSelectEmployee: (employee: EmployeeRecord) => void;
  onAddEmployee: (draft: NewEmployeeDraft) => void;
}

export function EmployeesGridView({
  employees,
  onSelectEmployee,
  onAddEmployee,
}: EmployeesGridViewProps) {
  const [divisionFilter, setDivisionFilter] =
    useState<HrDivisionFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);

  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [division, setDivision] = useState<HrDivision>("ICT");
  const [status, setStatus] = useState<EmployeeStatus>("Active");
  const [joinedDate, setJoinedDate] = useState(() => getLocalTodayIso());
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [experienceLabel, setExperienceLabel] = useState("1+ Year");

  const divisionCounts = useMemo(() => {
    const map: Record<HrDivision, number> = {
      ICT: 0,
      "Managed Service": 0,
      FOA: 0,
      Operations: 0,
      "Finance & Admin": 0,
      Lainnya: 0,
    };
    for (const emp of employees) {
      map[emp.division] = (map[emp.division] ?? 0) + 1;
    }
    return map;
  }, [employees]);

  const statusCounts = useMemo(() => {
    const map: Record<EmployeeStatus, number> = {
      Active: 0,
      "On Field": 0,
      "On Leave": 0,
    };
    for (const emp of employees) {
      map[emp.status] = (map[emp.status] ?? 0) + 1;
    }
    return map;
  }, [employees]);

  const filteredEmployees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return employees.filter((emp) => {
      if (divisionFilter !== "ALL" && emp.division !== divisionFilter) {
        return false;
      }
      if (!q) return true;
      return (
        emp.name.toLowerCase().includes(q) ||
        emp.role.toLowerCase().includes(q) ||
        emp.employeeCode.toLowerCase().includes(q) ||
        emp.division.toLowerCase().includes(q) ||
        emp.email.toLowerCase().includes(q)
      );
    });
  }, [employees, divisionFilter, searchQuery]);

  function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !role.trim()) return;
    const slug = name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ".")
      .replace(/^\.|\.$/g, "");
    onAddEmployee({
      name: name.trim(),
      role: role.trim(),
      division,
      status,
      joinedDate: joinedDate || getLocalTodayIso(),
      email: email.trim() || `${slug || "staff"}@itcom.co.id`,
      phone: phone.trim() || "+62 812-0000-0000",
      experienceLabel: experienceLabel.trim() || "1+ Year",
    });
    setName("");
    setRole("");
    setEmail("");
    setPhone("");
    setExperienceLabel("1+ Year");
    setShowAddForm(false);
  }

  return (
    <div className="space-y-4">
      {/* Toolbar: Division Pills + Search + Add Button */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="tablist"
          aria-label="Filter employees by division"
        >
          <button
            type="button"
            onClick={() => setDivisionFilter("ALL")}
            className="p-t11 cursor-pointer rounded-full border px-3 py-1.5 font-medium transition-colors"
            style={{
              backgroundColor:
                divisionFilter === "ALL" ? "var(--p-ink)" : "var(--p-surface)",
              borderColor:
                divisionFilter === "ALL" ? "var(--p-ink)" : "var(--p-border)",
              color:
                divisionFilter === "ALL"
                  ? "var(--p-surface)"
                  : "var(--p-charcoal)",
            }}
          >
            All Divisions ({employees.length})
          </button>

          {HR_DIVISIONS.map((div) => {
            const isActive = divisionFilter === div;
            return (
              <button
                key={div}
                type="button"
                onClick={() => setDivisionFilter(div)}
                className="p-t11 cursor-pointer rounded-full border px-3 py-1.5 font-medium transition-colors"
                style={{
                  backgroundColor: isActive
                    ? "var(--p-ink)"
                    : "var(--p-surface)",
                  borderColor: isActive ? "var(--p-ink)" : "var(--p-border)",
                  color: isActive ? "var(--p-surface)" : "var(--p-charcoal)",
                }}
              >
                {div} ({divisionCounts[div] ?? 0})
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <MagnifyingGlass
              size={14}
              className="p-muted pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, role, ID..."
              aria-label="Search employees"
              className="p-t12 rounded-full border py-1.5 pr-3 pl-8 outline-none"
              style={{
                backgroundColor: "var(--p-surface)",
                borderColor: "var(--p-border)",
                color: "var(--p-ink)",
                minWidth: "210px",
              }}
            />
          </div>

          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="p-btn-save"
          >
            <Plus size={13} weight="bold" aria-hidden="true" />
            <span>Add Employee</span>
          </button>
        </div>
      </div>

      {/* Collapsible New Employee Form */}
      {showAddForm && (
        <form
          onSubmit={handleCreateSubmit}
          className="p-card space-y-4 p-5"
        >
          <div className="flex items-center justify-between">
            <div>
              <h3 className="p-t14 p-ink font-semibold">
                Register New Staff Member
              </h3>
              <p className="p-t11 p-muted mt-0.5">
                Add employee to directory, presence tracking, and overtime roster
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              aria-label="Close form"
              className="p-btn-circle"
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="p-t11 p-muted mb-1 block font-medium">
                Full Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Gilang Ramadhan"
                className="p-t12 w-full rounded-xl border px-3 py-2 outline-none"
                style={{
                  backgroundColor: "var(--p-surface-subtle)",
                  borderColor: "var(--p-border)",
                  color: "var(--p-ink)",
                }}
              />
            </div>

            <div>
              <label className="p-t11 p-muted mb-1 block font-medium">
                Role / Position *
              </label>
              <input
                type="text"
                required
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="e.g. Network Engineer"
                className="p-t12 w-full rounded-xl border px-3 py-2 outline-none"
                style={{
                  backgroundColor: "var(--p-surface-subtle)",
                  borderColor: "var(--p-border)",
                  color: "var(--p-ink)",
                }}
              />
            </div>

            <div>
              <label className="p-t11 p-muted mb-1 block font-medium">
                Division
              </label>
              <select
                value={division}
                onChange={(e) => setDivision(e.target.value as HrDivision)}
                className="p-t12 w-full rounded-xl border px-3 py-2 outline-none"
                style={{
                  backgroundColor: "var(--p-surface-subtle)",
                  borderColor: "var(--p-border)",
                  color: "var(--p-ink)",
                }}
              >
                {HR_DIVISIONS.map((div) => (
                  <option key={div} value={div}>
                    {div}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="p-t11 p-muted mb-1 block font-medium">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as EmployeeStatus)}
                className="p-t12 w-full rounded-xl border px-3 py-2 outline-none"
                style={{
                  backgroundColor: "var(--p-surface-subtle)",
                  borderColor: "var(--p-border)",
                  color: "var(--p-ink)",
                }}
              >
                <option value="Active">Active</option>
                <option value="On Field">On Field</option>
                <option value="On Leave">On Leave</option>
              </select>
            </div>

            <div>
              <label className="p-t11 p-muted mb-1 block font-medium">
                Joined Date
              </label>
              <input
                type="date"
                value={joinedDate}
                onChange={(e) => setJoinedDate(e.target.value)}
                className="p-t12 w-full rounded-xl border px-3 py-2 outline-none"
                style={{
                  backgroundColor: "var(--p-surface-subtle)",
                  borderColor: "var(--p-border)",
                  color: "var(--p-ink)",
                }}
              />
            </div>

            <div>
              <label className="p-t11 p-muted mb-1 block font-medium">
                Work Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@itcom.co.id"
                className="p-t12 w-full rounded-xl border px-3 py-2 outline-none"
                style={{
                  backgroundColor: "var(--p-surface-subtle)",
                  borderColor: "var(--p-border)",
                  color: "var(--p-ink)",
                }}
              />
            </div>

            <div>
              <label className="p-t11 p-muted mb-1 block font-medium">
                Phone Number
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+62 812-..."
                className="p-t12 w-full rounded-xl border px-3 py-2 outline-none"
                style={{
                  backgroundColor: "var(--p-surface-subtle)",
                  borderColor: "var(--p-border)",
                  color: "var(--p-ink)",
                }}
              />
            </div>

            <div>
              <label className="p-t11 p-muted mb-1 block font-medium">
                Experience
              </label>
              <input
                type="text"
                value={experienceLabel}
                onChange={(e) => setExperienceLabel(e.target.value)}
                placeholder="e.g. 3+ Years"
                className="p-t12 w-full rounded-xl border px-3 py-2 outline-none"
                style={{
                  backgroundColor: "var(--p-surface-subtle)",
                  borderColor: "var(--p-border)",
                  color: "var(--p-ink)",
                }}
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="p-t12 p-charcoal cursor-pointer rounded-full border px-4 py-1.5 font-medium"
              style={{ borderColor: "var(--p-border)" }}
            >
              Cancel
            </button>
            <button type="submit" className="p-btn-save">
              Save Employee
            </button>
          </div>
        </form>
      )}

      {/* Employee Cards Grid */}
      {filteredEmployees.length === 0 ? (
        <div className="p-card p-10 text-center">
          <p className="p-t14 p-ink font-semibold">No employees found</p>
          <p className="p-t12 p-muted mt-1">
            Try adjusting your division filter or search keyword.
          </p>
        </div>
      ) : (
        <m.div
          variants={PORTAL_STAGGER_CONTAINER}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {filteredEmployees.map((emp) => {
            const accent = getEmployeeStatusAccent(emp.status);
            return (
              <m.article
                key={emp.id}
                variants={PORTAL_STAGGER_ITEM}
                onClick={() => onSelectEmployee(emp)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelectEmployee(emp);
                  }
                }}
                tabIndex={0}
                role="button"
                aria-label={`Open detail for ${emp.name} (${emp.status})`}
                className="p-card relative flex cursor-pointer flex-col justify-between overflow-hidden p-4 transition-all duration-200 hover:-translate-y-px hover:shadow-xs"
              >
                {/* Colored Vertical Status Stripe at Top-Right Edge */}
                <span
                  aria-hidden="true"
                  title={`Status: ${emp.status}`}
                  className="absolute top-4 right-0 h-7 w-[3.5px] rounded-l-full"
                  style={{ backgroundColor: accent.barColor }}
                />

                <div>
                  <div className="flex items-center justify-between gap-2 pr-1.5">
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-full border text-xs font-bold"
                      style={{
                        backgroundColor: "var(--p-surface-subtle)",
                        borderColor: "var(--p-border)",
                        color: "var(--p-ink)",
                      }}
                    >
                      {getInitials(emp.name)}
                    </div>

                    <span className="p-t10 p-muted shrink-0 tabular-nums">
                      {emp.employeeCode}
                    </span>
                  </div>

                  <div className="mt-3.5">
                    <h3 className="p-t14 p-ink truncate font-semibold">
                      {emp.name}
                    </h3>
                    <p className="p-t11 p-muted mt-0.5 truncate">{emp.role}</p>
                  </div>

                  <div className="mt-3.5 grid grid-cols-2 gap-2">
                    <div className="min-w-0">
                      <p className="p-t10 p-muted">Division</p>
                      <p className="p-t12 p-ink mt-0.5 truncate font-medium">
                        {emp.division}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="p-t10 p-muted">Joined</p>
                      <p className="p-t12 p-ink mt-0.5 truncate font-medium tabular-nums">
                        {formatHrDate(emp.joinedDate)}
                      </p>
                    </div>
                  </div>
                </div>

                <div
                  className="mt-3.5 flex items-center justify-between gap-2 border-t pt-3"
                  style={{ borderColor: "var(--p-border)" }}
                >
                  <div className="min-w-0">
                    <p className="p-t11 p-ink truncate font-medium">
                      {emp.email}
                    </p>
                    <p className="p-t10 p-muted truncate tabular-nums">
                      {emp.phone}
                    </p>
                  </div>

                  <span className="p-btn-arrow shrink-0" aria-hidden="true">
                    <ArrowUpRight size={14} />
                  </span>
                </div>
              </m.article>
            );
          })}
        </m.div>
      )}

      {/* Status Legend Bar */}
      <div
        className="p-card flex flex-wrap items-center justify-between gap-3 px-4 py-2.5"
        role="note"
        aria-label="Employee status indicator legend"
      >
        <div className="flex flex-wrap items-center gap-4">
          <span className="p-t11 p-muted font-medium">Status Indicator:</span>
          {EMPLOYEE_STATUS_LEGEND.map((item) => (
            <span
              key={item.status}
              className="p-t11 p-charcoal inline-flex items-center gap-2"
            >
              <span
                aria-hidden="true"
                className="inline-block h-3.5 w-[3.5px] rounded-full"
                style={{ backgroundColor: item.barColor }}
              />
              <span>
                {item.label}{" "}
                <strong className="p-ink font-semibold tabular-nums">
                  ({statusCounts[item.status] ?? 0})
                </strong>
              </span>
            </span>
          ))}
        </div>

        <span className="p-t11 p-muted tabular-nums">
          Showing {filteredEmployees.length} of {employees.length} staff
        </span>
      </div>
    </div>
  );
}

// ============================================================================
// 2. PRESENCES TABLE VIEW (Defaults to Today, Row Left-Stripe Status)
// ============================================================================

interface PresencesTableViewProps {
  presences: PresenceRecord[];
  defaultDate?: string;
  onSelectEmployeeById?: (employeeId: string, employeeName: string) => void;
}

export function PresencesTableView({
  presences,
  defaultDate,
  onSelectEmployeeById,
}: PresencesTableViewProps) {
  const todayIso = useMemo(() => defaultDate ?? getLocalTodayIso(), [defaultDate]);
  const [selectedDate, setSelectedDate] = useState<string>(todayIso);
  const [statusFilter, setStatusFilter] = useState<"ALL" | PresenceStatus>(
    "ALL"
  );
  const [searchQuery, setSearchQuery] = useState("");

  const {
    colWidths,
    customTotalWidth,
    defaultMinWidth,
    startResize,
    resetColumn,
  } = useResizableColumns([150, 230, 160, 280, 160]);

  const dateScopedPresences = useMemo(() => {
    if (!selectedDate) return presences;
    return presences.filter((p) => p.reportedAt === selectedDate);
  }, [presences, selectedDate]);

  const statusCounts = useMemo(() => {
    const counts: Record<PresenceStatus, number> = {
      Present: 0,
      "On Field": 0,
      Late: 0,
      Leave: 0,
    };
    for (const item of dateScopedPresences) {
      counts[item.status] = (counts[item.status] ?? 0) + 1;
    }
    return counts;
  }, [dateScopedPresences]);

  const filteredPresences = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dateScopedPresences.filter((item) => {
      if (statusFilter !== "ALL" && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.employeeName.toLowerCase().includes(q) ||
        item.role.toLowerCase().includes(q) ||
        item.division.toLowerCase().includes(q) ||
        item.siteNote.toLowerCase().includes(q) ||
        item.locationMode.toLowerCase().includes(q)
      );
    });
  }, [dateScopedPresences, statusFilter, searchQuery]);

  const isTodaySelected = selectedDate === todayIso;

  return (
    <div className="p-card overflow-hidden">
      <div className="space-y-3 p-5 pb-3">
        {/* Top Row: Quick Date Scope (Today / All Dates / Date Picker) + Search */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedDate(todayIso)}
              className="p-t11 inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 font-medium transition-colors"
              style={{
                backgroundColor: isTodaySelected
                  ? "rgba(249, 115, 22, 0.10)"
                  : "var(--p-surface-subtle)",
                borderColor: isTodaySelected
                  ? "rgba(249, 115, 22, 0.35)"
                  : "var(--p-border)",
                color: isTodaySelected ? "#c2410c" : "var(--p-charcoal)",
              }}
            >
              <CalendarBlank size={13} weight="bold" aria-hidden="true" />
              <span>Today ({formatHrDate(todayIso)})</span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedDate("")}
              className="p-t11 cursor-pointer rounded-full border px-3 py-1.5 font-medium transition-colors"
              style={{
                backgroundColor:
                  selectedDate === ""
                    ? "rgba(249, 115, 22, 0.10)"
                    : "var(--p-surface-subtle)",
                borderColor:
                  selectedDate === ""
                    ? "rgba(249, 115, 22, 0.35)"
                    : "var(--p-border)",
                color: selectedDate === "" ? "#c2410c" : "var(--p-charcoal)",
              }}
            >
              All Dates ({presences.length})
            </button>

            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              aria-label="Filter presence by specific date"
              className="p-t11 rounded-full border px-3 py-1 outline-none tabular-nums"
              style={{
                backgroundColor: "var(--p-surface-subtle)",
                borderColor: "var(--p-border)",
                color: "var(--p-ink)",
              }}
            />
          </div>

          <div className="relative">
            <MagnifyingGlass
              size={14}
              className="p-muted pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search employee or site..."
              aria-label="Search presence logs"
              className="p-t12 rounded-full border py-1.5 pr-3 pl-8 outline-none"
              style={{
                backgroundColor: "var(--p-surface-subtle)",
                borderColor: "var(--p-border)",
                color: "var(--p-ink)",
                minWidth: "220px",
              }}
            />
          </div>
        </div>

        {/* Second Row: Status Filter Pills */}
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="tablist"
          aria-label="Filter presence by status"
        >
          <button
            type="button"
            onClick={() => setStatusFilter("ALL")}
            className="p-t11 cursor-pointer rounded-full border px-3 py-1.5 font-medium transition-colors"
            style={{
              backgroundColor:
                statusFilter === "ALL" ? "var(--p-ink)" : "var(--p-surface)",
              borderColor:
                statusFilter === "ALL" ? "var(--p-ink)" : "var(--p-border)",
              color:
                statusFilter === "ALL"
                  ? "var(--p-surface)"
                  : "var(--p-charcoal)",
            }}
          >
            All Logs ({dateScopedPresences.length})
          </button>

          {(["Present", "On Field", "Late", "Leave"] as PresenceStatus[]).map(
            (st) => {
              const isActive = statusFilter === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className="p-t11 cursor-pointer rounded-full border px-3 py-1.5 font-medium transition-colors"
                  style={{
                    backgroundColor: isActive
                      ? "var(--p-ink)"
                      : "var(--p-surface)",
                    borderColor: isActive ? "var(--p-ink)" : "var(--p-border)",
                    color: isActive ? "var(--p-surface)" : "var(--p-charcoal)",
                  }}
                >
                  {st} ({statusCounts[st] ?? 0})
                </button>
              );
            }
          )}
        </div>

        {/* Table (Row Left-Stripe + Tint Status Indicator matching Sales Table) */}
        <div
          className="overflow-x-auto rounded-xl border"
          style={{ borderColor: "var(--p-border)" }}
        >
          <table
            className="w-full table-fixed border-collapse text-left"
            style={{
              width: customTotalWidth ? `${customTotalWidth}px` : "100%",
              minWidth: `${customTotalWidth ?? defaultMinWidth}px`,
            }}
          >
            <TableColGroup widths={colWidths} />
            <thead>
              <tr className="p-table-head sticky top-0 z-10">
                <ResizableTh
                  index={0}
                  onStartResize={startResize}
                  onReset={resetColumn}
                  className="px-3.5 py-2.5 font-medium"
                >
                  Reported At
                </ResizableTh>
                <ResizableTh
                  index={1}
                  onStartResize={startResize}
                  onReset={resetColumn}
                  className="px-3 py-2.5 font-medium"
                >
                  Name
                </ResizableTh>
                <ResizableTh
                  index={2}
                  onStartResize={startResize}
                  onReset={resetColumn}
                  className="px-3 py-2.5 font-medium"
                >
                  Division
                </ResizableTh>
                <ResizableTh
                  index={3}
                  onStartResize={startResize}
                  onReset={resetColumn}
                  className="px-3 py-2.5 font-medium"
                >
                  Location / Site
                </ResizableTh>
                <ResizableTh
                  index={4}
                  resizable={false}
                  onStartResize={startResize}
                  onReset={resetColumn}
                  className="px-3.5 py-2.5 text-right font-medium"
                >
                  Out / Duration
                </ResizableTh>
              </tr>
            </thead>
            <tbody className="p-table-body">
              {filteredPresences.map((item) => {
                const rowStyle = getPresenceRowStyle(item.status);
                return (
                  <tr
                    key={item.id}
                    title={`Status: ${item.status}`}
                    onClick={() =>
                      onSelectEmployeeById?.(item.employeeId, item.employeeName)
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelectEmployeeById?.(
                          item.employeeId,
                          item.employeeName
                        );
                      }
                    }}
                    tabIndex={0}
                    className="cursor-pointer transition-colors"
                    style={{
                      backgroundColor: rowStyle.rowBg,
                    }}
                  >
                    <td
                      className="px-3.5 py-2.5"
                      style={{
                        boxShadow: rowStyle.stripeColor
                          ? `inset 3.5px 0 0 ${rowStyle.stripeColor}`
                          : undefined,
                      }}
                    >
                      <p className="p-t12 p-ink truncate font-medium tabular-nums">
                        {formatHrDate(item.reportedAt)}
                      </p>
                      <p className="p-t10 p-muted truncate tabular-nums">
                        In {item.checkInTime}
                      </p>
                    </td>

                    <td className="px-3 py-2.5">
                      <p className="p-t12 p-ink truncate font-semibold">
                        {item.employeeName}
                      </p>
                      <p className="p-t11 p-muted truncate">{item.role}</p>
                    </td>

                    <td className="px-3 py-2.5">
                      <span className="p-chip">{item.division}</span>
                    </td>

                    <td className="px-3 py-2.5">
                      <p className="p-t12 p-ink truncate font-medium">
                        {item.locationMode}
                      </p>
                      <p className="p-t11 p-muted truncate">{item.siteNote}</p>
                    </td>

                    <td className="px-3.5 py-2.5 text-right">
                      <p className="p-t12 p-ink truncate font-medium tabular-nums">
                        {item.durationLabel}
                      </p>
                      <p className="p-t10 p-muted truncate tabular-nums">
                        {item.checkOutTime
                          ? `Out ${item.checkOutTime}`
                          : "Active shift"}
                      </p>
                    </td>
                  </tr>
                );
              })}

              {filteredPresences.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="p-t12 p-muted px-4 py-12 text-center"
                  >
                    No attendance records found for{" "}
                    {selectedDate ? formatHrDate(selectedDate) : "this filter"}.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Row Status Legend (Clean Vertical Stripe matching Employees Legend) */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-t pt-2.5"
          style={{ borderColor: "var(--p-border)" }}
          role="note"
          aria-label="Presence row status legend"
        >
          <div className="flex flex-wrap items-center gap-4">
            <span className="p-t11 p-muted font-medium">Row Status:</span>
            {PRESENCE_STATUS_LEGEND.map((item) => (
              <span
                key={item.status}
                className="p-t11 p-charcoal inline-flex items-center gap-2"
              >
                <span
                  aria-hidden="true"
                  className="inline-block h-3.5 w-[3.5px] rounded-full"
                  style={{ backgroundColor: item.barColor }}
                />
                <span>
                  {item.label}{" "}
                  <strong className="p-ink font-semibold tabular-nums">
                    ({statusCounts[item.status] ?? 0})
                  </strong>
                </span>
              </span>
            ))}
          </div>
        </div>
      </div>

      <div
        className="p-t11 p-muted flex flex-wrap items-center justify-between gap-2 border-t px-5 py-2.5"
        style={{
          borderColor: "var(--p-border)",
          backgroundColor: "var(--p-surface-subtle)",
        }}
      >
        <span className="tabular-nums">
          Showing {filteredPresences.length} of {dateScopedPresences.length}{" "}
          logs{selectedDate ? ` · ${formatHrDate(selectedDate)}` : ""}
        </span>
        <span>Click any row to view staff profile</span>
      </div>
    </div>
  );
}

// ============================================================================
// 3. OVERTIME REQUESTS TABLE VIEW
// ============================================================================

interface OvertimeRequestsTableViewProps {
  requests: OvertimeRequestRecord[];
  employees: EmployeeRecord[];
  onCreateRequest: (draft: NewOvertimeDraft, employee: EmployeeRecord) => void;
  onUpdateStatus: (requestId: string, status: "Approved" | "Rejected") => void;
  onSelectEmployeeById?: (employeeId: string, employeeName: string) => void;
}

export function OvertimeRequestsTableView({
  requests,
  employees,
  onCreateRequest,
  onUpdateStatus,
  onSelectEmployeeById,
}: OvertimeRequestsTableViewProps) {
  const [statusFilter, setStatusFilter] = useState<"ALL" | OvertimeStatus>(
    "ALL"
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [showNewForm, setShowNewForm] = useState(false);

  const [employeeId, setEmployeeId] = useState(
    () => employees[0]?.id ?? "emp-001"
  );
  const [overtimeDate, setOvertimeDate] = useState(() => getLocalTodayIso());
  const [startTime, setStartTime] = useState("18:00");
  const [endTime, setEndTime] = useState("21:00");
  const [hours, setHours] = useState("3.0");
  const [missionNo, setMissionNo] = useState("");
  const [reason, setReason] = useState("");

  const statusCounts = useMemo(() => {
    const counts: Record<OvertimeStatus, number> = {
      Pending: 0,
      Approved: 0,
      Rejected: 0,
    };
    for (const r of requests) {
      counts[r.status] = (counts[r.status] ?? 0) + 1;
    }
    return counts;
  }, [requests]);

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requests.filter((r) => {
      if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.employeeName.toLowerCase().includes(q) ||
        r.division.toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q) ||
        r.missionNo.toLowerCase().includes(q)
      );
    });
  }, [requests, statusFilter, searchQuery]);

  function handleSubmitOvertime(e: React.FormEvent) {
    e.preventDefault();
    const targetEmp =
      employees.find((emp) => emp.id === employeeId) ?? employees[0];
    if (!targetEmp || !reason.trim()) return;
    const numericHours = Math.max(0.5, Number(hours) || 2);
    onCreateRequest(
      {
        employeeId: targetEmp.id,
        overtimeDate: overtimeDate || getLocalTodayIso(),
        startTime,
        endTime,
        hours: numericHours,
        reason: reason.trim(),
        missionNo: missionNo.trim(),
      },
      targetEmp
    );
    setReason("");
    setMissionNo("");
    setShowNewForm(false);
  }

  return (
    <div className="space-y-4">
      <div className="p-card overflow-hidden">
        <div className="space-y-3 p-5 pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div
              className="flex flex-wrap items-center gap-1.5"
              role="tablist"
              aria-label="Filter overtime requests by status"
            >
              <button
                type="button"
                onClick={() => setStatusFilter("ALL")}
                className="p-t11 cursor-pointer rounded-full border px-3 py-1.5 font-medium transition-colors"
                style={{
                  backgroundColor:
                    statusFilter === "ALL"
                      ? "var(--p-ink)"
                      : "var(--p-surface)",
                  borderColor:
                    statusFilter === "ALL"
                      ? "var(--p-ink)"
                      : "var(--p-border)",
                  color:
                    statusFilter === "ALL"
                      ? "var(--p-surface)"
                      : "var(--p-charcoal)",
                }}
              >
                All Requests ({requests.length})
              </button>

              {(["Pending", "Approved", "Rejected"] as OvertimeStatus[]).map(
                (st) => {
                  const isActive = statusFilter === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className="p-t11 cursor-pointer rounded-full border px-3 py-1.5 font-medium transition-colors"
                      style={{
                        backgroundColor: isActive
                          ? "var(--p-ink)"
                          : "var(--p-surface)",
                        borderColor: isActive
                          ? "var(--p-ink)"
                          : "var(--p-border)",
                        color: isActive
                          ? "var(--p-surface)"
                          : "var(--p-charcoal)",
                      }}
                    >
                      {st} ({statusCounts[st] ?? 0})
                    </button>
                  );
                }
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <MagnifyingGlass
                  size={14}
                  className="p-muted pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search staff, mission, reason..."
                  aria-label="Search overtime requests"
                  className="p-t12 rounded-full border py-1.5 pr-3 pl-8 outline-none"
                  style={{
                    backgroundColor: "var(--p-surface-subtle)",
                    borderColor: "var(--p-border)",
                    color: "var(--p-ink)",
                    minWidth: "210px",
                  }}
                />
              </div>

              <button
                type="button"
                onClick={() => setShowNewForm((prev) => !prev)}
                className="p-btn-save"
              >
                <Plus size={13} weight="bold" aria-hidden="true" />
                <span>New Overtime</span>
              </button>
            </div>
          </div>

          {showNewForm && (
            <form
              onSubmit={handleSubmitOvertime}
              className="rounded-2xl border p-4"
              style={{
                backgroundColor: "var(--p-surface-subtle)",
                borderColor: "var(--p-border)",
              }}
            >
              <div className="mb-3 flex items-center justify-between">
                <h3 className="p-t13 p-ink font-semibold">
                  Submit Overtime Request
                </h3>
                <button
                  type="button"
                  onClick={() => setShowNewForm(false)}
                  aria-label="Close overtime form"
                  className="p-btn-circle"
                >
                  <X size={13} aria-hidden="true" />
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
                <div className="lg:col-span-2">
                  <label className="p-t11 p-muted mb-1 block font-medium">
                    Employee
                  </label>
                  <select
                    value={employeeId}
                    onChange={(e) => setEmployeeId(e.target.value)}
                    className="p-t12 w-full rounded-xl border px-3 py-2 outline-none"
                    style={{
                      backgroundColor: "var(--p-surface)",
                      borderColor: "var(--p-border)",
                      color: "var(--p-ink)",
                    }}
                  >
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} ({emp.division})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="p-t11 p-muted mb-1 block font-medium">
                    Date
                  </label>
                  <input
                    type="date"
                    value={overtimeDate}
                    onChange={(e) => setOvertimeDate(e.target.value)}
                    className="p-t12 w-full rounded-xl border px-3 py-2 outline-none"
                    style={{
                      backgroundColor: "var(--p-surface)",
                      borderColor: "var(--p-border)",
                      color: "var(--p-ink)",
                    }}
                  />
                </div>

                <div>
                  <label className="p-t11 p-muted mb-1 block font-medium">
                    Start – End
                  </label>
                  <div className="flex items-center gap-1">
                    <input
                      type="time"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="p-t11 w-full rounded-xl border px-2 py-2 outline-none"
                      style={{
                        backgroundColor: "var(--p-surface)",
                        borderColor: "var(--p-border)",
                        color: "var(--p-ink)",
                      }}
                    />
                    <input
                      type="time"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className="p-t11 w-full rounded-xl border px-2 py-2 outline-none"
                      style={{
                        backgroundColor: "var(--p-surface)",
                        borderColor: "var(--p-border)",
                        color: "var(--p-ink)",
                      }}
                    />
                  </div>
                </div>

                <div>
                  <label className="p-t11 p-muted mb-1 block font-medium">
                    Total Hours
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.5"
                    max="12"
                    value={hours}
                    onChange={(e) => setHours(e.target.value)}
                    className="p-t12 w-full rounded-xl border px-3 py-2 outline-none"
                    style={{
                      backgroundColor: "var(--p-surface)",
                      borderColor: "var(--p-border)",
                      color: "var(--p-ink)",
                    }}
                  />
                </div>

                <div>
                  <label className="p-t11 p-muted mb-1 block font-medium">
                    Mission Ref (Opt)
                  </label>
                  <input
                    type="text"
                    value={missionNo}
                    onChange={(e) => setMissionNo(e.target.value)}
                    placeholder="SM/2026/..."
                    className="p-t12 w-full rounded-xl border px-3 py-2 outline-none"
                    style={{
                      backgroundColor: "var(--p-surface)",
                      borderColor: "var(--p-border)",
                      color: "var(--p-ink)",
                    }}
                  />
                </div>

                <div className="sm:col-span-2 lg:col-span-5">
                  <label className="p-t11 p-muted mb-1 block font-medium">
                    Overtime Task / Justification *
                  </label>
                  <input
                    type="text"
                    required
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Describe field commissioning, maintenance window, or urgent billing task..."
                    className="p-t12 w-full rounded-xl border px-3 py-2 outline-none"
                    style={{
                      backgroundColor: "var(--p-surface)",
                      borderColor: "var(--p-border)",
                      color: "var(--p-ink)",
                    }}
                  />
                </div>

                <div className="flex items-end justify-end">
                  <button type="submit" className="p-btn-save w-full justify-center">
                    Submit Request
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Table */}
          <div
            className="overflow-x-auto rounded-xl border"
            style={{ borderColor: "var(--p-border)" }}
          >
            <table className="w-full min-w-[820px] border-collapse text-left">
              <thead>
                <tr className="p-table-head">
                  <th className="px-3 py-2.5 font-medium">Overtime Date</th>
                  <th className="px-3 py-2.5 font-medium">Employee</th>
                  <th className="px-3 py-2.5 font-medium">Window &amp; Hours</th>
                  <th className="px-3 py-2.5 font-medium">
                    Mission / Justification
                  </th>
                  <th className="px-3 py-2.5 text-right font-medium">
                    Status / Action
                  </th>
                </tr>
              </thead>
              <tbody className="p-table-body">
                {filteredRequests.map((req) => {
                  const pill = getOvertimeStatusPillStyle(req.status);
                  return (
                    <tr key={req.id}>
                      <td className="px-3 py-2.5">
                        <p className="p-t12 p-ink font-medium tabular-nums">
                          {formatHrDate(req.overtimeDate)}
                        </p>
                        <p className="p-t10 p-muted tabular-nums">
                          Submitted {formatHrDate(req.submittedAt)}
                        </p>
                      </td>

                      <td className="px-3 py-2.5">
                        <button
                          type="button"
                          onClick={() =>
                            onSelectEmployeeById?.(
                              req.employeeId,
                              req.employeeName
                            )
                          }
                          className="p-t12 p-ink cursor-pointer text-left font-semibold hover:underline"
                        >
                          {req.employeeName}
                        </button>
                        <p className="p-t11 p-muted">{req.division}</p>
                      </td>

                      <td className="px-3 py-2.5">
                        <p className="p-t12 p-ink inline-flex items-center gap-1 font-semibold tabular-nums">
                          <Clock size={13} aria-hidden="true" />
                          <span>{req.hours.toFixed(1)}h</span>
                        </p>
                        <p className="p-t10 p-muted tabular-nums">
                          {req.startTime} – {req.endTime}
                        </p>
                      </td>

                      <td className="max-w-[320px] px-3 py-2.5">
                        {req.missionNo && (
                          <span className="p-chip mb-1 inline-block tabular-nums">
                            {req.missionNo}
                          </span>
                        )}
                        <p className="p-t12 p-ink line-clamp-2">{req.reason}</p>
                      </td>

                      <td className="px-3 py-2.5 text-right">
                        {req.status === "Pending" ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onUpdateStatus(req.id, "Approved")}
                              className="p-t11 inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 font-medium transition-opacity hover:opacity-80"
                              style={{
                                backgroundColor: "var(--p-status-ok-bg)",
                                borderColor: "var(--p-status-ok-border)",
                                color: "var(--p-status-ok-text)",
                              }}
                            >
                              <Check size={12} weight="bold" aria-hidden="true" />
                              <span>Approve</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onUpdateStatus(req.id, "Rejected")}
                              className="p-t11 inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 font-medium transition-opacity hover:opacity-80"
                              style={{
                                backgroundColor: "rgba(239, 68, 68, 0.10)",
                                borderColor: "rgba(239, 68, 68, 0.25)",
                                color: "#b91c1c",
                              }}
                            >
                              <X size={12} weight="bold" aria-hidden="true" />
                              <span>Reject</span>
                            </button>
                          </div>
                        ) : (
                          <span
                            className="p-t11 inline-flex rounded-full px-2.5 py-0.5 font-medium"
                            style={{
                              backgroundColor: pill.bg,
                              border: `1px solid ${pill.border}`,
                              color: pill.text,
                            }}
                          >
                            {req.status}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}

                {filteredRequests.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="p-t12 p-muted px-4 py-12 text-center"
                    >
                      No overtime requests match the active filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div
          className="p-t11 p-muted flex items-center justify-between border-t px-5 py-2.5"
          style={{
            borderColor: "var(--p-border)",
            backgroundColor: "var(--p-surface-subtle)",
          }}
        >
          <span className="tabular-nums">
            Showing {filteredRequests.length} of {requests.length} overtime
            requests
          </span>
        </div>
      </div>
    </div>
  );
}