import { notFound } from "next/navigation";
import { AdminHeader } from "@/components/admin/list";
import { StaffForm } from "@/components/admin/StaffForm";
import { requireAdmin } from "@/lib/admin";
import type { Staff } from "@/lib/staff";

type Props = { params: Promise<{ id: string }> };

export default async function EditStaffPage({ params }: Props) {
  const { id } = await params;
  const { supabase } = await requireAdmin();
  const { data } = await supabase.from("staff").select("*").eq("user_id", id).maybeSingle<Staff>();
  if (!data) notFound();
  return (
    <div className="flex flex-col gap-6">
      <AdminHeader title={data.full_name} backHref="/admin/staff" />
      <StaffForm staff={data} canSetPassword={Boolean(process.env.SUPABASE_SECRET_KEY)} />
    </div>
  );
}
