import { z } from "zod";
import { matchesPeriodScope, type PeriodScope } from "./data";

export const HR_DIVISIONS = [
  "ICT",
  "Managed Service",
  "FOA",
  "Operations",
  "Finance & Admin",
  "Lainnya",
] as const;

export type HrDivision = (typeof HR_DIVISIONS)[number];
export type HrDivisionFilter = "ALL" | HrDivision;

export type EmployeeStatus = "Active" | "On Field" | "On Leave";
export type PresenceStatus = "Present" | "On Field" | "Late" | "Leave";
export type PresenceLocationMode = "Office" | "On-Site (Client)" | "Remote";
export type OvertimeStatus = "Pending" | "Approved" | "Rejected";

export const employeeRecordSchema = z.object({
  id: z.string(),
  employeeCode: z.string(),
  name: z.string(),
  role: z.string(),
  division: z.enum(HR_DIVISIONS),
  status: z.enum(["Active", "On Field", "On Leave"]),
  joinedDate: z.string(),
  email: z.string(),
  phone: z.string(),
  experienceLabel: z.string(),
  annualLeaveQuota: z.number(),
  annualLeaveUsed: z.number(),
  weeklyHours: z.array(z.number()),
});

export type EmployeeRecord = z.infer<typeof employeeRecordSchema>;

export interface NewEmployeeDraft {
  name: string;
  role: string;
  division: HrDivision;
  status: EmployeeStatus;
  joinedDate: string;
  email: string;
  phone: string;
  experienceLabel: string;
}

export const presenceRecordSchema = z.object({
  id: z.string(),
  reportedAt: z.string(),
  checkInTime: z.string(),
  checkOutTime: z.string(),
  durationLabel: z.string(),
  employeeId: z.string(),
  employeeName: z.string(),
  role: z.string(),
  division: z.enum(HR_DIVISIONS),
  locationMode: z.enum(["Office", "On-Site (Client)", "Remote"]),
  siteNote: z.string(),
  status: z.enum(["Present", "On Field", "Late", "Leave"]),
});

export type PresenceRecord = z.infer<typeof presenceRecordSchema>;

export const overtimeRequestSchema = z.object({
  id: z.string(),
  submittedAt: z.string(),
  overtimeDate: z.string(),
  employeeId: z.string(),
  employeeName: z.string(),
  division: z.enum(HR_DIVISIONS),
  startTime: z.string(),
  endTime: z.string(),
  hours: z.number(),
  reason: z.string(),
  missionNo: z.string(),
  status: z.enum(["Pending", "Approved", "Rejected"]),
});

export type OvertimeRequestRecord = z.infer<typeof overtimeRequestSchema>;

export interface NewOvertimeDraft {
  employeeId: string;
  overtimeDate: string;
  startTime: string;
  endTime: string;
  hours: number;
  reason: string;
  missionNo: string;
}

