"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/staff";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { LeaveSegment } from "@/lib/leave";
import type { PurchaseItem, Quote } from "@/lib/purchase";

export type StaffResult = { error: string } | undefined;

const str = (fd: FormData, name: string) => String(fd.get(name) ?? "").trim();
const optional = (fd: FormData, name: string) => str(fd, name) || null;
const intOrNull = (fd: FormData, name: string) => {
  const n = Number.parseInt(str(fd, name), 10);
  return Number.isFinite(n) ? n : null;
};
function json<T>(fd: FormData, name: string, fallback: T): T {
  try {
    return JSON.parse(str(fd, name) || "null") ?? fallback;
  } catch {
    return fallback;
  }
}
/** Өгөгдлийн сангийн функцын алдааны мессеж нь монголоор бичигдсэн тул шууд харуулна */
const fail = (message: string): StaffResult => ({ error: message });

// ---------- Нэвтрэх ----------

export async function signInStaff(formData: FormData): Promise<StaffResult> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: str(formData, "email"),
    password: String(formData.get("password") ?? ""),
  });
  if (error) return fail("И-мэйл эсвэл нууц үг буруу байна.");
  redirect("/dotood");
}

export async function signOutStaff() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/dotood/login");
}

export async function changePassword(formData: FormData): Promise<StaffResult> {
  const { supabase } = await requireStaff();
  const password = String(formData.get("password") ?? "");
  if (password.length < 8) return fail("Нууц үг дор хаяж 8 тэмдэгт байна.");
  if (password !== String(formData.get("confirm") ?? "")) return fail("Хоёр нууц үг таарахгүй байна.");
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return fail(`Нууц үг солигдсонгүй: ${error.message}`);
  redirect("/dotood?password=changed");
}

// ---------- Худалдан авалт ----------

function purchaseArgs(formData: FormData) {
  const items = json<PurchaseItem[]>(formData, "items", [])
    .map((i) => ({ name: String(i.name ?? "").trim(), spec: String(i.spec ?? "").trim(), qty: String(i.qty ?? "").trim(), unit: String(i.unit ?? "") }))
    .filter((i) => i.name);
  return {
    p_type: str(formData, "type"),
    p_title: str(formData, "title"),
    p_purpose: str(formData, "purpose"),
    p_needed_by: optional(formData, "needed_by"),
    p_urgency: str(formData, "urgency") || "normal",
    p_note: str(formData, "note"),
    p_items: items,
  };
}

export async function savePurchase(formData: FormData): Promise<StaffResult> {
  const { supabase } = await requireStaff();
  const args = purchaseArgs(formData);
  if (!args.p_title) return fail("Товч гарчгийг бөглөнө үү.");
  if (!args.p_items.length) return fail("Дор хаяж нэг барааны нэрийг оруулна уу.");
  if (args.p_items.some((i) => !(Number(i.qty) > 0))) return fail("Бараа бүрийн тоо хэмжээг оруулна уу.");

  const id = str(formData, "id");
  let target = id;
  if (id) {
    const { error } = await supabase.rpc("purchase_edit", { p_id: id, ...args });
    if (error) return fail(error.message);
  } else {
    const { data, error } = await supabase.rpc("purchase_create", args);
    if (error) return fail(error.message);
    target = String(data);
  }
  revalidatePath("/dotood", "layout");
  redirect(`/dotood/hudaldan-avalt/${target}?saved=1`);
}

/** Ахлах инженер, захирал, худалдан авалтын ажилтан, хүсэлт гаргагчийн шийдвэр */
export async function actOnPurchase(formData: FormData): Promise<StaffResult> {
  const { supabase } = await requireStaff();
  const id = str(formData, "id");
  const { error } = await supabase.rpc("purchase_act", {
    p_id: id,
    p_action: str(formData, "action"),
    p_note: str(formData, "note"),
  });
  if (error) return fail(error.message);
  revalidatePath("/dotood", "layout");
  redirect(`/dotood/hudaldan-avalt/${id}`);
}

