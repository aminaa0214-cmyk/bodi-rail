import type { Role } from "@/lib/staff";

/**
 * Цаг бүртгэл (портал /tsag). Хүснэгт бүр нэг ажилтны хагас сарын (1–15, 16–сарын сүүл) цаг.
 * Өгөгдлийн сан: ts_workers, ts_sheets, ts_events, ts_crews, ts_holidays. SQL: supabase/timesheet.sql
 */

// ---------- Өдрийн төрөл (Excel-ийн цаг бүртгэлийн өнгө, тэмдэглэгээ) ----------

export const DAY_TYPES = {
  office: { label: "Оффист ажилласан", hours: 8, bg: "#D9D9D9", fg: "#000000" },
  travel: { label: "УБ ↔ Сайт аялал", hours: 8, bg: "#3F916D", fg: "#FFFFFF" },
  remote: { label: "Цахим, томилолт, цалинтай чөлөө", hours: 8, bg: "#A6CAEC", fg: "#000000" },
  site: { label: "Сайт дээр ажилласан", hours: 11, bg: "#99D196", fg: "#000000" },
  repair: { label: "Засвар үйлчилгээ", hours: 12, bg: "#FFFF00", fg: "#000000" },
  escort: { label: "УБТЗ г/т дагасан", hours: 6.9, bg: "#E59EDD", fg: "#000000" },
  heat: { label: "1002 и/т-ийг УБ-д халаасан", hours: 12, bg: "#E59EDD", fg: "#FF0000" },
  rest: { label: "Ростерын амралт", hours: 0, bg: "#969594", fg: "#000000" },
  sl: { label: "Өвчтэй", code: "SL", hours: 0, bg: "#FFFFFF", fg: "#000000" },
  ul: { label: "Цалингүй чөлөө", code: "UL", hours: 0, bg: "#F2AA84", fg: "#000000" },
  al: { label: "Ээлжийн амралт", code: "AL", hours: 0, bg: "#FBE3D6", fg: "#000000" },
  pl: { label: "Хүүхэд асрах чөлөө", code: "PL", hours: 0, bg: "#F2CFEE", fg: "#000000" },
} as const satisfies Record<string, { label: string; code?: string; hours: number; bg: string; fg: string }>;

export type DayType = keyof typeof DAY_TYPES;
export const DAY_TYPE_KEYS = Object.keys(DAY_TYPES) as DayType[];

/** Нэг өдөр. h = цаг, n = шөнийн цаг (хүний нөөц), in/out = ирсэн, явсан цаг (жолооч, хүний нөөц) */
export type Day = { t: DayType; h: number; n?: number; in?: string; out?: string };
/** Огноо (2026-12-01) → өдөр. Хоосон өдөр (амралтын өдөр гэх мэт) энд байхгүй. */
export type Days = Record<string, Day>;

/** Нүдэнд харагдах бичиг: ажилласан бол цаг, чөлөө бол SL/UL/AL/PL */
export function cellText(d?: Day) {
  if (!d) return "";
  const t = DAY_TYPES[d.t] as { code?: string };
  return t.code ?? fmtHours(d.h);
}

export const fmtHours = (h?: number | null) => (h == null ? "" : String(Math.round(h * 100) / 100));

// ---------- Ажилтны тохиргоо ----------

export const GROUPS = {
  office: "Оффис",
  site_a: "Сайт-A",
  site_b: "Сайт-Б",
  contract: "Гэрээт",
} as const;
export type Group = keyof typeof GROUPS;

export const SCHEDULES = {
  weekdays: "Ажлын өдөр 8 цаг",
  roster: "Ростер 14/14",
  mwf: "Даваа, лхагва, баасан 8 цаг",
  none: "Урьдчилан бөглөхгүй",
} as const;
export type Schedule = keyof typeof SCHEDULES;

