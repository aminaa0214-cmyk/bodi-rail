import type { Group, Schedule, Summary } from "@/lib/timesheet";

/**
 * Цалин бодолт (портал /tsalin-bodolt). Tsalin.xlsm-ийн "Salary" хуудасны томъёог дагана.
 * Нэг сарын цалин = тухайн сарын хоёр хагасын (1–15, 16–сүүл) цаг бүртгэл + ажилтны цалингийн үндсэн мэдээлэл
 * (pay_profiles) + нягтлангийн оруулсан утга (pay_items.inputs). Аванс = 1–15-ны хүснэгтээс Аванс.xlsm-ийн томъёогоор.
 * SQL: supabase/payroll.sql
 *
 * Excel-ээс зориуд өөрчилсөн: баярын өдөр сайт дээр ажилласан 11 цагийг 8 энгийн + 3 баярын цаг гэж тооцно
 * (Excel 5 энгийн + 3 илүү + 3 баярын гэж давхар тоолдог). Үүнийг цаг бүртгэлийн summarize() хийдэг.
 */

export const PAY_RULES = {
  normal: "Энгийн",
  idle60: "Сул зогсолт: үндсэн цалингийн 60%",
  driver: "Жолооч: энгийн + илүү цаг + хоол унаа",
} as const;
export type PayRule = keyof typeof PAY_RULES;

/** Ажилтны цалингийн үндсэн мэдээлэл (Salary хуудасны A–W баганууд). Хувь 0.095 = 9.5%. */
export type PayProfile = {
  worker_id: string;
  taxpayer_no: string | null;
  bank: string | null;
  account_no: string | null;
  /** Банкны файлын EMP_ID (латин нэр) */
  emp_code: string | null;
  /** Ажлын байрны зэрэг (G5) */
  grade: string | null;
  /** Бодь группт ажилд орсон огноо: удаан жилийн нэмэгдэл */
  hired_on: string | null;
  base_salary: number;
  /** Зэргийн нэмэгдлийн хувь */
  grade_pct: number;
  /** Утасны лимит (сард) */
  phone_limit: number;
  /** АРД тэтгэврийн хуримтлал (сар бүр суутгана) */
  ard: number;
  shi_emp: number;
  hi_emp: number;
  shi_er: number;
  hi_er: number;
  ui_er: number;
  rule: PayRule;
  updated_at?: string;
};

/** Цалин орох данс (pay_accounts()). by_self = ажилтан өөрөө "Хувийн мэдээлэл"-д оруулсан; эс бөгөөс хүний нөөцийн оруулсан. */
export type PayAccount = {
  worker_id: string;
  user_id: string | null;
  bank: string | null;
  account_no: string | null;
  by_self: boolean;
};

export const EMPTY_PROFILE: Omit<PayProfile, "worker_id"> = {
  taxpayer_no: null,
  bank: null,
  account_no: null,
  emp_code: null,
  grade: null,
  hired_on: null,
  base_salary: 0,
  grade_pct: 0,
  phone_limit: 0,
  ard: 0,
  shi_emp: 0.095,
  hi_emp: 0.02,
  shi_er: 0.1,
  hi_er: 0.02,
  ui_er: 0.005,
  rule: "normal",
};

/** Сарын тохиргоо (pay_months) */
export type PayMonthSettings = {
  /** 2026-12-01 */
  month: string;
  /** Сарын фонд хоног (Salary X): цагийн хөлсийг бодоход. Фонд цаг = × 8 */
  fund_days: number;
  /** Ажилтны НДШ-ийн дээд хэмжээ */
  shi_cap: number;
  /** Хээрийн нэмэгдэл, нэг өдөрт */
  field_rate: number;
  /** Хоол, унааны мөнгө, нэг өдөрт */
  meal_rate: number;
};

/**
 * Хөдөлмөрийн хөлсний доод хэмжээ (сараар), Үндэсний гурвалсан хорооны тогтоолоор.
 * Шинэ тогтоол гарвал энд мөр нэмнэ (ХТХ 107.4: үндсэн цалин үүнээс бага байж болохгүй).
 */
export const MIN_WAGES = [
  { from: "2025-04-01", amount: 792_000 },
  { from: "2027-01-01", amount: 1_000_000 },
] as const;

/** Тухайн сард мөрдөгдөх хөдөлмөрийн хөлсний доод хэмжээ */
export function minWage(month: string) {
  let amount: number = MIN_WAGES[0].amount;
  for (const w of MIN_WAGES) if (month >= w.from) amount = w.amount;
  return amount;
}

