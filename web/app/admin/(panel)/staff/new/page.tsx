import { AdminHeader } from "@/components/admin/list";
import { StaffForm } from "@/components/admin/StaffForm";
import { requireAdmin } from "@/lib/admin";

export default async function NewStaffPage() {
  await requireAdmin();
  return (
    <div className="flex flex-col gap-6">
      <AdminHeader title="Ажилтан нэмэх" backHref="/admin/staff" />
      <StaffForm canSetPassword={Boolean(process.env.SUPABASE_SECRET_KEY)} />
    </div>
  );
}
