"use client";

import { portal } from "@/lib/areas";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition } from "react";
import { actTimesheets, saveTimesheets, type SaveItem } from "@/app/portal/timesheet-actions";
import { cn } from "@/lib/cn";
import {
  DAY_TYPES,
  DAY_TYPE_KEYS,
  REQUEST_TYPES,
  SHEET_STATUSES,
  cellText,
  fillStay,
  fmtHours,
  nightOf,
  summarize,
  usedTypes,
  weekday,
  type DayType,
  type Days,
  type SheetStatus,
} from "@/lib/timesheet";

export type GridRow = {
  workerId: string;
  name: string;
  position: string | null;
  sheetId: string | null;
  status: SheetStatus | null;
  statusText: string;
  days: Days;
  /** Өдрийн төрлийг засах эрхтэй эсэх */
  editable: boolean;
  /** Ростерын саналаас өөр өдрүүд */
  diff: string[];
  /** Огноо бүрт сонгож болох өдрийн төрөл (allowedTypes) */
  allowed: Record<string, DayType[]>;
  /** Маршрутаас бодсон өдрийн шөнийн цаг (засахгүй) */
  night: Record<string, number>;
  /** Маршрутгүй ажилтан: шөнийн цагийг ажилтны хүснэгтэд (SheetDetail) гараар оруулна */
  nightManual: boolean;
  fund: number;
  isRoster: boolean;
  /** enter горимд: илгээж болох эсэх (ноорог, буцаасан, эхлээгүй) */
  canSubmit: boolean;
  /** review горимд: энэ хүний шатанд байгаа эсэх */
  canDecide: boolean;
};

const WD = ["Ня", "Да", "Мя", "Лх", "Пү", "Ба", "Бя"];

type Brush = DayType | "clear";

