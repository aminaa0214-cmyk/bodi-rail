import type { SupabaseClient } from "@supabase/supabase-js";
import type { LeaveSegment } from "@/lib/leave";
import { nightByWorker, type Route } from "@/lib/routes";
import type { Role, Staff } from "@/lib/staff";
import {
  addDays,
  allowedTypes,
  currentRole,
  defaultFundDays,
  periodEnd,
  prefill,
  sheetFund,
  summarize,
  type ApprovedLeave,
  type Crew,
  type DayType,
  type RequestDayType,
  type Sheet,
  type Worker,
} from "@/lib/timesheet";

/** Хагас сарын хүснэгтэд хэрэгтэй бүх өгөгдлийг нэг дор уншина (RLS-ийн дагуу харагдах хэмжээгээр). */
export async function loadPeriod(supabase: SupabaseClient, period: string) {
  const [{ data: workers }, { data: crews }, { data: holidays }, { data: sheets }, absences, night] = await Promise.all([
    supabase.from("ts_workers").select("*").order("sort_order").order("full_name"),
    supabase.from("ts_crews").select("*"),
    supabase.from("ts_holidays").select("day"),
    supabase.from("ts_sheets").select("*").eq("period_start", period),
    loadAbsences(supabase, period, periodEnd(period)),
    loadNight(supabase, period, periodEnd(period)),
  ]);
  const list = (workers ?? []) as Worker[];
  // Хуучин хувилбар (absence_requests.sql ажиллаагүй): хэрэглэгчээр → ажилтнаар
  if (absences.byUser) {
    for (const w of list) if (w.user_id && absences.byUser.has(w.user_id)) absences.byWorker.set(w.id, absences.byUser.get(w.user_id)!);
  }

  return {
    workers: list,
    crews: (crews ?? []) as Crew[],
    holidays: new Set((holidays ?? []).map((h) => h.day as string)),
    sheets: new Map(((sheets ?? []) as Sheet[]).map((s) => [s.worker_id, s])),
    /** Ажилтан бүрийн батлагдсан ээлжийн амралт (AL), өвчтэй (SL), цалингүй чөлөө (UL) */
    absences: absences.byWorker,
    /** false: absence_requests.sql ажиллаагүй тул зөвхөн өөрийн/хүний нөөцийн харах AL-ийг уншсан */
    absencesFull: !absences.byUser,
    /** Ажилтан бүрийн өдрийн шөнийн цаг, маршрутаас (lib/routes.ts) */
    night: night.byWorker,
    /** false: routes.sql ажиллаагүй (шөнийн цаг 0) */
    routesReady: night.ready,
  };
}

/** Тухайн хугацаатай давхцах маршрутуудаас ажилтан бүрийн өдрийн шөнийн цаг (RLS: харах эрхтэй маршрутууд) */
export async function loadNight(supabase: SupabaseClient, from: string, to: string) {
  // Өмнөх өдөр эхэлж шөнө үргэлжилсэн маршрутыг ч авна
  const { data, error } = await supabase
    .from("routes")
    .select("start_at, end_at, driver_id, assistant_id, apprentice1_id, apprentice2_id, instructor_id")
    .lt("start_at", `${addDays(to, 1)}T00:00:00`)
    .gt("end_at", `${from}T00:00:00`)
    .limit(5000);
  if (error) return { byWorker: new Map<string, Record<string, number>>(), ready: false };
  return { byWorker: nightByWorker((data ?? []) as Route[], from, to), ready: true };
}

/**
 * Тухайн хугацааны батлагдсан AL/SL/UL (ts_period_absences: цагийг нь харах эрхтэй ажилтнуудынх, шалтгаангүй).
 * Функц байхгүй бол (SQL ажиллаагүй) ээлжийн амралтын өргөдлийг RLS-ийн хэмжээнд уншина.
 */