export const SEED_EMPLOYEES: EmployeeRecord[] = [
  {
    id: "emp-001",
    employeeCode: "ITC-001",
    name: "Bono",
    role: "Senior Account Executive",
    division: "ICT",
    status: "On Field",
    joinedDate: "2022-03-14",
    email: "bono@itcom.co.id",
    phone: "+62 812-2104-8810",
    experienceLabel: "4+ Years",
    annualLeaveQuota: 12,
    annualLeaveUsed: 3,
    weeklyHours: [8.5, 9.2, 8.8, 9.5, 8.4, 4.0],
  },
  {
    id: "emp-002",
    employeeCode: "ITC-002",
    name: "Raka Pratama",
    role: "Network & CCTV Lead Engineer",
    division: "ICT",
    status: "On Field",
    joinedDate: "2021-08-02",
    email: "raka.pratama@itcom.co.id",
    phone: "+62 813-9401-3321",
    experienceLabel: "5+ Years",
    annualLeaveQuota: 12,
    annualLeaveUsed: 4,
    weeklyHours: [9.0, 8.5, 9.5, 10.0, 8.5, 5.0],
  },
  {
    id: "emp-003",
    employeeCode: "ITC-003",
    name: "Nadia Putri",
    role: "Managed Service Coordinator",
    division: "Managed Service",
    status: "Active",
    joinedDate: "2023-01-16",
    email: "nadia.putri@itcom.co.id",
    phone: "+62 857-2219-4402",
    experienceLabel: "3+ Years",
    annualLeaveQuota: 12,
    annualLeaveUsed: 2,
    weeklyHours: [8.0, 8.2, 8.5, 8.0, 8.3, 0],
  },
  {
    id: "emp-004",
    employeeCode: "ITC-004",
    name: "Dimas Saputra",
    role: "Fiber Optic Splicing Specialist",
    division: "FOA",
    status: "On Field",
    joinedDate: "2022-11-07",
    email: "dimas.saputra@itcom.co.id",
    phone: "+62 821-1890-7745",
    experienceLabel: "4 Years",
    annualLeaveQuota: 12,
    annualLeaveUsed: 5,
    weeklyHours: [8.5, 9.0, 9.2, 8.8, 9.0, 4.5],
  },
  {
    id: "emp-005",
    employeeCode: "ITC-005",
    name: "Siti Rahmawati",
    role: "Finance & Tax Billing Officer",
    division: "Finance & Admin",
    status: "Active",
    joinedDate: "2021-05-10",
    email: "siti.rahma@itcom.co.id",
    phone: "+62 812-8871-6092",
    experienceLabel: "5+ Years",
    annualLeaveQuota: 12,
    annualLeaveUsed: 2,
    weeklyHours: [8.0, 8.4, 8.1, 8.5, 8.0, 0],
  },
  {
    id: "emp-006",
    employeeCode: "ITC-006",
    name: "Fajar Nugroho",
    role: "NOC & Infrastructure Support",
    division: "Managed Service",
    status: "Active",
    joinedDate: "2023-07-03",
    email: "fajar.nugroho@itcom.co.id",
    phone: "+62 878-3410-9120",
    experienceLabel: "3 Years",
    annualLeaveQuota: 12,
    annualLeaveUsed: 1,
    weeklyHours: [8.2, 8.0, 8.6, 8.4, 8.1, 3.5],
  },
  {
    id: "emp-007",
    employeeCode: "ITC-007",
    name: "Andi Kurniawan",
    role: "Fleet & Warehouse Logistics",
    division: "Operations",
    status: "Active",
    joinedDate: "2022-06-20",
    email: "andi.kurniawan@itcom.co.id",
    phone: "+62 819-0452-1183",
    experienceLabel: "4 Years",
    annualLeaveQuota: 12,
    annualLeaveUsed: 3,
    weeklyHours: [8.5, 8.3, 8.0, 8.7, 8.2, 3.0],
  },
  {
    id: "emp-008",
    employeeCode: "ITC-008",
    name: "Tania Maharani",
    role: "Enterprise Account Manager",
    division: "FOA",
    status: "On Leave",
    joinedDate: "2024-02-12",
    email: "tania.maharani@itcom.co.id",
    phone: "+62 813-7720-5591",
    experienceLabel: "2+ Years",
    annualLeaveQuota: 12,
    annualLeaveUsed: 4,
    weeklyHours: [8.0, 8.1, 0, 8.4, 8.0, 0],
  },
];

