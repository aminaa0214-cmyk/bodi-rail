import { portal } from "@/lib/areas";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { actPayMonth, deletePayMonth, recomputePayMonth, savePayMonthSettings } from "@/app/portal/payroll-actions";
import { Grid, Input, Panel, Textarea } from "@/components/admin/fields";
import { ActionForm, SubmitButton } from "@/components/staff/ActionForm";
import { History, Notice, PageTitle, StatusPill, Tabs } from "@/components/staff/ui";
import { cn } from "@/lib/cn";
import { LEAVE_LABELS, PAY_STATUSES, isMonth, money, monthLabel, pct, qty, unexplainedExtra, type PayResult } from "@/lib/payroll";
import { WARNINGS, loadPayMonth, shownHead, shownResult, sumBy, type PayRow } from "@/lib/payroll-server";
import { fmtDateTime, requireStaff, staffNames } from "@/lib/staff";
import { DAY_TYPE_KEYS, GROUPS } from "@/lib/timesheet";
import { DayLegend } from "@/components/staff/timesheet/TimesheetGrid";

export const metadata = { title: "Цалин бодолт" };

type Props = { params: Promise<{ month: string }>; searchParams: Promise<{ tab?: string }> };

const ACTIONS: Record<string, string> = { submit: "Захиралд илгээсэн", approve: "Баталсан", return: "Буцаасан", reopen: "Засварт нээсэн" };

