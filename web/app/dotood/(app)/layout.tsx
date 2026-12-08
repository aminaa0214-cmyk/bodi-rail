import Link from "next/link";
import { signOutStaff } from "@/app/dotood/actions";
import { StaffAvatar } from "@/components/staff/Avatar";
import { StaffNav } from "@/components/staff/StaffNav";
import { Container } from "@/components/ui/Container";
import { ROLES, requireStaff } from "@/lib/staff";

export default async function StaffAppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, me } = await requireStaff();
  const { count: unread } = await supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null);

  return (
    <Container className="flex max-w-[1080px] flex-col gap-8 py-12">
      <div className="flex flex-col gap-4 rounded-card bg-white px-5 py-4">
        <StaffNav />
        {/* Нэр, үүрэг зүүн талд; Нууц үг, Гарах баруун талд тулж нэг эгнээнд */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted">
          <Link
            href="/dotood/minii-medeelel"
            title="Миний мэдээлэл"
            className="group flex min-w-0 flex-1 items-center gap-3 text-muted no-underline hover:text-muted"
          >
            <StaffAvatar name={me.full_name} src={me.photo_url} />
            <span className="flex min-w-0 flex-col leading-tight">
              <b className="text-navy group-hover:text-blue-dark group-hover:underline">{me.full_name}</b>
              <span>{me.roles.length ? me.roles.map((r) => ROLES[r]).join(", ") : me.position || "Ажилтан"}</span>
            </span>
          </Link>
          <div className="ml-auto flex shrink-0 items-center gap-3">
            <Link href="/dotood/medegdel" className="inline-flex items-center gap-1.5 font-semibold" title="Мэдэгдэл">
              Мэдэгдэл
              {!!unread && <span className="rounded-full bg-[#c62828] px-2 text-xs text-white">{unread}</span>}
            </Link>
            <Link href="/dotood/nuuts-ug" className="font-semibold">
              Нууц үг
            </Link>
            <form action={signOutStaff}>
              <button type="submit" className="min-h-11 rounded-[10px] border border-line px-4 font-semibold text-navy">
                Гарах
              </button>
            </form>
          </div>
        </div>
      </div>
      {children}
    </Container>
  );
}
