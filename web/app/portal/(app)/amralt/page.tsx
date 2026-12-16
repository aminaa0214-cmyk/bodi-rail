import { portal } from "@/lib/areas";
import Link from "next/link";
import { LeaveCard } from "@/components/staff/cards";
import { LeaveCalcList } from "@/components/staff/leave/LeaveCalcs";
import { ServiceCard } from "@/components/staff/leave/ServiceCard";
import { Empty, PageTitle, Tabs } from "@/components/staff/ui";
import { buttonClass } from "@/components/ui/Button";
import type { LeaveCalc, ServiceRow } from "@/lib/annual-leave";
import type { LeaveRow } from "@/lib/leave";
import { requireStaff } from "@/lib/staff";

type Props = { searchParams: Promise<{ tab?: string }> };

export default async function LeaveListPage({ searchParams }: Props) {
  const sp = await searchParams;
  const { supabase, me, has } = await requireStaff();
  const hr = has("hr");
  const tab = hr && (sp.tab === "pending" || sp.tab === "all") ? sp.tab : hr && !sp.tab ? "pending" : "mine";

  let query = supabase.from("leave_requests").select("*").order("created_at", { ascending: false }).limit(500);
  if (tab === "mine") query = query.eq("user_id", me.user_id);
  if (tab === "pending") query = query.eq("status", "pending");
  const { data } = await query;
  const rows = (data ?? []) as LeaveRow[];

  // Өөрийн ээлжийн амралтын эрх, цалингийн бодолт (цаг бүртгэлийн ажилтантай холбогдсон бол)
  const { data: myWorker } =
    tab === "mine" ? await supabase.from("ts_workers").select("id, is_active").eq("user_id", me.user_id).maybeSingle() : { data: null };
  const [{ data: service }, { data: calcs }] = myWorker
    ? await Promise.all([
        supabase.from("ts_worker_service").select("*").eq("worker_id", myWorker.id).maybeSingle(),
        supabase.from("pay_leave_calcs").select("*").eq("worker_id", myWorker.id).order("month", { ascending: false }),
      ])
    : [{ data: null }, { data: null }];

  const { count: pendingCount } = hr
    ? await supabase.from("leave_requests").select("*", { count: "exact", head: true }).eq("status", "pending")
    : { count: 0 };

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title={tab === "mine" ? "Миний ээлжийн амралт" : "Ажилтны хүсэлт"}>
        {tab === "mine" && (
          <Link href={portal("/amralt/shine")} className={buttonClass()}>
            + Шинэ өргөдөл
          </Link>
        )}
      </PageTitle>

      {/* Миний хэсэгт зөвхөн өөрийн мэдээлэл. Ажилтнуудын өргөдөл Удирдах → Ажилтны хүсэлт-д. */}
      {hr && tab !== "mine" && (
        <Tabs
          items={[
            { href: "?tab=pending", label: "Шийдвэр хүлээж буй", active: tab === "pending", count: pendingCount ?? 0 },
            { href: "?tab=all", label: "Бүх өргөдөл", active: tab === "all" },
          ]}
        />
      )}

      {myWorker && (
        <>
          <ServiceCard workerId={myWorker.id} service={(service as ServiceRow | null) ?? null} active={myWorker.is_active} canUpload canEdit={false} />
          {(calcs ?? []).length > 0 && <LeaveCalcList calcs={(calcs ?? []) as LeaveCalc[]} />}
          <h2 className="text-lg font-extrabold text-navy">Ээлжийн амралтын өргөдөл</h2>
        </>
      )}

      {rows.length === 0 ? (
        <Empty>{tab === "pending" ? "Шийдвэр хүлээж буй өргөдөл алга." : tab === "mine" ? "Та одоогоор өргөдөл гаргаагүй байна." : "Өргөдөл алга."}</Empty>
      ) : (
        <div className="flex flex-col gap-3">
          {rows.map((r) => (
            <LeaveCard key={r.id} row={r} />
          ))}
        </div>
      )}
    </div>
  );
}
