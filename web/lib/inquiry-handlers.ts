import { Resend } from "resend";
import { site } from "@/content/site";
import { portalUrl } from "@/lib/areas";
import { inquiryKindLabel } from "@/lib/inquiry-status";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

/**
 * Хүсэлтийн хариуцагч(ид)-д и-мэйл илгээнэ. Порталын мэдэгдлийг өгөгдлийн сан өөрөө үүсгэдэг
 * (supabase/inquiry_routing.sql → inquiry_notify). Алдаа гарвал зөвхөн log-д бичнэ, хүсэлтийг саатуулахгүй.
 */
export async function emailInquiryHandlers(id: string) {
  const apiKey = process.env.RESEND_API_KEY;
  const db = createSupabaseAdminClient();
  if (!apiKey || !db) return;
  try {
    const { data: r } = await db
      .from("inquiries")
      .select("id, kind, name, company, phone, assigned_role, assigned_to")
      .eq("id", id)
      .maybeSingle();
    if (!r || (!r.assigned_role && !r.assigned_to)) return;

    const base = db.from("staff").select("email").eq("is_active", true);
    const { data: people } = await (r.assigned_to ? base.eq("user_id", r.assigned_to) : base.contains("roles", [r.assigned_role]));
    const to = (people ?? []).map((p) => p.email as string).filter(Boolean);
    if (!to.length) return;

    const { error } = await new Resend(apiKey).emails.send({
      from: process.env.CONTACT_FROM_EMAIL || "Бодь Рэйл <onboarding@resend.dev>",
      to,
      subject: `Танд хүсэлт хуваарилагдлаа: ${inquiryKindLabel(r.kind)} — ${r.name}`,
      text: [
        `${inquiryKindLabel(r.kind)}: ${r.name}${r.company ? ` (${r.company})` : ""}, утас ${r.phone}`,
        `Дэлгэрэнгүйг порталаас харж, төлөвийг нь тэмдэглэнэ үү:\n${portalUrl(`/huselt/${r.id}`, site.url)}`,
        "Энэ бол Бодь Рэйлийн порталын автомат мэдэгдэл.",
      ].join("\n\n"),
    });
    if (error) console.error("[emailInquiryHandlers] Resend алдаа:", error);
  } catch (err) {
    console.error("[emailInquiryHandlers]", err);
  }
}
