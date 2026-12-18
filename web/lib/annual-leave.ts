/**
 * Ээлжийн амралтын эрх ба цалингийн бодолт.
 * Хөдөлмөрийн тухай хуулийн 99 дүгээр зүйл; ХНХ сайдын 2021 оны А/191 тушаалын
 * "Ээлжийн амралт олгох, ээлжийн амралтын цалин тооцох журам" 2.13 (нэмэгдэл амралт), 3.4 (дундаж цалин).
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { addMonthsISO, dotDate, type LeaveTaken } from "@/lib/leave";
import type { ServiceSpan } from "@/lib/ndsh";
import { todayUB } from "@/lib/timesheet";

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
  /** service_manual.sql ажиллаагүй бол undefined. pdf = e-Mongolia лавлагааг уншсан, manual = хүний нөөц гараар оруулсан. */
  source?: "pdf" | "manual";
  manual_note?: string | null;
  /** 1990 оноос өмнөх ажилласан сар (хөдөлмөрийн, НД-ын дэвтрээр) */
  prior_months?: number | null;
  prior_note?: string | null;
};

/** НДШ-ийн цахим лавлагаанд ордоггүй, хүний нөөц баримтаар нэмж оруулах хугацааны хязгаар */
export const PRIOR_BEFORE_YEAR = 1990;

const ymIndex = (s: string) => {
  const [y, m] = s.split("-").map(Number);
  return y * 12 + m - 1;
};

/**
 * Улсад ажилласан нийт сар = НДШ лавлагааны сар + лавлагаанаас хойш манайд ажилласан сар + 1990 оноос өмнөх сар.
 * Лавлагааны сүүлийн сараас хойш өмнөх сар хүртэл (энэ сарын шимтгэл хараахан төлөгдөөгүй) тоолно.
 * supabase/service_manual.sql-ийн ts_service_months()-тэй ижил (өргөдөлд автоматаар бичигдэх утга).
 * today: Улаанбаатарын огноо (2026-12-18).
 */
export function currentMonths(
  s: Pick<ServiceRow, "insured_months" | "last_ym"> & Partial<Pick<ServiceRow, "prior_months">>,
  active: boolean,
  today = todayUB(),
) {
  const prior = Number(s.prior_months) || 0;
  if (s.insured_months == null) return prior > 0 ? { total: prior, insured: 0, added: 0, prior } : null;
  let added = 0;
  if (active && s.last_ym && /^\d{4}-\d{2}$/.test(s.last_ym)) {
    const lastPaid = ymIndex(today.slice(0, 7)) - 1;
    added = Math.max(0, lastPaid - ymIndex(s.last_ym));
  }
  return { total: s.insured_months + added + prior, insured: s.insured_months, added, prior };
}

/**
 * Нэвтэрсэн ажилтны (эсвэл өгсөн хэрэглэгчийн) улсад ажилласан хугацаа: ээлжийн амралтын өргөдөлд автоматаар бичнэ.
 * Цаг бүртгэлийн ажилтантай холбогдоогүй эсвэл хугацаа бүртгэгдээгүй бол months = null.
 */
export async function loadServiceFor(supabase: SupabaseClient, userId: string) {
  const { data: worker } = await supabase.from("ts_workers").select("id, is_active").eq("user_id", userId).maybeSingle();
  if (!worker) return { service: null, months: null };
  const { data } = await supabase.from("ts_worker_service").select("*").eq("worker_id", worker.id).maybeSingle();
  const service = (data as ServiceRow | null) ?? null;
  return { service, months: service ? currentMonths(service, worker.is_active) : null };
}

/**
 * Өмнө авсан, хүссэн ээлжийн амралтууд: хүлээгдэж буй/зөвшөөрсөн өргөдөл (амралт эхлэх өдрөөр) болон
 * ээлжийн амралтын цалингийн бодолт (Excel-ээс оруулсан эсвэл порталаар бодсон, бодолт хийсэн өдрөөр).
 * Эрх үүссэн эсэх, ажлын жилд 1 удаа гэдгийг шалгахад (lib/leave.ts leaveEligibility).
 * userId эсвэл workerId-ийн аль нэгийг өгнө. exclude: тухайн өргөдөл, тухайн сарын бодолтыг тооцохгүй.
 */
