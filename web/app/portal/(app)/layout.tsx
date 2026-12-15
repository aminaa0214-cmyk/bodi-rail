import { portal } from "@/lib/areas";
import Link from "next/link";
import { Suspense } from "react";
import { signOutStaff } from "@/app/portal/actions";
import { StaffAvatar } from "@/components/staff/Avatar";
import { StaffNav, type StaffNavProps } from "@/components/staff/StaffNav";
import { Container } from "@/components/ui/Container";
import { portalSummary } from "@/lib/portal-summary";
import { ROLES } from "@/lib/staff";

export default async function StaffAppLayout({ children }: { children: React.ReactNode }) {
  const s = await portalSummary();
  const { me } = s;
  const nav: StaffNavProps = { manage: s.manage, dashboard: s.dashboard, can: s.can, counts: s.counts, pendingTotal: s.pendingTotal, myReturned: s.myReturned.length };

  return (
    <Container className="flex max-w-[1180px] flex-col gap-6 py-8 md:py-12 print:max-w-none print:p-0">
      {/* Мэндчилгээ зүүн талд; Мэдэгдэл, Нууц үг, Гарах баруун талд. Хэвлэхэд (цалингийн хуудас) зөвхөн агуулга гарна. */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-card bg-white px-5 py-4 print:hidden">
        <Link
          href={portal("/minii-medeelel")}
          title="Хувийн мэдээлэл"
          className="group flex min-w-0 flex-1 items-center gap-3 text-muted no-underline hover:text-muted"
        >
          <StaffAvatar name={me.full_name} src={me.photo_url} />
          <span className="flex min-w-0 flex-col leading-tight">
            <b className="text-lg text-navy group-hover:text-blue-dark">Сайн байна уу? {s.firstName}</b>
            <span className="text-sm">{me.roles.length ? me.roles.map((r) => ROLES[r]).join(", ") : me.position || "Ажилтан"}</span>
          </span>
        </Link>
        <div className="ml-auto flex shrink-0 items-center gap-3 text-sm">
          <Link href={portal("/medegdel")} className="inline-flex items-center gap-1.5 font-semibold" title="Мэдэгдэл">
            Мэдэгдэл
            {!!s.unread && <span className="rounded-full bg-[#c62828] px-2 text-xs text-white">{s.unread}</span>}
          </Link>
          <Link href={portal("/nuuts-ug")} className="font-semibold">
            Нууц үг
          </Link>
          <form action={signOutStaff}>
            <button type="submit" className="min-h-11 rounded-[10px] border border-line px-4 font-semibold text-navy">
              Гарах
            </button>
          </form>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-[240px_minmax(0,1fr)] md:items-start print:block">
        <Suspense>
          <StaffNav {...nav} />
        </Suspense>
        <div className="flex min-w-0 flex-col gap-8">{children}</div>
      </div>
    </Container>
  );
}
