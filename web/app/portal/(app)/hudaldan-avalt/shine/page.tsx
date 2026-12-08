import { portal } from "@/lib/areas";
import { notFound } from "next/navigation";
import { PurchaseForm } from "@/components/staff/PurchaseForm";
import { PageTitle } from "@/components/staff/ui";
import type { PurchaseRow } from "@/lib/purchase";
import { requireStaff } from "@/lib/staff";

type Props = { searchParams: Promise<{ edit?: string }> };

export default async function NewPurchasePage({ searchParams }: Props) {
  const { edit } = await searchParams;
  const { supabase, me } = await requireStaff();

  let initial: PurchaseRow | undefined;
  if (edit) {
    const { data } = await supabase.from("purchase_requests").select("*").eq("id", edit).maybeSingle<PurchaseRow>();
    if (!data || data.created_by !== me.user_id || !["review", "returned"].includes(data.status)) notFound();
    initial = data;
  }

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title={initial ? `${initial.no} засах` : "Шинэ хүсэлт"} back={initial ? portal(`/hudaldan-avalt/${initial.id}`) : portal("/hudaldan-avalt")} />
      <PurchaseForm initial={initial} />
    </div>
  );
}
