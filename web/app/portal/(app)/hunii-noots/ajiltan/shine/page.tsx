import { portal } from "@/lib/areas";
import { AdminHeader } from "@/components/admin/list";
import { StaffForm } from "@/components/staff/hr/StaffForm";
import { requireHr } from "@/lib/staff";

export default async function NewStaffPage() {
  await requireHr();
  return (
    <div className="flex flex-col gap-6">
      <AdminHeader title="Ажилтан нэмэх" backHref={portal("/hunii-noots/ajiltan")} />
      <StaffForm canSetPassword={Boolean(process.env.SUPABASE_SECRET_KEY)} />
    </div>
  );
}
