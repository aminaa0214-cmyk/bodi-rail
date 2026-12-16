import Link from "next/link";
import { Panel } from "@/components/admin/fields";
import { Info, InfoGrid, Notice } from "@/components/staff/ui";
import { KIND_LABELS, monthLabel, type LeaveCalc } from "@/lib/annual-leave";
import { portal } from "@/lib/areas";
import { fmtDate } from "@/lib/staff";

export const fmt2 = (n?: number | null) =>
  n == null ? "—" : n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtDays = (n?: number | null) => (n == null ? "—" : Number.isInteger(n) ? String(n) : n.toFixed(2));

/** Ээлжийн амралтын цалингийн бодолтын жагсаалт */
export function LeaveCalcList({ calcs, title = "Ээлжийн амралтын цалингийн бодолт" }: { calcs: LeaveCalc[]; title?: string }) {
  return (
    <Panel title={title}>
      {calcs.length === 0 ? (
        <p className="text-sm text-muted">Бодолт алга.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line">
          {calcs.map((c) => (
            <li key={c.id}>
              <Link href={portal(`/amralt/bodolt/${c.id}`)} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 hover:bg-soft">
                <span className="flex flex-col">
                  <b className="text-navy">{monthLabel(c.month)}</b>
                  <span className="text-xs text-muted">
                    {c.kind === "settlement" ? KIND_LABELS.settlement : `${fmtDays(c.pay_days)} өдөр`}
                    {c.work_year_from && c.work_year_to ? ` · ажлын жил ${fmtDate(c.work_year_from)} – ${fmtDate(c.work_year_to)}` : ""}
                  </span>
                </span>
                <span className="text-right">
                  <b className="tabular-nums text-navy">{fmt2(c.paid ?? c.amount)}₮</b>
                  {c.paid == null && <span className="block text-xs text-[#9a5b00]">Цалингийн хуудсанд ороогүй</span>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

/** Нэг бодолт: Excel-ийн "Ээлжийн амралтын цалин бодолт" хуудастай ижил бүтэцтэй */
export function LeaveCalcView({ calc, name }: { calc: LeaveCalc; name: string }) {
  const c = calc;
  const hasPay = c.months.some((m) => m.pay != null && m.pay !== 0);
  return (
    <div className="flex flex-col gap-5">
      <Panel title={KIND_LABELS[c.kind]}>
        <InfoGrid>
          <Info label="Ажилтан">{name}</Info>
          <Info label="Албан тушаал">{c.position}</Info>
          <Info label="Ажилд орсон огноо">{fmtDate(c.hired_on)}</Info>
          <Info label="Олгосон цалингийн сар">{monthLabel(c.month)}</Info>
          <Info label="Ээлжийн амралт олгох ажлын жил">
            {c.work_year_from && c.work_year_to ? `${fmtDate(c.work_year_from)} – ${fmtDate(c.work_year_to)}` : "—"}
          </Info>
          <Info label="Улсад НДШ төлсөн хугацаа">{c.insured_months != null ? `${c.insured_months} сар` : "—"}</Info>
          <Info label="Амрах хоног">{fmtDays(c.base_days)}</Info>
          <Info label="Нэмэгдэх хоног">{fmtDays(c.extra_days)}</Info>
          <Info label="Нийт амрах хоног">{fmtDays(c.total_days)}</Info>
          <Info label="Бодож олгох хоног">{fmtDays(c.pay_days)}</Info>
        </InfoGrid>
        {c.note && <Notice tone="info">{c.note}</Notice>}
      </Panel>

      <Panel title="Дундаж цалингийн тооцоо">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-soft text-left text-xs text-muted">
              <tr>
                <th className="px-3 py-2 font-semibold">№</th>
                <th className="px-3 py-2 font-semibold">Ажилласан сар</th>
                <th className="px-3 py-2 text-right font-semibold">Бодогдсон цалин хөлс</th>
                <th className="px-3 py-2 text-right font-semibold">Ажилласан хоног</th>
              </tr>
            </thead>
            <tbody>
              {c.months.map((m, i) => (
                <tr key={i} className="border-t border-line">
                  <td className="px-3 py-2 tabular-nums">{i + 1}</td>
                  <td className="px-3 py-2">{m.label}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{m.pay == null ? "—" : fmt2(m.pay)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{fmtDays(m.days)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="font-semibold text-navy">
              <tr className="border-t-2 border-line">
                <td className="px-3 py-2" colSpan={2}>
                  Нийт дүн
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{hasPay ? fmt2(c.sum_pay) : "—"}</td>
                <td className="px-3 py-2 text-right tabular-nums">{fmtDays(c.sum_days)}</td>
              </tr>
              <tr className="border-t border-line">
                <td className="px-3 py-2" colSpan={2}>
                  Нэг өдрийн дундаж цалин
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{fmt2(c.daily)}</td>
                <td />
              </tr>
              <tr className="border-t border-line">
                <td className="px-3 py-2" colSpan={2}>
                  ЭА бодох хоног
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{fmtDays(c.pay_days)}</td>
                <td />
              </tr>
              <tr className="border-t border-line bg-sky">
                <td className="px-3 py-2" colSpan={2}>
                  {c.kind === "settlement" ? "Тооцооны дүн" : "Бодогдсон ЭА-н цалин"}
                </td>
                <td className="px-3 py-2 text-right tabular-nums">{fmt2(c.amount)}₮</td>
                <td />
              </tr>
              {c.paid != null && c.paid !== c.amount && (
                <tr className="border-t border-line">
                  <td className="px-3 py-2" colSpan={2}>
                    Цалингийн хуудсанд орсон
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{fmt2(c.paid)}₮</td>
                  <td />
                </tr>
              )}
            </tfoot>
          </table>
        </div>
        <p className="text-xs text-muted">
          Журмын 3.4: өмнөх ээлжийн амралтаас хойш ажилласан саруудын цалин хөлсний нийлбэрийг ажилласан өдрийн нийлбэрт хувааж нэг өдрийн дундаж цалинг
          гаргаад ээлжийн амралтын өдрөөр үржүүлнэ.
        </p>
      </Panel>
    </div>
  );
}
