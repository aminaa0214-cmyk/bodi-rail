import { portal } from "@/lib/areas";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { staffDepartment } from "@/lib/org";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Дотоод системийн үүргүүд (staff.roles). Хүсэлт гаргахад үүрэг шаардлагагүй. */
export const ROLES = {
  senior: "Ахлах инженер",
  procurement: "Худалдан авалтын ажилтан",
  ceo: "Гүйцэтгэх захирал",
  hr: "Хүний нөөц",
  repair_engineer: "Зүтгүүрийн засварын инженер",
  transport_engineer: "Тээвэр зохион байгуулалтын инженер",
  wagon_engineer: "Вагоны инженер",
  accountant: "Ерөнхий нягтлан бодогч",
} as const;

export type Role = keyof typeof ROLES;
export const ROLE_KEYS = Object.keys(ROLES) as Role[];

export type Staff = {
  user_id: string;
  email: string;
  full_name: string;
  department: string | null;
  position: string | null;
  hired_on: string | null;
  /** site-images bucket-ийн staff/ хавтас дахь зураг. Хоосон бол нэрний эхний үсгийг харуулна. */
  photo_url?: string | null;
  roles: Role[];
  is_active: boolean;
  created_at: string;
};

/** Ажилтан өөрөө засдаг хувийн мэдээлэл (staff_profiles). Зөвхөн тухайн ажилтан болон админ харна. */
export type StaffProfile = {
  user_id: string;
  phone: string | null;
  personal_email: string | null;
  birth_date: string | null;
  address: string | null;
  emergency_name: string | null;
  emergency_relation: string | null;
  emergency_phone: string | null;
  /** Ажилтан өөрөө өөрчилж чадахгүй (staff_profiles_lock_register trigger) */
  register_no: string | null;
  bank_name: string | null;
  bank_account: string | null;
  updated_at: string;
};

/**
 * Нэвтэрсэн, staff хүснэгтэд идэвхтэй бүртгэлтэй ажилтныг шалгана.
 * Үгүй бол порталын нэвтрэх хуудас руу шилжүүлнэ. Өгөгдлийн сангийн бүх бичилтийг RLS болон функцууд дахин шалгадаг.
 * Нэг хүсэлтийн дотор (layout + хуудас) нэг л удаа уншина.
 */
export const requireStaff = cache(async () => {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect(portal("/login"));

  const { data: row } = await supabase.from("staff").select("*").eq("user_id", data.claims.sub).maybeSingle<Staff>();
  if (!row || !row.is_active) redirect(portal("/login?error=forbidden"));
  // Хэлтэс: албан тушаалаас автоматаар (lib/org.ts)
  const me: Staff = { ...row, department: staffDepartment(row) };

  const has = (role: Role) => me.roles.includes(role);
  return { supabase, me, has };
});

/** "Овог Нэр" → "Нэр" (мэндчилгээнд) */
export const firstName = (fullName: string) => fullName.trim().split(/\s+/).at(-1) ?? fullName;

/** Хүний нөөцийн хуудсууд (ажилтны бүртгэл, анкет). Эрхгүй бол порталын нүүр рүү. */
export async function requireHr() {
  const ctx = await requireStaff();
  if (!ctx.has("hr")) redirect(portal());
  return ctx;
}

/** user_id → нэр. Түүх, жагсаалтад хэн гэдгийг харуулахад. */
export async function staffNames(supabase: SupabaseClient) {
  const { data } = await supabase.from("staff").select("user_id, full_name");
  return Object.fromEntries((data ?? []).map((s) => [s.user_id as string, s.full_name as string])) as Record<string, string>;
}

/** 2026-12-04 → 2026.12.04 */
export const fmtDate = (s?: string | null) => (s ? s.slice(0, 10).replaceAll("-", ".") : "—");

/** ISO цагийг Улаанбаатарын цагаар 2026.12.04 14:05 болгоно */
export function fmtDateTime(s?: string | null) {
  if (!s) return "—";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ulaanbaatar",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date(s));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}.${get("month")}.${get("day")} ${get("hour")}:${get("minute")}`;
}
