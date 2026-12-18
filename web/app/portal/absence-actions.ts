"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { portal } from "@/lib/areas";
import { ABSENCE_KINDS, calendarDays } from "@/lib/absence";
import { requireStaff } from "@/lib/staff";
import type { StaffResult } from "@/app/portal/actions";

const str = (fd: FormData, name: string) => String(fd.get(name) ?? "").trim();
const fail = (message: string): StaffResult => ({ error: message });
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** absence_requests.sql ажиллуулаагүй үед ойлгомжтой мессеж */
function friendly(message: string) {
  if (/absence_(requests|decide|cancel)/.test(message) && /(does not exist|not find|schema cache)/i.test(message))
    return "Чөлөөний хүсэлтийн хэсэг хараахан идэвхжээгүй байна (absence_requests.sql ажиллуулаагүй). Хүний нөөцөд хандана уу.";
  return message;
}

export async function createAbsence(formData: FormData): Promise<StaffResult> {
  const { supabase, me } = await requireStaff();
  const kind = str(formData, "kind");
  const from = str(formData, "date_from");
  const to = str(formData, "date_to");
  const reason = str(formData, "reason").slice(0, 1000);

  if (!(kind in ABSENCE_KINDS)) return fail("Чөлөөний төрлийг сонгоно уу.");
  if (!DATE.test(from) || !DATE.test(to)) return fail("Эхлэх, дуусах огноог оруулна уу.");
  if (to < from) return fail("Дуусах огноо эхлэх огнооноос өмнө байна.");
  const days = calendarDays(from, to);
  if (days > 366) return fail("Хугацаа 1 жилээс урт байна. Огноог шалгана уу.");
  if (kind === "ul" && !reason) return fail("Цалингүй чөлөөний шалтгааныг бичнэ үү.");

  const { error } = await supabase.from("absence_requests").insert({
    user_id: me.user_id,
    full_name: me.full_name,
    kind,
    date_from: from,
    date_to: to,
    days,
    reason: reason || null,
  });
  if (error) return fail(`Илгээж чадсангүй: ${friendly(error.message)}`);
  revalidatePath("/portal", "layout");
  redirect(portal("/chuluu?saved=1"));
}

export async function decideAbsence(formData: FormData): Promise<StaffResult> {
  const { supabase } = await requireStaff();
  const { error } = await supabase.rpc("absence_decide", {
    p_id: str(formData, "id"),
    p_status: str(formData, "action"),
    p_note: str(formData, "note"),
  });
  if (error) return fail(friendly(error.message));
  revalidatePath("/portal", "layout");
  redirect(portal("/chuluu?tab=pending"));
}

export async function cancelAbsence(formData: FormData): Promise<StaffResult> {
  const { supabase } = await requireStaff();
  const { error } = await supabase.rpc("absence_cancel", { p_id: str(formData, "id") });
  if (error) return fail(friendly(error.message));
  revalidatePath("/portal", "layout");
  redirect(portal("/chuluu"));
}
