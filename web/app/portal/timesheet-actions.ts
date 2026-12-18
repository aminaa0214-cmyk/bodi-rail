"use server";

import { portal } from "@/lib/areas";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { tabelNorm } from "@/lib/routes";
import { requireStaff, type Role } from "@/lib/staff";
import {
  DAY_TYPES,
  DAY_TYPE_KEYS,
  REQUEST_TYPES,
  isPeriodStart,
  isSchedReason,
  typeAllowedToSave,
  type Day,
  type Days,
  type SchedReason,
  type Worker,
} from "@/lib/timesheet";
import { loadPeriod, sheetDays, type PeriodData } from "@/lib/timesheet-server";

export type TsResult = { error: string } | { ok: true; ids: string[] };

export type SaveItem = {
  workerId: string;
  days: Days;
  /** Зөвхөн хүний нөөц: фонд хоног. null = автомат */
  fund?: number | null;
  setFund?: boolean;
  /** Зөвхөн хүний нөөц: хуваарь өөрчлөгдсөн шалтгаан. setSched = false бол өөрчлөхгүй. */
  schedReason?: SchedReason | null;
  schedNote?: string | null;
  setSched?: boolean;
};

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Клиентээс ирсэн өдрүүдийг цэвэрлэнэ. Шөнийн цагийг хадгалахгүй (маршрутаас бодно). Эцсийн шалгалтыг ts_save функц хийнэ. */
function cleanDays(days: Days): Days {
  const out: Days = {};
  for (const [date, d] of Object.entries(days ?? {})) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !d || !DAY_TYPE_KEYS.includes(d.t)) continue;
    const day: Day = { t: d.t, h: Math.max(0, Math.min(24, Math.round((Number(d.h) || 0) * 100) / 100)) };
    if (d.in && TIME.test(d.in)) day.in = d.in;
    if (d.out && TIME.test(d.out)) day.out = d.out;
    out[date] = day;
  }
  return out;
}

/**
 * Өөрчилсөн өдрийн төрөл тухайн ажилтанд зөвшөөрөгдөх эсэх (allowedTypes): ростер/оффисын төрөл, засварыг зөвхөн засварын инженер,
 * AL/SL/UL-ийг зөвхөн батлагдсан хүсэлтийн өдөр. Өөрчлөөгүй (хуучин) өдрийг шалгахгүй.
 */
function checkTypes(w: Worker, data: PeriodData, period: string, days: Days, has: (r: Role) => boolean) {
  const old = sheetDays(w, data, period);
  const ctx = { repairer: has("repair_engineer"), absences: data.absences.get(w.id) ?? [] };
  for (const [date, d] of Object.entries(days)) {
    if (old[date]?.t === d.t) continue;
    // absence_requests.sql ажиллаагүй үед бусдын батлагдсан хүсэлт харагдахгүй тул AL/SL/UL-ийг шалгахгүй
    if (!data.absencesFull && (REQUEST_TYPES as readonly string[]).includes(d.t)) continue;
    if (!typeAllowedToSave(w, date, d.t, ctx)) {
      const why = (REQUEST_TYPES as readonly string[]).includes(d.t)
        ? "батлагдсан хүсэлтгүй өдөр"
        : d.t === "repair"
          ? "засварын цагийг зөвхөн Зүтгүүрийн засварын инженер оруулна"
          : "энэ ажилтанд хамааралгүй төрөл";
      return `${w.full_name}, ${date.slice(5).replace("-", ".")}: «${DAY_TYPES[d.t].label}» сонгох боломжгүй (${why}).`;
    }
  }
  return null;
}

