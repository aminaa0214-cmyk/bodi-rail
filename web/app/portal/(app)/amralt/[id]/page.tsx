import { portal } from "@/lib/areas";
import { notFound } from "next/navigation";
import { cancelLeave, decideLeave } from "@/app/portal/actions";
import { Panel } from "@/components/admin/fields";
import { control } from "@/components/forms/Field";
import { ActionForm, SubmitButton } from "@/components/staff/ActionForm";
import { Notice, PageTitle, StatusPill } from "@/components/staff/ui";
import { CONDITIONS, extraDays, loadLeaveHistory, loadServiceFor } from "@/lib/annual-leave";
import { cn } from "@/lib/cn";
import { LEAVE_MODES, LEAVE_PAY, LEAVE_STATUSES, leaveEligibility, payAfterLeaveStart, payMonthLabel, type LeaveRow } from "@/lib/leave";
import { fmtDate, fmtDateTime, requireStaff, staffNames } from "@/lib/staff";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> };

export default async function LeaveDetailPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { saved } = await searchParams;
  const { supabase, me, has } = await requireStaff();

  const [{ data: row }, names] = await Promise.all([
    supabase.from("leave_requests").select("*").eq("id", id).maybeSingle<LeaveRow>(),
    staffNames(supabase),
  ]);
  if (!row) notFound();

  // Хүний нөөцийн шийдвэрт: нэмэгдэл амралтын өдрийг өргөдлийн ажилласан хугацаа, хөдөлмөрийн нөхцөлөөр санал болгоно (журмын 2.13)
  const deciding = row.status === "pending" && has("hr");
  const serviceTotal = row.service_years != null || row.service_months != null ? (row.service_years ?? 0) * 12 + (row.service_months ?? 0) : null;
  const condition = deciding ? ((await loadServiceFor(supabase, row.user_id)).service?.condition ?? "normal") : "normal";
  const suggestedExtra = serviceTotal != null ? extraDays(serviceTotal, condition) : null;
  // Эрх үүссэн эсэх (6 сар), ажлын жилд 1 удаа: анхааруулга
  const elig = deciding
    ? leaveEligibility(
        row.hired_on,
        await loadLeaveHistory(supabase, { userId: row.user_id }, { requestId: row.id }),
        row.segments.map((s) => s.from).filter(Boolean).sort()[0] ?? row.created_at.slice(0, 10),
        row.year_from ? { from: row.year_from, to: row.year_to ?? "" } : undefined,
      )
    : null;

  const segments =
    row.mode === "none" ? "" : row.segments.map((s, i) => `${i + 1}. ${fmtDate(s.from)} – ${fmtDate(s.to)} (${s.days} өдөр)`).join("\n");

  // Хөдөлмөрийн дотоод журмын 3-р хавсралтын мөрүүд
  const sheet: [string, React.ReactNode][] = [
    ["1. Хэлтэс, нэгжийн нэр", row.department],
    ["2. Албан тушаал", row.position],
    ["3. Ажилтны овог, нэр", row.full_name],
    ["4. Ажилд орсон огноо", fmtDate(row.hired_on)],
    ["5. Ээлжийн амралт олгох ажлын жил", row.year_from || row.year_to ? `${fmtDate(row.year_from)} – ${fmtDate(row.year_to)}` : null],
    [
      "6. Улсад ажилласан жил",
      row.service_years != null || row.service_months != null
        ? `${row.service_years ?? 0} жил ${row.service_months ?? 0} сар${row.service_auto ? "\nБүртгэлээс автоматаар (НДШ лавлагаа, 1990 оноос өмнөх хугацаа)" : row.service_auto === false ? "\nАжилтан өөрөө бичсэн" : ""}`
        : null,
    ],
    ["7. Нэмэгдэл амралтын өдөр", row.extra_days != null ? `${row.extra_days} ажлын өдөр` : null],
    ["8. Нийт амрах ажлын өдөр", row.mode === "none" ? null : `${row.total_days} ажлын өдөр`],
    ["9. Амрах хэлбэр", `${LEAVE_MODES[row.mode].label}${segments ? `\n${segments}` : ""}`],
    ["10. Орлон ажиллах ажилтан", row.substitute],
    [
      "11. Зөвшөөрсөн",
      row.decided_by && row.status !== "cancelled" ? `${names[row.decided_by] ?? "—"} · ${fmtDateTime(row.decided_at)}` : null,
    ],
    [
      "12. Тусгай тэмдэглэл",
      [
        row.note,
        row.pay_month
          ? `Амралтын мөнгө: ${payMonthLabel(row.pay_month)}тай бодуулах (ажлын жилд 1 удаа, бүтнээр)`
          : row.pay && row.pay !== "regular"
            ? `Амралтын мөнгө: ${LEAVE_PAY[row.pay]}${row.pay_date ? ` (${fmtDate(row.pay_date)})` : ""}`
            : null,
      ]
        .filter(Boolean)
        .join("\n"),
    ],
    ["Шийдвэрийн тайлбар", row.decision_note],
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title={row.full_name} back={portal("/amralt")}>
        <StatusPill {...LEAVE_STATUSES[row.status]} />
      </PageTitle>
      <p className="-mt-3 text-sm text-muted">Илгээсэн {fmtDateTime(row.created_at)}</p>
      {saved && <Notice>Өргөдөл илгээгдлээ. Шийдвэр гармагц энд харагдана.</Notice>}

      <Panel title="Ээлжийн амралт олгохыг хүссэн өргөдөл">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[420px] border-collapse text-sm">
            <tbody>
              {sheet.map(([label, value]) => (
                <tr key={label}>
                  <th className="w-[42%] border border-ph bg-soft px-3 py-2.5 text-left align-top font-semibold text-muted">{label}</th>
                  <td className="border border-ph px-3 py-2.5 align-top whitespace-pre-line text-navy tabular-nums">{value || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      {deciding && (
        <ActionForm action={decideLeave} className="rounded-card border-2 border-blue bg-white p-5 md:p-7">
          <input type="hidden" name="id" value={row.id} />
          <h2 className="text-lg font-extrabold text-navy">Шийдвэр</h2>
          {elig?.warnings.map((w) => (
            <Notice key={w} tone="error">
              {w}
            </Notice>
          ))}
          {payAfterLeaveStart(row.pay_month, row.segments) && (
            <Notice tone="info">
              Амралт {fmtDate(row.segments.map((s) => s.from).sort()[0])}-нд эхэлж байхад мөнгө нь {payMonthLabel(row.pay_month!)}тай олгогдохоор байна.
              А/191 журмын 3.1-д амралтын цалинг амралт эдлэхээс өмнө олгоно гэсэн тул ажилтантай тохирно уу.
            </Notice>
          )}
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,220px),1fr))] gap-4">
            <label className="flex flex-col gap-2 text-sm font-semibold">
              Нэмэгдэл амралтын өдөр
              <input name="extra_days" type="number" min="0" inputMode="numeric" defaultValue={suggestedExtra ?? ""} className={control} />
              {suggestedExtra != null && (
                <span className="text-xs font-normal text-muted">
                  {serviceTotal} сар, {CONDITIONS[condition].toLowerCase()}: журмын 2.13-аар {suggestedExtra} өдөр. Шаардлагатай бол засна.
                </span>
              )}
            </label>
          </div>
          <label className="flex flex-col gap-2 text-sm font-semibold">
            Тайлбар
            <textarea name="note" rows={3} placeholder="Жишээ: 12.05-ны цалин дээр бодуулна. Татгалзвал шалтгааныг бичнэ." className={cn(control, "resize-y py-3")} />
          </label>
          <div className="flex flex-wrap gap-3">
            <SubmitButton value="approved" tone="ok">
              Зөвшөөрөх
            </SubmitButton>
            <SubmitButton value="rejected" tone="danger">
              Татгалзах
            </SubmitButton>
          </div>
        </ActionForm>
      )}

      {row.status === "pending" && row.user_id === me.user_id && (
        <ActionForm action={cancelLeave} className="rounded-card border border-ph bg-white p-5">
          <input type="hidden" name="id" value={row.id} />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm text-muted">Шийдвэр гараагүй байгаа тул өргөдлөө цуцлах боломжтой.</span>
            <SubmitButton value="cancel" tone="danger" skipValidation>
              Өргөдлийг цуцлах
            </SubmitButton>
          </div>
        </ActionForm>
      )}
    </div>
  );
}
