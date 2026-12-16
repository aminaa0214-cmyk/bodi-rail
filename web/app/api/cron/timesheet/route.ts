import { portalLinkPath, portalUrl } from "@/lib/areas";
import type { NextRequest } from "next/server";
import { Resend } from "resend";
import { site } from "@/content/site";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  CHAIN_LABELS,
  addDays,
  approveDeadline,
  contractDaysLeft,
  contractOverTwoYears,
  periodEnd,
  periodLabel,
  periodOf,
  prevPeriod,
  todayUB,
  type ChainRole,
  type Sheet,
  type Worker,
} from "@/lib/timesheet";

/**
 * Цаг бүртгэлийн сануулга. Vercel Cron өдөр бүр 09:00 (Улаанбаатар) дуудна (vercel.json).
 * 1. Хугацааны сүүлийн өдрийн өмнөх өдөр: илгээгээгүй хүснэгтийн оруулагчид сануулна.
 * 2. Хугацаа дууссаны дараа гүйцэтгэх захирал батлах өдөр хүртэл: илгээгээгүй ажилтнуудыг хүний нөөцөд мэдэгдэнэ.
 * 3. Нэг шатанд 1 хоногоос удаан хүлээгдсэн хүснэгтийг тухайн батлагч болон хүний нөөцөд мэдэгдэнэ.
 * 4. Хугацаатай хөдөлмөрийн гэрээ дуусахаас 30, 14, 7 хоногийн өмнө болон дууссан өдөр хүний нөөцөд мэдэгдэнэ.
 * Мэдэгдэл бүр порталд (notifications) болон и-мэйлээр очно. Нэг өдөр хоёр дуудагдсан ч давхардахгүй.
 * Шаардлагатай: CRON_SECRET, SUPABASE_SECRET_KEY, RESEND_API_KEY.
 */

type StaffRow = { user_id: string; email: string; full_name: string; roles: string[]; is_active: boolean };
type Note = { user_id: string; kind: string; ref: string; title: string; body: string; link: string };

