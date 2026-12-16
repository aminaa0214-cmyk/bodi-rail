import { portal } from "@/lib/areas";
import { notFound, redirect } from "next/navigation";
import { savePayProfile } from "@/app/portal/payroll-actions";
import { Grid, Input, Panel, Select } from "@/components/admin/fields";
import { ActionForm, SubmitButton } from "@/components/staff/ActionForm";
import { Info, InfoGrid, PageTitle } from "@/components/staff/ui";
import { EMPTY_PROFILE, PAY_RULES, money, pct, type PayAccount, type PayProfile } from "@/lib/payroll";
import { loadPayAccounts } from "@/lib/payroll-server";
import { requireStaff } from "@/lib/staff";
import { GROUPS, SCHEDULES, type Worker } from "@/lib/timesheet";

export const metadata = { title: "Ажилтны цалингийн мэдээлэл" };

type Props = { params: Promise<{ workerId: string }> };

/** Хувийг хүнд ойлгомжтой харуулна: 0.095 → "9.5" */
const asPct = (n: number | null | undefined) => (n == null ? "" : String(Math.round(n * 10000) / 100));

/** Хүний нөөц засна; нягтлан зөвхөн харна. Дансыг ажилтан өөрөө оруулсан бол хүний нөөц солихгүй. */
export default async function PayProfilePage({ params }: Props) {
  const { workerId } = await params;
  const { supabase, has } = await requireStaff();
  if (!has("accountant") && !has("hr")) redirect(portal());
  const canEdit = has("hr");

  const [{ data: w }, { data: p }, { data: priv }, accounts] = await Promise.all([
    supabase.from("ts_workers").select("*").eq("id", workerId).maybeSingle<Worker>(),
    supabase.from("pay_profiles").select("*").eq("worker_id", workerId).maybeSingle<PayProfile>(),
    supabase.from("ts_worker_private").select("register_no").eq("worker_id", workerId).maybeSingle(),
    loadPayAccounts(supabase),
  ]);
  if (!w) notFound();
  const v = { ...EMPTY_PROFILE, ...(p ?? {}) };
  const account = accounts.get(w.id);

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
        <p className="mt-3 text-xs text-muted">Нэр, албан тушаал, төрөл, регистрийг &quot;Цаг бүртгэл эрхийн тохиргоо&quot; хэсэгт хүний нөөц засна.</p>
      </section>

      {canEdit ? <EditForm w={w} v={v} account={account} /> : <ReadOnly v={v} account={account} />}
    </div>
  );
}

type Values = Omit<PayProfile, "worker_id">;

function EditForm({ w, v, account }: { w: Worker; v: Values; account?: PayAccount }) {
  return (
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
      <Panel title="Татвар">
        <Grid>
          <Input label="Татвар төлөгчийн дугаар" name="taxpayer_no" defaultValue={v.taxpayer_no} />
          <Input label="Банкны файлын нэр (EMP_ID)" name="emp_code" defaultValue={v.emp_code} hint="Латинаар" />
        </Grid>
      </Panel>
      <Panel title="Цалингийн данс">
        {account?.by_self ? (
          <>
            <InfoGrid>
              <Info label="Банк">{account.bank}</Info>
              <Info label="Дансны дугаар">{account.account_no}</Info>
            </InfoGrid>
            <p className="-mt-2 text-xs text-muted">Ажилтан өөрөө &quot;Хувийн мэдээлэл&quot; хэсэгт оруулсан. Солих бол ажилтан өөрөө солино.</p>
          </>
        ) : (
          <>
            <Grid>
              <Input label="Банк" name="bank" defaultValue={v.bank} />
              <Input label="Дансны дугаар" name="account_no" inputMode="numeric" defaultValue={v.account_no} />
            </Grid>
            <p className="-mt-2 text-xs text-muted">
              Ажилтан дансаа оруулаагүй тул хүний нөөц оруулж болно. Ажилтан дараа нь &quot;Хувийн мэдээлэл&quot; хэсэгт оруулбал тэр данс ашиглагдана.
            </p>
          </>
        )}
        <div className="flex flex-wrap gap-3">
          <SubmitButton>Хадгалах</SubmitButton>
        </div>
      </Panel>
    </ActionForm>
  );
}

function ReadOnly({ v, account }: { v: Values; account?: PayAccount }) {
  return (
    <>
      <Panel title="Цалин, нэмэгдэл">
        <InfoGrid>
          <Info label="Үндсэн цалин">{v.base_salary ? money(v.base_salary) : null}</Info>
          <Info label="Ажлын байрны зэрэг">{[v.grade, v.grade_pct ? pct(v.grade_pct) : ""].filter(Boolean).join(" ")}</Info>
          <Info label="Бодь группт ажилд орсон огноо">{v.hired_on}</Info>
          <Info label="Утасны лимит, сард">{v.phone_limit ? money(v.phone_limit) : null}</Info>
          <Info label="АРД тэтгэврийн хуримтлал, сард">{v.ard ? money(v.ard) : null}</Info>
          <Info label="Бодох журам">{PAY_RULES[v.rule]}</Info>
        </InfoGrid>
      </Panel>
      <Panel title="Нийгмийн даатгал">
        <InfoGrid>
          <Info label="Ажилтан НД">{pct(v.shi_emp)}</Info>
          <Info label="Ажилтан ЭМД">{pct(v.hi_emp)}</Info>
          <Info label="Ажил олгогч НД">{pct(v.shi_er)}</Info>
          <Info label="Ажил олгогч ЭМД">{pct(v.hi_er)}</Info>
          <Info label="Ажил олгогч ҮОМШӨД">{pct(v.ui_er)}</Info>
        </InfoGrid>
      </Panel>
      <Panel title="Татвар, данс">
        <InfoGrid>
          <Info label="Татвар төлөгчийн дугаар">{v.taxpayer_no}</Info>
          <Info label="Банкны файлын нэр (EMP_ID)">{v.emp_code}</Info>
          <Info label="Банк">{account ? account.bank : v.bank}</Info>
          <Info label="Дансны дугаар">{account ? account.account_no : v.account_no}</Info>
        </InfoGrid>
        {account?.account_no && <p className="-mt-2 text-xs text-muted">{account.by_self ? "Дансыг ажилтан өөрөө оруулсан." : "Дансыг хүний нөөц оруулсан."}</p>}
      </Panel>
      <p className="text-sm text-muted">Цалингийн мэдээллийг хүний нөөц засна. Алдаатай бол хүний нөөцөд хандана уу.</p>
    </>
  );
}