/**
 * Шинэ сарын анхны тохиргоо. НДШ-ийн дээд хэмжээ: доод хэмжээний 10 дахин × ажилтны НДШ+ЭМД 11.5%
 * (792,000₮ үед 910,800₮, 1,000,000₮ үед 1,150,000₮). Нягтлан сар бүр засаж болно.
 */
export function payDefaults(month: string) {
  return { shi_cap: round2(minWage(month) * 10 * 0.115), field_rate: 18_000, meal_rate: 20_000 };
}

/**
 * Хүүхэд асрах чөлөөтэй ажилтан: цалин олгохгүй, ажил олгогч НДШ-ийг хөдөлмөрийн хөлсний доод хэмжээгээр төлнө
 * (Tsalin.xlsm: 792,000₮ × 9.5% = 75,240₮). Доод хэмжээг minWage()-ээс тухайн сараар авна.
 */
export const CHILDCARE_SHI = { er_rate: 0.095 } as const;

/** Нягтлангийн сар бүр оруулдаг утга. Хоосон бол цаг бүртгэлээс, томъёогоор. */
export type PayInputs = {
  /** Хуваарьт ажиллах хоног (Salary Z). Хоосон бол цаг бүртгэлийн фонд хоног (хоёр хагасын нийлбэр). */
  planned_days?: number | null;
  /** Аванс олгох хувь (0.5 = 50%). Хоосон бол томъёогоор. */
  advance_pct?: number | null;
  /** Цаг бүртгэлийн дүнг гараар солих (жолоочийн илүү цаг гэх мэт). Шөнийн цагийг солихгүй: маршрутаас бодно. */
  regular_hours?: number | null;
  ot_hours?: number | null;
  holiday_hours?: number | null;
  /** Зөвхөн сарын сүүлийн цалинд: ээлжийн амралт, KPI, нэмэгдэл хөлс, суутгал, тэтгэмж, ХХОАТ-ын хөнгөлөлт */
  annual_leave?: number | null;
  kpi?: number | null;
  other_addition?: number | null;
  other_deduction?: number | null;
  other_deduction_note?: string | null;
  sick_allowance?: number | null;
  pit_relief?: number | null;
};

export const INPUT_NUMBER_KEYS = [
  "planned_days",
  "advance_pct",
  "regular_hours",
  "ot_hours",
  "holiday_hours",
  "annual_leave",
  "kpi",
  "other_addition",
  "other_deduction",
  "sick_allowance",
  "pit_relief",
] as const satisfies readonly (keyof PayInputs)[];

/** Цаг бүртгэлээс авах тоо (summarize()-ийн дүн) */
export type PayHours = Pick<Summary, "counted" | "site" | "travel" | "office" | "normal" | "ot" | "night" | "holiday">;

export type PayCalcArgs = {
  group: Group;
  schedule: Schedule;
  profile: Omit<PayProfile, "worker_id">;
  settings: PayMonthSettings;
  /** Сарын (хоёр хагасын) цаг */
  hours: PayHours;
  /** Хуваарьт ажиллах хоногийн санал (хоёр хагасын фонд хоногийн нийлбэр) */
  plannedDefault: number;
  /** 1–15-ны хүснэгт: тооцох хоног, фонд хоног (аванс) */
  firstHalf: { counted: number; fund: number };
  inputs: PayInputs;
};

