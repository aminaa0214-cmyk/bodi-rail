import type { SupabaseClient } from "@supabase/supabase-js";
import type { LeaveSegment } from "@/lib/leave";
import type { Role, Staff } from "@/lib/staff";
import {
  currentRole,
  defaultFundDays,
  periodEnd,
  prefill,
  type ApprovedLeave,
  type Crew,
  type Sheet,
  type Worker,
} from "@/lib/timesheet";

/** Хагас сарын хүснэгтэд хэрэгтэй бүх өгөгдлийг нэг дор уншина (RLS-ийн дагуу харагдах хэмжээгээр). */
export async function loadPeriod(supabase: SupabaseClient, period: string) {
  const [{ data: workers }, { data: crews }, { data: holidays }, { data: sheets }, { data: leaves }] = await Promise.all([
    supabase.from("ts_workers").select("*").order("sort_order").order("full_name"),
    supabase.from("ts_crews").select("*"),
    supabase.from("ts_holidays").select("day"),
    supabase.from("ts_sheets").select("*").eq("period_start", period),
    supabase
      .from("leave_requests")
      .select("user_id, segments")
      .eq("status", "approved")
      .neq("mode", "none"),
  ]);

  const leaveByUser = new Map<string, ApprovedLeave[]>();
  for (const l of (leaves ?? []) as { user_id: string; segments: LeaveSegment[] }[]) {
    const list = leaveByUser.get(l.user_id) ?? [];
    for (const s of l.segments ?? []) if (s.from && s.to && s.to >= period && s.from <= periodEnd(period)) list.push({ from: s.from, to: s.to });
    leaveByUser.set(l.user_id, list);
  }

  return {
    workers: (workers ?? []) as Worker[],
    crews: (crews ?? []) as Crew[],
    holidays: new Set((holidays ?? []).map((h) => h.day as string)),
    sheets: new Map(((sheets ?? []) as Sheet[]).map((s) => [s.worker_id, s])),
    leaveByUser,
  };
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
  return prefill(w, period, { holidays: data.holidays, crews: data.crews, leaves: w.user_id ? data.leaveByUser.get(w.user_id) : [] });
}

export function fundDays(w: Worker, data: PeriodData, period: string) {
  const sheet = data.sheets.get(w.id);
  return sheet?.fund_days ?? defaultFundDays(w, period, { holidays: data.holidays, crews: data.crews });
}