export const ENTRY_BY = {
  self: "Ажилтан өөрөө",
  instructor: "Хариуцсан зааварлагч",
  hr: "Хүний нөөц",
} as const;
export type EntryBy = keyof typeof ENTRY_BY;

/** Батлах шатанд оролцох үүргүүд */
export type ChainRole = Extract<Role, "hr" | "ceo" | "senior" | "repair_engineer" | "transport_engineer">;

export const CHAIN_LABELS: Record<ChainRole, string> = {
  hr: "Хүний нөөц",
  repair_engineer: "Зүтгүүрийн засварын инженер",
  senior: "ХБХ ахлах инженер",
  transport_engineer: "Тээвэр зохион байгуулалтын инженер",
  ceo: "Гүйцэтгэх захирал",
};

/** Батлах урсгалын бэлэн хувилбарууд. Ажилтан бүрд аль нэгийг сонгоно. */
export const CHAINS: Record<string, { label: string; chain: ChainRole[] }> = {
  office: { label: "Хүний нөөц → Гүйцэтгэх захирал", chain: ["hr", "ceo"] },
  brigade: { label: "Засварын инженер → ХБХ ахлах инженер → Гүйцэтгэх захирал", chain: ["repair_engineer", "senior", "ceo"] },
  transport: { label: "Тээвэр зохион байгуулалтын инженер → Гүйцэтгэх захирал", chain: ["transport_engineer", "ceo"] },
  senior: { label: "ХБХ ахлах инженер → Гүйцэтгэх захирал", chain: ["senior", "ceo"] },
  ceo: { label: "Гүйцэтгэх захирал", chain: ["ceo"] },
  auto: { label: "Автоматаар батлагдана", chain: [] },
};

export function chainKey(chain: string[]) {
  return Object.entries(CHAINS).find(([, c]) => c.chain.join(",") === chain.join(","))?.[0] ?? "";
}

export type Worker = {
  id: string;
  sort_order: number;
  full_name: string;
  position: string | null;
  grp: Group;
  schedule: Schedule;
  roster_anchor: string | null;
  entry_by: EntryBy;
  instructor_id: string | null;
  chain: ChainRole[];
  user_id: string | null;
  track_times: boolean;
  is_active: boolean;
  /** Хүүхэд асрах чөлөө: эхэлсэн өдөр (хоосон бол өмнөөс нь), дуусах өдөр (хамааруулан). childcare_leave.sql ажиллаагүй бол undefined. */
  childcare_from?: string | null;
  childcare_until?: string | null;
  /** Хөдөлмөрийн гэрээ: хугацаагүй/хугацаатай, дуусах өдөр (contract_terms.sql). Ажиллаагүй бол undefined. */
  contract_type?: ContractType;
  contract_start?: string | null;
  contract_end?: string | null;
};

/** Тухайн өдөр хүүхэд асрах чөлөөтэй эсэх */
export type ContractType = "indefinite" | "fixed";
export const CONTRACT_TYPES: Record<ContractType, string> = { indefinite: "Хугацаагүй", fixed: "Хугацаатай" };

/** Хугацаатай гэрээ дуусахад үлдсэн хоног (дууссан бол сөрөг), хугацаагүй бол null */
export function contractDaysLeft(w: Pick<Worker, "contract_type" | "contract_end">, today: string) {
  if (w.contract_type !== "fixed" || !w.contract_end) return null;
  return Math.round((Date.parse(w.contract_end) - Date.parse(today)) / 86_400_000);
}

/** ХТХ 50.4: хугацаатай гэрээний нийт хугацаа 2 жилээс хэтэрвэл хугацаагүйд тооцогдоно */
export function contractOverTwoYears(w: Pick<Worker, "contract_type" | "contract_start" | "contract_end">) {
  if (w.contract_type !== "fixed" || !w.contract_start || !w.contract_end) return false;
  const limit = new Date(w.contract_start);
  limit.setFullYear(limit.getFullYear() + 2);
  return w.contract_end > limit.toISOString().slice(0, 10);
}