/** Бодолтын үр дүн. Батлагдсаны дараа pay_items.result-д хадгалагдана (цалингийн хуудас өөрчлөгдөхгүй). */
export type PayResult = {
  base: number;
  fundDays: number;
  fundHours: number;
  plannedDays: number;
  workedDays: number;
  /** Цагийн хөлс = үндсэн цалин / фонд цаг (Да/Лх/Ба ажилладаг гэрээтэд 8 × тухайн сарын Да/Лх/Ба өдөр) */
  hourly: number;

  fieldDays: number;
  field: number;
  regularHours: number;
  regular: number;
  otHours: number;
  ot: number;
  nightHours: number;
  night: number;
  holidayHours: number;
  holiday: number;
  mealDays: number;
  meal: number;
  workMonths: number;
  workAgePct: number;
  workAge: number;
  gradePct: number;
  grade: number;
  weatherPct: number;
  weather: number;
  phone: number;
  /** Сул зогсолтын олговор (үндсэн цалингийн 60%) */
  idle: number;
  otherAddition: number;
  /** Бодогдсон цалин (Salary AX) */
  calculated: number;
  annualLeave: number;
  kpi: number;
  /** НД тооцох цалин (AX + ээлжийн амралт + KPI) */
  gross: number;

  shi: number;
  pitBase: number;
  pitRelief: number;
  pit: number;
  /** 1–15-ны тооцох хоног, фонд хоног (аванс) */
  advanceDays: number;
  advanceFund: number;
  advancePct: number;
  advance: number;
  ard: number;
  otherDeduction: number;
  otherDeductionNote: string | null;
  sickAllowance: number;
  /** Татварын дараа нэмж олгосон дүн (Excel-ээс оруулсан саруудад гараар нэмсэн дүн) */
  extra?: number;
  extraNote?: string | null;
  totalDeduction: number;
  /** Олговол зохих = гарт олгох + урьдчилгаа (аль хэдийн олгосон) */
  due: number;
  net: number;
  /** Ажил олгогчийн НДШ (цалингийн хуудсанд гарахгүй) */
  employerShi: number;
  /** Цалин олгоогүй, зөвхөн ажил олгогчийн НДШ (shiBase-ээс бодсон): хүүхэд асрах чөлөө эсвэл бусад (Excel-ээс оруулсан) */
  leave?: keyof typeof LEAVE_LABELS;
  shiBase?: number;
};

export const LEAVE_LABELS = {
  childcare: "Хүүхэд асрах чөлөө: зөвхөн ажил олгогчийн НДШ",
  unpaid: "Цалин олгоогүй: зөвхөн ажил олгогчийн НДШ",
} as const;

/** Excel-д гарт олгох дүн дээр тайлбаргүйгээр гараар нэмсэн дүн: тодруулах хүртэл улаанаар анхааруулна. */
export const unexplainedExtra = (r: Pick<PayResult, "extra" | "extraNote">) => !!r.extra && !r.extraNote?.trim();

const num = (v: number | null | undefined, fallback = 0) => (v == null || !Number.isFinite(v) ? fallback : v);

/** Excel ROUND(x, 2) */
export const round2 = (x: number) => Math.round((x + Math.sign(x) * Number.EPSILON) * 100) / 100;
/** Excel ROUNDUP(x, 2): тэгээс холдуулж бүхэлдэнэ */
export const roundUp2 = (x: number) => (Math.sign(x) * Math.ceil(Math.abs(x) * 100 - 1e-7)) / 100;

/** Excel DATEDIF(from, to, "M"): бүтэн сарын тоо */
export function fullMonths(from: string, to: string) {
  const [y1, m1, d1] = from.split("-").map(Number);
  const [y2, m2, d2] = to.split("-").map(Number);
  const m = (y2 - y1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0);
  return Math.max(0, m);
}

/** Удаан жилийн нэмэгдлийн хувь (Salary AO) */
export function workAgePct(months: number) {
  if (months >= 61) return 0.1;
  if (months >= 49) return 0.08;
  if (months >= 37) return 0.06;
  if (months >= 25) return 0.04;
  if (months >= 13) return 0.02;
  return 0;
}

const pad = (n: number) => String(n).padStart(2, "0");
/** 2026-12-01 → 2026-12-31 */
export function monthEnd(month: string) {
  const [y, m] = month.split("-").map(Number);
  return `${y}-${pad(m)}-${pad(new Date(Date.UTC(y, m, 0)).getUTCDate())}`;
}
/** Сарын өдрүүд */
export function monthDates(month: string) {
  const out: string[] = [];
  const end = Number(monthEnd(month).slice(8));
  for (let d = 1; d <= end; d++) out.push(`${month.slice(0, 8)}${pad(d)}`);
  return out;
}
const wd = (s: string) => new Date(`${s}T00:00:00Z`).getUTCDay();

/** Сарын фонд хоногийн санал: Даваа–Баасан, баярын өдрөөс бусад */
export function defaultMonthFundDays(month: string, holidays: Set<string>) {
  return monthDates(month).filter((d) => wd(d) >= 1 && wd(d) <= 5 && !holidays.has(d)).length;
}

/** Даваа, Лхагва, Баасан гарагийн тоо (Да/Лх/Ба ажилладаг гэрээтийн цагийн хөлсөнд) */
export function mwfDays(month: string) {
  return monthDates(month).filter((d) => [1, 3, 5].includes(wd(d))).length;
}

