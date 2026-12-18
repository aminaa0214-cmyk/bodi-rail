import { portal } from "@/lib/areas";
import Link from "next/link";
import { redirect } from "next/navigation";
import { RouteList } from "@/components/staff/routes/RouteList";
import { Notice, PageTitle, Tabs } from "@/components/staff/ui";
import { cn } from "@/lib/cn";
import { monthLabel } from "@/lib/payroll";
import { CREW_KEYS, CREW_ROLES, fmtNight, fmtStamp, fuelChain, fuelUsed, routeHours, routeNight, shortName, tabelShort, tonKm, type Route } from "@/lib/routes";
import { requireStaff } from "@/lib/staff";
import { addDays, fmtHours, todayUB } from "@/lib/timesheet";

export const metadata = { title: "Маршрутын бүртгэл" };

type Props = { searchParams: Promise<{ m?: string; loco?: string }> };

const shift = (month: string, n: number) => {
  const d = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1 + n, 1));
  return d.toISOString().slice(0, 10);
};
const n = (v: number | null | undefined) => (v == null ? "" : String(Number(v)));

/**
 * Маршрутын бүртгэлийн хуудас (Marshrut_burtgel Excel шиг): зүтгүүр тус бүр, түлш хүлээлцсэн дарааллаар.
 * Бүртгэгдээгүй маршрут, түлшний зөрүүг тэмдэглэнэ. Хүний нөөц харж, засна (доорх жагсаалт); нягтлан, захирал харна.
 */
