"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { lookupTabel, saveRoute, type RouteInput } from "@/app/portal/route-actions";
import { cn } from "@/lib/cn";
import { CUSTOMERS, DIRECTIONS, LOCOS, WORK_TYPES, directionKm, fuelUsed, routeHours, routeNight, tabelNorm, tonKm } from "@/lib/routes";

const input = "h-10 w-full rounded-lg border border-line bg-white px-3 text-[15px] text-navy";
const EMPTY: RouteInput = {
  route_no: "",
  heat_sheet_no: "",
  loco: "",
  customer: "",
  work_type: "",
  direction: "",
  start_at: "",
  end_at: "",
  driver: "",
  assistant: "",
  apprentice1: "",
  apprentice2: "",
  instructor: "",
  fuel_route_no: "",
  fuel_received: "",
  fuel_handed: "",
  fuel_added: "",
  wagons: "",
  gross_weight: "",
  net_weight: "",
  distance_km: "",
  note: "",
};

const CREW: { key: "driver" | "assistant" | "apprentice1" | "apprentice2" | "instructor"; label: string }[] = [
  { key: "driver", label: "Машинч" },
  { key: "assistant", label: "Туслах машинч" },
  { key: "instructor", label: "Зааварлагч машинч" },
  { key: "apprentice1", label: "Дагалдан 1" },
  { key: "apprentice2", label: "Дагалдан 2" },
];

const fmt = (h: number) => (Math.round(h * 100) / 100).toString();

/**
 * Маршрут бүртгэх, засах маягт. Машинч өөрөө бүртгэнэ (машинчийн талбар нь өөрийнх, засагдахгүй); хүний нөөц машинчийг
 * табелийн дугаараар бичнэ. Багийн гишүүдийг табелийн дугаараар ("427") бичихэд нэр нь гарна.
 */
