import { portal } from "@/lib/areas";
import { notFound } from "next/navigation";
import { AdminHeader } from "@/components/admin/list";
import { Panel } from "@/components/admin/fields";
import { StaffForm } from "@/components/staff/hr/StaffForm";
import { Info, InfoGrid } from "@/components/staff/ui";
import { requireHr } from "@/lib/staff";
import { fmtDate, fmtDateTime, type Staff, type StaffProfile } from "@/lib/staff";

type Props = { params: Promise<{ id: string }> };

export default async function EditStaffPage({ params }: Props) {
  const { id } = await params;
  const { supabase } = await requireHr();
  const [{ data }, { data: profile }] = await Promise.all([
    supabase.from("staff").select("*").eq("user_id", id).maybeSingle<Staff>(),
    supabase.from("staff_profiles").select("*").eq("user_id", id).maybeSingle<StaffProfile>(),
  ]);
  if (!data) notFound();
  return (
    <div className="flex flex-col gap-6">
      <AdminHeader title={data.full_name} backHref={portal("/hunii-noots/ajiltan")} />
      <Panel title="Ажилтны өөрөө оруулсан мэдээлэл">
        {profile ? (
          <InfoGrid>
            <Info label="Утас">{profile.phone}</Info>
            <Info label="Хувийн и-мэйл">{profile.personal_email}</Info>
            <Info label="Төрсөн огноо">{profile.birth_date ? fmtDate(profile.birth_date) : null}</Info>
            <Info label="Регистрийн дугаар">{profile.register_no}</Info>
            <Info label="Цалингийн данс">{[profile.bank_name, profile.bank_account].filter(Boolean).join(" · ")}</Info>
            <Info label="Гэрийн хаяг" full>
              {profile.address}
            </Info>
            <Info label="Яаралтай үед холбогдох хүн" full>
              {[profile.emergency_name, profile.emergency_relation && `(${profile.emergency_relation})`, profile.emergency_phone]
                .filter(Boolean)
                .join(" ")}
            </Info>
            <Info label="Сүүлд шинэчилсэн">{fmtDateTime(profile.updated_at)}</Info>
          </InfoGrid>
        ) : (
          <p className="text-sm text-muted">Ажилтан дотоод системийн “Хувийн мэдээлэл” хэсэгт хараахан бөглөөгүй байна.</p>
        )}
      </Panel>
      <StaffForm staff={data} canSetPassword={Boolean(process.env.SUPABASE_SECRET_KEY)} />
    </div>
  );
}
