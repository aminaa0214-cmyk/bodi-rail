import { portal } from "@/lib/areas";
import Link from "next/link";
import { TimesheetGrid, type GridRow } from "@/components/staff/timesheet/TimesheetGrid";
import { Empty, PageTitle, Tabs } from "@/components/staff/ui";
import { buttonClass } from "@/components/ui/Button";
import { fmtDate, requireStaff, type Role, type Staff } from "@/lib/staff";
import {
  CHAIN_LABELS,
  GROUPS,
  approveDeadline,
  currentRole,
  isPeriodStart,
  nextPeriod,
  periodDates,
  periodLabel,
  periodOf,
  prevPeriod,
  rosterDiff,
  statusLabel,
  submitDeadline,
  todayUB,
  usedTypes,
  type ChainRole,
  type Worker,
} from "@/lib/timesheet";
import { allowedByDate, canEdit, canEnter, fundDays, loadPeriod, sheetDays, type PeriodData } from "@/lib/timesheet-server";

type Props = { searchParams: Promise<{ p?: string; tab?: string }> };

export default async function TimesheetPage({ searchParams }: Props) {
  const sp = await searchParams;
  const { supabase, me, has } = await requireStaff();
  const period = sp.p && isPeriodStart(sp.p) ? sp.p : periodOf(todayUB());
  const data = await loadPeriod(supabase, period);
  const dates = periodDates(period);
  const holidays = [...data.holidays].filter((d) => d >= dates[0] && d <= dates.at(-1)!);
  const active = data.workers.filter((w) => w.is_active || data.sheets.has(w.id));

  /** review: батлах шатанд, тухайн хүснэгтэд тэмдэглэгдсэн төрлүүдийг л харуулна (хүний нөөц, цаг оруулагчаас бусдад) */
  const row = (w: Worker, review = false): GridRow => {
    const sheet = data.sheets.get(w.id);
    const days = sheetDays(w, data, period);
    const enter = canEnter(w, me, has, data.workers);
    const role = sheet ? currentRole(sheet) : null;
    const approverOnly = review && !enter && !has("hr");
    return {
      allowed: allowedByDate(w, data, dates, has, approverOnly ? usedTypes([days]) : undefined),
      night: data.night.get(w.id) ?? {},
      nightManual: !!w.night_manual,
      workerId: w.id,
      name: w.full_name,
      position: w.position,
      sheetId: sheet?.id ?? null,
      status: sheet?.status ?? null,
      statusText: statusLabel(sheet),
      days,
      editable: canEdit(w, sheet, me, has, data.workers),
      diff: [...rosterDiff(w, days, period, data.crews)],
      fund: fundDays(w, data, period),
      isRoster: w.schedule === "roster",
      canSubmit: (enter || has("hr")) && (!sheet || sheet.status === "draft" || sheet.status === "returned") && w.is_active,
      canDecide: !!role && has(role),
    };
  };

  // Миний: зөвхөн өөрийн хүснэгт (хэн оруулдгаас үл хамааран)
  const own = active.filter((w) => w.user_id === me.user_id);
  // Удирдах → Оруулах: миний цагийг нь оруулдаг бусад ажилтан (бригад, хүний нөөцийн оруулдаг)
  const others = active.filter((w) => w.user_id !== me.user_id && canEnter(w, me, has, data.workers));
  // Хянах: миний үүрэгтэй шатанд байгаа хүснэгтүүд, шат бүрээр
  const myRoles = (Object.keys(CHAIN_LABELS) as ChainRole[]).filter((r) => has(r));
  const reviewByRole = myRoles
    .map((role) => ({ role, workers: active.filter((w) => data.sheets.get(w.id) && currentRole(data.sheets.get(w.id)!) === role) }))
    .filter((g) => g.workers.length);
  const reviewCount = reviewByRole.reduce((n, g) => n + g.workers.length, 0);
  const seesAll = has("hr") || has("ceo");

  /** Удирдах хэсгийн табууд: бусдын цаг оруулах, хянах/батлах, бүх ажилтан */
  const manages = others.length > 0 || myRoles.length > 0 || seesAll;
  const tab =
    sp.tab === "mine" || !manages
      ? "mine"
      : sp.tab === "enter" || sp.tab === "review" || (sp.tab === "all" && seesAll)
        ? sp.tab
        : reviewCount
          ? "review"
          : others.length
            ? "enter"
            : seesAll
              ? "all"
              : "review";
  const key = (rows: Worker[]) => `${period}:${tab}:${rows.map((w) => { const s = data.sheets.get(w.id); return s ? `${s.status}${s.step}` : "-"; }).join(",")}`;
  const today = todayUB();

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title={tab === "mine" ? "Миний цаг бүртгэл" : "Цагийн бүртгэл"}>
        {has("hr") && tab !== "mine" && (
          <div className="flex flex-wrap gap-2">
            <Link href={portal("/tsag/ajiltan")} className={buttonClass({ variant: "white", size: "sm", className: "border border-line" })}>
              Ажилтан, тохиргоо
            </Link>
            <a href={portal(`/tsag/export?p=${period}`)} className={buttonClass({ variant: "white", size: "sm", className: "border border-line" })}>
              Excel: хагас сар
            </a>
            <a href={portal(`/tsag/export?p=${period}&range=month`)} className={buttonClass({ variant: "white", size: "sm", className: "border border-line" })}>
              Excel: бүтэн сар
            </a>
          </div>
        )}
      </PageTitle>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-card bg-white px-5 py-4">
        <div className="flex items-center gap-2">
          <Link href={`?p=${prevPeriod(period)}&tab=${tab}`} className="min-h-11 rounded-[10px] border border-line px-3 py-2.5 font-semibold text-navy no-underline" aria-label="Өмнөх хугацаа">
            ←
          </Link>
          <span className="min-w-[150px] text-center text-lg font-extrabold text-navy tabular-nums">{periodLabel(period)}</span>
          <Link href={`?p=${nextPeriod(period)}&tab=${tab}`} className="min-h-11 rounded-[10px] border border-line px-3 py-2.5 font-semibold text-navy no-underline" aria-label="Дараагийн хугацаа">
            →
          </Link>
          {period !== periodOf(today) && (
            <Link href={`?tab=${tab}`} className="ml-2 text-sm font-semibold">
              Одоогийн хугацаа
            </Link>
          )}
        </div>
        <div className="flex flex-col text-sm text-muted tabular-nums sm:items-end">
          <span>
            Илгээх эцсийн хугацаа: <b className="text-navy">{fmtDate(submitDeadline(period))}</b>
          </span>
          <span>
            Гүйцэтгэх захирал батлах: <b className="text-navy">{fmtDate(approveDeadline(period))}</b>
          </span>
        </div>
      </div>

      {tab !== "mine" && (
        <Tabs
          items={[
            ...(others.length || has("hr") ? [{ href: `?p=${period}&tab=enter`, label: "Ажилтны цаг оруулах", active: tab === "enter" }] : []),
            { href: `?p=${period}&tab=review`, label: "Хянах, батлах", active: tab === "review", count: reviewCount },
            ...(seesAll ? [{ href: `?p=${period}&tab=all`, label: "Бүх ажилтан", active: tab === "all" }] : []),
          ]}
        />
      )}

      {tab === "mine" &&
        (own.length ? (
          <section className="flex flex-col gap-3">
            <p className="text-sm text-muted">
              {own.some((w) => canEnter(w, me, has, data.workers))
                ? "Хүснэгт таны загвараар урьдчилан бөглөгдсөн. Зөвхөн өөр байсан өдрүүдийг засаад, хугацааны сүүлийн өдөр илгээнэ үү."
                : "Таны цагийг зааварлагч эсвэл хүний нөөц оруулдаг. Энд зөвхөн харна."}
            </p>
            <TimesheetGrid
              key={key(own)}
              period={period}
              dates={dates}
              holidays={holidays}
              rows={own.map((w) => row(w))}
              mode={own.some((w) => canEnter(w, me, has, data.workers)) ? "enter" : "view"}
            />
          </section>
        ) : (
          <Empty>Таны нэвтрэх бүртгэл цаг бүртгэлийн ажилтантай холбогдоогүй байна. Хүний нөөцөд хандана уу.</Empty>
        ))}

      {tab === "enter" &&
        (others.length ? (
          <section className="flex flex-col gap-3">
            <p className="text-sm text-muted">
              Таны цагийг нь оруулдаг ажилтнууд. Хүснэгт ажилтны загвараар урьдчилан бөглөгдсөн. Зөвхөн өөр байсан өдрүүдийг засаад, хугацааны сүүлийн өдөр илгээнэ үү.
            </p>
            <TimesheetGrid key={key(others)} period={period} dates={dates} holidays={holidays} rows={others.map((w) => row(w))} mode="enter" />
          </section>
        ) : (
          <Empty>Танд цагийг нь оруулах ажилтан алга.</Empty>
        ))}

      {tab === "review" &&
        (reviewByRole.length ? (
          reviewByRole.map((g) => (
            <section key={g.role} className="flex flex-col gap-3">
              <h2 className="text-xl font-extrabold text-navy">
                {CHAIN_LABELS[g.role]}ын шат ({g.workers.length})
              </h2>
              <TimesheetGrid key={key(g.workers) + g.role} period={period} dates={dates} holidays={holidays} rows={g.workers.map((w) => row(w, true))} mode="review" />
            </section>
          ))
        ) : (
          <Empty>Энэ хугацаанд таны шийдвэр хүлээж буй хүснэгт алга.</Empty>
        ))}

      {tab === "all" && seesAll && <AllWorkers data={data} period={period} active={active} row={row} me={me} has={has} keyOf={key} dates={dates} holidays={holidays} />}
    </div>
  );
}

