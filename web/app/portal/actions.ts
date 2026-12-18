"use server";

import { portal } from "@/lib/areas";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { removeSiteImages, uploadSiteImage } from "@/lib/admin";
import { loadLeaveHistory, loadServiceFor } from "@/lib/annual-leave";
import { requireStaff } from "@/lib/staff";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { LEAVE_MODE_CHOICES, inWorkYear, payMonthOptions, type LeaveSegment } from "@/lib/leave";
import { todayUB } from "@/lib/timesheet";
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
  redirect(portal());
}

export async function signOutStaff() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect(portal("/login"));
}

export async function changePassword(formData: FormData): Promise<StaffResult> {
  const { supabase } = await requireStaff();
  const password = String(formData.get("password") ?? "");
  if (password.length < 8) return fail("Нууц үг дор хаяж 8 тэмдэгт байна.");
  if (password !== String(formData.get("confirm") ?? "")) return fail("Хоёр нууц үг таарахгүй байна.");
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return fail(`Нууц үг солигдсонгүй: ${error.message}`);
  redirect(portal("?password=changed"));
}

// ---------- Хувийн мэдээлэл ----------

/**
 * Ажилтан өөрийн хувийн мэдээлэл, зургийг засна. Нэр, албан тушаал, үүрэг зэргийг зөвхөн админ засна.
 * staff_profiles-ийн RLS болон set_my_photo функц нь зөвхөн өөрийн мөрийг өөрчлөхийг зөвшөөрдөг.
 */
export async function saveMyProfile(formData: FormData): Promise<StaffResult> {
  const { supabase, me } = await requireStaff();

  // register_no энд байхгүй: ажилтан өөрчилж чадахгүй
  const fields = [
    "phone",
    "personal_email",
    "address",
    "emergency_name",
    "emergency_relation",
    "emergency_phone",
    "bank_name",
    "bank_account",
  ] as const;
  const row: Record<string, string | null> = {};
  for (const f of fields) {
    const v = optional(formData, f);
    if (v && v.length > 300) return fail("Хэт урт утга оруулсан байна.");
    row[f] = v;
  }
  if (row.personal_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.personal_email)) return fail("Хувийн и-мэйл буруу байна.");
  const birth = optional(formData, "birth_date");
  if (birth && !/^\d{4}-\d{2}-\d{2}$/.test(birth)) return fail("Төрсөн огноо буруу байна.");

  const { error } = await supabase
    .from("staff_profiles")
    .upsert({ user_id: me.user_id, ...row, birth_date: birth, updated_at: new Date().toISOString() });
  if (error) return fail(`Хадгалж чадсангүй: ${error.message}`);

  revalidatePath("/portal", "layout");
  redirect(portal("/minii-medeelel?saved=1"));
}

/**
 * Өөрийн зургийг солих, хасах (порталын толгой дахь нэрний өмнөх зураг дээр дарж).
 * Шинэ зургийг өөрийн staff/<id>/ хавтсанд байршуулна; remove=1 бол хоосолно.
 */
export async function setMyPhoto(formData: FormData): Promise<StaffResult> {
  const { supabase, me } = await requireStaff();
  const file = formData.get("photo_file");
  const newPhoto = file instanceof File && file.size > 0 ? file : null;
  if (!newPhoto && formData.get("remove") !== "1") return fail("Зураг сонгоно уу.");
  if (newPhoto && !newPhoto.type.startsWith("image/")) return fail("Зөвхөн зураг (JPG, PNG, WEBP) оруулна уу.");

  let url: string | null = null;
  try {
    if (newPhoto) url = await uploadSiteImage(supabase, `staff/${me.user_id}`, newPhoto);
  } catch (err) {
    return fail(err instanceof Error ? err.message : "Зураг байршуулж чадсангүй.");
  }
  const { error } = await supabase.rpc("set_my_photo", { p_url: url });
  if (error) {
    if (url) await removeSiteImages(supabase, [url]);
    return fail(`Зураг хадгалагдсангүй: ${error.message}`);
  }
  if (me.photo_url && me.photo_url !== url) await removeSiteImages(supabase, [me.photo_url]);

  revalidatePath("/portal", "layout");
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
  revalidatePath("/portal", "layout");
  redirect(portal(`/hudaldan-avalt/${target}?saved=1`));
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
  revalidatePath("/portal", "layout");
  redirect(portal(`/hudaldan-avalt/${id}`));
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
  revalidatePath("/portal", "layout");
  redirect(portal(`/hudaldan-avalt/${id}`));
}

