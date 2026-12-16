import { LogoSymbol } from "@/components/brand/Logo";
import { money, monthEnd, qty, type PayResult, type PayslipHead } from "@/lib/payroll";
import { fmtDate } from "@/lib/staff";
import { GROUPS } from "@/lib/timesheet";

/**
 * Цалингийн хуудас ("PaySlip to email" загвар). Хэвлэх, PDF болгоход A4 хуудсанд багтана.
 * head, result нь батлах үед хадгалсан утга тул дараа нь мэдээлэл өөрчлөгдсөн ч хуудас өөрчлөгдөхгүй.
 */
export function Payslip({ month, head, r }: { month: string; head: PayslipHead; r: PayResult }) {
  const earnings: Row[] = [
    { mn: "Хээрийн нэмэгдэл", en: "Kheeriin Nemegdel", days: r.fieldDays, total: r.field },
    { mn: "Энгийн цагийн цалин", en: "Regular Time Salary", hours: r.regularHours, total: r.regular },
    { mn: "Илүү цагийн цалин", en: "Over Time Salary", hours: r.otHours, total: r.ot },
    { mn: "Шөнө цагийн цалин", en: "Night Shift Salary", hours: r.nightHours, total: r.night },
    { mn: "Нийтээр амрах баяр ёслолын өдөр ажилласан илүү цагийн цалин", en: "Holiday Salary", hours: r.holidayHours, total: r.holiday },
    { mn: "Хоол, унаа", en: "Meal and Transportation", days: r.mealDays, total: r.meal },
    { mn: "Удаан жилийн нэмэгдэл", en: "Work Age Benefit", months: r.workAge ? r.workMonths : 0, total: r.workAge },
    { mn: "Зэргийн нэмэгдэл", en: "Grade Benefit", total: r.grade },
    { mn: "Халуун хүйтний нэмэгдэл", en: "Weather Benefit", total: r.weather },
    { mn: "Утасны лимит", en: "Phone limit", total: r.phone },
    ...(r.idle ? [{ mn: "Сул зогсолтын олговор (60%)", en: "Idle Time Pay", total: r.idle }] : []),
    { mn: "Бусад нэмэгдэл", en: "Other Addition", total: r.otherAddition },
    { mn: "Бодогдсон цалин", en: "Calculated Salary", total: r.calculated, bold: true },
    { mn: "Ээлжийн амралт", en: "Annual Leave", total: r.annualLeave },
    { mn: "Улирлын урамшуулал", en: "KPI", total: r.kpi },
  ];
  const deductions: Row[] = [
    { mn: "НДШ", en: "SHI", total: r.shi },
    { mn: "ХХОАТ Хөнгөлөлт", en: "P.I.T relief", total: r.pitRelief },
    { mn: "ХХОАТ тооц", en: "P.I.T Calc", total: r.pit },
    { mn: "Урьдчилгаа цалин", en: "Advance Salary", total: r.advance },
    { mn: "АРД тэтгэврийн хуримтлал", en: "ARD pension", total: r.ard },
    { mn: "Бусад суутгал", en: "Other Deductions", total: r.otherDeduction },
    { mn: "Тэтгэмж", en: "Sick Leave Allowance", total: r.sickAllowance },
    ...(r.extra ? [{ mn: r.extraNote ? `Бусад олголт: ${r.extraNote}` : "Бусад олголт", en: "Other Payment", total: r.extra }] : []),
  ];

  return (
    <article className="payslip mx-auto flex w-full max-w-[800px] flex-col gap-5 bg-white p-6 text-[13px] text-black md:p-10 print:max-w-none print:p-0 print:text-[11px]">
      <header className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-2 text-[#1f6fb2]">
          <LogoSymbol className="h-9 w-auto" />
          <span className="text-lg font-extrabold tracking-wide">“БОДЬ РЭЙЛ” ХХК</span>
        </div>
        <div className="text-right">
          <b>
            Хамрах хугацаа/ <i className="text-[#4a86c5]">Duration:</i>
          </b>
          <div className="tabular-nums">
            {month} ~ {monthEnd(month)}
          </div>
        </div>
      </header>

      <h1 className="text-center text-lg font-extrabold">
        ЦАЛИНГИЙН ХҮСНЭГТ/ <i className="text-[#4a86c5]">PAYSLIP</i>
      </h1>

      <table className={table}>
        <tbody>
          <tr>
            <Cell label="Нэр" en="Name" colSpan={2}>
              <b>
                <i>{head.name}</i>
              </b>
            </Cell>
            <Cell label="Албан тушаал" en="Position" colSpan={2}>
              {head.position}
            </Cell>
          </tr>
          <tr>
            <Th mn="Ажилтны Регистерийн дугаар" en="Registration No" />
            <td className={td}>{head.register_no}</td>
            <Th mn="Татвар төлөгчийн дугаар" en="Taxpayer No" />
            <td className={td}>{head.taxpayer_no}</td>
          </tr>
          <tr>
            <Th mn="Ажиллах ангилал" en="Type" />
            <td className={td}>{GROUPS[head.group] ?? head.group}</td>
            <Th mn="Ажилд орсон огноо" en="Mobilized date" />
            <td className={td}>{head.hired_on ? fmtDate(head.hired_on) : ""}</td>
          </tr>
        </tbody>
      </table>

      <table className={table}>
        <tbody>
          <tr>
            <Cell label="Үндсэн цалин" en="Base Rate">
              {money(r.base)}
            </Cell>
            <Cell label="Цалингийн төрөл" en="Salary type">
              Сарын сүүл
            </Cell>
          </tr>
          <tr>
            <Cell label="Сарын фонд хоног" en="Work Days">
              {qty(r.fundDays)}
            </Cell>
            <Cell label="Хуваарьт ажиллах хоног" en="Planned Work Days">
              {qty(r.plannedDays)}
            </Cell>
          </tr>
          <tr>
            <Cell label="Сарын фонд цаг" en="Work Hours">
              {qty(r.fundHours)}
            </Cell>
            <Cell label="Ажилласан хоног" en="Worked Days">
              {qty(r.workedDays)}
            </Cell>
          </tr>
        </tbody>
      </table>

      <table className={table}>
        <thead>
          <tr className="bg-[#d6ecfb] text-center">
            <Th mn="ОРЛОГО" en="EARNINGS" head />
            <Th mn="САР" en="MONTHS" head narrow />
            <Th mn="ӨДӨР" en="DAYS" head narrow />
            <Th mn="ЦАГ" en="HOURS" head narrow />
            <Th mn="МӨНГӨН ДҮН" en="RATE" head narrow />
            <Th mn="НИЙТ" en="TOTAL" head />
          </tr>
        </thead>
        <tbody>
          {earnings.map((e) => (
            <tr key={e.en}>
              <td className={td}>
                <span className={e.bold ? "font-bold" : undefined}>{e.mn}</span>/ <i className="text-[#4a86c5]">{e.en}</i>
              </td>
              <td className={num}>{qty(e.months)}</td>
              <td className={num}>{qty(e.days)}</td>
              <td className={num}>{qty(e.hours)}</td>
              <td className={num} />
              <td className={`${num} ${e.bold ? "font-bold" : ""}`}>{money(e.total)}</td>
            </tr>
          ))}
          <tr className="bg-[#d6ecfb]">
            <td className={`${td} text-right font-bold`} colSpan={5}>
              Олговол зохих / <i className="text-[#4a86c5]">Amount Due:</i>
            </td>
            <td className={`${num} font-bold`}>{money(r.due)}</td>
          </tr>
        </tbody>
      </table>

      <table className={table}>
        <thead>
          <tr className="bg-[#d6ecfb]">
            <Th mn="СУУТГАЛУУД" en="DEDUCTIONS" head />
            <Th mn="НИЙТ" en="TOTAL" head />
          </tr>
        </thead>
        <tbody>
          {deductions.map((d) => (
            <tr key={d.en}>
              <td className={td}>
                {d.mn}/ <i className="text-[#4a86c5]">{d.en}</i>
              </td>
              <td className={num}>{money(d.total)}</td>
            </tr>
          ))}
          <tr className="bg-[#d6ecfb]">
            <td className={`${td} text-right font-bold`}>
              Суутгалын Дүн / <i className="text-[#4a86c5]">Total Deduction Total:</i>
            </td>
            <td className={`${num} font-bold`}>{money(r.totalDeduction)}</td>
          </tr>
          <tr className="bg-[#d6ecfb]">
            <td className={`${td} text-right font-bold`}>
              Гарт олгох / <i className="text-[#4a86c5]">Net Amount on hand:</i>
            </td>
            <td className={`${num} font-bold`}>{money(r.net)}</td>
          </tr>
        </tbody>
      </table>

      <p>
        <b>
          Бусад суутгалын тайлбар/ <i className="text-[#4a86c5]">Other Deduction Note:</i>
        </b>{" "}
        {r.otherDeductionNote}
      </p>
    </article>
  );
}

type Row = { mn: string; en: string; months?: number; days?: number; hours?: number; total: number; bold?: boolean };

const table = "w-full border-collapse border border-dashed border-[#8a8a8a] [&_td]:border [&_td]:border-dashed [&_td]:border-[#8a8a8a] [&_th]:border [&_th]:border-dashed [&_th]:border-[#8a8a8a]";
const td = "px-2 py-1 align-middle";
const num = "px-2 py-1 text-right tabular-nums align-middle";

function Th({ mn, en, head, narrow }: { mn: string; en: string; head?: boolean; narrow?: boolean }) {
  return (
    <th className={`${td} ${head ? "text-center" : "text-left"} ${narrow ? "w-[64px]" : ""} font-bold`}>
      {mn}/ <i className="font-semibold text-[#4a86c5]">{en}</i>
    </th>
  );
}

function Cell({ label, en, colSpan, children }: { label: string; en: string; colSpan?: number; children: React.ReactNode }) {
  return (
    <td className={td} colSpan={colSpan}>
      <b>
        {label}/ <i className="text-[#4a86c5]">{en}</i>:
      </b>{" "}
      {children}
    </td>
  );
}