export async function saveTimesheets(period: string, items: SaveItem[]): Promise<TsResult> {
  const { supabase, has } = await requireStaff();
  if (!isPeriodStart(period)) return { error: "Хугацаа буруу байна." };
  const data = await loadPeriod(supabase, period);
  const ids: string[] = [];
  for (const item of items) {
    const fund = item.fund == null || Number.isNaN(Number(item.fund)) ? null : Number(item.fund);
    const reason = isSchedReason(item.schedReason) ? item.schedReason : null;
    const days = cleanDays(item.days);
    const w = data.workers.find((x) => x.id === item.workerId);
    if (w) {
      const bad = checkTypes(w, data, period, days, has);
      if (bad) return { error: bad };
    }
    const { data: saved, error } = await supabase.rpc("ts_save", {
      p_worker: item.workerId,
      p_period: period,
      p_days: days,
      p_fund: fund,
      p_set_fund: !!item.setFund,
      // Шалтгааныг өөрчлөх үед л дамжуулна (schedule_change.sql ажиллаагүй үед ч жагсаалтаас хадгалах боломжтой)
      ...(item.setSched
        ? { p_sched_reason: reason, p_sched_note: reason ? String(item.schedNote ?? "").trim().slice(0, 500) || null : null, p_set_sched: true }
        : {}),
    });
    if (error) return { error: error.message };
    ids.push(String(saved));
  }
  revalidatePath("/portal", "layout");
  return { ok: true, ids };
}

export async function actTimesheets(ids: string[], action: "submit" | "approve" | "return" | "reopen", note?: string): Promise<TsResult> {
  const { supabase } = await requireStaff();
  if (!ids.length) return { error: "Хүснэгт сонгоогүй байна." };
  const { error } = await supabase.rpc("ts_act", { p_ids: ids, p_action: action, p_note: note ?? "" });
  if (error) return { error: error.message };
  revalidatePath("/portal", "layout");
  return { ok: true, ids };
}

// ---------- Хүний нөөц: ажилтны тохиргоо ----------

const str = (fd: FormData, name: string) => String(fd.get(name) ?? "").trim();
const optional = (fd: FormData, name: string) => str(fd, name) || null;

export type FormResult = { error: string } | undefined;

