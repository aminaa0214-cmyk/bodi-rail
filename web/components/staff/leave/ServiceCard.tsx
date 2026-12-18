import { saveService, uploadNdsh } from "@/app/portal/leave-actions";
import { FileInput, Grid, Input, Panel, Select } from "@/components/admin/fields";
import { ActionForm, SubmitButton } from "@/components/staff/ActionForm";
import { Info, InfoGrid, Notice } from "@/components/staff/ui";
import {
  BASE_DAYS,
  CONDITIONS,
  PRIOR_BEFORE_YEAR,
  currentMonths,
  entitlement,
  serviceSourceLines,
  yearsMonths,
  ymLabel,
  type ServiceRow,
} from "@/lib/annual-leave";

/**
 * Ээлжийн амралтын эрх: улсад ажилласан хугацаа (НДШ лавлагаанаас), хөдөлмөрийн нөхцөл, амрах хоног.
 * canUpload: ажилтан өөрөө эсвэл хүний нөөц лавлагаа оруулна. canEdit: хүний нөөц нөхцөл, хоногийг засна.
 */
export function ServiceCard({
  workerId,
  service,
  active,
  canUpload,
  canEdit,
}: {
  workerId: string;
  service: ServiceRow | null;
  active: boolean;
  canUpload: boolean;
  canEdit: boolean;
}) {
  const s: ServiceRow = service ?? {
    worker_id: workerId,
    condition: "normal",
    base_days: BASE_DAYS,
    insured_months: null,
    voluntary_months: null,
    statement_date: null,
    first_ym: null,
    last_ym: null,
    history: [],
    uploaded_by_self: false,
    uploaded_at: null,
  };
  const months = currentMonths(s, active);
  const ent = months ? entitlement(s, months.total) : null;
  const prior = Number(s.prior_months) || 0;

  return (
    <Panel title="Ээлжийн амралтын эрх">
      {!months ? (
        <Notice tone="info">
          Улсад ажилласан хугацаа бүртгэгдээгүй байна. НДШ төлөлтийн лавлагаагаа оруулбал ажилласан жил, ээлжийн нэмэгдэл амралтын хоног автоматаар
          тооцогдоно.
        </Notice>
      ) : (
        <InfoGrid>
          <Info label="Улсад ажилласан хугацаа">
            {yearsMonths(months.total)} ({months.total} сар)
          </Info>
          <Info label="Хөдөлмөрийн нөхцөл">{CONDITIONS[s.condition]}</Info>
          <Info label="Ээлжийн амралт (ажлын өдөр)">
            {ent!.total} = үндсэн {ent!.base} + нэмэгдэл {ent!.extra}
          </Info>
          <Info label="Дараагийн шат">{ent!.next ? `${ent!.next.inMonths} сарын дараа нэмэгдэл ${ent!.next.days} өдөр болно` : "Хамгийн дээд шат"}</Info>
          <Info label="Эх сурвалж" full>
            {serviceSourceLines(s, months).join("\n")}
          </Info>
        </InfoGrid>
      )}

      {s.history.length > 0 && (
        <details className="rounded-[10px] border border-line">
          <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-navy">
            Ажилласан байгууллагууд ({s.history.length}){s.source === "manual" ? " · сүүлийн PDF лавлагаанаас" : ""}
          </summary>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-soft text-left text-xs text-muted">
                <tr>
                  <th className="px-4 py-2 font-semibold">Ажил олгогч</th>
                  <th className="px-4 py-2 font-semibold">Хугацаа</th>
                  <th className="px-4 py-2 text-right font-semibold">Сар</th>
                </tr>
              </thead>
              <tbody>
                {s.history.map((h, i) => (
                  <tr key={i} className="border-t border-line">
                    <td className="px-4 py-2 text-navy">
                      {h.employer}
                      {h.voluntary && <span className="ml-2 text-xs text-muted">(тооцоогүй)</span>}
                    </td>
                    <td className="px-4 py-2 whitespace-nowrap tabular-nums">
                      {ymLabel(h.from)} – {ymLabel(h.to)}
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums">{h.months}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}

      {canUpload && (
        <ActionForm action={uploadNdsh} className="gap-3">
          <input type="hidden" name="worker_id" value={workerId} />
          <FileInput
            label={months ? "Шинэ лавлагаа оруулах" : "НДШ төлөлтийн лавлагаа (PDF)"}
            name="file"
            accept="application/pdf"
            required
            hint="e-Mongolia → Нийгмийн даатгал → «НДШ төлөлтийн лавлагаа» PDF. Файл хадгалагдахгүй: зөвхөн шимтгэл төлсөн сар, ажил олгогчийн түүхийг уншина. Регистр таарах ёстой."
          />
          <div>
            <SubmitButton tone="ghost">Лавлагаа оруулах</SubmitButton>
          </div>
        </ActionForm>
      )}

      {canEdit && (
        <ActionForm action={saveService} className="gap-3 border-t border-line pt-4">
          <input type="hidden" name="worker_id" value={workerId} />
          <Grid>
            <Select
              label="Хөдөлмөрийн нөхцөл"
              name="condition"
              defaultValue={s.condition}
              options={Object.entries(CONDITIONS).map(([value, label]) => ({ value, label }))}
            />
            <Input
              label="Үндсэн амралт (ажлын өдөр)"
              name="base_days"
              type="number"
              defaultValue={s.base_days ?? BASE_DAYS}
              hint="Хуулиар 15. 18 нас хүрээгүй, хөгжлийн бэрхшээлтэй бол 20."
            />
          </Grid>
          <p className="text-xs text-muted">
            Хэвийн бус нөхцөлд нэмэгдэл амралт: 6–10 жил 5, 11–15 жил 7, 16–20 жил 9, 21–25 жил 12, 26–31 жил 15, 32-оос дээш 18 өдөр (хэвийн нөхцөлд 3, 5, 7,
            9, 11, 14).
          </p>

          <div className="flex flex-col gap-1 border-t border-line pt-4">
            <h3 className="font-bold text-navy">НДШ лавлагааны мэдээлэл: гараар оруулах</h3>
            <p className="text-xs text-muted">
              PDF лавлагаа оруулахад автоматаар бөглөгдөнө. PDF уншигдахгүй эсвэл цаасан лавлагаа ирүүлсэн бол баримтыг үндэслэн гараар оруулна.
            </p>
          </div>
          <Grid>
            <Input label="Шимтгэл төлсөн сар (нийт)" name="insured_months" type="number" min={0} max={900} defaultValue={s.insured_months ?? ""} />
            <Input label="Лавлагааны огноо" name="statement_date" type="date" defaultValue={s.statement_date ?? ""} />
            <Input
              label="Сүүлд шимтгэл төлсөн сар"
              name="last_ym"
              type="month"
              defaultValue={s.last_ym ?? ""}
              hint="Түүнээс хойш манайд ажилласан сарыг автоматаар нэмнэ."
            />
            <Input
              label="Баримт"
              name="manual_note"
              full
              maxLength={500}
              defaultValue={s.source === "manual" ? (s.manual_note ?? "") : ""}
              placeholder="Жишээ: e-Mongolia лавлагаа №…, 2026.12.18"
              hint="Гараар өөрчилсөн үед заавал бичнэ."
            />
          </Grid>

          <div className="flex flex-col gap-1 border-t border-line pt-4">
            <h3 className="font-bold text-navy">{PRIOR_BEFORE_YEAR} оноос өмнөх ажилласан хугацаа</h3>
            <p className="text-xs text-muted">
              НДШ-ийн цахим лавлагаанд ордоггүй. Хөдөлмөрийн дэвтэр, нийгмийн даатгалын дэвтэр зэрэг баримтаар оруулна. Улсад ажилласан хугацаанд нэмж
              тооцогдоно.
            </p>
          </div>
          <Grid>
            <Input label="Жил" name="prior_years" type="number" min={0} max={50} defaultValue={prior ? Math.floor(prior / 12) : ""} />
            <Input label="Сар" name="prior_months" type="number" min={0} max={11} defaultValue={prior ? prior % 12 : ""} />
            <Input
              label="Баримт"
              name="prior_note"
              full
              maxLength={500}
              defaultValue={s.prior_note ?? ""}
              placeholder="Жишээ: Хөдөлмөрийн дэвтэр №…, 1984–1990 «…» үйлдвэр"
              hint="Хугацаа оруулсан бол заавал бичнэ."
            />
          </Grid>
          <div>
            <SubmitButton>Хадгалах</SubmitButton>
          </div>
        </ActionForm>
      )}
    </Panel>
  );
}
