import Link from "next/link";
import { signOutStaff } from "@/app/dotood/actions";
import { StaffNav } from "@/components/staff/StaffNav";
import { Container } from "@/components/ui/Container";
import { ROLES, requireStaff } from "@/lib/staff";

export default async function StaffAppLayout({ children }: { children: React.ReactNode }) {
  const { me } = await requireStaff();

  return (
    <Container className="flex max-w-[1080px] flex-col gap-8 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-card bg-white px-5 py-4">
        <StaffNav />
        <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
          <span className="flex flex-col leading-tight">
            <b className="text-navy">{me.full_name}</b>
            <span>{me.roles.length ? me.roles.map((r) => ROLES[r]).join(", ") : me.position || "Ажилтан"}</span>
          </span>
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
      {children}
    </Container>
  );
}
