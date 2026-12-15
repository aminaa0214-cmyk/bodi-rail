import { portal } from "@/lib/areas";
import { notFound } from "next/navigation";
import { Payslip } from "@/components/staff/payroll/Payslip";
import { PrintButton } from "@/components/staff/payroll/PrintButton";
import { Notice, PageTitle } from "@/components/staff/ui";
import { isMonth, monthLabel, type PayItem, type PayMonth } from "@/lib/payroll";
import { requireStaff } from "@/lib/staff";

export const metadata = { title: "Цалингийн хуудас" };

type Props = { params: Promise<{ month: string }>; searchParams: Promise<{ w?: string }> };

/**
 * Нэг сарын цалингийн хуудас. Ажилтан өөрийнхөө батлагдсан хуудсыг харна.
 * Нягтлан, хүний нөөц, захирал ?w=<ажилтан>-аар хэн нэгний хуудсыг харж, хэвлэнэ (нэвтрэх эрхгүй ажилтанд).
 */
export default async function PayslipPage({ params, searchParams }: Props) {
  const [{ month }, { w }] = await Promise.all([params, searchParams]);
  if (!isMonth(month)) notFound();
  const { supabase, me, has } = await requireStaff();
  const payStaff = has("accountant") || has("hr") || has("ceo");

  let workerId = w && payStaff ? w : null;
  if (!workerId) {
    const { data: mine } = await supabase.from("ts_workers").select("id").eq("user_id", me.user_id).maybeSingle();
    workerId = mine?.id ?? null;
  }
  if (!workerId) notFound();

  const [{ data: m }, { data: item }] = await Promise.all([
    supabase.from("pay_months").select("*").eq("month", month).maybeSingle<PayMonth>(),
    supabase.from("pay_items").select("*").eq("month", month).eq("worker_id", workerId).maybeSingle<PayItem>(),
  ]);
  if (!m || !item?.result || !item.head) notFound();

  return (
    <div className="flex flex-col gap-6">
      <div className="print:hidden">
        <PageTitle title={`${monthLabel(month)}ын цалингийн хуудас`} back={payStaff && w ? portal(`/tsalin-bodolt/${month}`) : portal("/tsalin")}>
          <PrintButton />
        </PageTitle>
      </div>
      {m.status !== "approved" && (
        <div className="print:hidden">
          <Notice tone="info">Энэ сарын цалин хараахан батлагдаагүй тул ажилтанд харагдахгүй. Дүн өөрчлөгдөж болно.</Notice>
        </div>
      )}
      <div className="overflow-x-auto rounded-card print:overflow-visible">
        <Payslip month={month} head={item.head} r={item.result} />
      </div>
    </div>
  );
}