export function onChildcare(w: Pick<Worker, "childcare_from" | "childcare_until">, date: string) {
  return !!w.childcare_until && date <= w.childcare_until && (!w.childcare_from || date >= w.childcare_from);
}

export type Crew = { code: "site_a" | "site_b"; label: string; anchor: string };

// ---------- Хүснэгт ба явц ----------

export const SHEET_STATUSES = {
  none: { label: "Эхлээгүй", className: "bg-soft text-muted" },
  draft: { label: "Ноорог", className: "bg-sky text-blue-dark" },
  review: { label: "Хянагдаж буй", className: "bg-[#fff4e0] text-[#9a5b00]" },
  returned: { label: "Буцаасан", className: "bg-[#fdecea] text-[#c62828]" },
  approved: { label: "Батлагдсан", className: "bg-[#e5f6ea] text-[#1b7a3a]" },
} as const;
export type SheetStatus = Exclude<keyof typeof SHEET_STATUSES, "none">;

export type Sheet = {
  id: string;
  worker_id: string;
  period_start: string;
  days: Days;
  fund_days: number | null;
  status: SheetStatus;
  chain: ChainRole[];
  /** chain-ий хэд дэх шат (1-ээс). review үед л утгатай. */
  step: number;
  step_since: string | null;
  submitted_at: string | null;
  approved_at: string | null;
  updated_at: string;
};

export type SheetEvent = {
  id: number;
  sheet_id: string;
  at: string;
  actor: string | null;
  action: string;
  note: string | null;
  changes: Record<string, unknown> | null;
};

export const SHEET_ACTIONS: Record<string, string> = {
  create: "Хүснэгт үүсгэсэн",
  edit: "Зассан",
  submit: "Илгээсэн",
  auto_approve: "Автоматаар батлагдсан",
  approve: "Баталсан",
  return: "Буцаасан",
  reopen: "Засварт нээсэн",
};

/** Хүснэгт одоо хэний шийдвэрийг хүлээж байгаа (батлах шатны үүрэг) */
export function currentRole(s: Pick<Sheet, "status" | "chain" | "step">): ChainRole | null {
  return s.status === "review" ? (s.chain[s.step - 1] ?? null) : null;
}

export function statusLabel(s?: Pick<Sheet, "status" | "chain" | "step"> | null) {
  if (!s) return SHEET_STATUSES.none.label;
  const role = currentRole(s);
  return role ? `${CHAIN_LABELS[role]} хянаж байна` : SHEET_STATUSES[s.status].label;
}

// ---------- Огноо, хугацаа ----------

const pad = (n: number) => String(n).padStart(2, "0");
export const iso = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
export const parseISO = (s: string) => new Date(`${s}T00:00:00Z`);
export const addDays = (s: string, n: number) => {
  const d = parseISO(s);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
};
const dayDiff = (a: string, b: string) => Math.round((parseISO(a).getTime() - parseISO(b).getTime()) / 86_400_000);

export const WEEKDAYS = ["Ням", "Даваа", "Мягмар", "Лхагва", "Пүрэв", "Баасан", "Бямба"];
export const weekday = (s: string) => parseISO(s).getUTCDay();

/** Өнөөдөр Улаанбаатарын цагаар (2026-12-07) */
export function todayUB() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ulaanbaatar" }).format(new Date());
}

/** Огноог агуулсан хагас сарын эхний өдөр: 1 эсвэл 16 */
export function periodOf(date: string) {
  return `${date.slice(0, 8)}${Number(date.slice(8, 10)) <= 15 ? "01" : "16"}`;
}

export function periodEnd(start: string) {
  if (start.endsWith("-01")) return `${start.slice(0, 8)}15`;
  const d = parseISO(start);
  return iso(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)));
}

