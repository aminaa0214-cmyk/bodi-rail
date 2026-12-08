"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { StaffResult } from "@/app/portal/actions";
import { portal } from "@/lib/areas";
import { requireStaff } from "@/lib/staff";

/** Хуваарилагдсан хүсэлтийн төлөв солих, тэмдэглэл бичих (supabase/inquiry_routing.sql → inquiry_act) */
export async function actInquiry(formData: FormData): Promise<StaffResult> {
  const { supabase } = await requireStaff();
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("action") ?? "");
  const note = String(formData.get("note") ?? "").trim();
  if (status === "comment" && !note) return { error: "Тэмдэглэлээ бичнэ үү." };

  const { data: row } = await supabase.from("inquiries").select("status").eq("id", id).maybeSingle();
  if (!row) return { error: "Хүсэлт олдсонгүй эсвэл танд хуваарилагдаагүй байна." };

  const { error } = await supabase.rpc("inquiry_act", { p_id: id, p_status: status === "comment" ? row.status : status, p_note: note });
  if (error) return { error: error.message };
  revalidatePath("/portal", "layout");
  redirect(portal(`/huselt/${id}?saved=1`));
}
