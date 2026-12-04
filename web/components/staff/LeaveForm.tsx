"use client";

import { useState } from "react";
import { createLeave } from "@/app/dotood/actions";
import { Grid, Input, Panel, Textarea } from "@/components/admin/fields";
import { control } from "@/components/forms/Field";
import { ActionForm, SubmitButton } from "@/components/staff/ActionForm";
import { cn } from "@/lib/cn";
import { LEAVE_MODES, LEAVE_PAY, workdays, workingYear, type LeaveMode, type LeaveSegment } from "@/lib/leave";
import type { Staff } from "@/lib/staff";

type Seg = LeaveSegment & { manual?: boolean };
const blank = (): Seg => ({ from: "", to: "", days: 0 });

export function LeaveForm({ me }: { me: Staff }) {
  const [mode, setMode] = useState<LeaveMode>("full");
  const [segments, setSegments] = useState<Seg[]>([blank()]);
  const [hired, setHired] = useState(me.hired_on ?? "");
  const [year, setYear] = useState(() => workingYear(me.hired_on ?? ""));
  const [pay, setPay] = useState("regular");

  const total = segments.reduce((n, s) => n + (Number(s.days) || 0), 0);

  function update(i: number, patch: Partial<Seg>) {
    setSegments((list) =>
      list.map((s, k) => {
        if (k !== i) return s;
        const next = { ...s, ...patch };
        if (!next.manual && ("from" in patch || "to" in patch)) next.days = workdays(next.from, next.to);
        return next;
      }),
    );
  }

  function changeMode(m: LeaveMode) {
    setMode(m);
    if (m === "full") setSegments((list) => list.slice(0, 1));
    if (m !== "none" && segments.length === 0) setSegments([blank()]);
  }

  return (
    <ActionForm action={createLeave}>
      <input type="hidden" name="mode" value={mode} />
      <input type="hidden" name="segments" value={JSON.stringify(mode === "none" ? [] : segments.map(({ from, to, days }) => ({ from, to, days })))} />

      <Panel title="Ажилтны мэдээлэл">
        <Grid>
          <Input label="Овог, нэр" name="full_name" required full defaultValue={me.full_name} />
          <Input label="Хэлтэс, нэгж" name="department" required defaultValue={me.department} />
          <Input label="Албан тушаал" name="position" required defaultValue={me.position} />
          <DateField
            label="Ажилд орсон огноо"
            name="hired_on"
            required
            value={hired}
            onChange={(v) => {
              setHired(v);
              setYear(workingYear(v));
            }}
          />
          <label className="flex min-w-0 flex-col gap-2 text-sm font-semibold">
            Улсад ажилласан нийт хугацаа
            <span className="flex gap-2">
              <input name="service_years" type="number" min="0" max="60" inputMode="numeric" placeholder="жил" className={cn(control, "min-w-0 flex-1")} />
              <input name="service_months" type="number" min="0" max="11" inputMode="numeric" placeholder="сар" className={cn(control, "min-w-0 flex-1")} />
            </span>
          </label>
        </Grid>
      </Panel>

      <Panel title="Амралт олгох ажлын жил">
        <Grid>
          <DateField label="Эхлэх" name="year_from" value={year.from} onChange={(v) => setYear({ ...year, from: v })} />
          <DateField label="Дуусах" name="year_to" value={year.to} onChange={(v) => setYear({ ...year, to: v })} />
        </Grid>
        <p className="text-sm text-muted">Ажилд орсон огнооноос автоматаар тооцно. Шаардлагатай бол засна уу.</p>
      </Panel>

      <Panel title="Амрах хэлбэр">
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))] gap-3">
          {(Object.keys(LEAVE_MODES) as LeaveMode[]).map((key) => (
            <label key={key} className={cn("flex cursor-pointer items-start gap-3 rounded-[14px] border border-line p-4", mode === key && "border-blue bg-sky")}>
              <input type="radio" checked={mode === key} onChange={() => changeMode(key)} className="mt-1 size-[18px] accent-blue" />
              <span className="flex flex-col">
                <b className="text-navy">{LEAVE_MODES[key].label}</b>
                <span className="text-sm text-muted">{LEAVE_MODES[key].hint}</span>
              </span>
            </label>
          ))}
        </div>

        {mode !== "none" && (
          <div className="flex flex-col gap-3">
            {segments.map((s, i) => (
              <div key={i} className="grid grid-cols-2 gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_110px_44px] md:items-end">
                <label className="flex flex-col gap-1.5 text-sm font-semibold">
                  Эхлэх огноо
                  <input type="date" required value={s.from} onChange={(e) => update(i, { from: e.target.value })} className={control} />
                </label>
                <label className="flex flex-col gap-1.5 text-sm font-semibold">
                  Дуусах огноо
                  <input type="date" required min={s.from || undefined} value={s.to} onChange={(e) => update(i, { to: e.target.value })} className={control} />
                </label>
                <label className="flex flex-col gap-1.5 text-sm font-semibold">
                  Ажлын өдөр
                  <input
                    type="number"
                    min="0"
                    inputMode="numeric"
                    value={s.days || ""}
                    onChange={(e) => update(i, { days: Number(e.target.value) || 0, manual: true })}
                    className={cn(control, "text-center tabular-nums")}
                  />
                </label>
                {mode === "partial" && segments.length > 1 ? (
                  <button
                    type="button"
                    aria-label="Хасах"
                    onClick={() => setSegments((list) => list.filter((_, k) => k !== i))}
                    className="min-h-12 rounded-[10px] border border-line text-lg text-muted"
                  >
                    ×
                  </button>
                ) : (
                  <span className="hidden md:block" />
                )}
              </div>
            ))}
            {mode === "partial" && segments.length < 3 && (
              <button
                type="button"
                onClick={() => setSegments((list) => [...list, blank()])}
                className="self-start rounded-[10px] border border-dashed border-line px-4 py-2 text-sm font-semibold text-blue-dark"
              >
                + Дахин нэг хугацаа нэмэх
              </button>
            )}
            <div className="flex items-center justify-between rounded-[12px] bg-soft px-4 py-3">
              <span className="font-semibold text-navy">Нийт амрах ажлын өдөр</span>
              <b className="text-2xl text-navy tabular-nums">{total}</b>
            </div>
            <p className="text-sm text-muted">
              Даваа–Баасан гаргийг, тогтмол баярын өдрүүдийг хасаж тоолно. Цагаан сар зэрэг жил бүр өөрчлөгддөг баярыг өөрөө засна уу.
            </p>
          </div>
        )}
      </Panel>

      <Panel title="Нэмэлт мэдээлэл">
        <Grid>
          <Input label="Орлон ажиллах ажилтан" name="substitute" full placeholder="Нэр, албан тушаал" />
          <label className="flex min-w-0 flex-col gap-2 text-sm font-semibold">
            Амралтын мөнгө
            <select name="pay" value={pay} onChange={(e) => setPay(e.target.value)} className={control}>
              {Object.entries(LEAVE_PAY).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          {pay !== "regular" && <Input label="Аль өдрийн цалин / огноо" name="pay_date" type="date" />}
          <Textarea label="Тусгай тэмдэглэл" name="note" rows={3} />
        </Grid>
      </Panel>

      <div>
        <SubmitButton>Өргөдөл илгээх</SubmitButton>
      </div>
    </ActionForm>
  );
}

/** Утгыг нь кодоор удирддаг огнооны талбар */
function DateField(props: { label: string; name: string; value: string; onChange: (v: string) => void; required?: boolean }) {
  return (
    <label className="flex min-w-0 flex-col gap-2 text-sm font-semibold">
      <span>
        {props.label}
        {props.required && <span className="text-[#c62828]"> *</span>}
      </span>
      <input type="date" name={props.name} required={props.required} value={props.value} onChange={(e) => props.onChange(e.target.value)} className={control} />
    </label>
  );
}