export function TimesheetGrid({
  period,
  dates,
  holidays,
  rows,
  mode,
  emptyText,
}: {
  period: string;
  dates: string[];
  holidays: string[];
  rows: GridRow[];
  mode: "enter" | "review" | "view";
  emptyText?: string;
}) {
  const router = useRouter();
  const holidaySet = useMemo(() => new Set(holidays), [holidays]);
  const [days, setDays] = useState<Record<string, Days>>(() => Object.fromEntries(rows.map((r) => [r.workerId, r.days])));
  const [dirty, setDirty] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(rows.filter((r) => (mode === "enter" ? r.canSubmit : mode === "review" ? r.canDecide : false)).map((r) => r.workerId)),
  );
  // Палитр: засах боломжтой мөрүүдэд хамаарах төрлүүд. Засах мөргүй бол зөвхөн хүснэгтэд тэмдэглэгдсэн төрлийн тайлбар.
  const palette = useMemo(() => {
    const set = new Set<DayType>();
    for (const r of rows) if (r.editable) for (const list of Object.values(r.allowed)) for (const t of list) set.add(t);
    return DAY_TYPE_KEYS.filter((k) => set.has(k));
  }, [rows]);
  const legend = useMemo(() => usedTypes(rows.map((r) => r.days)), [rows]);
  const [brush, setBrush] = useState<Brush>(() => palette[0] ?? "clear");
  const [brushHours, setBrushHours] = useState<string>(() => String(palette[0] ? DAY_TYPES[palette[0]].hours : 0));
  const [stayFor, setStayFor] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const painting = useRef(false);

  const rowByWorker = useMemo(() => new Map(rows.map((r) => [r.workerId, r])), [rows]);
  const selectable = (r: GridRow) => (mode === "enter" ? r.canSubmit : mode === "review" ? r.canDecide : false);
  const anyEditable = rows.some((r) => r.editable);

  if (!rows.length) return <p className="rounded-card border border-dashed border-line bg-white p-8 text-center text-muted">{emptyText ?? "Хүснэгт алга."}</p>;

  function update(workerId: string, next: Days) {
    setDays((d) => ({ ...d, [workerId]: next }));
    setDirty((s) => new Set(s).add(workerId));
    setMessage(null);
  }

  function paint(workerId: string, date: string) {
    const row = rowByWorker.get(workerId);
    if (!row?.editable) return;
    const current = days[workerId] ?? {};
    const old = current[date];
    const next = { ...current };
    if (brush === "clear") {
      if (!old) return;
      delete next[date];
    } else {
      if (!row.allowed[date]?.includes(brush)) {
        if (old?.t === brush) return;
        setMessage({
          tone: "error",
          text: `${row.name}, ${date.slice(5).replace("-", ".")}: «${DAY_TYPES[brush].label}» сонгох боломжгүй${(REQUEST_TYPES as readonly string[]).includes(brush) ? " (батлагдсан хүсэлтгүй өдөр)" : ""}.`,
        });
        return;
      }
      const h = Number(brushHours);
      const hours = Number.isFinite(h) && brushHours !== "" ? h : DAY_TYPES[brush].hours;
      if (old?.t === brush && old.h === hours) return;
      // Гараар оруулсан шөнийн цаг: ажилласан өдөрт үлдээнэ, ажилласан цагаас хэтрэхгүй
      const n = old?.n && hours > 0 ? Math.min(old.n, hours) : undefined;
      next[date] = { ...(old ? { in: old.in, out: old.out } : {}), ...(n ? { n } : {}), t: brush, h: hours };
    }
    update(workerId, next);
  }

  function chooseBrush(b: Brush) {
    setBrush(b);
    if (b !== "clear") setBrushHours(String(DAY_TYPES[b].hours));
  }

  function items(ids: Iterable<string>): SaveItem[] {
    return [...ids].map((workerId) => ({ workerId, days: days[workerId] ?? {} }));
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

  function save() {
    run(async () => {
      const res = await saveTimesheets(period, items(dirty));
      if ("error" in res) return res.error;
      setDirty(new Set());
      setMessage({ tone: "ok", text: "Хадгалагдлаа." });
      router.refresh();
      return null;
    });
  }

  function submit() {
    const ids = [...selected].filter((id) => rowByWorker.get(id)?.canSubmit);
    if (!ids.length) return setMessage({ tone: "error", text: "Илгээх хүснэгтээ сонгоно уу." });
    if (!confirm(`${ids.length} хүснэгтийг илгээх үү? Илгээсний дараа батлагч буцаахаас нааш засах боломжгүй.`)) return;
    run(async () => {
      // Сонгосон болон засагдсан хүснэгтүүдийг эхлээд хадгална (хадгалаагүй бол үүсгэнэ)
      const toSave = new Set([...dirty, ...ids]);
      const res = await saveTimesheets(period, items(toSave));
      if ("error" in res) return res.error;
      const idOf = new Map([...toSave].map((w, i) => [w, res.ids[i]]));
      const act = await actTimesheets(ids.map((w) => idOf.get(w)!), "submit");
      if ("error" in act) return act.error;
      setDirty(new Set());
      setMessage({ tone: "ok", text: `${ids.length} хүснэгт илгээгдлээ.` });
      router.refresh();
      return null;
    });
  }

  function decide(action: "approve" | "return") {
    const ids = [...selected].filter((id) => rowByWorker.get(id)?.canDecide);
    if (!ids.length) return setMessage({ tone: "error", text: "Хүснэгтээ сонгоно уу." });
    if (action === "return" && !note.trim()) return setMessage({ tone: "error", text: "Буцаах шалтгааныг бичнэ үү." });
    if (!confirm(action === "approve" ? `${ids.length} хүснэгтийг батлах уу?` : `${ids.length} хүснэгтийг буцаах уу?`)) return;
    run(async () => {
      if (dirty.size) {
        const res = await saveTimesheets(period, items(dirty));
        if ("error" in res) return res.error;
      }
      const act = await actTimesheets(ids.map((w) => rowByWorker.get(w)!.sheetId!), action, note);
      if ("error" in act) return act.error;
      setDirty(new Set());
      setNote("");
      setMessage({ tone: "ok", text: action === "approve" ? `${ids.length} хүснэгт батлагдлаа.` : `${ids.length} хүснэгт буцаагдлаа.` });
      router.refresh();
      return null;
    });
  }

  const allSelectable = rows.filter(selectable);
  const allChecked = allSelectable.length > 0 && allSelectable.every((r) => selected.has(r.workerId));

  return (
    <div className="flex flex-col gap-3" onPointerUp={() => (painting.current = false)} onPointerLeave={() => (painting.current = false)}>
      {anyEditable && (
        <div className="flex flex-col gap-2 rounded-card border border-ph bg-white p-3">
          <div className="flex flex-wrap gap-1.5">
            {palette.map((k) => {
              const t = DAY_TYPES[k] as (typeof DAY_TYPES)[DayType] & { code?: string };
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => chooseBrush(k)}
                  aria-pressed={brush === k}
                  className={cn(
                    "inline-flex min-h-9 items-center gap-2 rounded-lg border px-2 text-xs font-semibold text-navy",
                    brush === k ? "border-navy ring-2 ring-navy" : "border-line",
                  )}
                >
                  <span className="inline-flex h-6 min-w-7 items-center justify-center rounded border border-black/15 px-1 text-[11px] font-bold" style={{ background: t.bg, color: t.fg }}>
                    {t.code ?? fmtHours(t.hours)}
                  </span>
                  {t.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => chooseBrush("clear")}
              aria-pressed={brush === "clear"}
              className={cn("min-h-9 rounded-lg border px-3 text-xs font-semibold text-navy", brush === "clear" ? "border-navy ring-2 ring-navy" : "border-line")}
            >
              Арилгах
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm text-muted">
            {brush === "clear" ? (
              <span>Нүдэн дээр дарж арилгана.</span>
            ) : (
              <>
                <label className="inline-flex items-center gap-2">
                  Цаг:
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="24"
                    value={brushHours}
                    onChange={(e) => setBrushHours(e.target.value)}
                    className="h-9 w-20 rounded-lg border border-line px-2 text-navy"
                  />
                </label>
                <span>Нүдэн дээр дарж эсвэл чирж будна. Маршрутын цаг гэх мэт өөр цагийг энд бичээд будна.</span>
              </>
            )}
          </div>
        </div>
      )}

      {!anyEditable && legend.length > 0 && <DayLegend types={legend} />}

      <div className="overflow-x-auto rounded-card border border-ph bg-white">
        <table className="w-max min-w-full border-collapse text-xs tabular-nums">
          <thead>
            <tr className="bg-soft text-navy">
              <th className="sticky left-0 z-10 min-w-[220px] bg-soft px-3 py-2 text-left">
                {allSelectable.length > 0 && (
                  <input
                    type="checkbox"
                    aria-label="Бүгдийг сонгох"
                    checked={allChecked}
                    onChange={(e) => setSelected(e.target.checked ? new Set(allSelectable.map((r) => r.workerId)) : new Set())}
                    className="mr-2 size-4 align-middle accent-blue"
                  />
                )}
                Ажилтан
              </th>
              {dates.map((d) => {
                const wd = weekday(d);
                const holiday = holidaySet.has(d);
                return (
                  <th key={d} className={cn("w-9 px-0.5 py-1 text-center font-semibold", holiday ? "bg-[#fdecea] text-[#c62828]" : (wd === 0 || wd === 6) && "text-muted")}>
                    <div>{Number(d.slice(8))}</div>
                    <div className="text-[10px] font-normal">{holiday ? "Баяр" : WD[wd]}</div>
                  </th>
                );
              })}
              <th className="px-2 text-center" title="Нийт ажилласан цаг">Нийт</th>
              <th className="px-2 text-center" title="Илүү цаг">Илүү</th>
              <th className="px-2 text-center" title="Шөнийн цаг: маршрутын бүртгэлээс автоматаар (22:00–06:00)">Шөнө</th>
              <th className="px-2 text-center" title="Баярын өдөр ажилласан цаг">Баяр</th>
              <th className="px-2 text-center" title="Нийт тооцох хоног">Хоног</th>
              <th className="px-2 text-center" title="Фонд хоног">Фонд</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const rowDays = days[r.workerId] ?? {};
              const rowNight = nightOf(rowDays, r.night, r.nightManual);
              const s = summarize(rowDays, holidaySet, rowNight);
              const diff = new Set(r.diff);
              return (
                <tr key={r.workerId} className="border-t border-ph align-middle">
                  <td className="sticky left-0 z-10 bg-white px-3 py-1.5">
                    <div className="flex items-start gap-2">
                      {selectable(r) ? (
                        <input
                          type="checkbox"
                          aria-label={`${r.name} сонгох`}
                          checked={selected.has(r.workerId)}
                          onChange={(e) =>
                            setSelected((prev) => {
                              const next = new Set(prev);
                              if (e.target.checked) next.add(r.workerId);
                              else next.delete(r.workerId);
                              return next;
                            })
                          }
                          className="mt-0.5 size-4 shrink-0 accent-blue"
                        />
                      ) : (
                        allSelectable.length > 0 && <span className="w-4 shrink-0" />
                      )}
                      <div className="flex min-w-0 flex-col">
                        <Link href={portal(`/tsag/${r.workerId}?p=${period}`)} className="truncate text-[13px] font-bold text-navy">
                          {r.name}
                          {dirty.has(r.workerId) && <span className="ml-1 text-[#c62828]" title="Хадгалаагүй өөрчлөлттэй">•</span>}
                        </Link>
                        <span className="truncate text-[11px] text-muted">{r.position}</span>
                        <span className="mt-0.5 flex flex-wrap items-center gap-1">
                          <span className={cn("rounded-full px-2 py-px text-[10px] font-bold", SHEET_STATUSES[r.status ?? "none"].className)}>{r.statusText}</span>
                          {r.isRoster && r.editable && (
                            <button type="button" onClick={() => setStayFor(stayFor === r.workerId ? null : r.workerId)} className="text-[11px] font-semibold text-blue-dark underline">
                              Ирсэн/явсан
                            </button>
                          )}
                        </span>
                        {stayFor === r.workerId && (
                          <StayEditor
                            dates={dates}
                            onApply={(arrive, leave) => {
                              update(r.workerId, fillStay(dates, arrive, leave, rowDays));
                              setStayFor(null);
                            }}
                          />
                        )}
                      </div>
                    </div>
                  </td>
                  {dates.map((d) => {
                    const day = rowDays[d];
                    const t = day ? DAY_TYPES[day.t] : null;
                    const nightH = rowNight[d];
                    return (
                      <td key={d} className="border-l border-ph p-0">
                        <button
                          type="button"
                          disabled={!r.editable}
                          title={`${d}${t ? ` · ${t.label} · ${fmtHours(day!.h)} цаг` : ""}${nightH ? ` · шөнө ${fmtHours(nightH)} цаг (${r.nightManual ? "гараар" : "маршрут"})` : ""}${diff.has(d) ? " · ростероос өөр" : ""}`}
                          onPointerDown={(e) => {
                            if (!r.editable) return;
                            e.preventDefault();
                            painting.current = true;
                            paint(r.workerId, d);
                          }}
                          onPointerEnter={() => painting.current && paint(r.workerId, d)}
                          className={cn(
                            "relative flex h-9 w-9 items-center justify-center text-[11px] font-bold",
                            r.editable ? "cursor-pointer" : "cursor-default",
                            diff.has(d) && "outline-2 -outline-offset-2 outline-[#e09a1b]",
                          )}
                          style={t ? { background: t.bg, color: t.fg } : undefined}
                        >
                          {cellText(day)}
                          {!!nightH && <span className="absolute top-0 right-0.5 text-[8px] font-bold text-navy">☾</span>}
                        </button>
                      </td>
                    );
                  })}
                  <td className="border-l border-ph px-2 text-center font-bold">{fmtHours(s.total)}</td>
                  <td className="px-2 text-center">{fmtHours(s.ot)}</td>
                  <td className="px-2 text-center">{fmtHours(s.night)}</td>
                  <td className="px-2 text-center">{fmtHours(s.holiday)}</td>
                  <td className="px-2 text-center">{s.counted}</td>
                  <td className="px-2 text-center text-muted">{fmtHours(r.fund)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {rows.some((r) => r.diff.length) && (
        <p className="text-xs text-muted">
          <span className="mr-1 inline-block size-3 align-middle outline-2 outline-[#e09a1b]" /> Ростерын хуваариас өөр өдөр
        </p>
      )}
      {rows.some((r) => Object.keys(r.night).length) && (
        <p className="text-xs text-muted">☾ Шөнийн цаг (22:00–06:00): маршрутын бүртгэлээс автоматаар бодогдоно, энд засахгүй.</p>
      )}
      {rows.some((r) => r.nightManual) && (
        <p className="text-xs text-muted">Маршрутгүй ажилтны (оператор гэх мэт) шөнийн цагийг тухайн ажилтны нэр дээр дарж, хүснэгтэд нь өдөр бүрээр бичнэ.</p>
      )}

      {message && (
        <p role={message.tone === "error" ? "alert" : "status"} className={cn("rounded-[10px] px-4 py-3 text-sm font-semibold", message.tone === "error" ? "bg-[#fdecea] text-[#c62828]" : "bg-[#e5f6ea] text-[#1b7a3a]")}>
          {message.text}
        </p>
      )}

      {(anyEditable || mode !== "view") && (
        <div className="flex flex-wrap items-center gap-2">
          {anyEditable && (
            <button type="button" disabled={pending || !dirty.size} onClick={save} className="min-h-11 rounded-[10px] border border-line px-5 text-[15px] font-semibold text-navy hover:bg-soft disabled:opacity-50">
              {pending ? "Түр хүлээнэ үү…" : `Хадгалах${dirty.size ? ` (${dirty.size})` : ""}`}
            </button>
          )}
          {mode === "enter" && allSelectable.length > 0 && (
            <button type="button" disabled={pending} onClick={submit} className="min-h-11 rounded-[10px] bg-blue px-5 text-[15px] font-semibold text-white hover:bg-blue-dark disabled:opacity-50">
              Сонгосныг илгээх ({[...selected].filter((id) => rowByWorker.get(id)?.canSubmit).length})
            </button>
          )}
          {mode === "review" && allSelectable.length > 0 && (
            <>
              <button type="button" disabled={pending} onClick={() => decide("approve")} className="min-h-11 rounded-[10px] bg-[#1b7a3a] px-5 text-[15px] font-semibold text-white hover:opacity-90 disabled:opacity-50">
                Сонгосныг батлах ({[...selected].filter((id) => rowByWorker.get(id)?.canDecide).length})
              </button>
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Буцаах шалтгаан"
                className="min-h-11 min-w-[200px] flex-1 rounded-[10px] border border-line px-3 text-[15px] text-navy"
              />
              <button type="button" disabled={pending} onClick={() => decide("return")} className="min-h-11 rounded-[10px] border border-[#c62828]/40 px-5 text-[15px] font-semibold text-[#c62828] hover:bg-[#fdecea] disabled:opacity-50">
                Буцаах
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/** Өдрийн төрлийн тэмдэглэгээний тайлбар (зөвхөн өгсөн төрлүүд) */
export function DayLegend({ types, title = "Тэмдэглэгээ" }: { types: DayType[]; title?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-card border border-ph bg-white px-3 py-2 text-xs text-navy">
      <span className="font-semibold text-muted">{title}:</span>
      {types.map((k) => {
        const t = DAY_TYPES[k] as (typeof DAY_TYPES)[DayType] & { code?: string };
        return (
          <span key={k} className="inline-flex items-center gap-1.5">
            <span className="inline-flex h-5 min-w-6 items-center justify-center rounded border border-black/15 px-1 text-[10px] font-bold" style={{ background: t.bg, color: t.fg }}>
              {t.code ?? fmtHours(t.hours)}
            </span>
            {t.label}
          </span>
        );
      })}
    </div>
  );
}

/** Зааварлагч: ирсэн, явсан огноогоор мөрийг дахин бөглөнө */
function StayEditor({ dates, onApply }: { dates: string[]; onApply: (arrive: string | null, leave: string | null) => void }) {
  const [arrive, setArrive] = useState("");
  const [leave, setLeave] = useState("");
  return (
    <div className="mt-2 flex flex-col gap-2 rounded-lg border border-line bg-soft p-2 text-[11px] text-navy">
      <label className="flex items-center justify-between gap-2">
        Сайт руу ирсэн
        <input type="date" value={arrive} onChange={(e) => setArrive(e.target.value)} className="h-8 rounded border border-line bg-white px-1" />
      </label>
      <label className="flex items-center justify-between gap-2">
        Сайтаас явсан
        <input type="date" value={leave} onChange={(e) => setLeave(e.target.value)} className="h-8 rounded border border-line bg-white px-1" />
      </label>
      <span className="text-muted">
        Хугацаанаас ({dates[0].slice(5).replace("-", ".")}–{dates.at(-1)!.slice(5).replace("-", ".")}) өмнө ирсэн эсвэл дараа явах бол тэр огноог бичнэ. Хоосон орхивол тухайн тал хязгааргүй.
      </span>
      <button
        type="button"
        disabled={!arrive && !leave}
        onClick={() => onApply(arrive || null, leave || null)}
        className="min-h-8 rounded bg-navy px-3 font-semibold text-white disabled:opacity-50"
      >
        Бөглөх
      </button>
    </div>
  );
}
