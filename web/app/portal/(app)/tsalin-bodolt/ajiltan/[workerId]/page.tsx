import { portal } from "@/lib/areas";
import { notFound, redirect } from "next/navigation";
import { savePayProfile } from "@/app/portal/payroll-actions";
import { Grid, Input, Panel, Select } from "@/components/admin/fields";
import { ActionForm, SubmitButton } from "@/components/staff/ActionForm";
import { Info, InfoGrid, PageTitle } from "@/components/staff/ui";
import { EMPTY_PROFILE, PAY_RULES, type PayProfile } from "@/lib/payroll";
import { requireStaff } from "@/lib/staff";
import { GROUPS, SCHEDULES, type Worker } from "@/lib/timesheet";

export const metadata = { title: "Ажилтны цалингийн мэдээлэл" };

type Props = { params: Promise<{ workerId: string }> };

/** Хувийг хүнд ойлгомжтой харуулна: 0.095 → "9.5" */
const asPct = (n: number | null | undefined) => (n == null ? "" : String(Math.round(n * 10000) / 100));

export default async function PayProfilePage({ params }: Props) {
  const { workerId } = await params;
  const { supabase, has } = await requireStaff();
  if (!has("accountant") && !has("hr")) redirect(portal());

  const [{ data: w }, { data: p }, { data: priv }] = await Promise.all([
    supabase.from("ts_workers").select("*").eq("id", workerId).maybeSingle<Worker>(),
    supabase.from("pay_profiles").select("*").eq("worker_id", workerId).maybeSingle<PayProfile>(),
    supabase.from("ts_worker_private").select("register_no").eq("worker_id", workerId).maybeSingle(),
  ]);
  if (!w) notFound();
  const v = { ...EMPTY_PROFILE, ...(p ?? {}) };

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title={w.full_name} back={portal("/tsalin-bodolt/ajiltan")} />

      <section className="rounded-card bg-white p-5">
        <InfoGrid>
          <Info label="Албан тушаал">{w.position}</Info>
          <Info label="Төрөл">{GROUPS[w.grp]}</Info>
          <Info label="Цагийн загвар">{SCHEDULES[w.schedule]}</Info>
          <Info label="Регистрийн дугаар">{priv?.register_no}</Info>
        </InfoGrid>
        <p className="mt-3 text-xs text-muted">Нэр, албан тушаал, төрөл, регистрийг &quot;Цаг бүртгэлийн тохиргоо&quot; хэсэгт хүний нөөц засна.</p>
      </section>

      <ActionForm action={savePayProfile}>
        <input type="hidden" name="worker_id" value={w.id} />
        <Panel title="Цалин, нэмэгдэл">
          <Grid>
            <Input label="Үндсэн цалин" name="base_salary" required inputMode="decimal" defaultValue={v.base_salary || ""} />
            <Input label="Ажлын байрны зэрэг" name="grade" defaultValue={v.grade} hint="Жишээ нь G5" />
            <Input label="Зэргийн нэмэгдэл, %" name="grade_pct" inputMode="decimal" defaultValue={asPct(v.grade_pct)} hint="4 гэвэл 4%" />
            <Input label="Бодь группт ажилд орсон огноо" name="hired_on" type="date" defaultValue={v.hired_on} hint="Удаан жилийн нэмэгдэл: 13 сараас 2%, 25-аас 4%, 37-оос 6%, 49-өөс 8%, 61-ээс 10%" />
            <Input label="Утасны лимит, сард" name="phone_limit" inputMode="decimal" defaultValue={v.phone_limit || ""} />
            <Input label="АРД тэтгэврийн хуримтлал, сард" name="ard" inputMode="decimal" defaultValue={v.ard || ""} />
            <Select
              label="Бодох журам"
              name="rule"
              defaultValue={v.rule}
              options={Object.entries(PAY_RULES).map(([value, label]) => ({ value, label }))}
              hint="Сул зогсолттой калмарын оператор, жолооч"
            />
          </Grid>
        </Panel>
        <Panel title="Нийгмийн даатгал, %">
          <Grid>
            <Input label="Ажилтан НД" name="shi_emp" inputMode="decimal" defaultValue={asPct(v.shi_emp)} />
            <Input label="Ажилтан ЭМД" name="hi_emp" inputMode="decimal" defaultValue={asPct(v.hi_emp)} />
            <Input label="Ажил олгогч НД" name="shi_er" inputMode="decimal" defaultValue={asPct(v.shi_er)} />
            <Input label="Ажил олгогч ЭМД" name="hi_er" inputMode="decimal" defaultValue={asPct(v.hi_er)} />
            <Input label="Ажил олгогч ҮОМШӨД" name="ui_er" inputMode="decimal" defaultValue={asPct(v.ui_er)} />
          </Grid>
        </Panel>
        <Panel title="Татвар, банк">
          <Grid>
            <Input label="Татвар төлөгчийн дугаар" name="taxpayer_no" defaultValue={v.taxpayer_no} />
            <Input label="Банк" name="bank" defaultValue={v.bank} />
            <Input label="Дансны дугаар" name="account_no" inputMode="numeric" defaultValue={v.account_no} />
            <Input label="Банкны файлын нэр (EMP_ID)" name="emp_code" defaultValue={v.emp_code} hint="Латинаар" />
          </Grid>
          <div className="flex flex-wrap gap-3">
            <SubmitButton>Хадгалах</SubmitButton>
          </div>
        </Panel>
      </ActionForm>
    </div>
  );
}
