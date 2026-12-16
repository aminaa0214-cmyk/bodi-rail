/** Ээлжийн амралтын өргөдөл (leave_requests). Хөдөлмөрийн дотоод журмын 3-р хавсралт. */

export const LEAVE_MODES = {
  full: { label: "Бүтнээр", hint: "Нэг дор бүтэн амарна" },
  partial: { label: "Хэсэгчлэн", hint: "2–3 удаа хувааж амарна" },
  none: { label: "Биеэр эдлэхгүй", hint: "Амралтаа авахгүй" },
} as const;
export type LeaveMode = keyof typeof LEAVE_MODES;

export const LEAVE_PAY = {
  regular: "Ердийн журмаар олгох",
  advance: "Урьдчилж авах",
  salary: "Тодорхой цалинтай хамт бодуулж авах",
} as const;
export type LeavePay = keyof typeof LEAVE_PAY;

export const LEAVE_STATUSES = {
  pending: { label: "Хүлээгдэж буй", className: "bg-[#fff4e0] text-[#9a5b00]" },
  approved: { label: "Зөвшөөрсөн", className: "bg-[#e5f6ea] text-[#1b7a3a]" },
  rejected: { label: "Татгалзсан", className: "bg-[#fdecea] text-[#c62828]" },
  cancelled: { label: "Цуцалсан", className: "bg-soft text-muted" },
} as const;
export type LeaveStatus = keyof typeof LEAVE_STATUSES;

export type LeaveSegment = { from: string; to: string; days: number };

export type LeaveRow = {
  id: string;
  user_id: string;
  created_at: string;
  full_name: string;
  department: string;
  position: string;
  hired_on: string;
  year_from: string | null;
  year_to: string | null;
  service_years: number | null;
  service_months: number | null;
  mode: LeaveMode;
  segments: LeaveSegment[];
  total_days: number;
  substitute: string | null;
  pay: LeavePay;
  pay_date: string | null;
  note: string | null;
  status: LeaveStatus;
  extra_days: number | null;
  decision_note: string | null;
  decided_by: string | null;
  decided_at: string | null;
};

/**
 * Тогтмол огноотой нийтээр амрах өдрүүд (MM-DD). Цагаан сар жил бүр өөр өдөр тул энд ороогүй:
 * тэр үед ажилтан өдрийн тоог гараар засна, эсвэл энд тухайн жилийнхийг нэмнэ.
 */
const HOLIDAYS = new Set(["01-01", "03-08", "06-01", "07-10", "07-11", "07-12", "07-13", "07-14", "07-15", "11-26", "12-29"]);

const parse = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
const pad = (n: number) => String(n).padStart(2, "0");

/** Даваа–Баасан, баярын өдрийг хасаж ажлын өдрийг тоолно */
export function workdays(from: string, to: string) {
  if (!from || !to || to < from) return 0;
  let n = 0;
  for (const d = parse(from), end = parse(to); d <= end; d.setDate(d.getDate() + 1)) {
    const w = d.getDay();
    if (w === 0 || w === 6) continue;
    if (HOLIDAYS.has(`${pad(d.getMonth() + 1)}-${pad(d.getDate())}`)) continue;
    n++;
  }
  return n;
}

/** Ажилд орсон өдрөөс тооцож өнөөдрийг агуулсан ажлын жил */
export function workingYear(hiredOn: string) {
  if (!hiredOn) return { from: "", to: "" };
  const today = new Date();
  const start = parse(hiredOn);
  for (;;) {
    const next = new Date(start);
    next.setFullYear(next.getFullYear() + 1);
    if (next > today) break;
    start.setFullYear(start.getFullYear() + 1);
  }
  const end = new Date(start);
  end.setFullYear(end.getFullYear() + 1);
  end.setDate(end.getDate() - 1);
  const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  return { from: iso(start), to: iso(end) };
}