// ---------- Ээлжийн амралт ----------

export async function createLeave(formData: FormData): Promise<StaffResult> {
  const { supabase, me } = await requireStaff();
  const mode = str(formData, "mode");
  const segments = json<LeaveSegment[]>(formData, "segments", [])
    .map((s) => ({ from: String(s.from ?? ""), to: String(s.to ?? ""), days: Number(s.days) || 0 }))
    .filter((s) => s.from || s.to);
  // Улсад ажилласан хугацаа бүртгэлтэй бол түүнийг бичнэ (service_manual.sql-ийн триггер мөн адил бичнэ)
  const { months: service } = await loadServiceFor(supabase, me.user_id);

  // Амралтын мөнгө: зөвхөн сарын сүүлийн цалинтай, ажлын жилд 1 удаа (leave_pay.sql)
  const payMonth = optional(formData, "pay_month");

  const row: Record<string, unknown> = {
    user_id: me.user_id,
    full_name: str(formData, "full_name"),
    department: str(formData, "department"),
    position: str(formData, "position"),
    hired_on: str(formData, "hired_on"),
    year_from: optional(formData, "year_from"),
    year_to: optional(formData, "year_to"),
    service_years: service ? Math.floor(service.total / 12) : intOrNull(formData, "service_years"),
    service_months: service ? service.total % 12 : intOrNull(formData, "service_months"),
    mode,
    segments,
    total_days: segments.reduce((n, s) => n + s.days, 0),
    substitute: optional(formData, "substitute"),
    note: optional(formData, "note"),
  };
  if (payMonth) row.pay_month = payMonth;

  const missing = [
    !row.full_name && "овог, нэр",
    !row.department && "хэлтэс",
    !row.position && "албан тушаал",
    !row.hired_on && "ажилд орсон огноо",
    !(LEAVE_MODE_CHOICES as readonly string[]).includes(mode) && "амрах хэлбэр",
    (!segments.length || segments.some((s) => !s.from || !s.to)) && "амрах огноо",
    payMonth && !row.year_from && "амралт олгох ажлын жил",
  ].filter(Boolean);
  if (missing.length) return fail(`Дараах талбарыг бөглөнө үү: ${missing.join(", ")}.`);
  if (segments.some((s) => s.to < s.from)) return fail("Дуусах огноо эхлэх огнооноос өмнө байна. Огноог шалгана уу.");
  if (payMonth) {
    if (!payMonthOptions(todayUB()).some((o) => o.value === payMonth)) return fail("Амралтын мөнгө бодуулах сарыг жагсаалтаас сонгоно уу.");
    const year = { from: String(row.year_from), to: String(row.year_to ?? "") };
    const used = (await loadLeaveHistory(supabase, { userId: me.user_id })).find((h) => h.pay && inWorkYear(h, year));
    if (used) return fail(`Энэ ажлын жилийн ээлжийн амралтаа ${used.label}. Амралтын мөнгийг ажлын жилд 1 удаа олгоно.`);
  }

  const { data, error } = await supabase.from("leave_requests").insert(row).select("id").single();
  if (error?.code === "23505") return fail("Энэ ажлын жилийн амралтын мөнгийг аль хэдийн хүссэн байна. Ажлын жилд 1 удаа олгоно.");
  if (error && payMonth && error.message.includes("pay_month"))
    return fail("Амралтын мөнгө бодуулах хэсэг хараахан идэвхжээгүй байна (leave_pay.sql). Түр \"бодуулах\" сонголтыг арилгаад илгээнэ үү.");
  if (error) return fail(`Илгээж чадсангүй: ${error.message}`);
  revalidatePath("/portal", "layout");
  redirect(portal(`/amralt/${data.id}?saved=1`));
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
  revalidatePath("/portal", "layout");
  redirect(portal(`/amralt/${id}`));
}

export async function cancelLeave(formData: FormData): Promise<StaffResult> {
  const { supabase } = await requireStaff();
  const id = str(formData, "id");
  const { error } = await supabase.rpc("leave_cancel", { p_id: id });
  if (error) return fail(error.message);
  revalidatePath("/portal", "layout");
  redirect(portal(`/amralt/${id}`));
}