export function RouteForm({
  id,
  initial,
  hr,
  me,
  onDone,
}: {
  id: string | null;
  initial?: Partial<RouteInput>;
  hr: boolean;
  /** Машинч өөрөө (нэр, табель) */
  me: { name: string; tabel: string | null } | null;
  onDone: () => void;
}) {
  const router = useRouter();
  const [f, setF] = useState<RouteInput>({ ...EMPTY, ...initial });
  const [names, setNames] = useState<Record<string, { name: string; position: string | null } | null>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const set = (k: keyof RouteInput, v: string) => {
    setF((x) => ({ ...x, [k]: v }));
    setError(null);
  };

  // Табелийн дугаараар нэр татна (бичиж дуусахыг 300мс хүлээнэ)
  const codes = CREW.filter((c) => hr || c.key !== "driver").map((c) => f[c.key].trim());
  const codeKey = codes.join("|");
  useEffect(() => {
    const list = codeKey.split("|").filter((c) => tabelNorm(c));
    if (!list.length) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const found = await lookupTabel(list);
      setNames((prev) => {
        const next = { ...prev };
        for (const c of list) next[c] = found[c] ?? null;
        return next;
      });
    }, 300);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [codeKey]);

  const hours = routeHours(f.start_at, f.end_at);
  const night = routeNight(f.start_at, f.end_at);
  const fuel = useMemo(
    () =>
      fuelUsed({
        fuel_received: f.fuel_received === "" ? null : Number(f.fuel_received),
        fuel_handed: f.fuel_handed === "" ? null : Number(f.fuel_handed),
        fuel_added: f.fuel_added === "" ? null : Number(f.fuel_added),
      }),
    [f.fuel_received, f.fuel_handed, f.fuel_added],
  );
  const needFuel = f.work_type !== "Сулаар";
  /** Тээвэр: тонн·км (машинчийн KPI) бодогдохын тулд чиглэл, зай, бохир жин заавал */
  const needCargo = f.work_type === "Тээвэр";
  const tkm = tonKm({ gross_weight: f.gross_weight === "" ? null : Number(f.gross_weight), distance_km: f.distance_km === "" ? null : Number(f.distance_km) });

  /** Чиглэл сонгоход зайг автоматаар бөглөнө (гараар өөрчилсөн бол хэвээр) */
  const setDirection = (v: string) =>
    setF((x) => {
      const prevAuto = directionKm(x.direction);
      const km = directionKm(v);
      const untouched = x.distance_km === "" || (prevAuto != null && Number(x.distance_km) === prevAuto);
      return { ...x, direction: v, distance_km: untouched && km != null ? String(km) : x.distance_km };
    });

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (f.start_at && f.end_at && hours <= 0) return setError("Ажил дууссан цаг ажилд ирсэн цагаас хойш байх ёстой.");
    if (hours > 48) return setError("Маршрут 48 цагаас урт байж болохгүй. Огноогоо шалгана уу.");
    for (const c of CREW) {
      const v = f[c.key].trim();
      if (v && (hr || c.key !== "driver") && names[v] === null) return setError(`${c.label}: табель № ${v} олдсонгүй.`);
    }
    startTransition(async () => {
      const res = await saveRoute(id, f);
      if ("error" in res) return setError(res.error);
      router.refresh();
      onDone();
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5 rounded-card border border-ph bg-white p-5">
      <h2 className="text-lg font-extrabold text-navy">{id ? "Маршрут засах" : "Шинэ маршрут"}</h2>
      <p className="-mt-3 text-sm text-muted">
        Маршрутын хуудсаар бүх мэдээллийг үнэн зөв бөглөнө үү. Хамт явсан туслах машинч, зааварлагч, дагалдангийн табелийн дугаарыг (жишээ нь E000427 бол 427)
        бичнэ. Тэдэнд энэ маршрутын цаг, шөнийн цаг автоматаар ижил орно.
      </p>

      <fieldset className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3">
        <legend className="mb-2 text-sm font-bold text-navy">Маршрут</legend>
        <Field label="Маршрутын №" required>
          <input value={f.route_no} onChange={(e) => set("route_no", e.target.value)} required maxLength={40} placeholder="А11099" className={input} />
        </Field>
        <Field label="Халаалгын хуудас №">
          <input value={f.heat_sheet_no} onChange={(e) => set("heat_sheet_no", e.target.value)} maxLength={40} className={input} />
        </Field>
        <Field label="Зүтгүүр" required>
          <select value={f.loco} onChange={(e) => set("loco", e.target.value)} required className={input}>
            <option value="">—</option>
            {[...new Set([...LOCOS, ...(f.loco ? [f.loco] : [])])].map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </Field>
        <Field label="Харилцагч" required>
          <input value={f.customer} onChange={(e) => set("customer", e.target.value)} required maxLength={100} list="route-customers" className={input} />
          <datalist id="route-customers">
            {CUSTOMERS.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </Field>
        <Field label="Ажлын төрөл" required>
          <select value={f.work_type} onChange={(e) => set("work_type", e.target.value)} required className={input}>
            <option value="">—</option>
            {[...new Set([...WORK_TYPES, ...(f.work_type ? [f.work_type] : [])])].map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </Field>
        <Field label="Чиглэл" required={needCargo}>
          <input
            value={f.direction}
            onChange={(e) => {
              setDirection(e.target.value);
              setError(null);
            }}
            required={needCargo}
            maxLength={100}
            list="route-directions"
            placeholder="ЦЦ-Номгон"
            className={input}
          />
          <datalist id="route-directions">
            {DIRECTIONS.map((d) => (
              <option key={d} value={d} />
            ))}
          </datalist>
        </Field>
      </fieldset>

      <fieldset className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3">
        <legend className="mb-2 text-sm font-bold text-navy">Цаг</legend>
        <Field label="Ажилд ирсэн цаг" required>
          <input type="datetime-local" value={f.start_at} onChange={(e) => set("start_at", e.target.value)} required className={input} />
        </Field>
        <Field label="Ажил дууссан цаг" required>
          <input type="datetime-local" value={f.end_at} onChange={(e) => set("end_at", e.target.value)} required className={input} />
        </Field>
        <div className="flex flex-col justify-end gap-1 rounded-lg bg-soft px-3 py-2 text-sm text-navy">
          <span>
            Ажилласан: <b className="tabular-nums">{hours > 0 ? `${fmt(hours)} цаг` : "—"}</b>
          </span>
          <span title="22:00–06:00-д орсон цаг, автоматаар">
            Шөнийн цаг: <b className="tabular-nums">{hours > 0 ? `${fmt(night)} цаг` : "—"}</b>
          </span>
        </div>
      </fieldset>

      <fieldset className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-3">
        <legend className="mb-2 text-sm font-bold text-navy">Бригад (табелийн дугаар)</legend>
        {CREW.map((c) => {
          const self = c.key === "driver" && !hr;
          const v = f[c.key].trim();
          const found = v ? names[v] : undefined;
          return (
            <Field key={c.key} label={c.label} required={c.key === "driver"}>
              {self ? (
                <div className="flex h-10 items-center rounded-lg border border-line bg-soft px-3 text-[15px] text-navy">
                  {me?.name ?? "—"}
                  {me?.tabel && <span className="ml-2 text-xs text-muted">{me.tabel}</span>}
                </div>
              ) : (
                <>
                  <input
                    value={f[c.key]}
                    onChange={(e) => set(c.key, e.target.value.replace(/[^0-9EeЕе]/g, ""))}
                    inputMode="numeric"
                    maxLength={8}
                    placeholder="427"
                    required={c.key === "driver"}
                    className={cn(input, found === null && "border-[#c62828]")}
                  />
                  <span className={cn("min-h-4 text-xs", found === null ? "text-[#c62828]" : "text-muted")}>
                    {!v ? "" : found === undefined ? "…" : found === null ? "Табель олдсонгүй" : `${found.name}${found.position ? ` · ${found.position}` : ""}`}
                  </span>
                </>
              )}
            </Field>
          );
        })}
      </fieldset>

      <fieldset className="grid grid-cols-[repeat(auto-fit,minmax(170px,1fr))] gap-3">
        <legend className="mb-2 text-sm font-bold text-navy">Түлш, ачаа</legend>
        <Field label="Түлш хүлээлцсэн маршрут">
          <input value={f.fuel_route_no} onChange={(e) => set("fuel_route_no", e.target.value)} maxLength={40} className={input} />
        </Field>
        <Field label="Хүлээн авсан түлш (л)" required={needFuel}>
          <input type="number" min="0" step="1" value={f.fuel_received} onChange={(e) => set("fuel_received", e.target.value)} required={needFuel} className={input} />
        </Field>
        <Field label="Хүлээлгэн өгсөн түлш (л)" required={needFuel}>
          <input type="number" min="0" step="1" value={f.fuel_handed} onChange={(e) => set("fuel_handed", e.target.value)} required={needFuel} className={input} />
        </Field>
        <Field label="Зэхсэн түлш (л)">
          <input type="number" min="0" step="1" value={f.fuel_added} onChange={(e) => set("fuel_added", e.target.value)} className={input} />
        </Field>
        <div className="flex flex-col justify-end rounded-lg bg-soft px-3 py-2 text-sm text-navy">
          Зарцуулалт: <b className="tabular-nums">{fuel == null ? "—" : `${fmt(fuel)} л`}</b>
        </div>
        <Field label="Вагоны тоо">
          <input type="number" min="0" step="1" value={f.wagons} onChange={(e) => set("wagons", e.target.value)} className={input} />
        </Field>
        <Field label="Бохир жин (тн)" required={needCargo}>
          <input type="number" min="0" step="0.01" value={f.gross_weight} onChange={(e) => set("gross_weight", e.target.value)} required={needCargo} className={input} />
        </Field>
        <Field label="Цэвэр жин (тн)">
          <input type="number" min="0" step="0.01" value={f.net_weight} onChange={(e) => set("net_weight", e.target.value)} className={input} />
        </Field>
        <Field label="Туулсан зай (км)" required={needCargo}>
          <input type="number" min="0" step="0.01" value={f.distance_km} onChange={(e) => set("distance_km", e.target.value)} required={needCargo} className={input} />
        </Field>
        <div className="flex flex-col justify-end rounded-lg bg-soft px-3 py-2 text-sm text-navy" title="Бохир жин × туулсан зай. Машинчийн улирлын KPI.">
          Тонн·км: <b className="tabular-nums">{tkm ? tkm.toLocaleString("mn-MN") : "—"}</b>
        </div>
      </fieldset>

      <Field label="Тэмдэглэл">
        <input value={f.note} onChange={(e) => set("note", e.target.value)} maxLength={500} className={input} />
      </Field>

      {fuel != null && fuel < 0 && <p className="rounded-[10px] bg-[#fff4e0] px-4 py-2 text-sm font-semibold text-[#9a5b00]">Түлшний зарцуулалт хасах гарч байна. Тоогоо шалгана уу.</p>}
      {error && (
        <p role="alert" className="rounded-[10px] bg-[#fdecea] px-4 py-3 text-sm font-semibold text-[#c62828]">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pending} className="min-h-11 rounded-[10px] bg-blue px-6 font-semibold text-white hover:bg-blue-dark disabled:opacity-50">
          {pending ? "Түр хүлээнэ үү…" : "Хадгалах"}
        </button>
        <button type="button" onClick={onDone} className="min-h-11 rounded-[10px] border border-line px-5 font-semibold text-navy hover:bg-soft">
          Болих
        </button>
      </div>
    </form>
  );
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-sm font-semibold text-navy">
      <span>
        {label}
        {required && <span className="text-[#c62828]"> *</span>}
      </span>
      {children}
    </label>
  );
}
