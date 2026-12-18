import { portal } from "@/lib/areas";
import Link from "next/link";
import { RouteList } from "@/components/staff/routes/RouteList";
import { Notice, PageTitle } from "@/components/staff/ui";
import { monthLabel } from "@/lib/payroll";
import { CREW_KEYS, crewOf, isDriverPosition, nightByWorker, routeHours, tabelShort, type Route } from "@/lib/routes";
import { requireStaff } from "@/lib/staff";
import { addDays, fmtHours, todayUB } from "@/lib/timesheet";

export const metadata = { title: "Маршрут" };

type Props = { searchParams: Promise<{ m?: string; w?: string }> };

const shift = (month: string, n: number) => {
  const d = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)) - 1 + n, 1));
  return d.toISOString().slice(0, 10);
};

/**
 * Маршрутын бүртгэл. Машинч өөрийн маршрутаа бүртгэнэ; багийн гишүүд (туслах, зааварлагч, дагалдан) өөрсдийн маршрутыг харна;
 * хүний нөөц, нягтлан, захирал бүгдийг. Шөнийн цаг энэ бүртгэлээс автоматаар цаг бүртгэл, цалинд орно.
 */
export default async function RoutePage({ searchParams }: Props) {
  const sp = await searchParams;
  const { supabase, me, has } = await requireStaff();
  const hr = has("hr");
  const month = sp.m && /^\d{4}-\d{2}$/.test(sp.m) ? `${sp.m}-01` : `${todayUB().slice(0, 7)}-01`;
  const next = shift(month, 1);
  const last = addDays(next, -1);

  const [{ data: routeRows, error }, { data: workerRows }, { data: months }] = await Promise.all([
    supabase.from("routes").select("*").lt("start_at", `${next}T00:00:00`).gt("end_at", `${month}T00:00:00`).order("start_at").limit(3000),
    supabase.from("ts_workers").select("*"),
    supabase.from("pay_months").select("month, status").in("month", [shift(month, -1), month, next]),
  ]);
  const ready = !error;
  const routes = (routeRows ?? []) as Route[];
  const workers = (workerRows ?? []) as { id: string; full_name: string; position: string | null; tabel_no?: string | null; user_id: string | null; is_active: boolean }[];
  const byId = Object.fromEntries(workers.map((w) => [w.id, { name: w.full_name, tabel: w.tabel_no ?? null }]));
  const mine = workers.find((w) => w.user_id === me.user_id && w.is_active) ?? null;
  const driver = !!mine && isDriverPosition(mine.position);
  const canCreate = ready && (hr || driver);
  const closed = new Set(((months ?? []) as { month: string; status: string }[]).filter((m) => m.status !== "draft").map((m) => m.month));
  const editable = routes
    .filter((r) => hr || (mine && r.driver_id === mine.id && !closed.has(`${r.start_at.slice(0, 7)}-01`)))
    .map((r) => r.id);

  // Шөнийн цагийн нэгтгэл (Excel-ийн NS хуудас): энэ сартай давхцсан маршрутууд, шөнийн минут орсон өдрөөр (цалинтай ижил)
  const night = nightByWorker(routes, month, last);
  const summary = [...new Set(routes.flatMap((r) => crewOf(r)))]
    .map((id) => ({
      id,
      name: byId[id]?.name ?? "—",
      tabel: byId[id]?.tabel ?? null,
      count: routes.filter((r) => CREW_KEYS.some((k) => r[k] === id)).length,
      hours: routes.filter((r) => CREW_KEYS.some((k) => r[k] === id)).reduce((a, r) => a + routeHours(r.start_at, r.end_at), 0),
      night: Object.values(night.get(id) ?? {}).reduce((a, b) => a + b, 0),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "mn"));
  const seeAll = hr || has("accountant") || has("ceo");
  const shown = seeAll ? summary : summary.filter((x) => x.id === mine?.id);

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title="Маршрут">
        {seeAll && ready && (
          <Link href={portal(`/marshrut/burtgel?m=${month.slice(0, 7)}`)} className="min-h-10 rounded-[10px] border border-line px-4 py-2 font-semibold text-navy no-underline hover:bg-soft">
            Бүртгэлийн хуудас (зүтгүүрээр) →
          </Link>
        )}
      </PageTitle>

      {!ready && <Notice tone="error">Маршрутын бүртгэл хараахан идэвхжээгүй байна (routes.sql ажиллуулаагүй).</Notice>}

      <div className="flex flex-wrap items-center gap-3">
        <Link href={portal(`/marshrut?m=${shift(month, -1).slice(0, 7)}`)} className="min-h-10 rounded-[10px] border border-line px-4 py-2 font-semibold text-navy no-underline hover:bg-soft">
          ← Өмнөх сар
        </Link>
        <b className="text-lg text-navy">{monthLabel(month)}</b>
        <Link href={portal(`/marshrut?m=${next.slice(0, 7)}`)} className="min-h-10 rounded-[10px] border border-line px-4 py-2 font-semibold text-navy no-underline hover:bg-soft">
          Дараах сар →
        </Link>
      </div>

      <p className="text-sm text-muted">
        {hr
          ? "Маршрутыг машинч бүртгэнэ. Хүний нөөц бүх маршрутыг засах, Excel-ээс оруулсныг шалгах боломжтой."
          : driver
            ? "Маршрутаа дуусмагц бүртгэнэ үү. Хамт явсан туслах машинч, зааварлагч, дагалдангийн табелийн дугаарыг бичнэ. Цалин илгээгдэх хүртэл засах боломжтой."
            : "Таны багтсан маршрутууд. Маршрутыг машинч бүртгэнэ; алдаа байвал машинчид эсвэл хүний нөөцөд хэлнэ үү."}{" "}
        Шөнийн цаг (22:00–06:00) маршрутаас автоматаар бодогдож цаг бүртгэл, цалинд орно.
      </p>

      {driver && mine && !mine.tabel_no && !hr && (
        <Notice tone="info">Таны табелийн дугаар бүртгэгдээгүй байна. Багийн гишүүд таныг табелиар олохын тулд хүний нөөцөд хандана уу.</Notice>
      )}

      <RouteList
        key={month}
        routes={routes}
        workers={byId}
        canCreate={canCreate}
        editable={editable}
        hr={hr}
        me={mine ? { name: mine.full_name, tabel: mine.tabel_no ?? null } : null}
        highlight={sp.w ?? null}
      />

      {shown.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-extrabold text-navy">Шөнийн цагийн нэгтгэл</h2>
          <div className="overflow-x-auto rounded-card border border-ph bg-white">
            <table className="w-full min-w-[520px] border-collapse text-sm tabular-nums">
              <thead className="bg-soft text-left text-navy">
                <tr>
                  <th className="px-3 py-2">Ажилтан</th>
                  <th className="px-3 py-2">Табель</th>
                  <th className="px-3 py-2 text-right">Маршрут</th>
                  <th className="px-3 py-2 text-right">Ажилласан цаг</th>
                  <th className="px-3 py-2 text-right">Шөнийн цаг</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((x) => (
                  <tr key={x.id} className="border-t border-ph">
                    <td className="px-3 py-1.5 font-semibold text-navy">{x.name}</td>
                    <td className="px-3 py-1.5 text-muted">{tabelShort(x.tabel)}</td>
                    <td className="px-3 py-1.5 text-right">{x.count}</td>
                    <td className="px-3 py-1.5 text-right">{fmtHours(x.hours)}</td>
                    <td className="px-3 py-1.5 text-right font-bold">{fmtHours(x.night)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-muted">
            Сар дамнасан маршрутын шөнийн цаг тухайн минут орсон өдөрт (сард) тооцогдоно: жишээ нь 11.30 22:00 – 12.01 06:00 маршрутын 2 цаг 11-р сард,
            6 цаг 12-р сард. Цалинд энэ дүн орно.
          </p>
        </section>
      )}
    </div>
  );
}
