import { signOutStaff } from "@/app/dotood/actions";
import { StaffLoginForm } from "@/components/staff/StaffLoginForm";
import { Container } from "@/components/ui/Container";

type Props = { searchParams: Promise<{ error?: string }> };

export default async function StaffLoginPage({ searchParams }: Props) {
  const { error } = await searchParams;

  return (
    <Container className="flex max-w-[460px] flex-col gap-6 py-24">
      <div>
        <h1 className="text-[28px] font-extrabold text-navy">Дотоод систем</h1>
        <p className="mt-2 text-muted">Ээлжийн амралт, худалдан авалтын хүсэлт гаргах, батлахын тулд нэвтэрнэ үү.</p>
      </div>

      {error === "forbidden" ? (
        <div className="flex flex-col gap-4 rounded-card border border-ph bg-white p-6">
          <p className="font-semibold text-[#c62828]">Энэ бүртгэл ажилтны жагсаалтад байхгүй эсвэл идэвхгүй болсон байна. Хүний нөөцөд хандана уу.</p>
          <form action={signOutStaff}>
            <button type="submit" className="font-semibold text-blue-dark underline">
              Өөр бүртгэлээр нэвтрэх
            </button>
          </form>
        </div>
      ) : (
        <StaffLoginForm />
      )}
      <p className="text-sm text-muted">Нууц үгээ мартсан бол хүний нөөцөд хандаж шинэ нууц үг авна уу.</p>
    </Container>
  );
}
