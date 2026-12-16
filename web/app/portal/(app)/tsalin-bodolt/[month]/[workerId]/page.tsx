import { portal } from "@/lib/areas";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { savePayInputs } from "@/app/portal/payroll-actions";
import { Grid, Input, Panel } from "@/components/admin/fields";
import { ActionForm, SubmitButton } from "@/components/staff/ActionForm";
import { Payslip } from "@/components/staff/payroll/Payslip";
import { Notice, PageTitle } from "@/components/staff/ui";
import { PAY_RULES, isMonth, monthLabel, moneyOr0, qty, unexplainedExtra, type PayInputs } from "@/lib/payroll";
import { WARNINGS, loadPayMonth, shownHead, shownResult } from "@/lib/payroll-server";
import { requireStaff } from "@/lib/staff";
import { SHEET_STATUSES, addDays, periodLabel } from "@/lib/timesheet";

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
          </Link>
        ))}
        {row.profile && row.profile.rule !== "normal" && <span className="font-semibold">{PAY_RULES[row.profile.rule]}</span>}
        <span className="text-muted">Цагийн хөлс {qty(Math.round(r.hourly * 100) / 100)}₮</span>
      </section>

      {canEdit && (
        <ActionForm action={savePayInputs}>
          <input type="hidden" name="month" value={month} />
          <input type="hidden" name="worker_id" value={workerId} />
          <Panel title="Сарын сүүлийн цалинд нэмэх, хасах">
            <Grid>
              <Input label="Ээлжийн амралтын мөнгө" name="annual_leave" inputMode="decimal" defaultValue={v("annual_leave")} />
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
              <Input label="Хуваарьт ажиллах хоног" name="planned_days" inputMode="decimal" defaultValue={v("planned_days")} hint="Хоосон бол цаг бүртгэлийн фонд хоногийн нийлбэр. Нэмэгдлийг энэ хоногт харьцуулж бодно." />
              <Input label="Энгийн цаг" name="regular_hours" inputMode="decimal" defaultValue={v("regular_hours")} />
              <Input label="Илүү цаг" name="ot_hours" inputMode="decimal" defaultValue={v("ot_hours")} hint="Жолоочийн илүү цагийг энд" />
              <Input label="Шөнийн цаг" name="night_hours" inputMode="decimal" defaultValue={v("night_hours")} />
              <Input label="Баярын цаг" name="holiday_hours" inputMode="decimal" defaultValue={v("holiday_hours")} />
            </Grid>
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
