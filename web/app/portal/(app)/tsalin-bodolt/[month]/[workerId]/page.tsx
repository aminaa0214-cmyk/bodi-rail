import { portal } from "@/lib/areas";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { saveLeavePay, savePayInputs } from "@/app/portal/payroll-actions";
import { Grid, Input, Panel } from "@/components/admin/fields";
import { control } from "@/components/forms/Field";
import { ActionForm, SubmitButton } from "@/components/staff/ActionForm";
import { fmt2 } from "@/components/staff/leave/LeaveCalcs";
import { Payslip } from "@/components/staff/payroll/Payslip";
import { Notice, PageTitle } from "@/components/staff/ui";
import { BASE_DAYS, alMonthLabel, buildLeavePay, loadLeaveHistory, yearsMonths } from "@/lib/annual-leave";
import { leaveEligibility } from "@/lib/leave";
import { PAY_RULES, isMonth, monthEnd, monthLabel, moneyOr0, qty, unexplainedExtra, type PayInputs } from "@/lib/payroll";
import { WARNINGS, loadPayMonth, shownHead, shownResult } from "@/lib/payroll-server";
import { fmtDate, requireStaff } from "@/lib/staff";
import { SCHED_REASONS, SHEET_STATUSES, addDays, periodLabel } from "@/lib/timesheet";

export const metadata = { title: "Цалин бодолт" };

type Props = { params: Promise<{ month: string; workerId: string }> };