export const SEED_PRESENCES: PresenceRecord[] = [
  {
    id: "prs-101",
    reportedAt: "2026-12-14",
    checkInTime: "07:58",
    checkOutTime: "",
    durationLabel: "In Progress",
    employeeId: "emp-001",
    employeeName: "Bono",
    role: "Senior Account Executive",
    division: "ICT",
    locationMode: "On-Site (Client)",
    siteNote: "PT Sinar Terang · Survey & Handover",
    status: "On Field",
  },
  {
    id: "prs-102",
    reportedAt: "2026-12-14",
    checkInTime: "08:02",
    checkOutTime: "",
    durationLabel: "In Progress",
    employeeId: "emp-002",
    employeeName: "Raka Pratama",
    role: "Network & CCTV Lead Engineer",
    division: "ICT",
    locationMode: "On-Site (Client)",
    siteNote: "Hotel Sariater Pasteur · CCTV Rack",
    status: "On Field",
  },
  {
    id: "prs-103",
    reportedAt: "2026-12-14",
    checkInTime: "07:54",
    checkOutTime: "",
    durationLabel: "In Progress",
    employeeId: "emp-003",
    employeeName: "Nadia Putri",
    role: "Managed Service Coordinator",
    division: "Managed Service",
    locationMode: "Office",
    siteNote: "IT-Com HQ · NOC Desk",
    status: "Present",
  },
  {
    id: "prs-104",
    reportedAt: "2026-12-14",
    checkInTime: "08:19",
    checkOutTime: "",
    durationLabel: "In Progress",
    employeeId: "emp-004",
    employeeName: "Dimas Saputra",
    role: "Fiber Optic Splicing Specialist",
    division: "FOA",
    locationMode: "On-Site (Client)",
    siteNote: "Linknet Node Pasteur · OTDR Test",
    status: "Late",
  },
  {
    id: "prs-105",
    reportedAt: "2026-12-14",
    checkInTime: "07:50",
    checkOutTime: "",
    durationLabel: "In Progress",
    employeeId: "emp-005",
    employeeName: "Siti Rahmawati",
    role: "Finance & Tax Billing Officer",
    division: "Finance & Admin",
    locationMode: "Office",
    siteNote: "IT-Com HQ · Finance Room",
    status: "Present",
  },
  {
    id: "prs-106",
    reportedAt: "2026-12-14",
    checkInTime: "08:01",
    checkOutTime: "",
    durationLabel: "In Progress",
    employeeId: "emp-006",
    employeeName: "Fajar Nugroho",
    role: "NOC & Infrastructure Support",
    division: "Managed Service",
    locationMode: "Office",
    siteNote: "IT-Com HQ · Monitoring",
    status: "Present",
  },
  {
    id: "prs-107",
    reportedAt: "2026-12-14",
    checkInTime: "07:57",
    checkOutTime: "",
    durationLabel: "In Progress",
    employeeId: "emp-007",
    employeeName: "Andi Kurniawan",
    role: "Fleet & Warehouse Logistics",
    division: "Operations",
    locationMode: "Office",
    siteNote: "Warehouse & Staging Area",
    status: "Present",
  },
  {
    id: "prs-108",
    reportedAt: "2026-12-14",
    checkInTime: "-",
    checkOutTime: "-",
    durationLabel: "Annual Leave",
    employeeId: "emp-008",
    employeeName: "Tania Maharani",
    role: "Enterprise Account Manager",
    division: "FOA",
    locationMode: "Remote",
    siteNote: "Approved Annual Leave (1 Day)",
    status: "Leave",
  },
  {
    id: "prs-109",
    reportedAt: "2026-12-13",
    checkInTime: "08:00",
    checkOutTime: "17:12",
    durationLabel: "9h 12m",
    employeeId: "emp-001",
    employeeName: "Bono",
    role: "Senior Account Executive",
    division: "ICT",
    locationMode: "Office",
    siteNote: "IT-Com HQ · Quotation Review",
    status: "Present",
  },
  {
    id: "prs-110",
    reportedAt: "2026-12-13",
    checkInTime: "07:55",
    checkOutTime: "18:30",
    durationLabel: "10h 35m",
    employeeId: "emp-002",
    employeeName: "Raka Pratama",
    role: "Network & CCTV Lead Engineer",
    division: "ICT",
    locationMode: "On-Site (Client)",
    siteNote: "Hotel Sariater Pasteur · Commissioning",
    status: "On Field",
  },
  {
    id: "prs-111",
    reportedAt: "2026-12-13",
    checkInTime: "08:04",
    checkOutTime: "17:05",
    durationLabel: "9h 01m",
    employeeId: "emp-003",
    employeeName: "Nadia Putri",
    role: "Managed Service Coordinator",
    division: "Managed Service",
    locationMode: "Office",
    siteNote: "IT-Com HQ · SLA Monthly Report",
    status: "Present",
  },
  {
    id: "prs-112",
    reportedAt: "2026-12-12",
    checkInTime: "07:52",
    checkOutTime: "17:40",
    durationLabel: "9h 48m",
    employeeId: "emp-004",
    employeeName: "Dimas Saputra",
    role: "Fiber Optic Splicing Specialist",
    division: "FOA",
    locationMode: "On-Site (Client)",
    siteNote: "Linknet Backbone · Core Splicing",
    status: "On Field",
  },
];

