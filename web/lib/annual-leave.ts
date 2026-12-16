/**
 * Ээлжийн амралтын эрх ба цалингийн бодолт.
 * Хөдөлмөрийн тухай хуулийн 99 дүгээр зүйл; ХНХ сайдын 2021 оны А/191 тушаалын
 * "Ээлжийн амралт олгох, ээлжийн амралтын цалин тооцох журам" 2.13 (нэмэгдэл амралт), 3.4 (дундаж цалин).
 */

import type { ServiceSpan } from "@/lib/ndsh";

export const CONDITIONS = {
  normal: "Хөдөлмөрийн хэвийн нөхцөл",
  abnormal: "Хөдөлмөрийн хэвийн бус нөхцөл",
} as const;
export type Condition = keyof typeof CONDITIONS;

/** Ажилласан сар (доод хязгаар) → нэмэгдэл амралтын ажлын өдөр. Журмын 2.13. */
export const EXTRA_DAYS: Record<Condition, [number, number][]> = {
  normal: [
    [61, 3],
    [121, 5],
    [181, 7],
    [241, 9],
    [301, 11],
    [373, 14],
  ],
  abnormal: [
    [61, 5],
    [121, 7],
    [181, 9],
    [241, 12],
    [301, 15],
    [373, 18],
  ],
};

export const BASE_DAYS = 15;

export function extraDays(months: number, condition: Condition) {
  let days = 0;
  for (const [from, d] of EXTRA_DAYS[condition]) if (months >= from) days = d;
  return days;
}

/** Дараагийн шат хэдэн сарын дараа эхлэх */
export function nextStep(months: number, condition: Condition) {
  const next = EXTRA_DAYS[condition].find(([from]) => months < from);
  return next ? { inMonths: next[0] - months, days: next[1] } : null;
}

export type ServiceRow = {
  worker_id: string;
  condition: Condition;
  base_days: number;
  insured_months: number | null;
  voluntary_months: number | null;
  statement_date: string | null;
  first_ym: string | null;
  last_ym: string | null;
  history: ServiceSpan[];
  uploaded_by_self: boolean;
  uploaded_at: string | null;
};

const ymIndex = (s: string) => {
  const [y, m] = s.split("-").map(Number);
  return y * 12 + m - 1;
};

/**
 * Лавлагаанаас хойш манайд ажилласан саруудыг нэмж одоогийн ажилласан хугацааг гаргана.
 * Лавлагааны сүүлийн сараас өмнөх сар хүртэл (энэ сарын шимтгэл хараахан төлөгдөөгүй) тоолно.
 */
export function currentMonths(s: Pick<ServiceRow, "insured_months" | "last_ym">, active: boolean, today = new Date()) {
  if (s.insured_months == null) return null;
  if (!active || !s.last_ym) return { total: s.insured_months, added: 0 };
  const lastPaid = today.getFullYear() * 12 + today.getMonth() - 1;
  const added = Math.max(0, lastPaid - ymIndex(s.last_ym));
  return { total: s.insured_months + added, added };
}

export function entitlement(s: Pick<ServiceRow, "condition" | "base_days">, months: number) {
  const base = Number(s.base_days) || BASE_DAYS;
  const extra = extraDays(months, s.condition);
  return { base, extra, total: base + extra, next: nextStep(months, s.condition) };
}

export const yearsMonths = (months: number) => {
  const y = Math.floor(months / 12);
  const m = months % 12;
  return [y ? `${y} жил` : "", m ? `${m} сар` : "", !y && !m ? "0 сар" : ""].filter(Boolean).join(" ");
};

export const ymLabel = (s: string) => {
  const [y, m] = s.split("-");
  return `${y}.${m}`;
};

export type LeaveCalcMonth = { label: string; pay: number | null; days: number };

export type LeaveCalc = {
  id: string;
  worker_id: string;
  month: string;
  kind: "leave" | "settlement";
  calc_date: string | null;
  position: string | null;
  hired_on: string | null;
  work_year_from: string | null;
  work_year_to: string | null;
  insured_months: number | null;
  base_days: number | null;
  extra_days: number | null;
  total_days: number | null;
  pay_days: number | null;
  months: LeaveCalcMonth[];
  sum_pay: number | null;
  sum_days: number | null;
  daily: number | null;
  amount: number;
  paid: number | null;
  note: string | null;
  source: "excel" | "portal";
};

export const KIND_LABELS: Record<LeaveCalc["kind"], string> = {
  leave: "Ээлжийн амралтын цалин",
  settlement: "Ажлаас гарах үеийн ээлжийн амралтын тооцоо",
};

export const monthLabel = (month: string) => {
  const [y, m] = month.split("-");
  return `${y} оны ${Number(m)}-р сар`;
};