export async function loadLeaveHistory(
  supabase: SupabaseClient,
  who: { userId?: string | null; workerId?: string | null },
  exclude: { requestId?: string; calcMonth?: string } = {},
): Promise<LeaveTaken[]> {
  let { userId, workerId } = who;
  if (!workerId && userId) workerId = (await supabase.from("ts_workers").select("id").eq("user_id", userId).maybeSingle()).data?.id ?? null;
  if (!userId && workerId) userId = (await supabase.from("ts_workers").select("user_id").eq("id", workerId).maybeSingle()).data?.user_id ?? null;

  const out: LeaveTaken[] = [];
  const calcRequests = new Set<string>();
  if (workerId) {
    const { data: calcs } = await supabase.from("pay_leave_calcs").select("id, month, calc_date, work_year_from").eq("worker_id", workerId).eq("kind", "leave");
    for (const c of (calcs ?? []) as { id: string; month: string; calc_date: string | null; work_year_from: string | null }[]) {
      if (c.month === exclude.calcMonth) continue;
      out.push({ id: c.id, date: c.calc_date ?? c.month, year_from: c.work_year_from, pay: true, label: `${dotDate(c.calc_date ?? c.month)}-нд авсан (${monthLabel(c.month)}ын цалинтай олгосон)` });
      calcRequests.add(c.month);
    }
  }
  if (userId) {
    const { data: reqs } = await supabase
      .from("leave_requests")
      .select("*")
      .eq("user_id", userId)
      .in("status", ["pending", "approved"]);
    const today = todayUB();
    for (const r of (reqs ?? []) as { id: string; year_from: string | null; pay_month?: string | null; status: string; segments: { from: string }[]; created_at: string }[]) {
      if (r.id === exclude.requestId) continue;
      const start = r.segments.map((s) => s.from).filter(Boolean).sort()[0] ?? r.created_at.slice(0, 10);
      const what = r.status === "pending" ? "эхлүүлэхээр хүссэн" : start > today ? "эхлүүлэхээр зөвшөөрсөн" : "авсан";
      const pay = r.pay_month ? `, мөнгийг ${monthLabel(r.pay_month)}ын сүүлийн цалинтай` : "";
      out.push({ id: r.id, date: start, year_from: r.year_from, pay: !!r.pay_month, label: `${dotDate(start)}-нд ${what} (өргөдөл${pay})` });
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------
// Ээлжийн амралтын цалингийн бодолт: цалингийн Excel-ийн AL_<ажилтан> хуудастай ижил арга.
//   1. Цалин олгох сартай төгссөн сүүлийн 12 сар; шинэ ажилтанд ажилд орсон сараас (туршилтын хугацааны цалинг оруулах бол
//      эхлэх сарыг гараар сонгоно: Excel-д хоёр янзаар хийсэн байна).
//   2. Сар бүрийн "Бодогдсон цалин хөлс" = тухайн сарын бодогдсон нийт цалин (KPI орно) − тухайн сарын ЭА-н мөнгө;
//      "Ажилласан хоног" = цаг бүртгэлийн ажилласан хоног. Цалингийн мэдээлэлгүй сар хоосон (0) байна.
//   3. Нэг өдрийн дундаж цалин = цалингийн нийлбэр / хоногийн нийлбэр (бүхэлдээ, тойруулахгүй).
//   4. Бодогдсон ЭА-н цалин = ROUND(дундаж × ЭА бодох хоног, 2). ЭА бодох хоног = нийт амрах хоног (үндсэн + нэмэгдэл).
// Журмын (А/191) 3.4-тэй нийцнэ.
// ---------------------------------------------------------------------------------------------------

const monthKey = (m: string) => m.slice(0, 7);

/** AL_ хуудасны мөрийн нэр: "2026 оны 11 сар" */
export const alMonthLabel = (month: string) => `${month.slice(0, 4)} оны ${Number(month.slice(5, 7))} сар`;

/** Бодолтод орох сарууд (YYYY-MM-01): month-тэй төгссөн 12 сар */
export function leavePayMonths(month: string) {
  const out: string[] = [];
  for (let k = 11; k >= 0; k--) out.push(addMonthsISO(month.slice(0, 7) + "-01", -k));
  return out;
}

export type LeavePayRow = { month: string; pay: number | null; days: number };

export function calcLeavePay(rows: LeavePayRow[], payDays: number) {
  const sumPay = rows.reduce((a, r) => a + (Number(r.pay) || 0), 0);
  const sumDays = rows.reduce((a, r) => a + (Number(r.days) || 0), 0);
  const daily = sumDays > 0 ? sumPay / sumDays : 0;
  const amount = Math.round((daily * payDays + Number.EPSILON) * 100) / 100;
  return { sumPay: Math.round(sumPay * 100) / 100, sumDays, daily, payDays, amount };
}

/** Цалингийн хуудасны дүнгээс AL_ мөр: бодогдсон цалин (ЭА-н мөнгөгүй), ажилласан хоног */
export const leavePayRowFrom = (month: string, r: { gross?: number; annualLeave?: number; workedDays?: number } | null): LeavePayRow =>
  r ? { month, pay: Math.round(((Number(r.gross) || 0) - (Number(r.annualLeave) || 0)) * 100) / 100, days: Number(r.workedDays) || 0 } : { month, pay: null, days: 0 };

/**
 * Нэг ажилтны тухайн сарын ЭА-н цалингийн бодолт. current: тухайн сарын одоогийн цалингийн бодолт (ноорог).
 * Өмнөх саруудыг pay_items-аас (Excel-ээс оруулсан саруудыг оролцуулан) уншина.
 */
export async function buildLeavePay(
  supabase: SupabaseClient,
  worker: { id: string; is_active: boolean },
  month: string,
  current: { gross?: number; annualLeave?: number; workedDays?: number },
  opts: { payDays?: number | null; start?: string | null; hiredOn?: string | null } = {},
) {
  const months = leavePayMonths(month);
  const [{ data: items }, { data: svc }] = await Promise.all([
    supabase.from("pay_items").select("month, result").eq("worker_id", worker.id).in("month", months.filter((m) => m !== month)),
    supabase.from("ts_worker_service").select("*").eq("worker_id", worker.id).maybeSingle(),
  ]);
  const byMonth = new Map(((items ?? []) as { month: string; result: Record<string, number> | null }[]).map((i) => [monthKey(i.month), i.result]));
  const all = months.map((m) => (m === month ? leavePayRowFrom(m, current) : leavePayRowFrom(m, byMonth.get(monthKey(m)) ?? null)));
  // Эхлэх сар: анхдагчаар ажилд орсон сар (12 сарын дотор бол). Туршилтын хугацааны цалинг оруулах бол эрт сар сонгоно.
  const hireStart = opts.hiredOn && monthKey(opts.hiredOn) > monthKey(months[0]) ? `${monthKey(opts.hiredOn)}-01` : months[0];
  const defaultStart = monthKey(hireStart) <= monthKey(month) ? hireStart : month;
  const start = opts.start && months.some((m) => monthKey(m) === monthKey(opts.start!)) ? `${monthKey(opts.start)}-01` : defaultStart;
  const rows = all.filter((r) => monthKey(r.month) >= monthKey(start));
  // Эхлэх сараас өмнө цалинтай сарууд (жишээ нь ажилд орохоос өмнөх туршилтын хугацаа)
  const before = all.filter((r) => monthKey(r.month) < monthKey(start) && r.pay != null && (r.pay !== 0 || r.days !== 0)).map((r) => r.month);

  const service = (svc as ServiceRow | null) ?? null;
  const served = service ? currentMonths(service, worker.is_active) : null;
  const ent = service && served ? entitlement(service, served.total) : null;
  const payDays = opts.payDays && opts.payDays > 0 ? opts.payDays : (ent?.total ?? BASE_DAYS);
  const missing = rows.filter((r) => r.pay == null).map((r) => r.month);
  return { months, start, defaultStart, before, rows, service, served, ent, ...calcLeavePay(rows, payDays), missing };
}

export type LeavePayBuild = Awaited<ReturnType<typeof buildLeavePay>>;

/** Улсад ажилласан хугацааны эх сурвалжийн тайлбар (мөр бүр) */
export function serviceSourceLines(s: ServiceRow, m: NonNullable<ReturnType<typeof currentMonths>>) {
  const date = (d: string | null) => (d ? ` ${d.slice(0, 10).replaceAll("-", ".")}` : "");
  const lines: string[] = [];
  if (s.insured_months != null) {
    if (s.source === "manual") {
      lines.push(`НДШ лавлагаа${date(s.statement_date)}: ${s.insured_months} сар · хүний нөөц гараар оруулсан${s.manual_note ? ` (баримт: ${s.manual_note})` : ""}`);
    } else if (s.statement_date) {
      lines.push(`НДШ лавлагаа${date(s.statement_date)}: ${s.insured_months} сар · ${s.uploaded_by_self ? "ажилтан өөрөө оруулсан" : "хүний нөөц оруулсан"}`);
    } else {
      lines.push(`Хүний нөөц гараар оруулсан: ${s.insured_months} сар`);
    }
  }
  if (m.added) lines.push(`Лавлагаанаас хойш манайд ажилласан: ${m.added} сар`);
  if (m.prior) lines.push(`${PRIOR_BEFORE_YEAR} оноос өмнөх: ${yearsMonths(m.prior)}${s.prior_note ? ` (баримт: ${s.prior_note})` : ""}`);
  if (s.voluntary_months) lines.push(`Сайн дурын даатгал ${s.voluntary_months} сар: ажилласан хугацаанд тооцоогүй.`);
  return lines;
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