export default async function PayMonthPage({ params, searchParams }: Props) {
  const [{ month }, { tab }] = await Promise.all([params, searchParams]);
  if (!isMonth(month)) notFound();
  const { supabase, has } = await requireStaff();
  const editor = has("accountant") || has("hr");
  const ceo = has("ceo");
  if (!editor && !ceo) redirect(portal());

  const data = await loadPayMonth(supabase, month);
  const m = data.month;
  if (!m) notFound();
  const [{ data: events }, names] = await Promise.all([
    supabase.from("pay_events").select("*").eq("month", month).order("at"),
    staffNames(supabase),
  ]);

  const draft = m.status === "draft";
  const rows = data.rows.map((row) => ({ row, r: shownResult(row, m), head: shownHead(row, m) }));
  const results = rows.map((x) => x.r);
  const warned = draft ? data.rows.filter((r) => r.warnings.length) : [];
  const extras = rows.filter((x) => unexplainedExtra(x.r));
  const advanceTab = tab === "avans";

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title={`${monthLabel(month)}ын цалин`} back={portal("/tsalin-bodolt")}>
        <StatusPill label={PAY_STATUSES[m.status].label} className={PAY_STATUSES[m.status].className} />
      </PageTitle>

      {m.note && m.status === "review" && <Notice tone="info">Нягтлангийн тайлбар: {m.note}</Notice>}
      {draft && warned.length > 0 && (
        <Notice tone="info">
          {warned.length} ажилтны мөрөнд анхааруулга байна (цаг бүртгэл батлагдаагүй, цалингийн мэдээлэл бөглөөгүй гэх мэт). Хүснэгтийн улбар
          шар мөрүүдийг шалгана уу.
        </Notice>
      )}
      {extras.length > 0 && (
        <Notice tone="error">
          {extras.length} ажилтны гарт олгох дүн дээр гараар нэмсэн, тайлбаргүй дүн байна: {extras.map((x) => `${x.head.name} (${money(x.r.extra ?? 0)}₮)`).join(", ")}.
          Юуны мөнгө болохыг тодруулна уу.
        </Notice>
      )}

      {/* Нягтлан: бүх ажилтны цаг бүртгэлд хэрэглэгддэг тэмдэглэгээ */}
      <DayLegend types={DAY_TYPE_KEYS} title="Цаг бүртгэлийн тэмдэглэгээ" />

      {/* Тохиргоо */}
      {editor && draft ? (
        <ActionForm action={savePayMonthSettings}>
          <input type="hidden" name="month" value={month} />
          <Panel title="Сарын тохиргоо">
            <Grid>
              <Input label="Сарын фонд хоног" name="fund_days" required defaultValue={m.fund_days} hint={`Фонд цаг = ${m.fund_days * 8}. Цагийн хөлс = үндсэн цалин / фонд цаг`} />
              <Input label="НДШ-ийн дээд хэмжээ (ажилтан)" name="shi_cap" required defaultValue={m.shi_cap} />
              <Input label="Хээрийн нэмэгдэл, өдөрт" name="field_rate" required defaultValue={m.field_rate} />
              <Input label="Хоол, унааны мөнгө, өдөрт" name="meal_rate" required defaultValue={m.meal_rate} />
            </Grid>
            <div className="flex flex-wrap gap-3">
              <SubmitButton tone="ghost">Тохиргоо хадгалах</SubmitButton>
            </div>
          </Panel>
        </ActionForm>
      ) : (
        <p className="text-sm text-muted">
          Фонд хоног {qty(m.fund_days)} · фонд цаг {qty(m.fund_days * 8)} · хээрийн нэмэгдэл {money(m.field_rate)}₮/өдөр · хоол унаа {money(m.meal_rate)}₮/өдөр · НДШ-ийн
          дээд хэмжээ {money(m.shi_cap)}₮
        </p>
      )}

      {/* Үйлдлүүд */}
      <section className="flex flex-col gap-4 rounded-card bg-white p-5">
        {editor && draft && (
          <ActionForm action={actPayMonth}>
            <input type="hidden" name="month" value={month} />
            <Textarea label="Захиралд тайлбар (заавал биш)" name="note" rows={2} />
            <div className="flex flex-wrap gap-3">
              <SubmitButton value="submit" tone="ok">
                Захиралд батлуулахаар илгээх
              </SubmitButton>
            </div>
          </ActionForm>
        )}
        {editor && draft && (
          <div className="flex flex-wrap gap-3">
            <ActionForm action={recomputePayMonth}>
              <input type="hidden" name="month" value={month} />
              <SubmitButton tone="ghost">Цаг бүртгэлээс дахин бодох</SubmitButton>
            </ActionForm>
            <ActionForm action={deletePayMonth}>
              <input type="hidden" name="month" value={month} />
              <SubmitButton tone="danger" skipValidation>
                Сарыг устгах
              </SubmitButton>
            </ActionForm>
          </div>
        )}
        {ceo && m.status === "review" && (
          <ActionForm action={actPayMonth}>
            <input type="hidden" name="month" value={month} />
            <Textarea label="Тайлбар (буцаахад заавал)" name="note" rows={2} />
            <div className="flex flex-wrap gap-3">
              <SubmitButton value="approve" tone="ok" skipValidation>
                Батлах
              </SubmitButton>
              <SubmitButton value="return" tone="warn" skipValidation>
                Нягтланд буцаах
              </SubmitButton>
            </div>
          </ActionForm>
        )}
        {editor && m.status === "approved" && m.source !== "excel" && (
          <ActionForm action={actPayMonth}>
            <input type="hidden" name="month" value={month} />
            <Textarea label="Засварт нээх шалтгаан" name="note" rows={2} required />
            <div className="flex flex-wrap gap-3">
              <SubmitButton value="reopen" tone="warn">
                Засварт нээх
              </SubmitButton>
            </div>
            <p className="text-sm text-muted">Засварт нээвэл ажилтнуудад цалингийн хуудас харагдахаа болиод, дахин батлуулна.</p>
          </ActionForm>
        )}
        {m.status === "review" && !ceo && <p className="text-sm text-muted">Гүйцэтгэх захирал батлахыг хүлээж байна.</p>}
        {m.status === "approved" && (
          <p className="text-sm text-muted">
            {m.source === "excel" ? "Excel-ээс (Tsalin.xlsm) бэлэн дүнгээр оруулсан тул засварт нээхгүй" : `Батлагдсан${m.approved_at ? `: ${fmtDateTime(m.approved_at)}` : ""}`}. Ажилтнууд
            порталын &quot;Цалингийн хуудас&quot; хэсгээс өөрийн хуудсыг харна.
          </p>
        )}
      </section>

      <Tabs
        items={[
          { href: portal(`/tsalin-bodolt/${month}`), label: "Сарын цалин", active: !advanceTab },
          { href: portal(`/tsalin-bodolt/${month}?tab=avans`), label: "Аванс (1–15)", active: advanceTab },
        ]}
      />

      {advanceTab ? <AdvanceTable rows={rows} /> : <SalaryTable month={month} rows={rows} results={results} draft={draft} />}

      {!!events?.length && (
        <section className="flex flex-col gap-4 rounded-card bg-white p-5">
          <h2 className="text-lg font-extrabold text-navy">Түүх</h2>
          <History
            items={events.map((e) => ({
              key: e.id,
              title: ACTIONS[e.action] ?? e.action,
              who: names[e.actor] ?? "—",
              at: fmtDateTime(e.at),
              note: e.note,
            }))}
          />
        </section>
      )}
    </div>
  );
}

type ShownRow = { row: PayRow; r: PayResult; head: ReturnType<typeof shownHead> };

const th = "px-2 py-2 text-left text-xs font-bold text-muted whitespace-nowrap";
const tdn = "px-2 py-1.5 text-right tabular-nums whitespace-nowrap";

