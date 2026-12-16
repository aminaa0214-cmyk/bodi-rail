import { portal } from "@/lib/areas";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Notice, PageTitle } from "@/components/staff/ui";
import { cn } from "@/lib/cn";
import { MIN_WAGES, PAY_RULES, minWage, money, pct, type PayProfile } from "@/lib/payroll";
import { loadPayAccounts } from "@/lib/payroll-server";
import { requireStaff } from "@/lib/staff";
import { GROUPS, onChildcare, todayUB, type Worker } from "@/lib/timesheet";

export const metadata = { title: "Ажилтны цалингийн мэдээлэл" };

type Props = { searchParams: Promise<{ saved?: string }> };

/** Ажилтан бүрийн цалингийн үндсэн мэдээлэл (үндсэн цалин, данс, НДШ хувь г.м.). Хүний нөөц засна, нягтлан харна. */
export default async function PayProfilesPage({ searchParams }: Props) {
  const { saved } = await searchParams;
  const { supabase, has } = await requireStaff();
  if (!has("accountant") && !has("hr")) redirect(portal());

  const [{ data: workers }, { data: profiles }, accounts] = await Promise.all([
    supabase.from("ts_workers").select("*").eq("is_active", true).order("sort_order").order("full_name"),
    supabase.from("pay_profiles").select("*"),
    loadPayAccounts(supabase),
  ]);
  const by = new Map(((profiles ?? []) as PayProfile[]).map((p) => [p.worker_id, p]));
  const list = (workers ?? []) as Worker[];
  const missing = list.filter((w) => !by.get(w.id)?.base_salary).length;
  // ХТХ 107.4: үндсэн цалин хөдөлмөрийн хөлсний доод хэмжээнээс бага байж болохгүй. Одоогийн болон дараагийн шинэчлэлийг шалгана.
  const today = todayUB();
  const upcoming = MIN_WAGES.find((m) => m.from > today);
  const checkWage = upcoming ? upcoming.amount : minWage(today.slice(0, 8) + "01");
  const lowWage = list.filter((w) => {
    const b = by.get(w.id)?.base_salary;
    return !!b && b < checkWage && !onChildcare(w, today);
  });

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title="Ажилтны цалингийн мэдээлэл" back={has("accountant") ? portal("/tsalin-bodolt") : portal()} />
      {saved && <Notice>Хадгалагдлаа.</Notice>}
      <p className="text-sm text-muted">
        Үндсэн цалин, зэрэг, НДШ-ийн хувь зэргийг хүний нөөц оруулна{has("hr") ? "" : ", нягтлан зөвхөн харна"}. Цалингийн дансыг ажилтан
        өөрөө &quot;Хувийн мэдээлэл&quot; хэсэгт оруулна. Ажилтан оруулаагүй бол хүний нөөцийн оруулсан данс ашиглагдана.
      </p>
      {lowWage.length > 0 && (
        <Notice tone="error">
          {lowWage.length} ажилтны үндсэн цалин хөдөлмөрийн хөлсний доод хэмжээ {money(checkWage)}₮-өөс бага байна
          {upcoming ? ` (${upcoming.from.replaceAll("-", ".")}-ээс мөрдөнө)` : ""}: {lowWage.map((w) => w.full_name).join(", ")}. ХТХ 107.4-ийн дагуу
          үндсэн цалинг доод хэмжээнээс багагүй болгоно уу. Цагаар ажилладаг бол хамаарахгүй.
        </Notice>
      )}
      {missing > 0 && <Notice tone="info">{missing} ажилтны цалингийн мэдээлэл бөглөөгүй байна. Бөглөөгүй ажилтны цалин 0 гэж бодогдоно.</Notice>}
      <div className="overflow-x-auto rounded-card bg-white">
        <table className="w-full min-w-[860px] text-sm text-navy">
          <thead className="border-b border-ph text-left text-xs text-muted">
            <tr>
              <th className="px-3 py-2">Ажилтан</th>
              <th className="px-3 py-2">Төрөл</th>
              <th className="px-3 py-2 text-right">Үндсэн цалин</th>
              <th className="px-3 py-2 text-right">Зэрэг</th>
              <th className="px-3 py-2">Ажилд орсон</th>
              <th className="px-3 py-2">Банк, данс</th>
              <th className="px-3 py-2">Бодолт</th>
            </tr>
          </thead>
          <tbody>
            {list.map((w) => {
              const p = by.get(w.id);
              const a = accounts.get(w.id);
              const bank = a ? [a.bank, a.account_no] : [p?.bank, p?.account_no];
              return (
                <tr key={w.id} className={cn("border-t border-ph", !p?.base_salary && "bg-[#fff4e0]")}>
                  <td className="px-3 py-2">
                    <Link href={portal(`/tsalin-bodolt/ajiltan/${w.id}`)} className="font-bold">
                      {w.full_name}
                    </Link>
                    <div className="text-[11px] text-muted">{w.position}</div>
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap">{GROUPS[w.grp]}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{p?.base_salary ? money(p.base_salary) : <span className="text-[#9a5b00]">бөглөөгүй</span>}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{p ? `${p.grade ?? ""} ${p.grade_pct ? pct(p.grade_pct) : ""}` : ""}</td>
                  <td className="px-3 py-2 tabular-nums">{p?.hired_on ?? ""}</td>
                  <td className="px-3 py-2">
                    {bank.filter(Boolean).join(" · ")}
                    {a?.account_no && <div className="text-[11px] text-muted">{a.by_self ? "Ажилтан оруулсан" : "Хүний нөөц оруулсан"}</div>}
                  </td>
                  <td className="px-3 py-2 text-xs">{p && p.rule !== "normal" ? PAY_RULES[p.rule] : ""}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