export async function loadAbsences(supabase: SupabaseClient, from: string, to: string) {
  const byWorker = new Map<string, ApprovedLeave[]>();
  const { data, error } = await supabase.rpc("ts_period_absences", { p_from: from, p_to: to });
  if (!error) {
    for (const a of (data ?? []) as { worker_id: string; kind: RequestDayType; date_from: string; date_to: string }[]) {
      const items = byWorker.get(a.worker_id) ?? [];
      items.push({ from: a.date_from, to: a.date_to, kind: a.kind });
      byWorker.set(a.worker_id, items);
    }
    return { byWorker, byUser: null };
  }
  const { data: leaves } = await supabase.from("leave_requests").select("user_id, segments").eq("status", "approved").neq("mode", "none");
  const byUser = new Map<string, ApprovedLeave[]>();
  for (const l of (leaves ?? []) as { user_id: string; segments: LeaveSegment[] }[]) {
    const items = byUser.get(l.user_id) ?? [];
    for (const s of l.segments ?? []) if (s.from && s.to && s.to >= from && s.from <= to) items.push({ from: s.from, to: s.to, kind: "al" });
    byUser.set(l.user_id, items);
  }
  return { byWorker, byUser };
}

/** Тухайн хэрэглэгчийн эрхээр ажилтны мөрийн огноо бүрт сонгож болох төрөл */
export function allowedByDate(w: Worker, data: PeriodData, dates: string[], has: (r: Role) => boolean, only?: DayType[]) {
  const ctx = { repairer: has("repair_engineer"), absences: data.absences.get(w.id) ?? [] };
  return Object.fromEntries(
    dates.map((d) => {
      const list = allowedTypes(w, d, ctx);
      // Батлах шатанд: тухайн хүснэгтэд тэмдэглэгдсэн төрлүүд (засварын инженерт засвар нэмэгдэнэ)
      return [d, only ? list.filter((t) => only.includes(t) || (t === "repair" && ctx.repairer)) : list];
    }),
  ) as Record<string, DayType[]>;
}

export type PeriodData = Awaited<ReturnType<typeof loadPeriod>>;

/** Өгөгдлийн сангийн ts_can_enter-тэй ижил дүрэм (зөвхөн харуулахад; бичилтийг сан дахин шалгана) */
export function canEnter(w: Worker, me: Staff, has: (r: Role) => boolean, workers: Worker[]) {
  if (!w.is_active) return false;
  if (w.entry_by === "self") return w.user_id === me.user_id;
  if (w.entry_by === "hr") return has("hr");
  const inst = workers.find((i) => i.id === w.instructor_id);
  return !!inst?.is_active && inst.user_id === me.user_id;
}

/** ts_save-ийн эрхтэй ижил: хүний нөөц үргэлж, оруулагч ноорог/буцаасан үед, батлагч өөрийн шатанд */
export function canEdit(w: Worker, sheet: Sheet | undefined, me: Staff, has: (r: Role) => boolean, workers: Worker[]) {
  if (has("hr")) return w.is_active || !!sheet;
  if (!sheet || sheet.status === "draft" || sheet.status === "returned") return canEnter(w, me, has, workers);
  const role = currentRole(sheet);
  return !!role && has(role);
}

/** Хүснэгтийн өдрүүд: хадгалсан бол түүнийг, үгүй бол урьдчилан бөглөсөн санал */
export function sheetDays(w: Worker, data: PeriodData, period: string) {
  const sheet = data.sheets.get(w.id);
  if (sheet) return sheet.days;
  return prefill(w, period, { holidays: data.holidays, crews: data.crews, leaves: data.absences.get(w.id) ?? [] });
}

/** Хагас сарын фонд (хуваарьт) хоног. Компанийн шийдвэрээр хуваарь өөрчлөгдсөн бол тооцох хоног (sheetFund). */
export function fundDays(w: Worker, data: PeriodData, period: string) {
  const sheet = data.sheets.get(w.id);
  const counted = sheet?.sched_reason === "company" ? summarize(sheet.days, data.holidays, data.night.get(w.id)).counted : 0;
  return sheetFund(sheet, counted, defaultFundDays(w, period, { holidays: data.holidays, crews: data.crews }));
}
