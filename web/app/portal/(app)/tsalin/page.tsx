import { portal } from "@/lib/areas";
import Link from "next/link";
import { Empty, PageTitle } from "@/components/staff/ui";
import { monthLabel } from "@/lib/payroll";
import { requireStaff } from "@/lib/staff";

export const metadata = { title: "Цалингийн хуудас" };

/** Миний цалингийн хуудсууд: захирал баталсан сарууд (RLS: зөвхөн өөрийн, батлагдсан) */
export default async function PayslipListPage() {
  const { supabase, me } = await requireStaff();
  const { data: worker } = await supabase.from("ts_workers").select("id").eq("user_id", me.user_id).maybeSingle();
  const { data: items } = worker
    ? await supabase.from("pay_items").select("month").eq("worker_id", worker.id).not("result", "is", null).order("month", { ascending: false })
    : { data: [] };
  const { data: months } = await supabase.from("pay_months").select("month").eq("status", "approved");
  const approved = new Set((months ?? []).map((m) => m.month as string));
  // Жагсаалтад зөвхөн сар харагдана, дүнг хуудсыг нээж байж харна
  const list = ((items ?? []) as { month: string }[]).filter((i) => approved.has(i.month));

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title="Цалингийн хуудас" />
      {list.length === 0 ? (
        <Empty>Захирал баталсан цалингийн хуудас одоогоор алга. Сарын цалин батлагдмагц энд гарч, мэдэгдэл ирнэ.</Empty>
      ) : (
        <ul className="flex flex-col gap-2">
          {list.map((i) => (
            <li key={i.month}>
              <Link
                href={portal(`/tsalin/${i.month}`)}
                className="flex items-center justify-between gap-4 rounded-card border border-ph bg-white px-5 py-4 text-navy no-underline hover:border-blue hover:text-navy"
              >
                <b>{monthLabel(i.month)}</b>
                <span className="text-sm font-semibold text-blue">Харах →</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
