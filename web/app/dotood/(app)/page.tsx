import Link from "next/link";
import { LeaveCard, PurchaseCard } from "@/components/staff/cards";
import { Empty, Notice } from "@/components/staff/ui";
import type { LeaveRow } from "@/lib/leave";
import { waitingOn, type PurchaseRow } from "@/lib/purchase";
import { requireStaff, staffNames } from "@/lib/staff";
import { currentRole, periodLabel, type Sheet } from "@/lib/timesheet";

type Props = { searchParams: Promise<{ password?: string }> };

export default async function StaffHomePage({ searchParams }: Props) {
  const { password } = await searchParams;
  const { supabase, me, has } = await requireStaff();

  const [{ data: purchases }, { data: leaves }, names, { data: sheets }] = await Promise.all([
    supabase.from("purchase_requests").select("*").not("status", "in", "(done,rejected,cancelled)").order("updated_at", { ascending: false }),
    has("hr")
      ? supabase.from("leave_requests").select("*").eq("status", "pending").order("created_at")
      : Promise.resolve({ data: [] as LeaveRow[] }),
    staffNames(supabase),
    supabase.from("ts_sheets").select("period_start, status, chain, step").eq("status", "review"),
  ]);

  const todo = ((purchases ?? []) as PurchaseRow[]).filter((r) => waitingOn(r, me.user_id, has));
  const pendingLeaves = (leaves ?? []) as LeaveRow[];
  // Миний шатанд байгаа цаг бүртгэл, хугацаагаар
  const sheetTodo = new Map<string, number>();
  for (const s of (sheets ?? []) as Pick<Sheet, "period_start" | "status" | "chain" | "step">[]) {
    const role = currentRole(s);
    if (role && has(role)) sheetTodo.set(s.period_start, (sheetTodo.get(s.period_start) ?? 0) + 1);
  }
  const mineOpen = ((purchases ?? []) as PurchaseRow[]).filter((r) => r.created_by === me.user_id && !todo.includes(r));

  return (
    <div className="flex flex-col gap-8">
      {password === "changed" && <Notice>Нууц үг амжилттай солигдлоо.</Notice>}

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-4">
        <Link href="/dotood/hudaldan-avalt/shine" className="flex flex-col gap-1 rounded-card border border-ph bg-white p-6 text-navy no-underline hover:border-blue hover:text-navy">
          <span className="text-[13px] font-bold tracking-[.08em] text-blue-dark uppercase">Шинэ хүсэлт</span>
          <span className="text-xl font-extrabold">Худалдан авалт, оффисын хангамж</span>
          <span className="text-sm text-muted">Сэлбэг, багаж, материал эсвэл бичиг хэрэг, ахуйн хэрэглээ захиалах</span>
        </Link>
        <Link href="/dotood/amralt/shine" className="flex flex-col gap-1 rounded-card border border-ph bg-white p-6 text-navy no-underline hover:border-blue hover:text-navy">
          <span className="text-[13px] font-bold tracking-[.08em] text-blue-dark uppercase">Шинэ өргөдөл</span>
          <span className="text-xl font-extrabold">Ээлжийн амралт</span>
          <span className="text-sm text-muted">Бүтнээр эсвэл хэсэгчлэн амрах өргөдөл гаргах</span>
        </Link>
        <Link href="/dotood/tsag" className="flex flex-col gap-1 rounded-card border border-ph bg-white p-6 text-navy no-underline hover:border-blue hover:text-navy">
          <span className="text-[13px] font-bold tracking-[.08em] text-blue-dark uppercase">Хагас сар бүр</span>
          <span className="text-xl font-extrabold">Цаг бүртгэл</span>
          <span className="text-sm text-muted">Ажилласан цагаа оруулах, илгээх. 15 болон сарын сүүлийн өдөр илгээнэ.</span>
        </Link>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-extrabold text-navy">Таны шийдвэр хүлээж буй ({todo.length + pendingLeaves.length + sheetTodo.size})</h2>
        {todo.length + pendingLeaves.length + sheetTodo.size === 0 ? (
          <Empty>Одоогоор таны шийдвэр хүлээж буй хүсэлт алга.</Empty>
        ) : (
          <div className="flex flex-col gap-3">
            {[...sheetTodo].map(([period, n]) => (
              <Link
                key={period}
                href={`/dotood/tsag?p=${period}&tab=review`}
                className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-ph bg-white px-5 py-4 text-navy no-underline hover:border-blue hover:text-navy"
              >
                <span className="text-[17px] font-bold">Цаг бүртгэл · {periodLabel(period)}</span>
                <span className="rounded-full bg-[#fff4e0] px-3 py-1 text-xs font-bold text-[#9a5b00]">{n} хүснэгт батлах</span>
              </Link>
            ))}
            {todo.map((r) => (
              <PurchaseCard key={r.id} row={r} who={names[r.created_by] ?? "—"} />
            ))}
            {pendingLeaves.map((r) => (
              <LeaveCard key={r.id} row={r} />
            ))}
          </div>
        )}
      </section>

      {mineOpen.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-extrabold text-navy">Миний явцад байгаа хүсэлтүүд</h2>
          <div className="flex flex-col gap-3">
            {mineOpen.map((r) => (
              <PurchaseCard key={r.id} row={r} who={names[r.created_by] ?? "—"} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
