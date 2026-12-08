import { portal } from "@/lib/areas";
import Link from "next/link";
import { LeaveCard } from "@/components/staff/cards";
import { Empty, PageTitle, Tabs } from "@/components/staff/ui";
import { buttonClass } from "@/components/ui/Button";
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

  const { count: pendingCount } = hr
    ? await supabase.from("leave_requests").select("*", { count: "exact", head: true }).eq("status", "pending")
    : { count: 0 };

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title="Ээлжийн амралт">
        <Link href={portal("/amralt/shine")} className={buttonClass()}>
          + Шинэ өргөдөл
        </Link>
      </PageTitle>

      {hr && (
        <Tabs
          items={[
            { href: "?tab=pending", label: "Шийдвэр хүлээж буй", active: tab === "pending", count: pendingCount ?? 0 },
            { href: "?tab=mine", label: "Миний өргөдөл", active: tab === "mine" },
            { href: "?tab=all", label: "Бүх өргөдөл", active: tab === "all" },
          ]}
        />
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
