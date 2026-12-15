import { portal } from "@/lib/areas";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createPayMonth } from "@/app/portal/payroll-actions";
import { Input } from "@/components/admin/fields";
import { ActionForm, SubmitButton } from "@/components/staff/ActionForm";
import { Empty, PageTitle, StatusPill } from "@/components/staff/ui";
import { PAY_STATUSES, monthLabel, type PayMonth } from "@/lib/payroll";
import { requireStaff } from "@/lib/staff";
import { todayUB } from "@/lib/timesheet";

export const metadata = { title: "Цалин бодолт" };

/** Цалин бодолт: сарууд. Нягтлан (хүний нөөц) шинэ сар нээнэ, захирал илгээгдсэнийг батална. */
export default async function PayrollPage() {
  const { supabase, has } = await requireStaff();
  const editor = has("accountant") || has("hr");
  if (!editor && !has("ceo")) redirect(portal());

  const { data } = await supabase.from("pay_months").select("*").order("month", { ascending: false });
  const months = (data ?? []) as PayMonth[];
  const thisMonth = todayUB().slice(0, 7);

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title="Цалин бодолт">
        {editor && (
          <Link href={portal("/tsalin-bodolt/ajiltan")} className="font-semibold">
            Ажилтны цалингийн мэдээлэл →
          </Link>
        )}
      </PageTitle>

      {editor && (
        <ActionForm action={createPayMonth} className="flex-row flex-wrap items-end gap-3 rounded-card bg-white p-5">
          <div className="min-w-[200px]">
            <Input label="Шинэ сар нээх" name="month" type="month" required defaultValue={thisMonth} />
          </div>
          <SubmitButton>Нээх</SubmitButton>
          <p className="basis-full text-sm text-muted">
            Сарын цалин нь тухайн сарын хоёр хагасын (1–15, 16–сүүл) цаг бүртгэлээс бодогдоно. Аванс 1–15-ны хүснэгтээс.
          </p>
        </ActionForm>
      )}

      {months.length === 0 ? (
        <Empty>Цалин бодсон сар алга.</Empty>
      ) : (
        <ul className="flex flex-col gap-2">
          {months.map((m) => (
            <li key={m.month}>
              <Link
                href={portal(`/tsalin-bodolt/${m.month}`)}
                className="flex items-center justify-between gap-4 rounded-card border border-ph bg-white px-5 py-4 text-navy no-underline hover:border-blue hover:text-navy"
              >
                <b>{monthLabel(m.month)}</b>
                <StatusPill label={PAY_STATUSES[m.status].label} className={PAY_STATUSES[m.status].className} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
