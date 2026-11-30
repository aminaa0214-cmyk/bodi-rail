import { signOut } from "@/app/admin/actions";
import { AdminNav } from "@/components/admin/AdminNav";
import { Container } from "@/components/ui/Container";
import { requireAdmin } from "@/lib/admin";

export default async function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  const { email } = await requireAdmin();

  return (
    <Container className="flex flex-col gap-8 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-card bg-white px-5 py-4">
        <AdminNav />
        <form action={signOut} className="flex items-center gap-3 text-sm text-muted">
          <span>{email}</span>
          <button type="submit" className="min-h-11 rounded-[10px] border border-line px-4 font-semibold text-navy">
            Гарах
          </button>
        </form>
      </div>
      {children}
    </Container>
  );
}
