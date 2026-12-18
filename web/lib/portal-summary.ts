import { cache } from "react";
import type { LeaveRow } from "@/lib/leave";
import { isBrigadePosition } from "@/lib/org";
import { waitingOn, type PurchaseRow } from "@/lib/purchase";
import { firstName, requireStaff } from "@/lib/staff";
import { CHAIN_LABELS, currentRole, type ChainRole, type Sheet } from "@/lib/timesheet";

/**
 * Порталын цэс, нүүр, хяналтын самбарт хэрэгтэй тоо, жагсаалт. Нэг хүсэлтэд нэг удаа уншина (layout + хуудас).
 * Бүгд RLS-ийн дагуу: ажилтан зөвхөн өөрт харагдах мөрийг тоолно.
 */
export const portalSummary = cache(async () => {
  const ctx = await requireStaff();
  const { supabase, me, has } = ctx;

  const chainRoles = (Object.keys(CHAIN_LABELS) as ChainRole[]).filter((r) => has(r));
  const purchaseReviewer = has("senior") || has("procurement") || has("ceo") || has("hr");
  const hr = has("hr");
  /** Цалин бодолт: нягтлан бодно, хүний нөөц мэдээлэл оруулна, захирал батална */
  const payroll = has("accountant") || hr || has("ceo");
  const none = Promise.resolve({ data: [] as never[], count: 0 });

  const [unread, inquiriesAny, inquiriesOpen, purchases, sheets, leaves, applications, payReview, crew, absences] = await Promise.all([
    supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null),
    // RLS: зөвхөн тухайн ажилтанд эсвэл түүний үүрэгт хуваарилагдсан хүсэлт
    supabase.from("inquiries").select("id", { count: "exact", head: true }),
    supabase.from("inquiries").select("id", { count: "exact", head: true }).neq("status", "closed"),
    supabase.from("purchase_requests").select("*").not("status", "in", "(done,rejected,cancelled)").order("updated_at", { ascending: false }),
    chainRoles.length ? supabase.from("ts_sheets").select("period_start, status, chain, step").eq("status", "review") : none,
    hr ? supabase.from("leave_requests").select("*").eq("status", "pending").order("created_at") : none,
    hr ? supabase.from("applications").select("id", { count: "exact", head: true }).eq("status", "new") : none,
    // Захирал батлах цалин
    has("ceo") ? supabase.from("pay_months").select("month", { count: "exact", head: true }).eq("status", "review") : none,
    // Миний цагийг нь оруулдаг бригадын ажилтан байгаа эсэх (зааварлагч)
    hr ? none : supabase.from("ts_workers").select("id, user_id, instructor_id, entry_by").eq("is_active", true),
    // Өвчтэй, цалингүй чөлөөний хүсэлт (absence_requests.sql ажиллуулаагүй бол алдаа → 0)
    hr ? supabase.from("absence_requests").select("id", { count: "exact", head: true }).eq("status", "pending") : none,
  ]);
  /** Бусдын цагийг оруулдаг: хүний нөөц эсвэл бригадын зааварлагч */
  const activeWorkers = (crew.data ?? []) as { id: string; user_id: string | null; instructor_id: string | null; entry_by: string }[];
  const myWorkerIds = new Set(activeWorkers.filter((w) => w.user_id === me.user_id).map((w) => w.id));
  const entersOthers = hr || activeWorkers.some((w) => w.entry_by === "instructor" && !!w.instructor_id && myWorkerIds.has(w.instructor_id));

  const openPurchases = (purchases.data ?? []) as PurchaseRow[];
  const waiting = openPurchases.filter((r) => waitingOn(r, me.user_id, has));
  /** Засварт буцсан миний хүсэлтүүд (хувийн) */
  const myReturned = waiting.filter((r) => r.status === "returned");
  /** Миний хянах, батлах, захиалах худалдан авалт (удирдлага) */
  const purchaseTodo = waiting.filter((r) => r.status !== "returned");
  const myOpenPurchases = openPurchases.filter((r) => r.created_by === me.user_id && !waiting.includes(r));

  // Миний шатанд байгаа цаг бүртгэл, хугацаагаар
  const sheetTodo = new Map<string, number>();
  for (const s of (sheets.data ?? []) as Pick<Sheet, "period_start" | "status" | "chain" | "step">[]) {
    const role = currentRole(s);
    if (role && has(role)) sheetTodo.set(s.period_start, (sheetTodo.get(s.period_start) ?? 0) + 1);
  }
  const sheetCount = [...sheetTodo.values()].reduce((a, b) => a + b, 0);
  const pendingLeaves = (leaves.data ?? []) as LeaveRow[];

  const counts = {
    sheets: sheetCount,
    purchases: purchaseTodo.length,
    leaves: pendingLeaves.length,
    absences: "error" in absences && absences.error ? 0 : (absences.count ?? 0),
    inquiries: inquiriesOpen.count ?? 0,
    applications: applications.count ?? 0,
    payroll: payReview.count ?? 0,
  };

  return {
    ...ctx,
    firstName: firstName(me.full_name),
    unread: unread.count ?? 0,
    /**
     * Удирдах хэсэг: бусдын цаг оруулах, цаг бүртгэл батлах, худалдан авалт хянах, ажилтны хүсэлт шийдвэрлэх, харилцагчийн хүсэлт хариуцах
     * эсвэл захирал. Бригад, зөвхөн нягтлан (Санхүү хэсэгтэй) зэрэг шийдвэр гаргадаггүй ажилтанд харагдахгүй.
     */
    manage: chainRoles.length > 0 || entersOthers || purchaseReviewer || hr || (inquiriesAny.count ?? 0) > 0 || has("ceo"),
    can: {
      hr,
      chain: chainRoles.length > 0,
      entersOthers,
      purchases: purchaseReviewer,
      inquiries: (inquiriesAny.count ?? 0) > 0,
      payroll,
      /** Санхүү хэсэг (цэс): зөвхөн Ерөнхий нягтлан бодогч. Захирал цалинг Хяналтын самбараас батална. */
      finance: has("accountant"),
    },
    /** Дашбоард хэсэг (компанийн хэмжээний тоо баримт): зөвхөн захирал, хүний нөөц */
    dashboard: hr || has("ceo"),
    /** Бригадын ажилтан: Миний → Маршрут харагдана. Бусад нь (хүний нөөц, захирал, нягтлан) маршрутын бүртгэлийг Удирдах/Санхүүгээс. */
    brigade: isBrigadePosition(me.position),
    counts,
    /** Шийдвэр хүлээж буй нийт (цаг бүртгэлийг хүснэгтээр) */
    pendingTotal: counts.sheets + counts.purchases + counts.leaves + counts.absences + counts.inquiries + counts.applications + counts.payroll,
    sheetTodo,
    purchaseTodo,
    pendingLeaves,
    myReturned,
    myOpenPurchases,
  };
});

export type PortalSummary = Awaited<ReturnType<typeof portalSummary>>;
