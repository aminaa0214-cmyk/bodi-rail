import { portal } from "@/lib/areas";
import { notFound, redirect } from "next/navigation";
import { LeaveCalcList } from "@/components/staff/leave/LeaveCalcs";
import { ServiceCard } from "@/components/staff/leave/ServiceCard";
import { WorkerForm } from "@/components/staff/timesheet/WorkerForm";
import { PageTitle } from "@/components/staff/ui";
import { requireStaff } from "@/lib/staff";
import type { LeaveCalc, ServiceRow } from "@/lib/annual-leave";
import type { Worker } from "@/lib/timesheet";

type Props = { params: Promise<{ id: string }> };

export default async function EditWorkerPage({ params }: Props) {
  const { id } = await params;
  const { supabase, has } = await requireStaff();
  if (!has("hr")) redirect(portal("/tsag"));
  const isNew = id === "shine";

  const [{ data: workers }, { data: priv }, { data: staff }, { data: service }, { data: calcs }] = await Promise.all([
    supabase.from("ts_workers").select("*").order("sort_order"),
    isNew ? Promise.resolve({ data: null }) : supabase.from("ts_worker_private").select("register_no").eq("worker_id", id).maybeSingle(),
    supabase.from("staff").select("user_id, full_name, email").eq("is_active", true).order("full_name"),
    isNew ? Promise.resolve({ data: null }) : supabase.from("ts_worker_service").select("*").eq("worker_id", id).maybeSingle(),
    isNew ? Promise.resolve({ data: null }) : supabase.from("pay_leave_calcs").select("*").eq("worker_id", id).order("month", { ascending: false }),
  ]);
  const list = (workers ?? []) as Worker[];
  const worker = isNew ? undefined : list.find((w) => w.id === id);
  if (!isNew && !worker) notFound();

  const linked = new Set(list.map((w) => w.user_id).filter(Boolean));
  const instructors = list.filter((w) => w.is_active && (/зааварлагч/i.test(w.position ?? "") || list.some((x) => x.instructor_id === w.id)));

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title={worker ? worker.full_name : "Ажилтан нэмэх"} back={portal("/tsag/ajiltan")} />
      <WorkerForm
        worker={worker}
        registerNo={priv?.register_no ?? null}
        instructors={instructors}
        accounts={(staff ?? []).map((s) => ({ user_id: s.user_id, full_name: s.full_name, email: s.email, linked: linked.has(s.user_id) }))}
      />
      {worker && (
        <>
          <ServiceCard workerId={worker.id} service={(service as ServiceRow | null) ?? null} active={worker.is_active} canUpload canEdit />
          <LeaveCalcList calcs={(calcs ?? []) as LeaveCalc[]} />
        </>
      )}
    </div>
  );
}