export const SEED_OVERTIME_REQUESTS: OvertimeRequestRecord[] = [
  {
    id: "ot-201",
    submittedAt: "2026-12-13",
    overtimeDate: "2026-12-14",
    employeeId: "emp-002",
    employeeName: "Raka Pratama",
    division: "ICT",
    startTime: "18:00",
    endTime: "21:30",
    hours: 3.5,
    reason: "Final NVR configuration & night-vision calibration at Hotel Sariater",
    missionNo: "SM/2026/12/018",
    status: "Pending",
  },
  {
    id: "ot-202",
    submittedAt: "2026-12-13",
    overtimeDate: "2026-12-14",
    employeeId: "emp-004",
    employeeName: "Dimas Saputra",
    division: "FOA",
    startTime: "18:30",
    endTime: "22:00",
    hours: 3.5,
    reason: "Maintenance window fiber cutover & OTDR attenuation sign-off",
    missionNo: "SM/2026/12/021",
    status: "Pending",
  },
  {
    id: "ot-203",
    submittedAt: "2026-12-12",
    overtimeDate: "2026-12-12",
    employeeId: "emp-005",
    employeeName: "Siti Rahmawati",
    division: "Finance & Admin",
    startTime: "17:30",
    endTime: "20:00",
    hours: 2.5,
    reason: "Year-end e-Faktur reconciliation and December invoice batch verification",
    missionNo: "",
    status: "Approved",
  },
  {
    id: "ot-204",
    submittedAt: "2026-12-11",
    overtimeDate: "2026-12-11",
    employeeId: "emp-006",
    employeeName: "Fajar Nugroho",
    division: "Managed Service",
    startTime: "19:00",
    endTime: "21:30",
    hours: 2.5,
    reason: "MikroTik core router firmware upgrade outside client operational hours",
    missionNo: "SM/2026/12/014",
    status: "Approved",
  },
  {
    id: "ot-205",
    submittedAt: "2026-12-09",
    overtimeDate: "2026-12-09",
    employeeId: "emp-007",
    employeeName: "Andi Kurniawan",
    division: "Operations",
    startTime: "17:30",
    endTime: "19:00",
    hours: 1.5,
    reason: "Inbound Hikvision & cable reel unloading check",
    missionNo: "",
    status: "Rejected",
  },
];

// --- Employees Store ---
const EMPLOYEES_STORAGE_KEY = "itcom-portal-hr-employees";
const EMPLOYEES_EVENT = "itcom-portal-hr-employees-change";
let employeesMemoryFallback: EmployeeRecord[] = SEED_EMPLOYEES;
let cachedRawEmployees: string | null = null;
let cachedParsedEmployees: EmployeeRecord[] = SEED_EMPLOYEES;

export function subscribeEmployees(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(EMPLOYEES_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(EMPLOYEES_EVENT, callback);
  };
}

export function getEmployeesSnapshot(): EmployeeRecord[] {
  try {
    const raw = window.localStorage.getItem(EMPLOYEES_STORAGE_KEY);
    if (!raw) return SEED_EMPLOYEES;
    if (raw === cachedRawEmployees) return cachedParsedEmployees;
    const parsed = z.array(employeeRecordSchema).safeParse(JSON.parse(raw));
    cachedRawEmployees = raw;
    cachedParsedEmployees = parsed.success ? parsed.data : SEED_EMPLOYEES;
    return cachedParsedEmployees;
  } catch {
    return employeesMemoryFallback;
  }
}

export function getEmployeesServerSnapshot(): EmployeeRecord[] {
  return SEED_EMPLOYEES;
}

function persistEmployees(next: EmployeeRecord[]) {
  employeesMemoryFallback = next;
  try {
    const serialized = JSON.stringify(next);
    cachedRawEmployees = serialized;
    cachedParsedEmployees = next;
    window.localStorage.setItem(EMPLOYEES_STORAGE_KEY, serialized);
  } catch {
    // Fallback relies on employeesMemoryFallback
  }
  window.dispatchEvent(new Event(EMPLOYEES_EVENT));
}

