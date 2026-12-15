import { portal } from "@/lib/areas";
import Link from "next/link";
import { PurchaseCard } from "@/components/staff/cards";
import { Empty, PageTitle } from "@/components/staff/ui";
import { buttonClass } from "@/components/ui/Button";
import type { PurchaseRow } from "@/lib/purchase";
import { requireStaff } from "@/lib/staff";

export const metadata = { title: "Захиалга" };

const CLOSED = ["done", "rejected", "cancelled"];

/**
 * Миний → Захиалга: ажилтны өөрийн үүсгэсэн захиалгууд (purchase_requests), төлөв, огноотой.
 * Хянах, батлах хэсэг энд байхгүй: тэдгээр нь Удирдах → "Худалдан авалт"-д (/hudaldan-avalt).
 */
export default async function MyOrdersPage() {
  const { supabase, me } = await requireStaff();
  const { data } = await supabase
    .from("purchase_requests")
    .select("*")
    .eq("created_by", me.user_id)
    .order("updated_at", { ascending: false })
    .limit(500);
  const rows = (data ?? []) as PurchaseRow[];
  const open = rows.filter((r) => !CLOSED.includes(r.status));
  const closed = rows.filter((r) => CLOSED.includes(r.status));

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title="Захиалга">
        <Link href={portal("/hudaldan-avalt/shine")} className={buttonClass()}>
          + Шинэ захиалга
        </Link>
      </PageTitle>
      <p className="-mt-3 text-sm text-muted">Сэлбэг, багаж, материал эсвэл бичиг хэрэг, ахуйн хэрэглээ захиалах. Захиалга дээр дарж явцыг нь харна.</p>

      {rows.length === 0 ? (
        <Empty>Та одоогоор захиалга үүсгээгүй байна.</Empty>
      ) : (
        <>
          <List title="Явцад байгаа" rows={open} empty="Явцад байгаа захиалга алга." />
          {closed.length > 0 && <List title="Дууссан, цуцлагдсан" rows={closed} />}
        </>
      )}
    </div>
  );
}

function List({ title, rows, empty }: { title: string; rows: PurchaseRow[]; empty?: string }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-xl font-extrabold text-navy">
        {title} <span className="text-base font-semibold text-muted">({rows.length})</span>
      </h2>
      {rows.length === 0 ? (
        <p className="text-muted">{empty}</p>
      ) : (
        <div className="flex flex-col gap-3">
          {rows.map((r) => (
            <PurchaseCard key={r.id} row={r} who="" own />
          ))}
        </div>
      )}
    </section>
  );
}
