import { saveWorker } from "@/app/portal/timesheet-actions";
import { Checkbox, Grid, Input, Panel, Select } from "@/components/admin/fields";
import { ActionForm, SubmitButton } from "@/components/staff/ActionForm";
import { CHAINS, CONTRACT_TYPES, ENTRY_BY, GROUPS, SCHEDULES, chainKey, type Worker } from "@/lib/timesheet";

/** Хүний нөөц: цаг бүртгэлийн ажилтны тохиргоо */
export function WorkerForm({
  worker,
  registerNo,
  instructors,
  accounts,
}: {
  worker?: Worker;
  registerNo?: string | null;
  instructors: Worker[];
  accounts: { user_id: string; full_name: string; email: string; linked: boolean }[];
}) {
  const chain = worker ? chainKey(worker.chain) : "office";
  return (
    <ActionForm action={saveWorker}>
      <input type="hidden" name="id" value={worker?.id ?? ""} />
      <Panel title="Ажилтан">
        <Grid>
          <Input label="Овог, нэр" name="full_name" required defaultValue={worker?.full_name} />
          <Input label="Албан тушаал" name="position" defaultValue={worker?.position} />
          <Input label="Регистрийн дугаар" name="register_no" defaultValue={registerNo} hint="Зөвхөн хүний нөөц харна. Excel экспортод ордог." />
          <Input label="Табелийн дугаар" name="tabel_no" defaultValue={worker?.tabel_no} hint="E000427. Машинч маршрут дээр 427 гэж бичихэд энэ ажилтан гарна." />
          <Input label="Эрэмбэ" name="sort_order" type="number" defaultValue={worker?.sort_order ?? 0} hint="Хүснэгтэд энэ дарааллаар харагдана" />
        </Grid>
      </Panel>

      <Panel title="Цагийн загвар">
        <Grid>
          <Select label="Төрөл" name="grp" defaultValue={worker?.grp ?? "office"} options={Object.entries(GROUPS).map(([value, label]) => ({ value, label }))} />
          <Select
            label="Урьдчилан бөглөх"
            name="schedule"
            defaultValue={worker?.schedule ?? "weekdays"}
            options={Object.entries(SCHEDULES).map(([value, label]) => ({ value, label }))}
          />
          <Input
            label="Ростерын өөрийн огноо"
            name="roster_anchor"
            type="date"
            defaultValue={worker?.roster_anchor}
            hint="Багийнхаас өөр өдөр явдаг бол сайт руу ирэх нэг өдрийг бичнэ. Хоосон бол багийн (Сайт-A/Б) огноо."
          />
        </Grid>
        <Checkbox label="Ирсэн, явсан цагийг бүртгэнэ" name="track_times" defaultChecked={worker?.track_times} hint="жолооч" />
        <Checkbox
          label="Шөнийн цагийг гараар оруулна"
          name="night_manual"
          defaultChecked={worker?.night_manual}
          hint="маршрутгүй ч шөнө ажилладаг (чингэлэг өргөгчийн оператор). Бусдын шөнийн цаг маршрутаас автоматаар бодогдоно."
        />
      </Panel>

      <Panel title="Хөдөлмөрийн гэрээ">
        <Grid>
          <Select
            label="Гэрээний төрөл"
            name="contract_type"
            defaultValue={worker?.contract_type ?? "indefinite"}
            options={Object.entries(CONTRACT_TYPES).map(([value, label]) => ({ value, label }))}
          />
          <Input label="Анх эхэлсэн өдөр" name="contract_start" type="date" defaultValue={worker?.contract_start} hint="Хугацаатай бол. Сунгалт бүрт өөрчлөхгүй." />
          <Input label="Дуусах өдөр" name="contract_end" type="date" defaultValue={worker?.contract_end} hint="Хугацаатай бол заавал" />
        </Grid>
        <p className="mt-2 text-xs text-muted">
          ХТХ 50.1: хөдөлмөрийн гэрээ хугацаагүй байна. Хугацаатай гэрээ зөвхөн туршилт, улирлын, түр эзгүй ажилтныг орлох, түр ажил зэрэг үндэслэлтэй.
          50.3: хугацаа дуусахад мэдэгдээгүй, ажилтан үргэлжлүүлэн ажилласан бол гэрээ ижил хугацаагаар сунгагдсанд тооцогдоно.
          50.4: нийт хугацаа 2 жилээс хэтэрвэл хугацаагүй гэрээнд тооцогдоно. Дуусахаас 30, 14, 7 хоногийн өмнө хүний нөөцөд мэдэгдэл очно.
        </p>
      </Panel>

      <Panel title="Хүүхэд асрах чөлөө">
        <Grid>
          <Input label="Эхэлсэн өдөр" name="childcare_from" type="date" defaultValue={worker?.childcare_from} hint="Мэдэхгүй бол хоосон үлдээнэ" />
          <Input
            label="Дуусах өдөр"
            name="childcare_until"
            type="date"
            defaultValue={worker?.childcare_until}
            hint="Хүүхэд 3 нас хүрэх өдөр. Эрт ажилдаа орвол ажилд орохын өмнөх өдрийг бичнэ."
          />
        </Grid>
        <p className="mt-2 text-xs text-muted">
          Чөлөөтэй өдрүүд цаг бүртгэлд PL гэж бөглөгдөнө. Сар бүтэн чөлөөтэй бол цалин олгохгүй, ажил олгогчийн НДШ-ийг хөдөлмөрийн хөлсний доод хэмжээгээр бодно.
        </p>
      </Panel>

      <Panel title="Оруулах, батлах">
        <Grid>
          <Select label="Цаг оруулагч" name="entry_by" defaultValue={worker?.entry_by ?? "self"} options={Object.entries(ENTRY_BY).map(([value, label]) => ({ value, label }))} />
          <Select
            label="Хариуцсан зааварлагч"
            name="instructor_id"
            defaultValue={worker?.instructor_id ?? ""}
            hint="Цаг оруулагч нь зааварлагч бол сонгоно"
            options={[{ value: "", label: "—" }, ...instructors.filter((i) => i.id !== worker?.id).map((i) => ({ value: i.id, label: i.full_name }))]}
          />
          <Select
            label="Батлах урсгал"
            name="chain"
            full
            defaultValue={chain ? CHAINS[chain].chain.join(",") : worker?.chain.join(",")}
            options={Object.values(CHAINS).map((c) => ({ value: c.chain.join(","), label: c.label }))}
          />
          <Select
            label="Нэвтрэх бүртгэл"
            name="user_id"
            full
            defaultValue={worker?.user_id ?? ""}
            hint="Ажилтан өөрөө эсвэл зааварлагчаар цаг оруулах бол порталын нэвтрэх бүртгэлтэй холбоно."
            options={[
              { value: "", label: "Холбоогүй (нэвтрэхгүй)" },
              ...accounts
                .filter((a) => !a.linked || a.user_id === worker?.user_id)
                .map((a) => ({ value: a.user_id, label: `${a.full_name} (${a.email})` })),
            ]}
          />
        </Grid>
        <Checkbox label="Идэвхтэй" name="is_active" defaultChecked={worker?.is_active ?? true} hint="ажиллаагүй үед унтраавал хүснэгтэд гарахгүй" />
      </Panel>

      <div>
        <SubmitButton>Хадгалах</SubmitButton>
      </div>
    </ActionForm>
  );
}
