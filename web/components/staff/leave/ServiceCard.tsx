import { saveService, uploadNdsh } from "@/app/portal/leave-actions";
import { FileInput, Grid, Input, Panel, Select } from "@/components/admin/fields";
import { ActionForm, SubmitButton } from "@/components/staff/ActionForm";
import { Info, InfoGrid, Notice } from "@/components/staff/ui";
import { BASE_DAYS, CONDITIONS, currentMonths, entitlement, yearsMonths, ymLabel, type ServiceRow } from "@/lib/annual-leave";
import { fmtDate } from "@/lib/staff";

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
            {s.statement_date
              ? `НДШ лавлагаа ${fmtDate(s.statement_date)}: ${s.insured_months} сар` +
                (months.added ? `, түүнээс хойш ${months.added} сар нэмж тооцов` : "") +
                (s.uploaded_by_self ? " · ажилтан өөрөө оруулсан" : " · хүний нөөц оруулсан")
              : `Хүний нөөц гараар оруулсан: ${s.insured_months} сар`}
            {s.voluntary_months ? `\nСайн дурын даатгал ${s.voluntary_months} сар: ажилласан хугацаанд тооцоогүй.` : ""}
          </Info>
        </InfoGrid>
      )}

      {s.history.length > 0 && (
        <details className="rounded-[10px] border border-line">
          <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-navy">Ажилласан байгууллагууд ({s.history.length})</summary>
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
            <Input
              label="Улсад ажилласан сар"
              name="insured_months"
              type="number"
              defaultValue={s.insured_months ?? ""}
              hint="Лавлагаа оруулахад автоматаар бөглөгдөнө. Шаардлагатай бол гараар засна."
            />
          </Grid>
          <p className="text-xs text-muted">
            Хэвийн бус нөхцөлд нэмэгдэл амралт: 6–10 жил 5, 11–15 жил 7, 16–20 жил 9, 21–25 жил 12, 26–31 жил 15, 32-оос дээш 18 өдөр (хэвийн нөхцөлд 3, 5, 7,
            9, 11, 14).
          </p>
          <div>
            <SubmitButton>Хадгалах</SubmitButton>
          </div>
        </ActionForm>
      )}
    </Panel>
  );
}