export function addEmployeeToStore(draft: NewEmployeeDraft): EmployeeRecord {
  const current = getEmployeesSnapshot();
  const nextNumber = current.length + 1;
  const code = `ITC-${String(nextNumber).padStart(3, "0")}`;
  const created: EmployeeRecord = {
    id: `emp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    employeeCode: code,
    name: draft.name.trim(),
    role: draft.role.trim(),
    division: draft.division,
    status: draft.status,
    joinedDate: draft.joinedDate,
    email: draft.email.trim(),
    phone: draft.phone.trim(),
    experienceLabel: draft.experienceLabel.trim() || "1+ Year",
    annualLeaveQuota: 12,
    annualLeaveUsed: 0,
    weeklyHours: [8.0, 8.0, 8.0, 8.0, 8.0, 0],
  };
  persistEmployees([created, ...current]);
  return created;
}

/**
 * Automatically ensures any salesperson already present in portal sales targets or invoices
 * is represented in the Employee Directory without duplicating existing names.
 */
export function mergeEmployeesWithSales(
  employees: EmployeeRecord[],
  salesEntries: Array<{ name: string; division?: string }>
): EmployeeRecord[] {
  const existingNames = new Set(
    employees.map((emp) => emp.name.trim().toLowerCase())
  );
  const additions: EmployeeRecord[] = [];
  let seq = employees.length + 1;

  for (const entry of salesEntries) {
    const cleanName = entry.name.trim();
    if (!cleanName || existingNames.has(cleanName.toLowerCase())) continue;
    existingNames.add(cleanName.toLowerCase());

    const mappedDivision: HrDivision =
      entry.division === "Managed Service"
        ? "Managed Service"
        : entry.division === "FOA"
          ? "FOA"
          : "ICT";

    const slug = cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ".")
      .replace(/^\.|\.$/g, "");

    additions.push({
      id: `emp-sync-${slug || seq}`,
      employeeCode: `ITC-${String(seq).padStart(3, "0")}`,
      name: cleanName,
      role: "Account Executive",
      division: mappedDivision,
      status: "Active",
      joinedDate: "2023-04-01",
      email: `${slug || `sales${seq}`}@itcom.co.id`,
      phone: `+62 812-2000-${String(1000 + seq).slice(-4)}`,
      experienceLabel: "3+ Years",
      annualLeaveQuota: 12,
      annualLeaveUsed: 2,
      weeklyHours: [8.2, 8.5, 8.0, 8.6, 8.1, 2.0],
    });
    seq += 1;
  }

  return additions.length > 0 ? [...employees, ...additions] : employees;
}

// --- Presences Store ---
const PRESENCES_STORAGE_KEY = "itcom-portal-hr-presences";
const PRESENCES_EVENT = "itcom-portal-hr-presences-change";
const presencesMemoryFallback: PresenceRecord[] = SEED_PRESENCES;
let cachedRawPresences: string | null = null;
let cachedParsedPresences: PresenceRecord[] = SEED_PRESENCES;

export function subscribePresences(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(PRESENCES_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(PRESENCES_EVENT, callback);
  };
}

export function getPresencesSnapshot(): PresenceRecord[] {
  try {
    const raw = window.localStorage.getItem(PRESENCES_STORAGE_KEY);
    if (!raw) return SEED_PRESENCES;
    if (raw === cachedRawPresences) return cachedParsedPresences;
    const parsed = z.array(presenceRecordSchema).safeParse(JSON.parse(raw));
    cachedRawPresences = raw;
    cachedParsedPresences = parsed.success ? parsed.data : SEED_PRESENCES;
    return cachedParsedPresences;
  } catch {
    return presencesMemoryFallback;
  }
}

export function getPresencesServerSnapshot(): PresenceRecord[] {
  return SEED_PRESENCES;
}

// --- Overtime Requests Store ---
const OVERTIME_STORAGE_KEY = "itcom-portal-hr-overtime";
const OVERTIME_EVENT = "itcom-portal-hr-overtime-change";
let overtimeMemoryFallback: OvertimeRequestRecord[] = SEED_OVERTIME_REQUESTS;
let cachedRawOvertime: string | null = null;
let cachedParsedOvertime: OvertimeRequestRecord[] = SEED_OVERTIME_REQUESTS;

export function subscribeOvertimeRequests(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(OVERTIME_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(OVERTIME_EVENT, callback);
  };
}

export function getOvertimeRequestsSnapshot(): OvertimeRequestRecord[] {
  try {
    const raw = window.localStorage.getItem(OVERTIME_STORAGE_KEY);
    if (!raw) return SEED_OVERTIME_REQUESTS;
    if (raw === cachedRawOvertime) return cachedParsedOvertime;
    const parsed = z.array(overtimeRequestSchema).safeParse(JSON.parse(raw));
    cachedRawOvertime = raw;
    cachedParsedOvertime = parsed.success
      ? parsed.data
      : SEED_OVERTIME_REQUESTS;
    return cachedParsedOvertime;
  } catch {
    return overtimeMemoryFallback;
  }
}

export function getOvertimeRequestsServerSnapshot(): OvertimeRequestRecord[] {
  return SEED_OVERTIME_REQUESTS;
}

function persistOvertimeRequests(next: OvertimeRequestRecord[]) {
  overtimeMemoryFallback = next;
  try {
    const serialized = JSON.stringify(next);
    cachedRawOvertime = serialized;
    cachedParsedOvertime = next;
    window.localStorage.setItem(OVERTIME_STORAGE_KEY, serialized);
  } catch {
    // Fallback relies on overtimeMemoryFallback
  }
  window.dispatchEvent(new Event(OVERTIME_EVENT));
}

export function addOvertimeRequestToStore(
  draft: NewOvertimeDraft,
  employee: EmployeeRecord
): OvertimeRequestRecord {
  const current = getOvertimeRequestsSnapshot();
  const today = new Date().toISOString().slice(0, 10);
  const created: OvertimeRequestRecord = {
    id: `ot-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    submittedAt: today,
    overtimeDate: draft.overtimeDate,
    employeeId: employee.id,
    employeeName: employee.name,
    division: employee.division,
    startTime: draft.startTime,
    endTime: draft.endTime,
    hours: draft.hours,
    reason: draft.reason.trim(),
    missionNo: draft.missionNo.trim(),
    status: "Pending",
  };
  persistOvertimeRequests([created, ...current]);
  return created;
}