export const nextPeriod = (start: string) => addDays(periodEnd(start), 1);
export const prevPeriod = (start: string) => periodOf(addDays(start, -1));

export function periodDates(start: string) {
  const out: string[] = [];
  for (let d = start, end = periodEnd(start); d <= end; d = addDays(d, 1)) out.push(d);
  return out;
}

/** 2026-12-01 → "2026.12.01–15" */
export function periodLabel(start: string) {
  return `${start.slice(0, 4)}.${start.slice(5, 7)}.${start.slice(8, 10)}–${periodEnd(start).slice(8, 10)}`;
}

export const isPeriodStart = (s: string) => /^\d{4}-\d{2}-(01|16)$/.test(s);

/** Илгээх эцсийн хугацаа = хугацааны сүүлийн өдөр. Гүйцэтгэх захирал дараагийн хугацааны 2 дахь өдөр (17, 2) батална. */
export const submitDeadline = (start: string) => periodEnd(start);
export const approveDeadline = (start: string) => addDays(periodEnd(start), 2);

// ---------- Ростер ----------

/** Ростерын 28 хоногийн мөчлөг: 0 = ирэх (зам), 1–14 = сайт, 15 = буцах (зам), 16–27 = амралт */
export const ROSTER_CYCLE = 28;

export function rosterDay(anchor: string, date: string): Day {
  const k = (((dayDiff(date, anchor) % ROSTER_CYCLE) + ROSTER_CYCLE) % ROSTER_CYCLE);
  if (k === 0 || k === 15) return { t: "travel", h: 8 };
  if (k <= 14) return { t: "site", h: 11 };
  return { t: "rest", h: 0 };
}

export function workerAnchor(w: Pick<Worker, "grp" | "roster_anchor">, crews: Crew[]) {
  return w.roster_anchor ?? crews.find((c) => c.code === w.grp)?.anchor ?? null;
}

/**
 * Зааварлагч ирсэн, явсан огноог өөрчлөхөд: ирсэн өдөр зам, хооронд нь сайт, явсан өдөр зам, бусад өдөр ростерын амралт.
 * Хугацаанаас гадуурх огноог ч өгч болно (жишээ нь өмнөх хугацаанд ирсэн бол).
 */
export function fillStay(dates: string[], arrive: string | null, leave: string | null, current: Days, until = todayUB()): Days {
  const out: Days = { ...current };
  for (const d of dates) {
    // Ирээдүйн өдрийг автоматаар бөглөхгүй
    if (d > until) continue;
    if (arrive && d === arrive) out[d] = { ...keepHr(current[d]), t: "travel", h: 8 };
    else if (leave && d === leave) out[d] = { ...keepHr(current[d]), t: "travel", h: 8 };
    else if ((!arrive || d > arrive) && (!leave || d < leave) && (arrive || leave)) out[d] = { ...keepHr(current[d]), t: "site", h: 11 };
    else out[d] = { ...keepHr(current[d]), t: "rest", h: 0 };
  }
  return out;
}

const keepHr = (d?: Day) => (d ? { n: d.n, in: d.in, out: d.out } : {});

// ---------- Урьдчилан бөглөх ----------

export type ApprovedLeave = { from: string; to: string };

/**
 * Хүснэгт үүсээгүй үед ажилтны загвараар урьдчилан бөглөнө. Батлагдсан ээлжийн амралтыг AL болгоно.
 * Зөвхөн өнөөдрийг хүртэлх (Улаанбаатарын цагаар) өдрүүдийг бөглөнө, ирээдүйн өдрүүд хоосон үлдэнэ.
 */
