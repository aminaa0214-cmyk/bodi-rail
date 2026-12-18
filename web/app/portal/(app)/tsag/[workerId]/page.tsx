import { portal } from "@/lib/areas";
import { notFound } from "next/navigation";
import { SheetDetail } from "@/components/staff/timesheet/SheetDetail";
import { History, Info, InfoGrid, PageTitle, StatusPill, Track } from "@/components/staff/ui";
import { fmtDateTime, requireStaff, staffNames } from "@/lib/staff";
import {
  CHAIN_LABELS,
  DAY_TYPES,
  ENTRY_BY,
  GROUPS,
  SCHEDULES,
  SHEET_ACTIONS,
  SHEET_STATUSES,
  currentRole,
  defaultFundDays,
  isPeriodStart,
  periodDates,
  periodLabel,
  periodOf,
  rosterDay,
  statusLabel,
  todayUB,
  usedTypes,
  workerAnchor,
  type Day,
  type SheetEvent,
} from "@/lib/timesheet";
import { allowedByDate, canEdit, canEnter, loadPeriod, sheetDays } from "@/lib/timesheet-server";

type Props = { params: Promise<{ workerId: string }>; searchParams: Promise<{ p?: string }> };

// n = гараар оруулсан шөнийн цаг (маршрутгүй ажилтан, эсвэл хуучин хүснэгт)
const dayText = (d?: Day | null) =>
  d ? `${DAY_TYPES[d.t]?.label ?? d.t} ${d.h}ц${d.n ? `, шөнө ${d.n}` : ""}${d.in || d.out ? `, ${d.in ?? "?"}–${d.out ?? "?"}` : ""}` : "хоосон";

export default async function SheetPage({ params, searchParams }: Props) {
  const [{ workerId }, sp] = await Promise.all([params, searchParams]);
  const { supabase, me, has } = await requireStaff();
  const period = sp.p && isPeriodStart(sp.p) ? sp.p : periodOf(todayUB());
  const data = await loadPeriod(supabase, period);
  const w = data.workers.find((x) => x.id === workerId);
  if (!w) notFound();

  const sheet = data.sheets.get(w.id);
  const dates = periodDates(period);
  const role = sheet ? currentRole(sheet) : null;
  const hr = has("hr");
  const enter = canEnter(w, me, has, data.workers);
  const days = sheetDays(w, data, period);
  // Батлах шатанд (хүний нөөц, цаг оруулагчаас бусад): зөвхөн хүснэгтэд тэмдэглэгдсэн төрлүүд
  const approverOnly = !hr && !enter && !!role && has(role);
  const [{ data: events }, names] = await Promise.all([
    sheet ? supabase.from("ts_events").select("*").eq("sheet_id", sheet.id).order("at") : Promise.resolve({ data: [] }),
    staffNames(supabase),
  ]);
  const instructor = data.workers.find((x) => x.id === w.instructor_id);
  const anchor = w.schedule === "roster" ? workerAnchor(w, data.crews) : null;
  const chain = sheet?.status === "review" || sheet?.status === "approved" ? sheet.chain : w.chain;
  const steps = ["Оруулах", ...chain.map((r) => CHAIN_LABELS[r]), "Батлагдсан"];
  const current = !sheet || sheet.status === "draft" || sheet.status === "returned" ? 0 : sheet.status === "review" ? sheet.step : steps.length;

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title={w.full_name} back={portal(`/tsag?p=${period}`)}>
        <StatusPill label={statusLabel(sheet)} className={SHEET_STATUSES[sheet?.status ?? "none"].className} />
      </PageTitle>

      <section className="flex flex-col gap-5 rounded-card bg-white p-5 md:p-7">
        <InfoGrid>
          <Info label="Хугацаа">{periodLabel(period)}</Info>
          <Info label="Албан тушаал">{w.position}</Info>
          <Info label="Төрөл">{GROUPS[w.grp]}</Info>
          <Info label="Цагийн загвар">{SCHEDULES[w.schedule]}</Info>
          <Info label="Цаг оруулагч">
            {ENTRY_BY[w.entry_by]}
            {w.entry_by === "instructor" && instructor ? `: ${instructor.full_name}` : ""}
          </Info>
          <Info label="Шөнийн цаг">{w.night_manual ? "Гараар (маршрутгүй)" : "Маршрутаас автоматаар"}</Info>
        </InfoGrid>
        <Track steps={steps} current={current} stopped={sheet?.status === "returned"} />
        {!w.is_active && <p className="text-sm font-semibold text-[#c62828]">Идэвхгүй ажилтан.</p>}
      </section>

      <SheetDetail
        key={sheet ? `${sheet.status}${sheet.step}` : "new"}
        period={period}
        workerId={w.id}
        dates={dates}
        holidays={[...data.holidays].filter((d) => d >= dates[0] && d <= dates.at(-1)!)}
        initialDays={days}
        allowed={allowedByDate(w, data, dates, has, approverOnly ? usedTypes([days]) : undefined)}
        night={data.night.get(w.id) ?? {}}
        nightManual={!!w.night_manual}
        routesHref={portal(`/marshrut?m=${period.slice(0, 7)}&w=${w.id}`)}
        editable={canEdit(w, sheet, me, has, data.workers)}
        hr={hr}
        trackTimes={w.track_times}
        fundOverride={sheet?.fund_days ?? null}
        fundDefault={defaultFundDays(w, period, { holidays: data.holidays, crews: data.crews })}
        schedReason={sheet?.sched_reason ?? null}
        schedNote={sheet?.sched_note ?? null}
        roster={anchor ? Object.fromEntries(dates.map((d) => [d, rosterDay(anchor, d).t])) : null}
        today={todayUB()}
        sheetId={sheet?.id ?? null}
        canSubmit={w.is_active && (enter || hr) && (!sheet || sheet.status === "draft" || sheet.status === "returned")}
        canDecide={!!role && has(role)}
        canReopen={hr && sheet?.status === "approved"}
      />

      {!!events?.length && (
        <section className="flex flex-col gap-4 rounded-card bg-white p-5 md:p-7">
          <h2 className="text-lg font-extrabold text-navy">Түүх</h2>
          <History
            items={(events as SheetEvent[]).map((e) => {
              const changes = e.action === "edit" && e.changes ? Object.entries(e.changes as Record<string, [Day | null, Day | null]>) : [];
              const roleNote = e.changes && typeof (e.changes as { role?: string }).role === "string" ? CHAIN_LABELS[(e.changes as { role: keyof typeof CHAIN_LABELS }).role] : null;
              const lines = [
                roleNote && `Шат: ${roleNote}`,
                e.note,
                ...changes.slice(0, 20).map(([date, [a, b]]) => `${date.slice(5).replace("-", ".")}: ${dayText(a)} → ${dayText(b)}`),
                changes.length > 20 ? `… бас ${changes.length - 20} өдөр` : null,
              ].filter(Boolean);
              return {
                key: e.id,
                title: SHEET_ACTIONS[e.action] ?? e.action,
                who: e.actor ? (names[e.actor] ?? "—") : "Систем",
                at: fmtDateTime(e.at),
                note: lines.join("\n") || null,
              };
            })}
          />
        </section>
      )}
    </div>
  );
}
