import { portal } from "@/lib/areas";
import Link from "next/link";
import { redirect } from "next/navigation";
import { saveCrew, saveHoliday } from "@/app/portal/timesheet-actions";
import { ActionForm, SubmitButton } from "@/components/staff/ActionForm";
import { Notice, PageTitle } from "@/components/staff/ui";
import { buttonClass } from "@/components/ui/Button";
import { fmtDate, requireStaff } from "@/lib/staff";
import { CHAIN_LABELS, ENTRY_BY, GROUPS, SCHEDULES, contractDaysLeft, todayUB, type Crew, type Worker } from "@/lib/timesheet";

type Props = { searchParams: Promise<{ saved?: string }> };

export default async function WorkersPage({ searchParams }: Props) {
  const { saved } = await searchParams;
  const { supabase, has } = await requireStaff();
  if (!has("hr")) redirect(portal("/tsag"));

  const [{ data: workers }, { data: crews }, { data: holidays }, { data: staff }] = await Promise.all([
    supabase.from("ts_workers").select("*").order("sort_order").order("full_name"),
    supabase.from("ts_crews").select("*").order("code"),
    supabase.from("ts_holidays").select("*").gte("day", `${todayUB().slice(0, 4)}-01-01`).order("day"),
    supabase.from("staff").select("user_id, full_name"),
  ]);
  const list = (workers ?? []) as Worker[];
  const byId = new Map(list.map((w) => [w.id, w]));
  const accountName = new Map((staff ?? []).map((s) => [s.user_id as string, s.full_name as string]));

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title="Цаг бүртгэлийн ажилтнууд" back={portal("/tsag")}>
        <Link href={portal("/tsag/ajiltan/shine")} className={buttonClass()}>
          + Ажилтан нэмэх
        </Link>
      </PageTitle>
      {saved && <Notice>Хадгалагдлаа.</Notice>}

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-extrabold text-navy">Ростерын багууд</h2>
        <p className="text-sm text-muted">
          Багийн аль нэг &quot;сайт руу ирэх&quot; өдөр (14 хоног тутмын мягмар). Мөчлөг: ирэх өдөр зам 8 цаг, 14 хоног сайт 11 цаг, буцах өдөр зам 8 цаг, 12 хоног амралт.
        </p>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-3">
          {((crews ?? []) as Crew[]).map((c) => (
            <ActionForm key={c.code} action={saveCrew} className="rounded-card border border-ph bg-white p-4">
              <input type="hidden" name="code" value={c.code} />
              <label className="flex flex-col gap-2 text-sm font-semibold">
                {c.label}: сайт руу ирэх өдөр
                <input type="date" name="anchor" required defaultValue={c.anchor} className="h-11 rounded-[10px] border border-line px-3" />
              </label>
              <div>
                <SubmitButton tone="ghost">Хадгалах</SubmitButton>
              </div>
            </ActionForm>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-extrabold text-navy">Ажилтнууд ({list.filter((w) => w.is_active).length} идэвхтэй)</h2>
        <div className="overflow-x-auto rounded-card border border-ph bg-white">
          <table className="w-full min-w-[860px] border-collapse text-sm">
            <thead className="bg-soft text-left text-navy">
              <tr>
                <th className="px-3 py-2">Ажилтан</th>
                <th className="px-3 py-2">Төрөл, загвар</th>
                <th className="px-3 py-2">Цаг оруулагч</th>
                <th className="px-3 py-2">Батлах урсгал</th>
                <th className="px-3 py-2">Нэвтрэх бүртгэл</th>
              </tr>
            </thead>
            <tbody>
              {list.map((w) => (
                <tr key={w.id} className={w.is_active ? "border-t border-ph" : "border-t border-ph opacity-55"}>
                  <td className="px-3 py-2">
                    <Link href={portal(`/tsag/ajiltan/${w.id}`)} className="font-bold">
                      {w.full_name}
                    </Link>
                    <div className="text-xs text-muted">
                      {w.position}
                      {!w.is_active && " · идэвхгүй"}
                    </div>
                  </td>
                  <td className="px-3 py-2">
                    {GROUPS[w.grp]} · {SCHEDULES[w.schedule]}
                    {w.roster_anchor && <div className="text-xs text-muted">Өөрийн ростер: {fmtDate(w.roster_anchor)}</div>}
                    {w.contract_type === "fixed" && w.contract_end && (
                      <div className={(contractDaysLeft(w, todayUB()) ?? 99) <= 30 ? "text-xs font-bold text-[#c62828]" : "text-xs text-muted"}>
                        Хугацаатай гэрээ: {fmtDate(w.contract_end)} хүртэл
                      </div>
                    )}
                    {w.childcare_until && w.childcare_until >= todayUB() && (
                      <div className="text-xs font-bold text-[#9a3b8f]">Хүүхэд асрах чөлөө: {fmtDate(w.childcare_until)} хүртэл</div>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {ENTRY_BY[w.entry_by]}
                    {w.entry_by === "instructor" && <div className="text-xs text-muted">{byId.get(w.instructor_id ?? "")?.full_name ?? "сонгоогүй"}</div>}
                  </td>
                  <td className="px-3 py-2 text-xs">{w.chain.length ? w.chain.map((r) => CHAIN_LABELS[r]).join(" → ") : "Автоматаар батлагдана"}</td>
                  <td className="px-3 py-2 text-xs">{w.user_id ? accountName.get(w.user_id) ?? "—" : <span className="text-muted">холбоогүй</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section id="holidays" className="flex flex-col gap-3">
        <h2 className="text-xl font-extrabold text-navy">Бүх нийтийн амралтын өдрүүд</h2>
        <p className="text-sm text-muted">
          Оффисын хүснэгтэд эдгээр өдөр 8 цаг бөглөгдөхгүй, сайт дээр ажилласан бол 3 цаг баярын цаг болно. Цагаан сар зэрэг жил бүр өөрчлөгддөг өдрүүдийг энд нэмнэ.
        </p>
        <div className="flex flex-col gap-2 rounded-card border border-ph bg-white p-4">
          {(holidays ?? []).map((h) => (
            <ActionForm key={h.day} action={saveHoliday} className="flex-row flex-wrap items-center gap-3">
              <input type="hidden" name="day" value={h.day} />
              <input type="hidden" name="remove" value="1" />
              <span className="min-w-[110px] font-semibold text-navy tabular-nums">{fmtDate(h.day)}</span>
              <span className="flex-1 text-sm">{h.name}</span>
              <SubmitButton tone="danger" skipValidation>
                Хасах
              </SubmitButton>
            </ActionForm>
          ))}
          <ActionForm action={saveHoliday} className="mt-2 flex-row flex-wrap items-end gap-3 border-t border-ph pt-4">
            <label className="flex flex-col gap-1 text-sm font-semibold">
              Огноо
              <input type="date" name="day" required className="h-11 rounded-[10px] border border-line px-3" />
            </label>
            <label className="flex min-w-[220px] flex-1 flex-col gap-1 text-sm font-semibold">
              Нэр
              <input name="name" required placeholder="Цагаан сар" className="h-11 rounded-[10px] border border-line px-3" />
            </label>
            <SubmitButton>Нэмэх</SubmitButton>
          </ActionForm>
        </div>
      </section>
    </div>
  );
}
