"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteRoute, type RouteInput } from "@/app/portal/route-actions";
import { cn } from "@/lib/cn";
import { CREW_KEYS, CREW_ROLES, fmtStamp, fuelUsed, routeHours, routeNight, tabelShort, type Route } from "@/lib/routes";
import { RouteForm } from "./RouteForm";

const fmt = (h: number) => (Math.round(h * 100) / 100).toString();
const s = (v: unknown) => (v == null ? "" : String(v));

/** Маршрутын жагсаалт. Засах эрхтэй мөрөнд Засах/Устгах; машинч, хүний нөөцөд "Шинэ маршрут". */
export function RouteList({
  routes,
  workers,
  canCreate,
  editable,
  hr,
  me,
  highlight,
}: {
  routes: Route[];
  /** ажилтны id → нэр, табель */
  workers: Record<string, { name: string; tabel: string | null }>;
  canCreate: boolean;
  /** Засах боломжтой маршрутын id-ууд */
  editable: string[];
  hr: boolean;
  me: { name: string; tabel: string | null } | null;
  /** Тодруулах ажилтан (цаг бүртгэлээс ирсэн бол) */
  highlight?: string | null;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const canEdit = new Set(editable);

  const toInput = (r: Route): Partial<RouteInput> => {
    const tab = (id: string | null) => (id ? tabelShort(workers[id]?.tabel) : "");
    return {
      route_no: r.route_no,
      heat_sheet_no: s(r.heat_sheet_no),
      loco: s(r.loco),
      customer: s(r.customer),
      work_type: s(r.work_type),
      direction: s(r.direction),
      start_at: r.start_at.slice(0, 16),
      end_at: r.end_at.slice(0, 16),
      driver: tab(r.driver_id),
      assistant: tab(r.assistant_id),
      apprentice1: tab(r.apprentice1_id),
      apprentice2: tab(r.apprentice2_id),
      instructor: tab(r.instructor_id),
      fuel_route_no: s(r.fuel_route_no),
      fuel_received: s(r.fuel_received),
      fuel_handed: s(r.fuel_handed),
      fuel_added: s(r.fuel_added),
      wagons: s(r.wagons),
      gross_weight: s(r.gross_weight),
      net_weight: s(r.net_weight),
      distance_km: s(r.distance_km),
      note: s(r.note),
    };
  };

  function remove(r: Route) {
    if (!confirm(`${r.route_no} маршрутыг устгах уу? Багийн гишүүдийн шөнийн цаг дахин бодогдоно.`)) return;
    setError(null);
    startTransition(async () => {
      const res = await deleteRoute(r.id);
      if ("error" in res) return setError(res.error);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-4">
      {canCreate && editing !== "new" && (
        <div>
          <button type="button" onClick={() => setEditing("new")} className="min-h-11 rounded-[10px] bg-blue px-5 font-semibold text-white hover:bg-blue-dark">
            + Шинэ маршрут
          </button>
        </div>
      )}
      {editing === "new" && <RouteForm id={null} hr={hr} me={me} onDone={() => setEditing(null)} />}
      {error && (
        <p role="alert" className="rounded-[10px] bg-[#fdecea] px-4 py-3 text-sm font-semibold text-[#c62828]">
          {error}
        </p>
      )}

      {routes.length === 0 ? (
        <p className="rounded-card border border-dashed border-line bg-white p-8 text-center text-muted">Энэ сард маршрут алга.</p>
      ) : (
        <div className="overflow-x-auto rounded-card border border-ph bg-white">
          <table className="w-max min-w-full border-collapse text-sm tabular-nums">
            <thead className="bg-soft text-left text-navy">
              <tr>
                <th className="px-3 py-2">Маршрут</th>
                <th className="px-3 py-2">Зүтгүүр · төрөл</th>
                <th className="px-3 py-2">Ирсэн – дууссан</th>
                <th className="px-3 py-2 text-right">Цаг</th>
                <th className="px-3 py-2 text-right" title="22:00–06:00">
                  Шөнө
                </th>
                <th className="px-3 py-2">Бригад</th>
                <th className="px-3 py-2 text-right">Түлш (л)</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody>
              {routes.map((r) =>
                editing === r.id ? (
                  <tr key={r.id}>
                    <td colSpan={8} className="p-2">
                      <RouteForm id={r.id} initial={toInput(r)} hr={hr} me={me} onDone={() => setEditing(null)} />
                    </td>
                  </tr>
                ) : (
                  <tr key={r.id} className={cn("border-t border-ph align-top", highlight && CREW_KEYS.some((k) => r[k] === highlight) && "bg-sky/40")}>
                    <td className="px-3 py-2">
                      <b className="text-navy">{r.route_no}</b>
                      <div className="text-xs text-muted">
                        {r.customer}
                        {r.direction ? ` · ${r.direction}` : ""}
                      </div>
                      {r.source === "excel" && <div className="text-[11px] text-muted">Excel-ээс</div>}
                    </td>
                    <td className="px-3 py-2">
                      {r.loco}
                      <div className="text-xs text-muted">{r.work_type}</div>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      {fmtStamp(r.start_at)} – {fmtStamp(r.end_at)}
                    </td>
                    <td className="px-3 py-2 text-right">{fmt(routeHours(r.start_at, r.end_at))}</td>
                    <td className="px-3 py-2 text-right font-bold text-navy">{fmt(routeNight(r.start_at, r.end_at)) || ""}</td>
                    <td className="px-3 py-2">
                      <ul className="flex flex-col gap-0.5 text-xs">
                        {CREW_KEYS.filter((k) => r[k]).map((k) => (
                          <li key={k} className={cn(highlight === r[k] && "font-bold text-navy")}>
                            <span className="text-muted">{CREW_ROLES[k]}:</span> {workers[r[k]!]?.name ?? "—"}
                            {workers[r[k]!]?.tabel && <span className="ml-1 text-muted">({tabelShort(workers[r[k]!]?.tabel)})</span>}
                          </li>
                        ))}
                      </ul>
                    </td>
                    <td className="px-3 py-2 text-right">{fuelUsed(r) == null ? "" : fmt(fuelUsed(r)!)}</td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      {canEdit.has(r.id) && (
                        <span className="flex gap-2">
                          <button type="button" onClick={() => setEditing(r.id)} className="text-sm font-semibold text-blue-dark underline">
                            Засах
                          </button>
                          <button type="button" disabled={pending} onClick={() => remove(r)} className="text-sm font-semibold text-[#c62828] underline disabled:opacity-50">
                            Устгах
                          </button>
                        </span>
                      )}
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