const names = (list: string[], max = 15) => list.slice(0, max).join(", ") + (list.length > max ? ` болон бусад ${list.length - max}` : "");

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  const db = createSupabaseAdminClient();
  if (!db) return new Response("SUPABASE_SECRET_KEY тохируулаагүй", { status: 500 });

  const today = request.nextUrl.searchParams.get("today") ?? todayUB();
  const current = periodOf(today);
  const previous = prevPeriod(current);

  const [{ data: workers }, { data: staff }, { data: sheets }, { data: stalled }] = await Promise.all([
    db.from("ts_workers").select("*").eq("is_active", true),
    db.from("staff").select("user_id, email, full_name, roles, is_active").eq("is_active", true),
    db.from("ts_sheets").select("worker_id, period_start, status").in("period_start", [current, previous]),
    db.from("ts_sheets").select("*").eq("status", "review").lt("step_since", new Date(Date.now() - 24 * 3600 * 1000).toISOString()),
  ]);
  const ws = (workers ?? []) as Worker[];
  const people = (staff ?? []) as StaffRow[];
  const byId = new Map(ws.map((w) => [w.id, w]));
  const hrIds = people.filter((p) => p.roles.includes("hr")).map((p) => p.user_id);
  const withRole = (r: string) => people.filter((p) => p.roles.includes(r)).map((p) => p.user_id);
  const submitted = (period: string, workerId: string) =>
    (sheets ?? []).some((s) => s.worker_id === workerId && s.period_start === period && (s.status === "review" || s.status === "approved"));

  /** Хүснэгтийг оруулах хүн(үүд). Нэвтрэх бүртгэлгүй бол хүний нөөц. */
  const enterers = (w: Worker) => {
    const ids =
      w.entry_by === "self" ? [w.user_id] : w.entry_by === "instructor" ? [byId.get(w.instructor_id ?? "")?.user_id ?? null] : hrIds;
    const live = ids.filter((id): id is string => !!id && people.some((p) => p.user_id === id));
    return live.length ? live : hrIds;
  };

  const notes: Note[] = [];
  // Порталын доторх зам. Харуулахдаа portalLink()-ээр бүтэн хаяг болгоно.
  const link = (p: string) => `/tsag?p=${p}`;

  // 1. Эцсийн хугацааны өмнөх өдөр
  if (today === addDays(periodEnd(current), -1)) {
    const per = new Map<string, string[]>();
    for (const w of ws.filter((w) => !submitted(current, w.id))) for (const u of enterers(w)) per.set(u, [...(per.get(u) ?? []), w.full_name]);
    for (const [user_id, list] of per) {
      notes.push({
        user_id,
        kind: "ts_remind",
        ref: current,
        title: `Цаг бүртгэлээ маргааш (${periodEnd(current).slice(5).replace("-", ".")}) илгээнэ үү`,
        body: `${periodLabel(current)} хугацааны ${list.length} хүснэгт илгээгдээгүй байна: ${names(list)}.`,
        link: link(current),
      });
    }
  }

  // 2. Хугацаа дууссан ч илгээгээгүй (гүйцэтгэх захирал батлах өдөр хүртэл)
  if (today > periodEnd(previous) && today <= approveDeadline(previous)) {
    const late = ws.filter((w) => !submitted(previous, w.id)).map((w) => w.full_name);
    if (late.length) {
      for (const user_id of hrIds) {
        notes.push({
          user_id,
          kind: "ts_overdue",
          ref: `${previous}:${today}`,
          title: `${late.length} ажилтны цаг бүртгэл хугацаандаа илгээгдээгүй`,
          body: `${periodLabel(previous)}: ${names(late)}.`,
          link: link(previous),
        });
      }
    }
  }

  // 3. Нэг шатанд 1 хоногоос удаан хүлээгдсэн
  const waiting = new Map<string, { role: ChainRole; list: string[]; period: string }[]>();
  for (const s of (stalled ?? []) as Sheet[]) {
    const role = s.chain[s.step - 1];
    const w = byId.get(s.worker_id);
    if (!role || !w) continue;
    for (const u of new Set([...withRole(role), ...hrIds])) {
      const groups = waiting.get(u) ?? [];
      const g = groups.find((x) => x.role === role && x.period === s.period_start);
      if (g) g.list.push(w.full_name);
      else groups.push({ role, list: [w.full_name], period: s.period_start });
      waiting.set(u, groups);
    }
  }
  for (const [user_id, groups] of waiting) {
    const total = groups.reduce((n, g) => n + g.list.length, 0);
    notes.push({
      user_id,
      kind: "ts_stalled",
      ref: today,
      title: `${total} цаг бүртгэл батлах шатанд 1 хоногоос удаан хүлээгдэж байна`,
      body: groups.map((g) => `${periodLabel(g.period)}, ${CHAIN_LABELS[g.role]}: ${names(g.list)}`).join("\n"),
      link: link(groups[0].period),
    });
  }

  // 4. Хугацаатай хөдөлмөрийн гэрээ дуусах (ХТХ 50.3: мэдэгдээгүй бол ижил хугацаагаар сунгагдана)
  for (const w of ws) {
    const left = contractDaysLeft(w, today);
    if (left === null || left > 30) continue;
    // 30, 14, 7 хоног болон дууссан өдөр тус бүр нэг удаа
    const step = left <= 0 ? 0 : left <= 7 ? 7 : left <= 14 ? 14 : 30;
    const end = w.contract_end!.replaceAll("-", ".");
    for (const user_id of hrIds) {
      notes.push({
        user_id,
        kind: "contract_end",
        ref: `${w.id}:${w.contract_end}:${step}`,
        title: left > 0 ? `${w.full_name}-ийн хөдөлмөрийн гэрээ ${left} хоногийн дараа (${end}) дуусна` : `${w.full_name}-ийн хөдөлмөрийн гэрээ ${end}-нд дууссан`,
        body:
          "Сунгах эсэхийг шийдээд ажилтанд бичгээр мэдэгдэнэ үү. ХТХ 50.3: мэдэгдээгүй, ажилтан үргэлжлүүлэн ажилласан бол гэрээ ижил хугацаагаар сунгагдсанд тооцогдоно." +
          (contractOverTwoYears(w) ? " Анхаар: нийт хугацаа 2 жилээс хэтэрсэн тул ХТХ 50.4-өөр хугацаагүй гэрээнд тооцогдоно." : ""),
        link: `/tsag/ajiltan/${w.id}`,
      });
    }
  }

  if (!notes.length) return Response.json({ today, created: 0, emailed: 0 });

  // Шинээр үүссэнийг л и-мэйлээр илгээнэ (давхардсан нь ignoreDuplicates-ээр алгасагдана)
  const { data: created, error } = await db
    .from("notifications")
    .upsert(notes, { onConflict: "user_id,kind,ref", ignoreDuplicates: true })
    .select("user_id, title, body, link");
  if (error) return new Response(error.message, { status: 500 });

  let emailed = 0;
  const apiKey = process.env.RESEND_API_KEY;
  if (apiKey && created?.length) {
    const resend = new Resend(apiKey);
    const byUser = new Map<string, typeof created>();
    for (const n of created) byUser.set(n.user_id, [...(byUser.get(n.user_id) ?? []), n]);
    for (const [user_id, list] of byUser) {
      const to = people.find((p) => p.user_id === user_id)?.email;
      if (!to) continue;
      const text = [
        ...list.map((n) => `${n.title}\n${n.body ?? ""}\n${portalUrl(portalLinkPath(n.link ?? "/tsag"), site.url)}`),
        "",
        "Энэ бол Бодь Рэйлийн порталын автомат мэдэгдэл.",
      ].join("\n\n");
      const { error: mailError } = await resend.emails.send({
        from: process.env.CONTACT_FROM_EMAIL || "Бодь Рэйл <onboarding@resend.dev>",
        to,
        subject: list.length === 1 ? list[0].title : `Порталын ${list.length} мэдэгдэл`,
        text,
      });
      if (mailError) console.error("[cron/timesheet] Resend алдаа:", mailError);
      else emailed++;
    }
  }
  return Response.json({ today, created: created?.length ?? 0, emailed });
}
