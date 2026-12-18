import { portal } from "@/lib/areas";
import Link from "next/link";
import { AdminHeader, AdminList, AdminRow, Badge } from "@/components/admin/list";
import { StaffAvatar } from "@/components/staff/Avatar";
import { staffDepartment } from "@/lib/org";
import { requireHr } from "@/lib/staff";
import { ROLES, type Staff } from "@/lib/staff";

export default async function AdminStaffPage() {
  const { supabase } = await requireHr();
  const { data } = await supabase.from("staff").select("*").order("is_active", { ascending: false }).order("full_name");
  const staff = (data ?? []) as Staff[];

  return (
    <div className="flex flex-col gap-6">
      <AdminHeader title="Ажилтан" newHref={portal("/hunii-noots/ajiltan/new")} newLabel="Ажилтан нэмэх">
        <p className="text-sm text-muted">
          Порталд нэвтэрч ээлжийн амралт, худалдан авалтын хүсэлт гаргах ажилтнууд.
        </p>
      </AdminHeader>
      <AdminList empty="Одоогоор ажилтан нэмээгүй байна.">
        {staff.map((s) => (
          <AdminRow
            key={s.user_id}
            title={
              <span className="flex items-center gap-3">
                <StaffAvatar name={s.full_name} src={s.photo_url} className="size-9 text-sm" />
                <Link href={portal(`/hunii-noots/ajiltan/${s.user_id}`)}>{s.full_name}</Link>
              </span>
            }
            meta={
              <>
                <span>{[s.position, staffDepartment(s), s.email].filter(Boolean).join(" · ")}</span>
                {s.roles.map((r) => (
                  <span key={r} className="rounded-full bg-sky px-2.5 py-0.5 text-xs font-bold text-blue-dark">
                    {ROLES[r]}
                  </span>
                ))}
                {!s.is_active && <Badge>Идэвхгүй</Badge>}
              </>
            }
          >
            <Link href={portal(`/hunii-noots/ajiltan/${s.user_id}`)} className="text-sm font-semibold">
              Засах
            </Link>
          </AdminRow>
        ))}
      </AdminList>
    </div>
  );
}
