/** Ээлжийн амралтын өргөдөл (leave_requests). Хөдөлмөрийн дотоод журмын 3-р хавсралт. */

export const LEAVE_MODES = {
  full: { label: "Бүтнээр", hint: "Нэг дор бүтэн амарна" },
  partial: { label: "Хэсэгчлэн", hint: "2–3 удаа хувааж амарна" },
  /** Хуучин өргөдөлд л байгаа. Ээлжийн амралтыг биеэр эдэлнэ (ХТХ 99.1) тул шинэ өргөдөлд сонгохгүй. */
  none: { label: "Биеэр эдлэхгүй", hint: "Амралтаа авахгүй" },
} as const;
export type LeaveMode = keyof typeof LEAVE_MODES;
/** Шинэ өргөдөлд сонгох амрах хэлбэр */
export const LEAVE_MODE_CHOICES = ["full", "partial"] as const satisfies readonly LeaveMode[];

/**
 * Ээлжийн амралтын мөнгө: зөвхөн сарын сүүлийн цалинтай хамт, ажлын жилд 1 удаа бүтнээр (А/191 журмын 3.2).
 * Сонгох цалин: энэ сараас хойш 6 сар. Утга = цалингийн сарын 1-ний өдөр.
 */
export function payMonthOptions(today: string) {
  const [y, m] = today.split("-").map(Number);
  return Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.UTC(y, m - 1 + i, 1));
    const value = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-01`;
    return { value, label: payMonthLabel(value) };
  });
}

export const payMonthLabel = (month: string) => `${month.slice(0, 4)} оны ${Number(month.slice(5, 7))}-р сарын сүүлийн цалин`;

/**
 * А/191 журмын 3.1: амралтын цалинг амралт эдлэхээс өмнө олгоно. Сарын сүүлийн цалин дараа сард олгогддог тул
 * амралт тухайн цалингийн сард эсвэл түүнээс өмнө эхэлбэл мөнгө амралт эхэлсний дараа олгогдоно.
 */
export function payAfterLeaveStart(payMonth: string | null | undefined, segments: Pick<LeaveSegment, "from">[]) {
  const start = segments.map((s) => s.from).filter(Boolean).sort()[0];
  return !!payMonth && !!start && start.slice(0, 7) <= payMonth.slice(0, 7);
}

/** Хуучин өргөдлийн "Амралтын мөнгө" сонголт (одоо pay_month хэрэглэнэ) */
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
  /** Улсад ажилласан жилийг бүртгэлээс автоматаар бичсэн (service_manual.sql). Ажиллаагүй бол undefined. */
  service_auto?: boolean;
  mode: LeaveMode;
  segments: LeaveSegment[];
  total_days: number;
  substitute: string | null;
  pay: LeavePay;
  pay_date: string | null;
  /** Амралтын мөнгийг бодуулах сарын сүүлийн цалин (сарын 1-ний өдөр). leave_pay.sql ажиллаагүй бол undefined. */
  pay_month?: string | null;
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

const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** YYYY-MM-DD + n сар (сарын сүүлээс давбал тухайн сарын сүүлийн өдөр: 08-31 + 6 → 02-28) */
export function addMonthsISO(date: string, n: number) {
  const [y, m, d] = date.split("-").map(Number);
  const first = new Date(y, m - 1 + n, 1);
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  return iso(new Date(first.getFullYear(), first.getMonth(), Math.min(d, last)));
}

/** Ажилд орсон өдрөөс тооцож тухайн өдрийг (өгөөгүй бол өнөөдрийг) агуулсан ажлын жил */
export function workingYear(hiredOn: string, at?: string) {
  if (!hiredOn) return { from: "", to: "" };
  const day = at || iso(new Date());
  let from = hiredOn;
  if (day >= hiredOn) {
    for (let k = 1; addMonthsISO(hiredOn, 12 * k) <= day; k++) from = addMonthsISO(hiredOn, 12 * k);
  }
  const next = parse(addMonthsISO(from, 12));
  next.setDate(next.getDate() - 1);
  return { from, to: iso(next) };
}

/** Өмнө нь авсан (эсвэл хүссэн) ээлжийн амралт: Excel-ээс оруулсан бодолт эсвэл порталын өргөдөл */
export type LeaveTaken = {
  id: string;
  /** Амралт эхэлсэн өдөр (өргөдөл) эсвэл бодолт хийсэн өдөр (Excel) */
  date: string;
  year_from: string | null;
  /** Энэ удаад амралтын мөнгө олгосон/хүссэн эсэх */
  pay: boolean;
  label: string;
};

/** Зүйл тухайн ажлын жилд хамаарах эсэх: ажлын жилийн эхлэл таарах эсвэл огноо нь ажлын жил дотор */
export const inWorkYear = (t: Pick<LeaveTaken, "date" | "year_from">, year: { from: string; to: string }) =>
  !!year.from && (t.year_from === year.from || (t.date >= year.from && (!year.to || t.date <= year.to)));

export const dotDate = (d: string) => d.slice(0, 10).replaceAll("-", ".");

/**
 * Ээлжийн амралт эдлэх эрх (анхааруулга, хориглохгүй):
 *  - ХТХ: хөдөлмөрийн гэрээ байгуулснаас хойш 6 сар ажилласны дараа эрх үүснэ (анх ажилд орсон);
 *  - компанийн журам: өмнөх ээлжийн амралтаас хойш 6 сарын дараа дахин эрх үүснэ;
 *  - ажлын жилд 1 удаа.
 * target: амралт эхлэх өдөр (эсвэл мөнгө бодох өдөр). history: энэ өргөдлөөс бусад.
 */
export function leaveEligibility(hiredOn: string | null | undefined, history: LeaveTaken[], target: string, year?: { from: string; to: string }) {
  const workYear = year?.from ? year : hiredOn ? workingYear(hiredOn, target) : { from: "", to: "" };
  const before = history.filter((h) => h.date <= target).sort((a, b) => (a.date < b.date ? 1 : -1));
  const last = before[0] ?? null;
  const eligibleFrom = last ? addMonthsISO(last.date.slice(0, 10), 6) : hiredOn ? addMonthsISO(hiredOn, 6) : null;
  const sameYear = history.filter((h) => inWorkYear(h, workYear));
  const warnings: string[] = [];
  if (eligibleFrom && target < eligibleFrom) {
    warnings.push(
      last
        ? `Өмнөх ээлжийн амралтаас (${dotDate(last.date)}) хойш 6 сар болоогүй тул ээлжийн амралтын эрх үүсээгүй байна. Эрх ${dotDate(eligibleFrom)}-нд үүснэ.`
        : `Ажилд орсноос (${dotDate(hiredOn!)}) хойш 6 сар болоогүй тул ээлжийн амралтын эрх үүсээгүй байна. Эрх ${dotDate(eligibleFrom)}-нд үүснэ.`,
    );
  }
  for (const h of sameYear) {
    warnings.push(
      `${workYear.from ? `${dotDate(workYear.from)} – ${dotDate(workYear.to)} ажлын жилд` : "Энэ ажлын жилд"} оногдох ээлжийн амралтаа ${h.label} байна. Ээлжийн амралтыг ажлын жилд 1 удаа олгоно (хэсэгчлэн эдэлж буй бол үлдсэн хэсгийг тухайн ажлын жилдээ багтаана).`,
    );
  }
  return { workYear, eligibleFrom, last, sameYear, payUsed: sameYear.find((h) => h.pay) ?? null, warnings };
}
