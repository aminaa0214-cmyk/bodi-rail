import { createClient } from "@supabase/supabase-js";

/**
 * Supabase-ийн secret key-тэй client. Зөвхөн сервер дээр, админы Server Action дотор ажилтны
 * нэвтрэх бүртгэл (и-мэйл, нууц үг) үүсгэх, нууц үгийг шинэчлэхэд ашиглана. RLS-ийг тойрдог тул өөр зүйлд бүү ашигла.
 * SUPABASE_SECRET_KEY тохируулаагүй бол null буцаана.
 */
export function createSupabaseAdminClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