/** Аванс олгох хувь (Аванс.xlsm AI): гэрээт 0; тооцох хоног фонд хоногт хүрсэн бол 50%, үгүй бол хоног/фонд/2 */
export function advancePct(group: Group, counted: number, fund: number) {
  if (group === "contract") return 0;
  if (counted >= fund) return 0.5;
  return counted / fund / 2;
}

export function calcPay(a: PayCalcArgs): PayResult {
  const { profile: p, settings: s, hours: h, inputs: i } = a;
  const contract = a.group === "contract";
  const base = num(p.base_salary);
  const fundDays = num(s.fund_days);
  const fundHours = fundDays * 8;
  const hourlyBase = a.schedule === "mwf" ? 8 * mwfDays(s.month) : fundHours;
  const hourly = hourlyBase > 0 ? base / hourlyBase : 0;

  const plannedDays = num(i.planned_days, a.plannedDefault);
  const workedDays = h.counted;
  const ratio = plannedDays > 0 ? workedDays / plannedDays : 0;
  const half = ratio >= 0.5;
  const prorate = Math.min(ratio, 1);

  const fieldDays = h.site;
  const field = fieldDays * num(s.field_rate);
  const regularHours = num(i.regular_hours, h.normal);
  const otHours = num(i.ot_hours, h.ot);
  // Шөнийн цагийг гараар солихгүй: зөвхөн маршрутаас (lib/routes.ts)
  const nightHours = num(h.night);
  const holidayHours = num(i.holiday_hours, h.holiday);
  const regular = regularHours * hourly;
  const ot = otHours * hourly * 1.5;
  const night = nightHours * hourly * 1.2;
  const holiday = holidayHours * hourly * 2;
  const mealDays = (a.group === "office" ? h.office : 0) + h.travel;
  const meal = mealDays * num(s.meal_rate);

  const workMonths = contract || !p.hired_on ? 0 : fullMonths(p.hired_on, monthEnd(s.month));
  const agePct = workAgePct(workMonths);
  const workAge = half ? base * agePct : 0;
  const gradePct = contract ? 0 : num(p.grade_pct);
  const grade = half ? base * gradePct * prorate : 0;
  const weatherPct = contract ? 0 : fieldDays / 100;
  const weather = half ? base * weatherPct * prorate : 0;
  const phone = half ? num(p.phone_limit) : 0;
  const otherAddition = num(i.other_addition);

  let calculated: number;
  let idle = 0;
  if (p.rule === "idle60") {
    idle = base * 0.6;
    calculated = roundUp2(idle + meal + regular + otherAddition);
  } else if (p.rule === "driver") {
    calculated = roundUp2(meal + regular + ot + otherAddition);
  } else {
    calculated = roundUp2(field + regular + ot + night + holiday + meal + workAge + grade + weather + phone + otherAddition);
  }
  // Сул зогсолт, жолооч: Excel-д зөвхөн дээрх мөрүүд орно, бусад нэмэгдэл тооцогдохгүй
  const special = p.rule !== "normal";

  const annualLeave = num(i.annual_leave);
  const kpi = num(i.kpi);
  const gross = calculated + annualLeave + kpi;

  const shi = round2(Math.min(gross * (num(p.shi_emp) + num(p.hi_emp)), num(s.shi_cap, Infinity)));
  const pitBase = gross - shi;
  const pitRelief = num(i.pit_relief);
  const pit = Math.max(0, pitBase * 0.1 - pitRelief);
  const advPct = num(i.advance_pct, advancePct(a.group, a.firstHalf.counted, a.firstHalf.fund));
  const advance = roundUp2(advPct * base);
  const ard = num(p.ard);
  const otherDeduction = num(i.other_deduction);
  const sickAllowance = num(i.sick_allowance);
  const net = round2(gross - shi - pit - advance - ard - otherDeduction + sickAllowance);

  return {
    base,
    fundDays,
    fundHours,
    plannedDays,
    workedDays,
    hourly,
    fieldDays: special ? 0 : fieldDays,
    field: special ? 0 : field,
    regularHours,
    regular,
    otHours: p.rule === "idle60" ? 0 : otHours,
    ot: p.rule === "idle60" ? 0 : ot,
    nightHours: special ? 0 : nightHours,
    night: special ? 0 : night,
    holidayHours: special ? 0 : holidayHours,
    holiday: special ? 0 : holiday,
    mealDays,
    meal,
    workMonths,
    workAgePct: special ? 0 : agePct,
    workAge: special ? 0 : workAge,
    gradePct: special ? 0 : gradePct,
    grade: special ? 0 : grade,
    weatherPct: special ? 0 : weatherPct,
    weather: special ? 0 : weather,
    phone: special ? 0 : phone,
    idle,
    otherAddition,
    calculated,
    annualLeave,
    kpi,
    gross,
    shi,
    pitBase,
    pitRelief,
    pit,
    advanceDays: a.firstHalf.counted,
    advanceFund: a.firstHalf.fund,
    advancePct: advPct,
    advance,
    ard,
    otherDeduction,
    otherDeductionNote: i.other_deduction_note?.trim() || null,
    sickAllowance,
    totalDeduction: shi + pit + advance + ard + otherDeduction,
    due: net + advance,
    net,
    employerShi: round2(gross * (num(p.shi_er) + num(p.hi_er) + num(p.ui_er))),
  };
}

