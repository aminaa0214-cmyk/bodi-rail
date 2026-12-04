"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { AdminResult } from "@/app/admin/actions";
import { requireAdmin } from "@/lib/admin";
import { ROLE_KEYS } from "@/lib/staff";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const str = (fd: FormData, name: string) => String(fd.get(name) ?? "").trim();

/**
 * Ажилтан нэмэх, засах. Шинэ ажилтанд нууц үг өгвөл нэвтрэх бүртгэлийг нь мөн үүсгэнэ
 * (SUPABASE_SECRET_KEY шаардлагатай). Түлхүүргүй үед Supabase → Authentication → Users хэсэгт
 * хэрэглэгчийг өмнө нь үүсгэсэн байх ёстой.
 */
export async function saveStaff(formData: FormData): Promise<AdminResult> {
  const { supabase } = await requireAdmin();
  const existingId = str(formData, "user_id");
  const email = str(formData, "email").toLowerCase();
  const password = String(formData.get("password") ?? "");
  const roles = formData.getAll("roles").map(String).filter((r) => (ROLE_KEYS as string[]).includes(r));

  const row = {
    email,
    full_name: str(formData, "full_name"),
    department: str(formData, "department") || null,
    position: str(formData, "position") || null,
    hired_on: str(formData, "hired_on") || null,
    roles,
    is_active: formData.get("is_active") === "on",
  };
  if (!row.full_name || !email) return { error: "Овог нэр, и-мэйлийг бөглөнө үү." };
  if (password && password.length < 8) return { error: "Нууц үг дор хаяж 8 тэмдэгт байна." };

  const admin = createSupabaseAdminClient();
  let userId = existingId;

  if (!userId) {
    const { data: found } = await supabase.rpc("admin_find_user", { p_email: email });
    userId = (found as string | null) ?? "";
    if (!userId) {
      if (!admin) {
        return {
          error:
            "Энэ и-мэйлтэй нэвтрэх бүртгэл алга. Supabase → Authentication → Users → Add user хэсэгт үүсгээд дахин оролдоно уу, эсвэл SUPABASE_SECRET_KEY тохируулбал эндээс шууд үүсгэнэ.",
        };
      }
      if (!password) return { error: "Шинэ ажилтанд анхны нууц үг өгнө үү." };
      const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
      if (error || !data.user) return { error: `Нэвтрэх бүртгэл үүсгэж чадсангүй: ${error?.message ?? ""}` };
      userId = data.user.id;
    } else if (password) {
      if (!admin) return { error: "Нууц үг солихын тулд SUPABASE_SECRET_KEY тохируулна уу." };
      const { error } = await admin.auth.admin.updateUserById(userId, { password });
      if (error) return { error: `Нууц үг солигдсонгүй: ${error.message}` };
    }
    const { error } = await supabase.from("staff").insert({ user_id: userId, ...row });
    if (error) {
      if (error.message.includes("duplicate key")) return { error: "Энэ ажилтан жагсаалтад аль хэдийн байна." };
      return { error: `Хадгалж чадсангүй: ${error.message}` };
    }
  } else {
    if (password) {
      if (!admin) return { error: "Нууц үг солихын тулд SUPABASE_SECRET_KEY тохируулна уу." };
      const { error } = await admin.auth.admin.updateUserById(userId, { password });
      if (error) return { error: `Нууц үг солигдсонгүй: ${error.message}` };
    }
    const { error } = await supabase.from("staff").update(row).eq("user_id", userId);
    if (error) return { error: `Хадгалж чадсангүй: ${error.message}` };
  }

  revalidatePath("/admin/staff");
  redirect("/admin/staff");
}
