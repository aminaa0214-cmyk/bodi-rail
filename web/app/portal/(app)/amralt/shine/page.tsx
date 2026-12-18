import { portal } from "@/lib/areas";
import { LeaveForm } from "@/components/staff/LeaveForm";
import { PageTitle } from "@/components/staff/ui";
import { loadLeaveHistory, loadServiceFor, serviceSourceLines } from "@/lib/annual-leave";
import { payMonthOptions } from "@/lib/leave";
import { todayUB } from "@/lib/timesheet";
import { requireStaff } from "@/lib/staff";

export default async function NewLeavePage() {
  const { supabase, me } = await requireStaff();
  // Улсад ажилласан хугацааг бүртгэлээс автоматаар (НДШ лавлагаа + 1990 оноос өмнөх); өмнөх ээлжийн амралтууд (эрх, ажлын жилд 1 удаа)
  const [{ service, months }, history] = await Promise.all([loadServiceFor(supabase, me.user_id), loadLeaveHistory(supabase, { userId: me.user_id })]);
  return (
    <div className="flex flex-col gap-6">
      <PageTitle title="Ээлжийн амралт олгохыг хүссэн өргөдөл" back={portal("/amralt")} />
      <LeaveForm
        me={me}
        service={service && months ? { years: Math.floor(months.total / 12), months: months.total % 12, source: serviceSourceLines(service, months) } : null}
        payOptions={payMonthOptions(todayUB())}
        history={history}
        today={todayUB()}
      />
    </div>
  );
}