export function updateOvertimeRequestStatusInStore(
  requestId: string,
  status: "Approved" | "Rejected"
) {
  const current = getOvertimeRequestsSnapshot();
  const next = current.map((item) =>
    item.id === requestId ? { ...item, status } : item
  );
  persistOvertimeRequests(next);
}

// --- Formatting & CSV Helpers ---
const MONTHS_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export function formatHrDate(isoDate: string): string {
  const clean = isoDate.trim();
  if (!clean) return "Dec 2026";
  const match = clean.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return clean;
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const dayNum = Number(match[3]);
  if (!Number.isFinite(monthIdx) || !Number.isFinite(dayNum)) return clean;
  const monthName = MONTHS_SHORT[monthIdx] ?? match[2];
  return `${dayNum} ${monthName} ${year}`;
}

export function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = words[0];
  if (!first) return "??";
  const second = words[1];
  if (!second) return first.slice(0, 2).toUpperCase();
  return `${first.charAt(0)}${second.charAt(0)}`.toUpperCase();
}

export function filterPresencesByPeriod(
  records: PresenceRecord[],
  scope: PeriodScope
): PresenceRecord[] {
  if (scope.preset === "all") return records;
  return records.filter((r) => matchesPeriodScope(r.reportedAt, scope));
}

export function filterOvertimeByPeriod(
  records: OvertimeRequestRecord[],
  scope: PeriodScope
): OvertimeRequestRecord[] {
  if (scope.preset === "all") return records;
  return records.filter((r) => matchesPeriodScope(r.overtimeDate, scope));
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildEmployeesCsv(employees: EmployeeRecord[]): string {
  const header = [
    "Employee ID",
    "Name",
    "Role",
    "Division",
    "Status",
    "Joined Date",
    "Email",
    "Phone",
  ];
  const rows = employees.map((e) => [
    e.employeeCode,
    e.name,
    e.role,
    e.division,
    e.status,
    e.joinedDate,
    e.email,
    e.phone,
  ]);
  return [header, ...rows]
    .map((row) => row.map(escapeCsvCell).join(","))
    .join("\n");
}

export function buildPresencesCsv(presences: PresenceRecord[]): string {
  const header = [
    "Reported At",
    "Check-In",
    "Check-Out",
    "Duration",
    "Employee Name",
    "Role",
    "Division",
    "Location Mode",
    "Site / Note",
    "Status",
  ];
  const rows = presences.map((p) => [
    p.reportedAt,
    p.checkInTime,
    p.checkOutTime || "-",
    p.durationLabel,
    p.employeeName,
    p.role,
    p.division,
    p.locationMode,
    p.siteNote,
    p.status,
  ]);
  return [header, ...rows]
    .map((row) => row.map(escapeCsvCell).join(","))
    .join("\n");
}

export function buildOvertimeCsv(requests: OvertimeRequestRecord[]): string {
  const header = [
    "Submitted At",
    "Overtime Date",
    "Employee Name",
    "Division",
    "Start Time",
    "End Time",
    "Hours",
    "Mission Ref",
    "Reason",
    "Status",
  ];
  const rows = requests.map((o) => [
    o.submittedAt,
    o.overtimeDate,
    o.employeeName,
    o.division,
    o.startTime,
    o.endTime,
    o.hours,
    o.missionNo || "-",
    o.reason,
    o.status,
  ]);
  return [header, ...rows]
    .map((row) => row.map(escapeCsvCell).join(","))
    .join("\n");
}