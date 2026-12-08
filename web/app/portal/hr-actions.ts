"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { removeSiteImages, uploadSiteImage } from "@/lib/admin";
import { portal } from "@/lib/areas";
import { ROLE_KEYS, requireHr } from "@/lib/staff";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/** Хүний нөөцийн үйлдлүүд (порталын "Хүний нөөц" хэсэг): ажилтны нэвтрэх бүртгэл, үүрэг, ирсэн анкет. */

export type HrResult = { error: string } | undefined;

const str = (fd: FormData, name: string) => String(fd.get(name) ?? "").trim();

/**
 * Ажилтан нэмэх, засах. Шинэ ажилтанд нууц үг өгвөл нэвтрэх бүртгэлийг нь мөн үүсгэнэ
 * (SUPABASE_SECRET_KEY шаардлагатай). Түлхүүргүй үед Supabase → Authentication → Users хэсэгт
 * хэрэглэгчийг өмнө нь үүсгэсэн байх ёстой.
 */
export async function saveStaff(formData: FormData): Promise<HrResult> {
  const { supabase } = await requireHr();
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

  // Зураг: шинээр оруулсан бол байршуулна, "хасах" гэвэл хоосолно, эс бөгөөс photo_url-д хүрэхгүй
  const photoCurrent = str(formData, "photo_current") || null;
  const photoFile = formData.get("photo_file");
  const newPhoto = photoFile instanceof File && photoFile.size > 0 ? photoFile : null;
  let photo: { photo_url?: string | null } = {};
  if (newPhoto) {
    try {
      // Засах үед ажилтны өөрийн хавтсанд хадгална, ингэвэл ажилтан дараа нь өөрөө сольж, устгаж чадна
      photo = { photo_url: await uploadSiteImage(supabase, existingId ? `staff/${existingId}` : "staff", newPhoto) };
    } catch (err) {
      return { error: err instanceof Error ? err.message : "Зураг байршуулж чадсангүй." };
    }
  } else if (formData.get("photo_remove") === "on") {
    photo = { photo_url: null };
  }
  // Хадгалж чадаагүй бол шинээр байршуулсан зургийг устгана
  const fail = async (error: string): Promise<HrResult> => {
    if (photo.photo_url) await removeSiteImages(supabase, [photo.photo_url]);
    return { error };
  };

  const adminClient = createSupabaseAdminClient();
  let userId = existingId;

  // Вэб админы бүртгэлийг (admins хүснэгт) Хүний нөөц эндээс өөрчилж болохгүй
  const isWebAdmin = async (id: string) =>
    !!id && !!adminClient && !!(await adminClient.from("admins").select("user_id").eq("user_id", id).maybeSingle()).data;

  if (!userId) {
    const { data: found } = await supabase.rpc("admin_find_user", { p_email: email });
    userId = (found as string | null) ?? "";
    if (await isWebAdmin(userId)) return fail("Энэ и-мэйл Вэб админы бүртгэл тул ажилтнаар нэмэх боломжгүй.");
    if (!userId) {
      if (!adminClient) {
        return fail(
          "Энэ и-мэйлтэй нэвтрэх бүртгэл алга. Supabase → Authentication → Users → Add user хэсэгт үүсгээд дахин оролдоно уу, эсвэл SUPABASE_SECRET_KEY тохируулбал эндээс шууд үүсгэнэ.",
        );
      }
      if (!password) return fail("Шинэ ажилтанд анхны нууц үг өгнө үү.");
      const { data, error } = await adminClient.auth.admin.createUser({ email, password, email_confirm: true });
      if (error || !data.user) return fail(`Нэвтрэх бүртгэл үүсгэж чадсангүй: ${error?.message ?? ""}`);
      userId = data.user.id;
    } else if (password) {
      if (!adminClient) return fail("Нууц үг солихын тулд SUPABASE_SECRET_KEY тохируулна уу.");
      const { error } = await adminClient.auth.admin.updateUserById(userId, { password });
      if (error) return fail(`Нууц үг солигдсонгүй: ${error.message}`);
    }
    const { error } = await supabase.from("staff").insert({ user_id: userId, ...row, ...photo });
    if (error) {
      if (error.message.includes("duplicate key")) return fail("Энэ ажилтан жагсаалтад аль хэдийн байна.");
      return fail(`Хадгалж чадсангүй: ${error.message}`);
    }
  } else {
    if (password && (await isWebAdmin(userId))) return fail("Вэб админы нууц үгийг эндээс солих боломжгүй.");
    if (password) {
      if (!adminClient) return fail("Нууц үг солихын тулд SUPABASE_SECRET_KEY тохируулна уу.");
      const { error } = await adminClient.auth.admin.updateUserById(userId, { password });
      if (error) return fail(`Нууц үг солигдсонгүй: ${error.message}`);
    }
    const { error } = await supabase.from("staff").update({ ...row, ...photo }).eq("user_id", userId);
    if (error) return fail(`Хадгалж чадсангүй: ${error.message}`);
  }

  // Солигдсон, хасагдсан хуучин зургийг storage-аас цэвэрлэнэ
  if ("photo_url" in photo && photoCurrent && photoCurrent !== photo.photo_url) {
    await removeSiteImages(supabase, [photoCurrent]);
  }

  revalidatePath("/portal", "layout");
  redirect(portal("/hunii-noots/ajiltan"));
}

// ---------- Ирсэн анкет ----------

export async function updateApplication(formData: FormData): Promise<HrResult> {
  const { supabase } = await requireHr();
  const id = str(formData, "id");
  const status = str(formData, "status");
  if (!["new", "reviewed", "rejected", "hired"].includes(status)) return { error: "Төлөвийг сонгоно уу." };

  const { error } = await supabase
    .from("applications")
    .update({ status, note: str(formData, "note") || null })
    .eq("id", id);
  if (error) return { error: `Хадгалж чадсангүй: ${error.message}` };
  revalidatePath("/portal", "layout");
  redirect(portal("/hunii-noots/anket"));
}

export async function deleteApplication(id: string) {
  const { supabase } = await requireHr();
  const { data } = await supabase.from("applications").select("files").eq("id", id).single();
  const paths = ((data?.files ?? []) as { path: string }[]).map((f) => f.path);
  if (paths.length) await supabase.storage.from("applications").remove(paths);
  await supabase.from("applications").delete().eq("id", id);
  revalidatePath("/portal", "layout");
  redirect(portal("/hunii-noots/anket"));
}