export default async function RouteSheetPage({ searchParams }: Props) {
  const sp = await searchParams;
  const { supabase, has } = await requireStaff();
  if (!(has("hr") || has("accountant") || has("ceo"))) redirect(portal("/marshrut"));
  /** Хүний нөөц засна; нягтлан, захирал харна */
  const hr = has("hr");

  const month = sp.m && /^\d{4}-\d{2}$/.test(sp.m) ? `${sp.m}-01` : `${todayUB().slice(0, 7)}-01`;
  const next = shift(month, 1);
  // Өмнөх, дараах маршрутыг олохын тулд өмнөх сар, дараагийн 10 хоногийг мөн уншина
  const [{ data: routeRows, error }, { data: workerRows }] = await Promise.all([
    supabase
      .from("routes")
      .select("*")
      .gte("start_at", `${shift(month, -1)}T00:00:00`)
      .lt("start_at", `${addDays(next, 10)}T00:00:00`)
      .order("start_at")
      .limit(6000),
    supabase.from("ts_workers").select("id, full_name, tabel_no"),
  ]);
  const ready = !error;
  const lookup = (routeRows ?? []) as Route[];
  const inMonth = lookup.filter((r) => r.start_at >= `${month}T00:00:00` && r.start_at < `${next}T00:00:00`);
  const workers = Object.fromEntries(
    ((workerRows ?? []) as { id: string; full_name: string; tabel_no?: string | null }[]).map((w) => [w.id, { name: w.full_name, tabel: w.tabel_no ?? null }]),
  );

  const { sheets, missing } = fuelChain(inMonth, lookup);
  const locos = [...sheets.keys()];
  const loco = sp.loco && sheets.has(sp.loco) ? sp.loco : locos[0];
  const lines = loco ? (sheets.get(loco) ?? []) : [];
  /** Засах жагсаалт: сонгосон зүтгүүрийн маршрутууд, хуудастай ижил дарааллаар */
  const editRoutes = lines.flatMap((l) => (l.type === "route" ? [l.route] : []));
  const issueCount = (k: string) => (sheets.get(k) ?? []).filter((l) => l.type === "gap" || l.issues.length > 0).length;
  const q = (m: string, l?: string) => `?m=${m.slice(0, 7)}${l ? `&loco=${encodeURIComponent(l)}` : ""}`;

  const totals = lines.reduce(
    (t, l) => {
      if (l.type !== "route") return t;
      t.count++;
      t.hours += routeHours(l.route.start_at, l.route.end_at);
      t.night += routeNight(l.route.start_at, l.route.end_at);
      t.fuel += fuelUsed(l.route) ?? 0;
      t.tkm += tonKm(l.route);
      return t;
    },
    { count: 0, hours: 0, night: 0, fuel: 0, tkm: 0 },
  );

  const crewCell = (r: Route, k: (typeof CREW_KEYS)[number]) => {
    const id = r[k];
    if (!id) return "";
    const w = workers[id];
    return (
      <span title={`${CREW_ROLES[k]}: ${w?.name ?? "—"}${w?.tabel ? ` (${w.tabel})` : ""}`}>
        {shortName(w?.name) || "—"}
        {w?.tabel && <span className="block text-[11px] text-muted">{tabelShort(w.tabel)}</span>}
      </span>
    );
  };

  const th = "border border-ph px-2 py-2 text-left font-semibold whitespace-nowrap";
  const td = "border border-ph px-2 py-1.5 align-top whitespace-nowrap";

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title="Маршрутын бүртгэл" />

      {!ready && <Notice tone="error">Маршрутын бүртгэл хараахан идэвхжээгүй байна (routes.sql ажиллуулаагүй).</Notice>}

      <div className="flex flex-wrap items-center gap-3">
        <Link href={q(shift(month, -1), loco)} className="min-h-10 rounded-[10px] border border-line px-4 py-2 font-semibold text-navy no-underline hover:bg-soft">
          ← Өмнөх сар
        </Link>
        <b className="text-lg text-navy">{monthLabel(month)}</b>
        <Link href={q(next, loco)} className="min-h-10 rounded-[10px] border border-line px-4 py-2 font-semibold text-navy no-underline hover:bg-soft">
          Дараах сар →
        </Link>
      </div>

      {missing.length > 0 && (
        <div role="alert" className="flex flex-col gap-2 rounded-[10px] bg-[#fdecea] px-4 py-3 text-sm text-[#c62828]">
          <b>Бүртгэгдээгүй маршрут: {new Set(missing.map((m) => m.no.toUpperCase())).size}</b>
          <ul className="flex flex-col gap-0.5">
            {missing.slice(0, 30).map((m) => (
              <li key={`${m.no}-${m.by}-${m.at}`}>
                №{m.no} — {m.loco}, №{m.by} ({fmtStamp(m.at)}) түлшээ энэ маршрутаас хүлээж авсан гэж бичсэн.
              </li>
            ))}
            {missing.length > 30 && <li>… бусад {missing.length - 30}</li>}
          </ul>
          <span className="text-xs">Машинчаар бүртгүүлэх эсвэл түлш хүлээлцсэн маршрутын дугаарыг засна уу.</span>
        </div>
      )}

      {locos.length > 0 ? (
        <Tabs items={locos.map((l) => ({ href: q(month, l), label: l, active: l === loco, count: issueCount(l) }))} />
      ) : (
        ready && <Notice tone="info">Энэ сард маршрут бүртгэгдээгүй байна.</Notice>
      )}

      {lines.length > 0 && (
        <>
          <p className="text-sm text-muted">
            {totals.count} маршрут · ажилласан {fmtHours(totals.hours)} цаг · шөнийн {fmtHours(totals.night)} цаг · түлш {totals.fuel.toLocaleString("mn-MN")} л · {Math.round(totals.tkm).toLocaleString("mn-MN")} тн·км.
            Маршрутууд түлш хүлээлцсэн дарааллаар (хүлээн авсан түлш = өмнөх маршрутын хүлээлгэн өгсөн түлш). Улаан мөр: зөрчилтэй.
          </p>
          <div className="max-h-[75dvh] overflow-auto rounded-card border border-ph bg-white">
            <table className="w-full border-collapse text-xs tabular-nums">
              <thead className="sticky top-0 z-10 bg-soft text-navy">
                <tr>
                  <th className={th}>Огноо</th>
                  <th className={th}>Маршрут №</th>
                  <th className={th}>Халаалгын хуудас №</th>
                  <th className={th}>Харилцагч</th>
                  <th className={th}>Машинч</th>
                  <th className={th}>Туслах машинч</th>
                  <th className={th}>Дагалдан 1</th>
                  <th className={th}>Дагалдан 2</th>
                  <th className={th}>Зааварлагч машинч</th>
                  <th className={th}>Ажилд ирсэн</th>
                  <th className={th}>Ажил дууссан</th>
                  <th className={th}>Ажилласан цаг</th>
                  <th className={th}>Түлш хүлээлцсэн маршрут</th>
                  <th className={th}>Хүлээн авсан түлш</th>
                  <th className={th}>Хүлээлгэн өгсөн түлш</th>
                  <th className={th}>Зэхсэн түлш</th>
                  <th className={th}>Түлш зарцуулалт</th>
                  <th className={th}>Ажлын төрөл</th>
                  <th className={th}>Чиглэл</th>
                  <th className={th}>NS</th>
                  <th className={th}>Вагон</th>
                  <th className={th}>Бохир жин</th>
                  <th className={th}>Цэвэр жин</th>
                  <th className={th}>Зай, км</th>
                  <th className={th}>Тн·км</th>
                  <th className={th}>Шалгалт</th>
                </tr>
              </thead>
              <tbody>
                {lines.map((l, i) =>
                  l.type === "gap" ? (
                    <tr key={`gap-${i}`} className="bg-[#fff4e0]">
                      <td colSpan={26}className="border border-ph px-3 py-2 font-semibold text-[#9a5b00]">
                        ⚠ {l.text}
                      </td>
                    </tr>
                  ) : (
                    <tr key={l.route.id} className={cn(l.issues.length > 0 && "bg-[#fdecea]/60")}>
                      <td className={td}>{l.route.start_at.slice(0, 10)}</td>
                      <td className={cn(td, "font-semibold text-navy")}>{l.route.route_no}</td>
                      <td className={td}>{l.route.heat_sheet_no}</td>
                      <td className={td}>{l.route.customer}</td>
                      {CREW_KEYS.map((k) => (
                        <td key={k} className={td}>
                          {crewCell(l.route, k)}
                        </td>
                      ))}
                      <td className={td}>{fmtStamp(l.route.start_at)}</td>
                      <td className={td}>{fmtStamp(l.route.end_at)}</td>
                      <td className={cn(td, "text-right")}>{fmtHours(routeHours(l.route.start_at, l.route.end_at))}</td>
                      <td className={cn(td, l.issues.some((x) => x.kind === "missing" || x.kind === "no_ref") && "font-bold text-[#c62828]")}>{l.route.fuel_route_no}</td>
                      <td className={cn(td, "text-right", l.issues.some((x) => x.kind === "fuel") && "font-bold text-[#c62828]")}>{n(l.route.fuel_received)}</td>
                      <td className={cn(td, "text-right")}>{n(l.route.fuel_handed)}</td>
                      <td className={cn(td, "text-right")}>{n(l.route.fuel_added)}</td>
                      <td className={cn(td, "text-right")}>{n(fuelUsed(l.route))}</td>
                      <td className={td}>{l.route.work_type}</td>
                      <td className={td}>{l.route.direction}</td>
                      <td className={cn(td, "text-right")}>{fmtNight(routeNight(l.route.start_at, l.route.end_at))}</td>
                      <td className={cn(td, "text-right")}>{n(l.route.wagons)}</td>
                      <td className={cn(td, "text-right")}>{n(l.route.gross_weight)}</td>
                      <td className={cn(td, "text-right")}>{n(l.route.net_weight)}</td>
                      <td className={cn(td, "text-right")}>{n(l.route.distance_km)}</td>
                      <td className={cn(td, "text-right")}>{tonKm(l.route) ? tonKm(l.route).toLocaleString("mn-MN") : ""}</td>
                      <td className={cn(td, "min-w-[260px] whitespace-normal text-[#c62828]")}>
                        {l.issues.map((x) => (
                          <span key={x.text} className="block">
                            {x.text}
                          </span>
                        ))}
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted">
            Багийн ажилд ирэх цаг өмнөх багийн ажил дуусахаас өмнө байж болох тул дарааллыг цагаар биш, түлшний холбоосоор тогтооно.
            {hr && " Маршрутыг доорх жагсаалтаас засна, дутуу маршрутыг нэмнэ."}
          </p>
        </>
      )}

      {/* Хүний нөөц: сонгосон зүтгүүрийн маршрутыг засах, устгах, дутуу маршрут нэмэх (түлшний дарааллаар) */}
      {hr && ready && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-extrabold text-navy">Маршрут засах, нэмэх{loco ? ` · ${loco}` : ""}</h2>
          <RouteList
            key={`${month}-${loco ?? ""}`}
            routes={editRoutes}
            workers={workers}
            canCreate
            editable={editRoutes.map((r) => r.id)}
            hr
            me={null}
          />
        </section>
      )}
    </div>
  );
}
