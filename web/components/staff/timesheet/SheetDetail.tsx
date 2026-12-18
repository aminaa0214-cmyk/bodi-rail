"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { actTimesheets, saveTimesheets } from "@/app/portal/timesheet-actions";
import { cn } from "@/lib/cn";
import {
  DAY_TYPES,
  DAY_TYPE_KEYS,
  NIGHT_MAX_PER_DAY,
  SCHED_REASONS,
  WEEKDAYS,
  fmtHours,
  nightOf,
  sheetFund,
  summarize,
  usedTypes,
  weekday,
  type DayType,
  type Days,
  type SchedReason,
} from "@/lib/timesheet";
import { DayLegend } from "./TimesheetGrid";

const input = "h-9 rounded-lg border border-line bg-white px-2 text-sm text-navy disabled:bg-soft disabled:text-muted";

function minutes(t?: string) {
  if (!t) return null;
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

/** Нэг ажилтны хагас сарын хүснэгт: өдөр бүрийн төрөл, цаг, шөнийн цаг (маршрутаас эсвэл гараар), ирсэн/явсан цаг */
export function SheetDetail({
  period,
  workerId,
  dates,
  holidays,
  initialDays,
  allowed,
  night: routeNight,
  nightManual,
  routesHref,
  editable,
  hr,
  trackTimes,
  fundOverride,
  fundDefault,
  schedReason,
  schedNote,
  roster,
  today,
  sheetId,
  canSubmit,
  canDecide,
  canReopen,
}: {
  period: string;
  workerId: string;
  dates: string[];
  holidays: string[];
  initialDays: Days;
  /** Огноо бүрт сонгож болох төрөл (allowedTypes) */
  allowed: Record<string, DayType[]>;
  /** Маршрутаас бодсон өдрийн шөнийн цаг (засахгүй) */
  night: Record<string, number>;
  /** Маршрутгүй ажилтан (Worker.night_manual): шөнийн цагийг өдөр бүрээр гараар бичнэ */
  nightManual: boolean;
  /** Тухайн ажилтны маршрутуудын холбоос */
  routesHref: string;
  editable: boolean;
  hr: boolean;
  trackTimes: boolean;
  fundOverride: number | null;
  fundDefault: number;
  schedReason: SchedReason | null;
  schedNote: string | null;
  /** Ростерын санал болгох өдрийн төрөл (ростерын ажилтанд), бусдад null */
  roster: Record<string, DayType> | null;
  /** Өнөөдөр (Улаанбаатар): ирээдүйн хоосон өдрийг ростерын зөрүүд тооцохгүй */
  today: string;
  sheetId: string | null;
  canSubmit: boolean;
  canDecide: boolean;
  canReopen: boolean;
}) {
  const router = useRouter();
  const holidaySet = useMemo(() => new Set(holidays), [holidays]);
  const [days, setDays] = useState<Days>(initialDays);
  const [fund, setFund] = useState(fundOverride == null ? "" : String(fundOverride));
  const [reason, setReason] = useState<SchedReason | "">(schedReason ?? "");
  const [reasonNote, setReasonNote] = useState(schedNote ?? "");
  const [dirty, setDirty] = useState(false);
  const [note, setNote] = useState("");
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const night = nightOf(days, routeNight, nightManual);
  const s = summarize(days, holidaySet, night);
  const effectiveFund = sheetFund({ fund_days: fund.trim() === "" ? null : Number(fund), sched_reason: reason || null }, s.counted, fundDefault);
  // Ростерын хуваарьаас өөр өдрүүд (ирээдүйн хоосон өдрөөс бусад)
  const rosterDiffCount = roster ? dates.filter((d) => (d <= today || days[d]) && (days[d]?.t ?? null) !== (roster[d] ?? null)).length : 0;

  function setDay(date: string, patch: Partial<{ t: DayType | ""; h: string; n: string; in: string; out: string }>) {
    setDays((prev) => {
      const next = { ...prev };
      const old = prev[date];
      if (patch.t === "") {
        delete next[date];
      } else if (patch.t) {
        const h = DAY_TYPES[patch.t].hours;
        const d = { ...(old ?? {}), t: patch.t, h };
        // Ажиллаагүй өдөрт (амралт, чөлөө) шөнийн цаг үлдэхгүй
        if (d.n) d.n = h > 0 ? Math.min(d.n, h) : undefined;
        if (!d.n) delete d.n;
        next[date] = d;
      } else if (old) {
        const d = { ...old };
        if (patch.h !== undefined) d.h = Number(patch.h) || 0;
        if (patch.n !== undefined) {
          const n = Math.max(0, Math.min(NIGHT_MAX_PER_DAY, Number(patch.n) || 0));
          if (n) d.n = n;
          else delete d.n;
        }
        if (d.n && d.n > d.h) d.n = d.h || undefined;
        if (!d.n) delete d.n;
        if (patch.in !== undefined) d.in = patch.in || undefined;
        if (patch.out !== undefined) d.out = patch.out || undefined;
        next[date] = d;
      }
      return next;
    });
    setDirty(true);
    setMessage(null);
  }

  function run(work: () => Promise<string | null>) {
    setMessage(null);
    startTransition(async () => {
      try {
        const err = await work();
        if (err) setMessage({ tone: "error", text: err });
      } catch {
        setMessage({ tone: "error", text: "Алдаа гарлаа. Интернэт холболтоо шалгаад дахин оролдоно уу." });
      }
    });
  }

  async function persist(): Promise<{ error: string } | { id: string }> {
    // Компанийн шийдвэр үед фонд хоногийг тооцох хоногоор бодох тул гараар оруулсан утгыг хадгалахгүй
    const fundValue = reason === "company" || fund.trim() === "" ? null : Number(fund);
    const res = await saveTimesheets(period, [
      {
        workerId,
        days,
        fund: fundValue,
        setFund: hr,
        schedReason: reason || null,
        schedNote: reasonNote,
        setSched: hr && (reason !== (schedReason ?? "") || reasonNote.trim() !== (schedNote ?? "")),
      },
    ]);
    if ("error" in res) return { error: res.error };
    setDirty(false);
    return { id: res.ids[0] };
  }

  const save = () =>
    run(async () => {
      const r = await persist();
      if ("error" in r) return r.error;
      setMessage({ tone: "ok", text: "Хадгалагдлаа." });
      router.refresh();
      return null;
    });

  const act = (action: "submit" | "approve" | "return" | "reopen") =>
    run(async () => {
      if ((action === "return" || action === "reopen") && !note.trim()) return "Шалтгааныг бичнэ үү.";
      const labels = { submit: "илгээх", approve: "батлах", return: "буцаах", reopen: "засварт нээх" };
      if (!confirm(`Хүснэгтийг ${labels[action]} уу?`)) return null;
      let id = sheetId;
      if (editable && (dirty || !id)) {
        const r = await persist();
        if ("error" in r) return r.error;
        id = r.id;
      }
      const res = await actTimesheets([id!], action, note);
      if ("error" in res) return res.error;
      setNote("");
      setMessage({ tone: "ok", text: "Амжилттай." });
      router.refresh();
      return null;
    });

  const legend = usedTypes([days]);

  return (
    <div className="flex flex-col gap-4">
      {legend.length > 0 && <DayLegend types={legend} />}
      <div className="overflow-x-auto rounded-card border border-ph bg-white">
        <table className="w-full min-w-[640px] border-collapse text-sm tabular-nums">
          <thead className="bg-soft text-left text-navy">
            <tr>
              <th className="px-3 py-2">Огноо</th>
              <th className="px-3 py-2">Төрөл</th>
              <th className="px-3 py-2">Цаг</th>
              <th className="px-3 py-2" title={nightManual ? "Шөнө ажилласан цаг (22:00–06:00), гараар" : "Маршрутын бүртгэлээс автоматаар (22:00–06:00)"}>
                Шөнө
              </th>
              {trackTimes && (
                <>
                  <th className="px-3 py-2">Ирсэн</th>
                  <th className="px-3 py-2">Явсан</th>
                  <th className="px-3 py-2">Хугацаа</th>
                </>
              )}
            </tr>
          </thead>
          <tbody>
            {dates.map((date) => {
              const d = days[date];
              const t = d ? DAY_TYPES[d.t] : null;
              const wd = weekday(date);
              const span = minutes(d?.out) != null && minutes(d?.in) != null ? minutes(d!.out)! - minutes(d!.in)! : null;
              return (
                <tr key={date} className="border-t border-ph">
                  <td className={cn("px-3 py-1.5 whitespace-nowrap", holidaySet.has(date) ? "font-bold text-[#c62828]" : (wd === 0 || wd === 6) && "text-muted")}>
                    {date.slice(5).replace("-", ".")} {WEEKDAYS[wd]}
                    {holidaySet.has(date) && " · баяр"}
                  </td>
                  <td className="px-3 py-1.5">
                    <div className="flex items-center gap-2">
                      <span className="size-5 shrink-0 rounded border border-black/15" style={{ background: t?.bg ?? "transparent" }} />
                      <select value={d?.t ?? ""} disabled={!editable} onChange={(e) => setDay(date, { t: e.target.value as DayType | "" })} className={cn(input, "w-full min-w-[200px]")}>
                        <option value="">—</option>
                        {DAY_TYPE_KEYS.filter((k) => k === d?.t || allowed[date]?.includes(k)).map((k) => (
                          <option key={k} value={k}>
                            {DAY_TYPES[k].label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </td>
                  <td className="px-3 py-1.5">
                    <input type="number" step="0.1" min="0" max="24" disabled={!editable || !d} value={d ? d.h : ""} onChange={(e) => setDay(date, { h: e.target.value })} className={cn(input, "w-20")} />
                  </td>
                  {nightManual ? (
                    <td className="px-3 py-1.5">
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          max={Math.min(NIGHT_MAX_PER_DAY, d?.h ?? 0)}
                          disabled={!editable || !d || !d.h}
                          value={d?.n ?? ""}
                          placeholder={d?.h ? "0" : ""}
                          onChange={(e) => setDay(date, { n: e.target.value })}
                          className={cn(input, "w-20")}
                          aria-label={`${date} шөнийн цаг`}
                        />
                        {!!routeNight[date] && <span className="text-xs text-muted" title="Маршрутаас">+ ☾ {fmtHours(routeNight[date])}</span>}
                      </div>
                    </td>
                  ) : (
                    <td className="px-3 py-1.5 text-navy" title={night[date] ? "Маршрутаас" : undefined}>
                      {night[date] ? `☾ ${fmtHours(night[date])}` : ""}
                    </td>
                  )}
                  {trackTimes && (
                    <>
                      <td className="px-3 py-1.5">
                        <input type="time" disabled={!hr || !d} value={d?.in ?? ""} onChange={(e) => setDay(date, { in: e.target.value })} className={input} />
                      </td>
                      <td className="px-3 py-1.5">
                        <input type="time" disabled={!hr || !d} value={d?.out ?? ""} onChange={(e) => setDay(date, { out: e.target.value })} className={input} />
                      </td>
                      <td className="px-3 py-1.5 text-muted">{span != null && span > 0 ? `${Math.floor(span / 60)}ц ${span % 60}м` : ""}</td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(110px,1fr))] gap-2 rounded-card bg-white p-4 text-sm">
        {[
          ["Нийт цаг", s.total],
          ["Илүү цаг", s.ot],
          ["Шөнийн цаг", s.night],
          ["Баярын цаг", s.holiday],
          ["Энгийн цаг", s.normal],
          ["Сайт", s.site],
          ["Зам", s.travel],
          ["Оффис", s.office],
          ["Цахим, томилолт", s.remote],
          ["Засвар", s.repair],
          ["УБТЗ дагасан", s.escort],
          ["Халаасан", s.heat],
          ["Тооцох хоног", s.counted],
        ].map(([label, v]) => (
          <div key={label as string} className="flex flex-col">
            <span className="text-xs text-muted">{label}</span>
            <b className="text-navy tabular-nums">{fmtHours(v as number)}</b>
            {label === "Шөнийн цаг" &&
              (nightManual ? (
                <span className="text-[11px] text-muted">Гараар оруулсан</span>
              ) : (
                <a href={routesHref} className="text-[11px] text-blue-dark underline">
                  Маршрутаас
                </a>
              ))}
          </div>
        ))}
        <label className="flex flex-col">
          <span className="text-xs text-muted">Фонд хоног</span>
          {hr && reason !== "company" ? (
            <input
              type="number"
              step="0.5"
              min="0"
              max="31"
              value={fund}
              placeholder={`Автомат: ${fundDefault}`}
              onChange={(e) => {
                setFund(e.target.value);
                setDirty(true);
              }}
              className={cn(input, "w-28")}
            />
          ) : (
            <b className="text-navy tabular-nums" title={reason === "company" ? "Компанийн шийдвэрээр хуваарь өөрчлөгдсөн: тооцох хоногоор" : undefined}>
              {fmtHours(effectiveFund)}
              {reason === "company" && <span className="ml-1 text-xs font-normal text-muted">= тооцох хоног</span>}
            </b>
          )}
        </label>
      </div>

      {(hr || schedReason) && (
        <div className="flex flex-col gap-3 rounded-card bg-white p-4 text-sm">
          <div className="flex flex-col gap-1">
            <span className="font-semibold text-navy">Хуваарийн өөрчлөлт</span>
            <span className="text-xs text-muted">
              Батлагдсан хуваарийг (ростер) бүрэн ажиллаагүй эсвэл сунгаж ажилласан бол шалтгааныг тэмдэглэнэ. Цалингийн нэмэгдэл, аванс үүнээс хамаарна.
            </span>
          </div>
          {hr && rosterDiffCount > 0 && !reason && (
            <p className="rounded-[10px] bg-[#fff4e0] px-3 py-2 font-semibold text-[#9a5b00]">
              Ростерын хуваарьаас {rosterDiffCount} өдөр өөр байна. Компанийн шийдвэр үү, ажилтны шалтгаан уу гэдгийг сонгоно уу.
            </p>
          )}
          {hr ? (
            <div className="flex flex-wrap items-start gap-3">
              <select
                value={reason}
                onChange={(e) => {
                  setReason(e.target.value as SchedReason | "");
                  setDirty(true);
                  setMessage(null);
                }}
                className={cn(input, "min-w-[240px]")}
                aria-label="Хуваарийн өөрчлөлтийн шалтгаан"
              >
                <option value="">Өөрчлөгдөөгүй</option>
                {(Object.keys(SCHED_REASONS) as SchedReason[]).map((k) => (
                  <option key={k} value={k}>
                    {SCHED_REASONS[k].label}
                  </option>
                ))}
              </select>
              {reason && (
                <input
                  value={reasonNote}
                  maxLength={500}
                  onChange={(e) => {
                    setReasonNote(e.target.value);
                    setDirty(true);
                    setMessage(null);
                  }}
                  placeholder="Тайлбар: шийдвэр, тушаалын дугаар, шалтгаан"
                  className={cn(input, "min-w-[240px] flex-1")}
                />
              )}
            </div>
          ) : (
            <p className="text-navy">
              <b>{SCHED_REASONS[schedReason!].label}</b>
              {schedNote ? `: ${schedNote}` : ""}
            </p>
          )}
          {reason && <p className="text-xs text-muted">{SCHED_REASONS[reason].hint}</p>}
        </div>
      )}

      {message && (
        <p role={message.tone === "error" ? "alert" : "status"} className={cn("rounded-[10px] px-4 py-3 text-sm font-semibold", message.tone === "error" ? "bg-[#fdecea] text-[#c62828]" : "bg-[#e5f6ea] text-[#1b7a3a]")}>
          {message.text}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {(editable || hr) && (
          <button type="button" disabled={pending || !dirty} onClick={save} className="min-h-11 rounded-[10px] border border-line px-5 font-semibold text-navy hover:bg-soft disabled:opacity-50">
            {pending ? "Түр хүлээнэ үү…" : "Хадгалах"}
          </button>
        )}
        {canSubmit && (
          <button type="button" disabled={pending} onClick={() => act("submit")} className="min-h-11 rounded-[10px] bg-blue px-5 font-semibold text-white hover:bg-blue-dark disabled:opacity-50">
            Илгээх
          </button>
        )}
        {canDecide && (
          <button type="button" disabled={pending} onClick={() => act("approve")} className="min-h-11 rounded-[10px] bg-[#1b7a3a] px-5 font-semibold text-white hover:opacity-90 disabled:opacity-50">
            Батлах
          </button>
        )}
        {(canDecide || canReopen) && (
          <>
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Шалтгаан" className="min-h-11 min-w-[200px] flex-1 rounded-[10px] border border-line px-3 text-navy" />
            {canDecide && (
              <button type="button" disabled={pending} onClick={() => act("return")} className="min-h-11 rounded-[10px] border border-[#c62828]/40 px-5 font-semibold text-[#c62828] hover:bg-[#fdecea] disabled:opacity-50">
                Буцаах
              </button>
            )}
            {canReopen && (
              <button type="button" disabled={pending} onClick={() => act("reopen")} className="min-h-11 rounded-[10px] border border-[#9a5b00]/50 px-5 font-semibold text-[#9a5b00] hover:bg-[#fff4e0] disabled:opacity-50">
                Засварт нээх
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