function AllWorkers({
  data,
  period,
  active,
  row,
  has,
  keyOf,
  dates,
  holidays,
}: {
  data: PeriodData;
  period: string;
  active: Worker[];
  row: (w: Worker, review?: boolean) => GridRow;
  me: Staff;
  has: (r: Role) => boolean;
  keyOf: (rows: Worker[]) => string;
  dates: string[];
  holidays: string[];
}) {
  const counts = { none: 0, draft: 0, review: 0, returned: 0, approved: 0 };
  for (const w of active.filter((w) => w.is_active)) counts[data.sheets.get(w.id)?.status ?? "none"]++;
  const groups = (Object.keys(GROUPS) as (keyof typeof GROUPS)[])
    .map((g) => ({ g, workers: active.filter((w) => w.grp === g) }))
    .filter((x) => x.workers.length);

  return (
    <section className="flex flex-col gap-5">
      <div className="flex flex-wrap gap-2 text-sm">
        <span className="rounded-full bg-soft px-3 py-1 font-semibold text-muted">Эхлээгүй: {counts.none}</span>
        <span className="rounded-full bg-sky px-3 py-1 font-semibold text-blue-dark">Ноорог: {counts.draft}</span>
        <span className="rounded-full bg-[#fdecea] px-3 py-1 font-semibold text-[#c62828]">Буцаасан: {counts.returned}</span>
        <span className="rounded-full bg-[#fff4e0] px-3 py-1 font-semibold text-[#9a5b00]">Хянагдаж буй: {counts.review}</span>
        <span className="rounded-full bg-[#e5f6ea] px-3 py-1 font-semibold text-[#1b7a3a]">Батлагдсан: {counts.approved}</span>
      </div>
      {has("hr") && (
        <p className="text-sm text-muted">
          Хүний нөөц энд бүх ажилтны цагийг засна. Фонд хоног, ирсэн/явсан цагийг ажилтны нэр дээр дарж засна. Шөнийн цаг маршрутын бүртгэлээс
          автоматаар бодогдоно (Маршрут хэсэгт маршрутыг оруулна).
        </p>
      )}
      {groups.map(({ g, workers }) => (
        <div key={g} className="flex flex-col gap-2">
          <h2 className="text-lg font-extrabold text-navy">
            {GROUPS[g]} ({workers.length})
          </h2>
          <TimesheetGrid key={keyOf(workers) + g} period={period} dates={dates} holidays={holidays} rows={workers.map((w) => ({ ...row(w), canSubmit: false, canDecide: false }))} mode="view" />
        </div>
      ))}
    </section>
  );
}