function SalaryTable({ month, rows, results, draft }: { month: string; rows: ShownRow[]; results: PayResult[]; draft: boolean }) {
  const total = (k: keyof PayResult) => money(sumBy(results, k));
  return (
    <div className="overflow-x-auto rounded-card bg-white">
      <table className="w-full min-w-[1100px] text-sm text-navy">
        <thead className="border-b border-ph">
          <tr>
            <th className={th}>Ажилтан</th>
            <th className={th}>Төрөл</th>
            <th className={`${th} text-right`}>Үндсэн цалин</th>
            <th className={`${th} text-right`}>Хоног</th>
            <th className={`${th} text-right`}>Бодогдсон</th>
            <th className={`${th} text-right`}>Амралт, KPI</th>
            <th className={`${th} text-right`}>НДШ</th>
            <th className={`${th} text-right`}>ХХОАТ</th>
            <th className={`${th} text-right`}>Аванс</th>
            <th className={`${th} text-right`}>АРД, бусад</th>
            <th className={`${th} text-right`}>Гарт олгох</th>
            <th className={`${th} text-right`}>АО НДШ</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ row, r, head }) => {
            const warn = draft && row.warnings.length > 0;
            const extra = unexplainedExtra(r);
            return (
              <tr key={row.worker.id} className={cn("border-t border-ph align-top", warn && "bg-[#fff4e0]", extra && "bg-[#fdecea]")}>
                <td className="px-2 py-1.5">
                  <Link href={portal(`/tsalin-bodolt/${month}/${row.worker.id}`)} className="font-bold">
                    {head.name}
                  </Link>
                  <div className="text-[11px] text-muted">{head.position}</div>
                  {r.leave && LEAVE_LABELS[r.leave] && <div className="text-[11px] font-semibold text-[#9a3b8f]">{LEAVE_LABELS[r.leave]}</div>}
                  {warn && <div className="text-[11px] font-semibold text-[#9a5b00]">{row.warnings.map((w) => WARNINGS[w]).join(" · ")}</div>}
                  {extra && (
                    <div className="text-[11px] font-semibold text-[#c62828]">
                      Гараар нэмсэн {money(r.extra ?? 0)}₮, тайлбаргүй
                    </div>
                  )}
                </td>
                <td className="px-2 py-1.5 whitespace-nowrap">{GROUPS[row.worker.grp]}</td>
                <td className={tdn}>{money(r.base)}</td>
                <td className={tdn} title="Ажилласан / хуваарьт">
                  {qty(r.workedDays) || 0}/{qty(r.plannedDays) || 0}
                </td>
                <td className={tdn}>{money(r.calculated)}</td>
                <td className={tdn}>{money(r.annualLeave + r.kpi)}</td>
                <td className={tdn}>{money(r.shi)}</td>
                <td className={tdn}>{money(r.pit)}</td>
                <td className={tdn}>{money(r.advance)}</td>
                <td className={tdn}>{money(r.ard + r.otherDeduction - r.sickAllowance)}</td>
                <td className={`${tdn} font-bold`}>{money(r.net)}</td>
                <td className={`${tdn} text-muted`}>{money(r.employerShi)}</td>
              </tr>
            );
          })}
        </tbody>
        <tfoot className="border-t-2 border-navy font-bold">
          <tr>
            <td className="px-2 py-2" colSpan={2}>
              Нийт {rows.length} ажилтан
            </td>
            <td className={tdn}>{total("base")}</td>
            <td />
            <td className={tdn}>{total("calculated")}</td>
            <td className={tdn}>{money(sumBy(results, "annualLeave") + sumBy(results, "kpi"))}</td>
            <td className={tdn}>{total("shi")}</td>
            <td className={tdn}>{total("pit")}</td>
            <td className={tdn}>{total("advance")}</td>
            <td className={tdn}>{money(sumBy(results, "ard") + sumBy(results, "otherDeduction") - sumBy(results, "sickAllowance"))}</td>
            <td className={tdn}>{total("net")}</td>
            <td className={tdn}>{total("employerShi")}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

function AdvanceTable({ rows }: { rows: ShownRow[] }) {
  const sum = rows.reduce((a, x) => a + x.r.advance, 0);
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted">
        Аванс = хувь × үндсэн цалин. Хувь: гэрээт 0; 1–15-нд тооцох хоног фонд хоногт хүрсэн бол 50%, үгүй бол хоног / фонд / 2. Хувийг ажилтны мөрөөс
        өөрчилнө. Ээлжийн амралт, KPI, суутгал, тэтгэмж аванст орохгүй.
      </p>
      <div className="overflow-x-auto rounded-card bg-white">
        <table className="w-full min-w-[900px] text-sm text-navy">
          <thead className="border-b border-ph">
            <tr>
              <th className={th}>Ажилтан</th>
              <th className={`${th} text-right`}>Тооцох хоног</th>
              <th className={`${th} text-right`}>Фонд хоног</th>
              <th className={`${th} text-right`}>Хувь</th>
              <th className={`${th} text-right`}>Үндсэн цалин</th>
              <th className={`${th} text-right`}>Аванс</th>
              <th className={th}>Банк</th>
              <th className={th}>Данс</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ row, r, head }) => (
              <tr key={row.worker.id} className="border-t border-ph">
                <td className="px-2 py-1.5 font-bold">{head.name}</td>
                <td className={tdn}>{qty(r.advanceDays) || 0}</td>
                <td className={tdn}>{qty(r.advanceFund) || 0}</td>
                <td className={tdn}>{pct(r.advancePct)}</td>
                <td className={tdn}>{money(r.base)}</td>
                <td className={`${tdn} font-bold`}>{money(r.advance)}</td>
                <td className="px-2 py-1.5">{head.bank}</td>
                <td className="px-2 py-1.5 tabular-nums">{head.account_no}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t-2 border-navy font-bold">
            <tr>
              <td className="px-2 py-2" colSpan={5}>
                Нийт
              </td>
              <td className={tdn}>{money(sum)}</td>
              <td colSpan={2} />
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