/** Сар бүтэн хүүхэд асрах чөлөөтэй ажилтны бодолт: бүх олголт, суутгал 0, зөвхөн ажил олгогчийн НДШ */
export function childcarePay(base: number | null | undefined, fundDays: number, month: string): PayResult {
  const zero = calcPay({
    group: "office",
    schedule: "weekdays",
    profile: { ...EMPTY_PROFILE, base_salary: 0, phone_limit: 0, ard: 0 },
    settings: { month: "2000-01-01", fund_days: fundDays, shi_cap: 0, field_rate: 0, meal_rate: 0 } as PayMonthSettings,
    hours: { counted: 0, site: 0, travel: 0, office: 0, normal: 0, ot: 0, night: 0, holiday: 0 },
    plannedDefault: 0,
    firstHalf: { counted: 0, fund: 0 },
    inputs: { advance_pct: 0 },
  });
  return {
    ...zero,
    base: num(base),
    fundDays,
    fundHours: fundDays * 8,
    hourly: 0,
    calculated: 0,
    advance: 0,
    leave: "childcare",
    shiBase: minWage(month),
    employerShi: round2(minWage(month) * CHILDCARE_SHI.er_rate),
  };
}

// ---------- Сар, төлөв ----------

export const PAY_STATUSES = {
  draft: { label: "Бодож байна", className: "bg-[#fff4e0] text-[#9a5b00]" },
  review: { label: "Захирал батлах", className: "bg-sky text-blue-dark" },
  approved: { label: "Батлагдсан", className: "bg-[#e5f6ea] text-[#1b7a3a]" },
} as const;
export type PayStatus = keyof typeof PAY_STATUSES;

export type PayMonth = PayMonthSettings & {
  status: PayStatus;
  /** excel = Tsalin.xlsm-ээс бэлэн дүнгээр оруулсан (засварт нээхгүй). payroll_3_import.sql-ээс өмнө байхгүй. */
  source?: "portal" | "excel";
  note: string | null;
  submitted_at: string | null;
  submitted_by: string | null;
  approved_at: string | null;
  approved_by: string | null;
  created_at: string;
};

/** Цалингийн хуудасны толгойд хадгалах мэдээлэл (батлах үеийн байдлаар) */
export type PayslipHead = {
  name: string;
  position: string | null;
  group: Group;
  register_no: string | null;
  taxpayer_no: string | null;
  hired_on: string | null;
  bank: string | null;
  account_no: string | null;
  emp_code: string | null;
};

export type PayItem = {
  month: string;
  worker_id: string;
  inputs: PayInputs;
  head: PayslipHead | null;
  result: PayResult | null;
  updated_at: string;
};

/** 2026-12-01 → "2026 оны 12-р сар" */
export const monthLabel = (month: string) => `${month.slice(0, 4)} оны ${Number(month.slice(5, 7))}-р сар`;
export const isMonth = (s: string) => /^\d{4}-\d{2}-01$/.test(s);

/** Мөнгөн дүн: 1234567.4 → "1,234,567" */
export const money = (n?: number | null) => (n == null || n === 0 ? "" : Math.round(n).toLocaleString("en-US"));
export const moneyOr0 = (n?: number | null) => Math.round(n ?? 0).toLocaleString("en-US");
/** Цаг, хоног: 5.8 → "5.8", 0 → "" */
export const qty = (n?: number | null) => (n == null || n === 0 ? "" : String(Math.round(n * 100) / 100));
export const pct = (n?: number | null) => (n == null ? "" : `${Math.round(n * 10000) / 100}%`);