export function prefill(
  w: Worker,
  start: string,
  ctx: { holidays: Set<string>; crews: Crew[]; leaves?: ApprovedLeave[]; until?: string },
): Days {
  const days: Days = {};
  const anchor = workerAnchor(w, ctx.crews);
  const until = ctx.until ?? todayUB();
  for (const d of periodDates(start)) {
    if (d > until) break;
    const wd = weekday(d);
    const holiday = ctx.holidays.has(d);
    if (w.schedule === "weekdays" && wd >= 1 && wd <= 5 && !holiday) days[d] = { t: "office", h: 8 };
    else if (w.schedule === "mwf" && (wd === 1 || wd === 3 || wd === 5) && !holiday) days[d] = { t: "office", h: 8 };
    else if (w.schedule === "roster" && anchor) days[d] = rosterDay(anchor, d);
  }
  for (const l of ctx.leaves ?? []) {
    for (const d of Object.keys(days)) {
      if (d >= l.from && d <= l.to && days[d].t !== "rest") days[d] = { t: "al", h: 0 };
    }
  }
  // Хүүхэд асрах чөлөөтэй ажлын өдрүүд PL
  for (const d of Object.keys(days)) {
    if (onChildcare(w, d) && days[d].t !== "rest") days[d] = { t: "pl", h: 0 };
  }
  return days;
}

/** Фонд хоногийн санал болгох утга. Хүний нөөц хүснэгт дээр өөрчилж болно. */
export function defaultFundDays(w: Worker, start: string, ctx: { holidays: Set<string>; crews: Crew[] }) {
  const dates = periodDates(start);
  if (w.schedule === "roster") {
    const anchor = workerAnchor(w, ctx.crews);
    return anchor ? dates.filter((d) => rosterDay(anchor, d).t !== "rest").length : 0;
  }
  const allowed = w.schedule === "mwf" ? [1, 3, 5] : [1, 2, 3, 4, 5];
  return dates.filter((d) => allowed.includes(weekday(d)) && !ctx.holidays.has(d)).length;
}

// ---------- Нэгтгэл (Excel-ийн W–AH багануудтай ижил) ----------

export type Summary = {
  total: number;
  ot: number;
  night: number;
  holiday: number;
  normal: number;
  site: number;
  travel: number;
  office: number;
  remote: number;
  repair: number;
  escort: number;
  heat: number;
  counted: number;
};

/**
 * Сайт дээрх 11 цагийн өдөр: 8 энгийн + 3 илүү цаг. Баярын өдөр бол 8 энгийн + 3 баярын цаг (×2).
 * Энгийн цаг = нийт − илүү − шөнө − баяр (Excel-ийн AA = W − X − Y − Z).
 */
export function summarize(days: Days, holidays: Set<string>): Summary {
  const s: Summary = { total: 0, ot: 0, night: 0, holiday: 0, normal: 0, site: 0, travel: 0, office: 0, remote: 0, repair: 0, escort: 0, heat: 0, counted: 0 };
  for (const [date, d] of Object.entries(days)) {
    s.total += d.h || 0;
    s.night += d.n || 0;
    if (d.t === "site") {
      if (holidays.has(date)) s.holiday += 3;
      else s.ot += 3;
    }
    if (d.t in s) (s as Record<string, number>)[d.t] += 1;
  }
  s.counted = s.site + s.travel + s.office + s.remote + s.repair + s.escort + s.heat;
  s.normal = s.total - s.ot - s.night - s.holiday;
  for (const k of Object.keys(s) as (keyof Summary)[]) s[k] = Math.round(s[k] * 100) / 100;
  return s;
}

/** Ростерын санал болгосноос өөр өдрүүд (хянагчид тодруулж харуулна). Ирээдүйн хоосон өдрийг зөрүү гэж тооцохгүй. */
export function rosterDiff(w: Worker, days: Days, start: string, crews: Crew[], until = todayUB()) {
  const anchor = w.schedule === "roster" ? workerAnchor(w, crews) : null;
  if (!anchor) return new Set<string>();
  return new Set(periodDates(start).filter((d) => (d <= until || days[d]) && (days[d]?.t ?? null) !== rosterDay(anchor, d).t));
}
