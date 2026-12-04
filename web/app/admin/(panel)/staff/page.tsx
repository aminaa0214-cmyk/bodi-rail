import Link from "next/link";
import { AdminHeader, AdminList, AdminRow, Badge } from "@/components/admin/list";
import { requireAdmin } from "@/lib/admin";
import { ROLES, type Staff } from "@/lib/staff";

export default async function AdminStaffPage() {
  const { supabase } = await requireAdmin();
  const { data } = await supabase.from("staff").select("*").order("is_active", { ascending: false }).order("full_name");
  const staff = (data ?? []) as Staff[];

  return (
    <div className="flex flex-col gap-6">
      <AdminHeader title="Ажилтан" newHref="/admin/staff/new" newLabel="Ажилтан нэмэх">
        <p className="text-sm text-muted">
          Дотоод систем (<Link href="/dotood">/dotood</Link>)-д нэвтэрч ээлжийн амралт, худалдан авалтын хүсэлт гаргах ажилтнууд.
        </p>
      </AdminHeader>
      <AdminList empty="Одоогоор ажилтан нэмээгүй байна.">
        {staff.map((s) => (
          <AdminRow
            key={s.user_id}
            title={<Link href={`/admin/staff/${s.user_id}`}>{s.full_name}</Link>}
            meta={
              <>
                <span>{[s.position, s.department, s.email].filter(Boolean).join(" · ")}</span>
                {s.roles.map((r) => (
                  <span key={r} className="rounded-full bg-sky px-2.5 py-0.5 text-xs font-bold text-blue-dark">
                    {ROLES[r]}
                  </span>
                ))}
                {!s.is_active && <Badge>Идэвхгүй</Badge>}
              </>
            }
          >
            <Link href={`/admin/staff/${s.user_id}`} className="text-sm font-semibold">
              Засах
            </Link>
          </AdminRow>
        ))}
      </AdminList>
    </div>
  );
}