export async function saveWorker(formData: FormData): Promise<FormResult> {
  const { supabase, has } = await requireStaff();
  if (!has("hr")) return { error: "Зөвхөн хүний нөөц ажилтны тохиргоог өөрчилнө." };

  const id = str(formData, "id");
  const chain = str(formData, "chain")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const row = {
    full_name: str(formData, "full_name"),
    position: optional(formData, "position"),
    sort_order: Number.parseInt(str(formData, "sort_order"), 10) || 0,
    grp: str(formData, "grp"),
    schedule: str(formData, "schedule"),
    roster_anchor: optional(formData, "roster_anchor"),
    entry_by: str(formData, "entry_by"),
    instructor_id: str(formData, "entry_by") === "instructor" ? optional(formData, "instructor_id") : null,
    chain,
    user_id: optional(formData, "user_id"),
    track_times: formData.get("track_times") === "on",
    is_active: formData.get("is_active") === "on",
    childcare_from: optional(formData, "childcare_from"),
    childcare_until: optional(formData, "childcare_until"),
    contract_type: str(formData, "contract_type") === "fixed" ? "fixed" : "indefinite",
    contract_start: str(formData, "contract_type") === "fixed" ? optional(formData, "contract_start") : null,
    contract_end: str(formData, "contract_type") === "fixed" ? optional(formData, "contract_end") : null,
  };
  if (!row.full_name) return { error: "Овог, нэрийг бөглөнө үү." };
  if (row.childcare_from && !row.childcare_until) return { error: "Хүүхэд асрах чөлөөний дуусах өдрийг бичнэ үү." };
  if (row.childcare_from && row.childcare_until && row.childcare_until < row.childcare_from)
    return { error: "Хүүхэд асрах чөлөөний дуусах өдөр эхэлсэн өдрөөс өмнө байна." };
  if (row.contract_type === "fixed" && !row.contract_end) return { error: "Хугацаатай гэрээний дуусах өдрийг бичнэ үү." };
  if (row.contract_start && row.contract_end && row.contract_end < row.contract_start)
    return { error: "Гэрээ дуусах өдөр эхэлсэн өдрөөс өмнө байна." };
  if (row.entry_by === "instructor" && !row.instructor_id) return { error: "Хариуцсан зааварлагчийг сонгоно уу." };
  if (row.instructor_id && row.instructor_id === id) return { error: "Ажилтан өөрөө өөрийнхөө зааварлагч байж болохгүй." };

  // Табелийн дугаар (routes.sql): "427" → E000427
  const tabelRaw = str(formData, "tabel_no");
  const tabel = tabelNorm(tabelRaw);
  if (tabelRaw && !tabel) return { error: "Табелийн дугаарыг E000427 эсвэл 427 хэлбэрээр бичнэ үү." };
  const payload: Record<string, unknown> = { ...row, tabel_no: tabel, night_manual: formData.get("night_manual") === "on" };
  const dupError = (e: { code?: string; message: string }) =>
    e.code === "23505"
      ? /tabel/.test(e.message)
        ? `Табель № ${tabel} өөр ажилтанд бүртгэгдсэн байна.`
        : "Энэ нэвтрэх бүртгэл өөр ажилтантай холбогдсон байна."
      : `Хадгалж чадсангүй: ${e.message}`;
  // Нэмэлт багана байхгүй (SQL ажиллаагүй) бол: утга нь хоосон бол түүнгүйгээр хадгална, үгүй бол аль SQL-ийг ажиллуулахыг хэлнэ
  const OPTIONAL: Record<string, { file: string; what: string }> = {
    tabel_no: { file: "routes.sql", what: "Табелийн дугаар" },
    night_manual: { file: "night_manual.sql", what: "Шөнийн цагийг гараар оруулах тохиргоо" },
  };
  const missing = (e: { code?: string; message: string } | null) =>
    e && (e.code === "PGRST204" || e.code === "42703") ? Object.keys(OPTIONAL).find((c) => e.message.includes(c)) : undefined;

  let target = id;
  for (;;) {
    const res = id
      ? await supabase.from("ts_workers").update(payload).eq("id", id).select("id").single()
      : await supabase.from("ts_workers").insert(payload).select("id").single();
    const col = missing(res.error);
    if (col && col in payload) {
      if (payload[col]) return { error: `${OPTIONAL[col].what} хадгалахын тулд ${OPTIONAL[col].file}-ийг ажиллуулна уу.` };
      delete payload[col];
      continue;
    }
    if (res.error || !res.data) return { error: dupError(res.error ?? { message: "" }) };
    target = res.data.id;
    break;
  }

  const register = optional(formData, "register_no");
  const { error: pErr } = await supabase.from("ts_worker_private").upsert({ worker_id: target, register_no: register?.toUpperCase() ?? null });
  if (pErr) return { error: `Регистр хадгалагдсангүй: ${pErr.message}` };

  revalidatePath("/portal", "layout");
  redirect(portal("/tsag/ajiltan?saved=1"));
}

export async function saveCrew(formData: FormData): Promise<FormResult> {
  const { supabase, has } = await requireStaff();
  if (!has("hr")) return { error: "Зөвхөн хүний нөөц өөрчилнө." };
  const code = str(formData, "code");
  const anchor = str(formData, "anchor");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(anchor)) return { error: "Огноо буруу байна." };
  const { error } = await supabase.from("ts_crews").update({ anchor }).eq("code", code);
  if (error) return { error: error.message };
  revalidatePath("/portal", "layout");
  redirect(portal("/tsag/ajiltan?saved=1"));
}

export async function saveHoliday(formData: FormData): Promise<FormResult> {
  const { supabase, has } = await requireStaff();
  if (!has("hr")) return { error: "Зөвхөн хүний нөөц өөрчилнө." };
  const day = str(formData, "day");
  if (formData.get("remove") === "1") {
    const { error } = await supabase.from("ts_holidays").delete().eq("day", day);
    if (error) return { error: error.message };
  } else {
    const name = str(formData, "name");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !name) return { error: "Огноо, нэрийг бөглөнө үү." };
    const { error } = await supabase.from("ts_holidays").upsert({ day, name });
    if (error) return { error: error.message };
  }
  revalidatePath("/portal", "layout");
  redirect(portal("/tsag/ajiltan?saved=1#holidays"));
}

/** Портал дахь мэдэгдлийг уншсан болгоно */
export async function markNotificationsRead() {
  const { supabase, me } = await requireStaff();
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", me.user_id).is("read_at", null);
  revalidatePath("/portal", "layout");
}
