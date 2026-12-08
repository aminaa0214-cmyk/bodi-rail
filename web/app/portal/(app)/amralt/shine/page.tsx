import { portal } from "@/lib/areas";
import { LeaveForm } from "@/components/staff/LeaveForm";
import { PageTitle } from "@/components/staff/ui";
import { requireStaff } from "@/lib/staff";

export default async function NewLeavePage() {
  const { me } = await requireStaff();
  return (
    <div className="flex flex-col gap-6">
      <PageTitle title="Ээлжийн амралт олгохыг хүссэн өргөдөл" back={portal("/amralt")} />
      <LeaveForm me={me} />
    </div>
  );
}