/** Худалдан авалтын ажилтан: үнийн саналуудыг хадгална. send=1 бол захиралд мөн илгээнэ. */
export async function saveQuotes(formData: FormData): Promise<StaffResult> {
  const { supabase } = await requireStaff();
  const id = str(formData, "id");
  const quotes = json<Quote[]>(formData, "quotes", [])
    .map((q) => ({
      id: String(q.id || crypto.randomUUID()),
      supplier: String(q.supplier ?? "").trim(),
      price: Number(q.price) || 0,
      days: String(q.days ?? "").trim(),
      note: String(q.note ?? "").trim(),
    }))
    .filter((q) => q.supplier);
  if (quotes.some((q) => q.price <= 0)) return fail("Нийлүүлэгч бүрийн нийт үнийг оруулна уу.");

  const { error } = await supabase.rpc("purchase_set_quotes", {
    p_id: id,
    p_quotes: quotes,
    p_selected: optional(formData, "selected"),
  });
  if (error) return fail(error.message);

  if (str(formData, "send") === "1") {
    const { error: actError } = await supabase.rpc("purchase_act", { p_id: id, p_action: "to_ceo", p_note: str(formData, "reason") });
    if (actError) return fail(actError.message);
  }
  revalidatePath("/dotood", "layout");
  redirect(`/dotood/hudaldan-avalt/${id}`);
}

// ---------- Ээлжийн амралт ----------

export async function createLeave(formData: FormData): Promise<StaffResult> {
  const { supabase, me } = await requireStaff();
  const mode = str(formData, "mode");
  const segments = json<LeaveSegment[]>(formData, "segments", [])
    .map((s) => ({ from: String(s.from ?? ""), to: String(s.to ?? ""), days: Number(s.days) || 0 }))
    .filter((s) => s.from || s.to);

  const row = {
    user_id: me.user_id,
    full_name: str(formData, "full_name"),
    department: str(formData, "department"),
    position: str(formData, "position"),
    hired_on: str(formData, "hired_on"),
    year_from: optional(formData, "year_from"),
    year_to: optional(formData, "year_to"),
    service_years: intOrNull(formData, "service_years"),
    service_months: intOrNull(formData, "service_months"),
    mode,
    segments: mode === "none" ? [] : segments,
    total_days: mode === "none" ? 0 : segments.reduce((n, s) => n + s.days, 0),
    substitute: optional(formData, "substitute"),
    pay: str(formData, "pay") || "regular",
    pay_date: str(formData, "pay") === "regular" ? null : optional(formData, "pay_date"),
    note: optional(formData, "note"),
  };

  const missing = [
    !row.full_name && "овог, нэр",
    !row.department && "хэлтэс",
    !row.position && "албан тушаал",
    !row.hired_on && "ажилд орсон огноо",
    !["full", "partial", "none"].includes(mode) && "амрах хэлбэр",
    mode !== "none" && (!segments.length || segments.some((s) => !s.from || !s.to)) && "амрах огноо",
  ].filter(Boolean);
  if (missing.length) return fail(`Дараах талбарыг бөглөнө үү: ${missing.join(", ")}.`);
  if (segments.some((s) => s.to < s.from)) return fail("Дуусах огноо эхлэх огнооноос өмнө байна. Огноог шалгана уу.");

  const { data, error } = await supabase.from("leave_requests").insert(row).select("id").single();
  if (error) return fail(`Илгээж чадсангүй: ${error.message}`);
  revalidatePath("/dotood", "layout");
  redirect(`/dotood/amralt/${data.id}?saved=1`);
}

export async function decideLeave(formData: FormData): Promise<StaffResult> {
  const { supabase } = await requireStaff();
  const id = str(formData, "id");
  const { error } = await supabase.rpc("leave_decide", {
    p_id: id,
    p_status: str(formData, "action"),
    p_extra: intOrNull(formData, "extra_days"),
    p_note: str(formData, "note"),
  });
  if (error) return fail(error.message);
  revalidatePath("/dotood", "layout");
  redirect(`/dotood/amralt/${id}`);
}

export async function cancelLeave(formData: FormData): Promise<StaffResult> {
  const { supabase } = await requireStaff();
  const id = str(formData, "id");
  const { error } = await supabase.rpc("leave_cancel", { p_id: id });
  if (error) return fail(error.message);
  revalidatePath("/dotood", "layout");
  redirect(`/dotood/amralt/${id}`);
}
