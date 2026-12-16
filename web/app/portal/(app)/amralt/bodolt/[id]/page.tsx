import { notFound } from "next/navigation";
import { LeaveCalcView } from "@/components/staff/leave/LeaveCalcs";
import { PageTitle } from "@/components/staff/ui";
import { monthLabel, type LeaveCalc } from "@/lib/annual-leave";
import { portal } from "@/lib/areas";
import { requireStaff } from "@/lib/staff";

type Props = { params: Promise<{ id: string }> };

/** Ээлжийн амралтын цалингийн бодолт. Ажилтан өөрийнхөө, хүний нөөц, нягтлан, захирал бүгдийг харна (RLS). */
export default async function LeaveCalcPage({ params }: Props) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase, me, has } = await requireStaff();

  const { data } = await supabase.from("pay_leave_calcs").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const calc = data as LeaveCalc;
  const { data: worker } = await supabase.from("ts_workers").select("id, full_name, user_id").eq("id", calc.worker_id).maybeSingle();
  const own = worker?.user_id === me.user_id;
  const back = !own && has("hr") ? portal(`/tsag/ajiltan/${calc.worker_id}`) : portal("/amralt?tab=mine");

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title={`Ээлжийн амралтын бодолт · ${monthLabel(calc.month)}`} back={back} />
      <LeaveCalcView calc={calc} name={worker?.full_name ?? ""} />
    </div>
  );
}