/** Нэг ажилтны сарын цалин: нягтлангийн оролт + цалингийн хуудасны урьдчилсан харагдац */
export default async function PayWorkerPage({ params }: Props) {
  const { month, workerId } = await params;
  if (!isMonth(month)) notFound();
  const { supabase, has } = await requireStaff();
  const editor = has("accountant") || has("hr");
  if (!editor && !has("ceo")) redirect(portal());

  const data = await loadPayMonth(supabase, month);
  const m = data.month;
  const row = data.rows.find((r) => r.worker.id === workerId);
  if (!m || !row) notFound();
  const r = shownResult(row, m);
  const head = shownHead(row, m);
  const i = (row.item?.inputs ?? {}) as PayInputs;
  const canEdit = editor && m.status === "draft";
  const v = (k: keyof PayInputs) => (i[k] == null ? "" : String(i[k]));
  const periods = [month, addDays(month, 15)];

  // Энэ сарын сүүлийн цалинтай бодуулахаар зөвшөөрсөн ээлжийн амралтын мөнгө (leave_pay.sql ажиллаагүй бол алдаа → хоосон)
  const { data: leavePay } = row.worker.user_id
    ? await supabase
        .from("leave_requests")
        .select("id, year_from, year_to, total_days, segments")
        .eq("user_id", row.worker.user_id)
        .eq("status", "approved")
        .eq("pay_month", month)
    : { data: null };
  const request = (leavePay?.[0] ?? null) as { id: string; year_from: string | null; year_to: string | null; segments: { from: string }[] } | null;

  // Ээлжийн амралтын цалингийн бодолт (Excel-ийн AL_ хуудасны арга), эрхийн анхааруулга
  const { data: savedCalc } = await supabase
    .from("pay_leave_calcs")
    .select("id, amount, pay_days, source, months")
    .eq("worker_id", workerId)
    .eq("month", month)
    .eq("kind", "leave")
    .maybeSingle();
  const hiredOn = row.profile?.hired_on ?? null;
  // Хадгалсан бодолт байвал түүний хоног, эхлэх сараар ("2026 оны 4 сар" → 2026-04-01)
  const savedStart = (() => {
    const label = (savedCalc?.months as { label: string }[] | undefined)?.[0]?.label;
    const mt = label?.match(/^(\d{4}) оны (\d{1,2}) сар$/);
    return mt ? `${mt[1]}-${mt[2].padStart(2, "0")}-01` : null;
  })();
  const lp = canEdit
    ? await buildLeavePay(supabase, row.worker, month, r, { payDays: savedCalc ? Number(savedCalc.pay_days) : null, start: savedStart, hiredOn })
    : null;
  const elig = lp
    ? leaveEligibility(
        hiredOn,
        await loadLeaveHistory(supabase, { workerId, userId: row.worker.user_id }, { requestId: request?.id, calcMonth: month }),
        request?.segments.map((s) => s.from).filter(Boolean).sort()[0] ?? monthEnd(month),
        request?.year_from ? { from: request.year_from, to: request.year_to ?? "" } : undefined,
      )
    : null;
  const leaveOpen = !!request || !!savedCalc || !!i.annual_leave;

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title={head.name} back={portal(`/tsalin-bodolt/${month}`)}>
        <div className="flex flex-wrap items-center gap-4">
          {editor && (
            <Link href={portal(`/tsalin-bodolt/ajiltan/${workerId}`)} className="font-semibold">
              Цалингийн мэдээлэл →
            </Link>
          )}
          <Link href={portal(`/tsalin/${month}?w=${workerId}`)} className="font-semibold">
            Хэвлэх хуудас →
          </Link>
        </div>
      </PageTitle>

      {m.status === "draft" && row.warnings.length > 0 && <Notice tone="info">{row.warnings.map((w) => WARNINGS[w]).join(" · ")}</Notice>}
      {unexplainedExtra(r) && (
        <Notice tone="error">
          Гарт олгох дүн дээр {moneyOr0(r.extra)}₮ гараар нэмсэн, тайлбаргүй. Юуны мөнгө болохыг тодруулна уу.
        </Notice>
      )}
      {leavePay?.map((l) => (
        <Notice key={l.id} tone={i.annual_leave ? "ok" : "error"}>
          Ээлжийн амралтын мөнгийг энэ сарын сүүлийн цалинтай бодуулахаар зөвшөөрсөн
          {l.year_from ? ` (${fmtDate(l.year_from)} – ${fmtDate(l.year_to)} ажлын жил, ${l.total_days} өдөр)` : ""}.{" "}
          {i.annual_leave ? `Оруулсан: ${moneyOr0(i.annual_leave)}₮.` : "Доорх «Ээлжийн амралтын цалин бодох» хэсгээр бодож оруулна уу."}{" "}
          <Link href={portal(`/amralt/${l.id}`)} className="underline">
            Өргөдөл →
          </Link>
        </Notice>
      ))}
      {r.leave && (
        <Notice tone="info">
          {r.leave === "childcare" ? "Хүүхэд асрах чөлөөтэй" : "Энэ сард цалин олгоогүй"}. Ажил олгогчийн НДШ {moneyOr0(r.employerShi)}₮-ийг{" "}
          {moneyOr0(r.shiBase)}₮-өөс бодсон.
        </Notice>
      )}

      <section className="flex flex-wrap gap-x-6 gap-y-2 rounded-card bg-white p-5 text-sm text-navy">
        <span>{monthLabel(month)}</span>
        {periods.map((p, idx) => (
          <Link key={p} href={portal(`/tsag/${workerId}?p=${p}`)}>
            {periodLabel(p)}: {SHEET_STATUSES[row.halves[idx] ?? "none"].label}
            {row.sched[idx] && (
              <span className="font-semibold" title={row.sched[idx]!.note ?? undefined}>
                {" "}
                · хуваарь өөрчлөгдсөн: {SCHED_REASONS[row.sched[idx]!.reason].label.toLowerCase()}
              </span>
            )}
          </Link>
        ))}
        <span className="text-muted">
          Хуваарьт {qty(r.plannedDays) || 0} хоног, ажилласан {qty(r.workedDays) || 0}
        </span>
        {row.profile && row.profile.rule !== "normal" && <span className="font-semibold">{PAY_RULES[row.profile.rule]}</span>}
        <span className="text-muted">Цагийн хөлс {qty(Math.round(r.hourly * 100) / 100)}₮</span>
      </section>

      {lp && (
        <details open={leaveOpen} className="group rounded-card bg-white p-5 md:p-7">
          <summary className="cursor-pointer text-lg font-extrabold text-navy">Ээлжийн амралтын цалин бодох</summary>
          <ActionForm action={saveLeavePay} className="mt-4 flex flex-col gap-4">
            <input type="hidden" name="month" value={month} />
            <input type="hidden" name="worker_id" value={workerId} />
            <input type="hidden" name="request_id" value={request?.id ?? ""} />
            {elig?.warnings.map((w) => (
              <Notice key={w} tone="error">
                {w}
              </Notice>
            ))}
            <p className="text-sm text-navy">
              {lp.ent && lp.served
                ? `Улсад ажилласан ${yearsMonths(lp.served.total)} · амрах хоног ${lp.ent.base} + нэмэгдэл ${lp.ent.extra} = ${lp.ent.total}`
                : `Улсад ажилласан хугацаа бүртгэгдээгүй тул ${BASE_DAYS} хоногоор бодлоо. `}
              {!lp.ent && (
                <Link href={portal(`/tsag/ajiltan/${workerId}`)} className="underline">
                  Ажилтны ээлжийн амралтын эрхийг бөглөх →
                </Link>
              )}
            </p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-sm">
                <thead className="bg-soft text-left text-xs text-muted">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Ажилласан сар</th>
                    <th className="px-3 py-2 text-right font-semibold">Бодогдсон цалин хөлс</th>
                    <th className="px-3 py-2 text-right font-semibold">Ажилласан хоног</th>
                  </tr>
                </thead>
                <tbody>
                  {lp.rows.map((x) => (
                    <tr key={x.month} className="border-t border-line">
                      <td className="px-3 py-2">{alMonthLabel(x.month)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{x.pay == null ? "—" : fmt2(x.pay)}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{x.days}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="font-semibold text-navy">
                  <tr className="border-t-2 border-line">
                    <td className="px-3 py-2">Нийт дүн</td>
                    <td className="px-3 py-2 text-right tabular-nums">{fmt2(lp.sumPay)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{lp.sumDays}</td>
                  </tr>
                  <tr className="border-t border-line">
                    <td className="px-3 py-2">Нэг өдрийн дундаж цалин</td>
                    <td className="px-3 py-2 text-right tabular-nums">{fmt2(lp.daily)}</td>
                    <td />
                  </tr>
                  <tr className="border-t border-line bg-sky">
                    <td className="px-3 py-2">Бодогдсон ЭА-н цалин ({lp.payDays} хоног)</td>
                    <td className="px-3 py-2 text-right tabular-nums">{fmt2(lp.amount)}₮</td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
            {lp.missing.length > 0 && (
              <p className="text-xs text-muted">Порталд цалингийн мэдээлэлгүй сар (0-ээр тооцсон): {lp.missing.map(alMonthLabel).join(", ")}.</p>
            )}
            <p className="text-xs text-muted">
              Цалингийн Excel-ийн AL_ хуудастай ижил: энэ сартай төгссөн сүүлийн 12 сарын (шинэ ажилтанд цалинтай эхний сараас) бодогдсон цалин хөлсийг (тухайн сарын
              ЭА-н мөнгөгүй, KPI орно) ажилласан хоногт хувааж, ЭА бодох хоногоор үржүүлнэ. Журмын (А/191) 3.4.
            </p>
            {savedCalc && (
              <p className="text-sm text-navy">
                Хадгалсан бодолт: {fmt2(Number(savedCalc.amount))}₮.{" "}
                <Link href={portal(`/amralt/bodolt/${savedCalc.id}`)} className="underline">
                  Бодолтын хуудас →
                </Link>
                {Number(i.annual_leave ?? 0) !== Number(savedCalc.amount) && (
                  <span className="font-semibold text-[#c62828]"> «Ээлжийн амралтын мөнгө» талбарын дүн ({moneyOr0(i.annual_leave ?? 0)}₮) бодолтоос өөр байна.</span>
                )}
              </p>
            )}
            {lp.before.length > 0 && (
              <p className="text-sm text-navy">
                Эхлэх сараас өмнө цалинтай сар бий ({lp.before.map(alMonthLabel).join(", ")}): ажилд орохоос өмнөх туршилтын хугацаа бол «Эхлэх сар»-ыг
                өөрчилж бодолтод оруулна.
              </p>
            )}
            <div className="flex flex-wrap items-end gap-3">
              <label className="flex w-44 flex-col gap-2 text-sm font-semibold">
                Эхлэх сар
                <select name="start" defaultValue={lp.start} className={control}>
                  {lp.months.map((mo) => (
                    <option key={mo} value={mo}>
                      {alMonthLabel(mo)}
                      {hiredOn && mo.slice(0, 7) === hiredOn.slice(0, 7) ? " (ажилд орсон)" : ""}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex w-40 flex-col gap-2 text-sm font-semibold">
                ЭА бодох хоног
                <input name="pay_days" inputMode="decimal" defaultValue={String(lp.payDays)} className={control} />
              </label>
              <SubmitButton>Бодоод цалинд оруулах</SubmitButton>
            </div>
          </ActionForm>
        </details>
      )}

      {canEdit && (
        <ActionForm action={savePayInputs}>
          <input type="hidden" name="month" value={month} />
          <input type="hidden" name="worker_id" value={workerId} />
          <Panel title="Сарын сүүлийн цалинд нэмэх, хасах">
            <Grid>
              <Input label="Ээлжийн амралтын мөнгө" name="annual_leave" inputMode="decimal" defaultValue={v("annual_leave")} hint="«Ээлжийн амралтын цалин бодох» хэсгээр бөглөгдөнө" />
              <Input label="Улирлын урамшуулал (KPI)" name="kpi" inputMode="decimal" defaultValue={v("kpi")} />
              <Input label="Бусад нэмэгдэл (нэмэгдэл хөлс)" name="other_addition" inputMode="decimal" defaultValue={v("other_addition")} hint="Бодогдсон цалинд орно" />
              <Input label="Тэтгэмж" name="sick_allowance" inputMode="decimal" defaultValue={v("sick_allowance")} hint="Гарт олгох дүн дээр нэмэгдэнэ" />
              <Input label="Бусад суутгал" name="other_deduction" inputMode="decimal" defaultValue={v("other_deduction")} />
              <Input label="Бусад суутгалын тайлбар" name="other_deduction_note" defaultValue={v("other_deduction_note")} />
              <Input label="ХХОАТ-ын хөнгөлөлт" name="pit_relief" inputMode="decimal" defaultValue={v("pit_relief")} hint="ХХОАТ-аас хасна" />
            </Grid>
          </Panel>
          <Panel title="Томъёог гараар солих (хоосон бол автоматаар)">
            <Grid>
              <Input label="Аванс олгох хувь" name="advance_pct" inputMode="decimal" defaultValue={i.advance_pct == null ? "" : String(Math.round(i.advance_pct * 10000) / 100)} hint={`1–15-нд ${qty(row.live.advanceDays) || 0} / ${qty(row.live.advanceFund) || 0} хоног. 50 гэж бичвэл 50%.`} />
              <Input label="Хуваарьт ажиллах хоног" name="planned_days" inputMode="decimal" defaultValue={v("planned_days")} hint="Хоосон бол цаг бүртгэлийн фонд хоногийн нийлбэр (компанийн шийдвэрээр хуваарь өөрчлөгдсөн хагаст ажилласан хоног). Нэмэгдлийг энэ хоногт харьцуулж бодно." />
              <Input label="Энгийн цаг" name="regular_hours" inputMode="decimal" defaultValue={v("regular_hours")} />
              <Input label="Илүү цаг" name="ot_hours" inputMode="decimal" defaultValue={v("ot_hours")} hint="Жолоочийн илүү цагийг энд" />
              <Input label="Баярын цаг" name="holiday_hours" inputMode="decimal" defaultValue={v("holiday_hours")} />
            </Grid>
            <p className="text-xs text-muted">
              Шөнийн цагийг гараар өөрчлөхгүй: маршрутын бүртгэлээс автоматаар ({qty(row.live.nightHours) || 0} цаг).{" "}
              <a href={portal(`/marshrut?m=${month.slice(0, 7)}&w=${row.worker.id}`)} className="underline">
                Маршрутууд
              </a>
            </p>
            <div className="flex flex-wrap gap-3">
              <SubmitButton>Хадгалаад дахин бодох</SubmitButton>
            </div>
          </Panel>
        </ActionForm>
      )}

      <div className="overflow-x-auto rounded-card">
        <Payslip month={month} head={head} r={r} />
      </div>
    </div>
  );
}
