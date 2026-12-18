import { portal } from "@/lib/areas";
import Link from "next/link";
import { Suspense } from "react";
import { signOutStaff } from "@/app/portal/actions";
import { AvatarPicker } from "@/components/staff/AvatarPicker";
import { StaffNav, type StaffNavProps } from "@/components/staff/StaffNav";
import { Container } from "@/components/ui/Container";
import { cn } from "@/lib/cn";
import { portalSummary } from "@/lib/portal-summary";
import { ROLES } from "@/lib/staff";

export default async function StaffAppLayout({ children }: { children: React.ReactNode }) {
  const s = await portalSummary();
  const { me } = s;
  const nav: StaffNavProps = { manage: s.manage, dashboard: s.dashboard, brigade: s.brigade, ceo: s.has("ceo"), can: s.can, counts: s.counts, pendingTotal: s.pendingTotal, myReturned: s.myReturned.length };
  // Баруун талын цэс (Удирдах, Хүний нөөц, Санхүү) байгаа эсэх
  const right = s.manage || s.can.hr || s.can.finance;

  return (
    // Дэлгэцийн бүтэн өргөнөөр: зүүн талд Миний, Дашбоард; баруун талд Удирдах, Хүний нөөц, Санхүү (StaffNav)
    <Container className="flex max-w-none flex-col gap-6 py-6 md:py-8 xl:px-8 print:max-w-none print:p-0">
      {/* Мэндчилгээ зүүн талд; Мэдэгдэл, Нууц үг, Гарах баруун талд. Хэвлэхэд (цалингийн хуудас) зөвхөн агуулга гарна. */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-card bg-white px-5 py-4 print:hidden">
        {/* Зураг дээр дарж солино; нэр дээр дарвал Хувийн мэдээлэл */}
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <AvatarPicker name={me.full_name} src={me.photo_url ?? null} />
          <Link href={portal("/minii-medeelel")} title="Хувийн мэдээлэл" className="group flex min-w-0 flex-col leading-tight text-muted no-underline hover:text-muted">
            <b className="text-lg text-navy group-hover:text-blue-dark">Сайн байна уу? {s.firstName}</b>
            <span className="text-sm">{me.roles.length ? me.roles.map((r) => ROLES[r]).join(", ") : me.position || "Ажилтан"}</span>
          </Link>
        </div>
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

      {/* md: хоёр цэс зүүн баганад дараалан; xl: зүүн, баруун талд тусдаа */}
      <div
        className={cn(
          "grid gap-6 md:grid-cols-[230px_minmax(0,1fr)] md:items-start print:block",
          right && "xl:grid-cols-[230px_minmax(0,1fr)_230px]",
        )}
      >
        <Suspense>
          <StaffNav {...nav} />
        </Suspense>
        <div className="flex min-w-0 flex-col gap-8 xl:col-start-2 xl:row-start-1">{children}</div>
      </div>
    </Container>
  );
}
