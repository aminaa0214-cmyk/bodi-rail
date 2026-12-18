import { portal } from "@/lib/areas";
import Link from "next/link";
import { Empty, Notice, PageTitle } from "@/components/staff/ui";
import { isDriverPosition, quarterOf, quarterRange, tabelShort, tonKm, type Route } from "@/lib/routes";
import { requireStaff } from "@/lib/staff";
import { todayUB } from "@/lib/timesheet";

export const metadata = { title: "KPI" };

type Props = { searchParams: Promise<{ q?: string }> };

type KpiRoute = Pick<Route, "id" | "route_no" | "start_at" | "driver_id" | "work_type" | "gross_weight" | "distance_km">;

const shiftQ = (q: string, n: number) => {
  const i = Number(q.slice(0, 4)) * 4 + Number(q.slice(6)) - 1 + n;
  return `${Math.floor(i / 4)}-Q${(i % 4) + 1}`;
};
const fmt = (v: number) => Math.round(v).toLocaleString("mn-MN");

/**
 * KPI: машинчийн тонн·км (бохир жин × туулсан зай), улирлаар. Маршрутын бүртгэлээс автоматаар; маршрутыг эхэлсэн огноогоор улиралд хамааруулна.
 * Машинч өөрийнхөө, хүний нөөц, нягтлан, захирал бүх машинчийнхыг харна.
 */
export default async function KpiPage({ searchParams }: Props) {
  const sp = await searchParams;
  const { supabase, me, has } = await requireStaff();
  const seeAll = has("hr") || has("accountant") || has("ceo");
  const q = sp.q && /^\d{4}-Q[1-4]$/.test(sp.q) ? sp.q : quarterOf(todayUB());
  const range = quarterRange(q);

  const { data: workerRows } = await supabase.from("ts_workers").select("id, full_name, position, tabel_no, user_id, is_active");
  const workers = (workerRows ?? []) as { id: string; full_name: string; position: string | null; tabel_no?: string | null; user_id: string | null; is_active: boolean }[];
  const mine = workers.find((w) => w.user_id === me.user_id && w.is_active) ?? null;
  const driver = !!mine && isDriverPosition(mine.position);

  if (!seeAll && !driver) {
    return (
      <div className="flex flex-col gap-6">
        <PageTitle title="KPI" />
        <Empty>Одоогоор машинчийн тонн·км үзүүлэлт л бүртгэгдэж байна. Бусад албан тушаалын KPI удахгүй нэмэгдэнэ.</Empty>
      </div>
    );
  }

  // Хүний нөөц: тухайн улирлын бүх машинч. Машинч: өөрийн тухайн жилийн 4 улирал.
  const year = q.slice(0, 4);
  const from = seeAll ? range.from : `${year}-01-01`;
  const to = seeAll ? range.to : `${Number(year) + 1}-01-01`;
  let query = supabase
    .from("routes")
    .select("id, route_no, start_at, driver_id, work_type, gross_weight, distance_km")
    .gte("start_at", `${from}T00:00:00`)
    .lt("start_at", `${to}T00:00:00`)
    .not("driver_id", "is", null)
    .limit(10000);
  if (!seeAll && mine) query = query.eq("driver_id", mine.id);
  const { data, error } = await query;
  const ready = !error;
  const routes = (data ?? []) as KpiRoute[];
  // distance_km багана хараахан байхгүй (routes.sql-ийн өмнөх хувилбар) бол алдаа гарна
  const missingColumn = !!error && /distance_km/.test(error.message);

  const nav = (
    <div className="flex flex-wrap items-center gap-3">
      <Link href={portal(`/kpi?q=${shiftQ(q, seeAll ? -1 : -4)}`)} className="min-h-10 rounded-[10px] border border-line px-4 py-2 font-semibold text-navy no-underline hover:bg-soft">
        ← {seeAll ? "Өмнөх улирал" : "Өмнөх жил"}
      </Link>
      <b className="text-lg text-navy">{seeAll ? range.label : `${year} он`}</b>
      <Link href={portal(`/kpi?q=${shiftQ(q, seeAll ? 1 : 4)}`)} className="min-h-10 rounded-[10px] border border-line px-4 py-2 font-semibold text-navy no-underline hover:bg-soft">
        {seeAll ? "Дараах улирал" : "Дараах жил"} →
      </Link>
    </div>
  );

  const note = (
    <p className="text-sm text-muted">
      Тонн·км = бохир жин (тн) × туулсан зай (км), машинчийн бүртгэсэн маршрут бүрээр. Зөвхөн машинчид тооцогдоно; маршрутыг эхэлсэн огноогоор улиралд хамааруулна.
      Жин, зай бичээгүй маршрут тооцогдохгүй тул хүний нөөц маршрутын бүртгэлээс шалгана уу.
    </p>
  );

  if (seeAll) {
    const rows = [...new Set(routes.map((r) => r.driver_id!))]
      .map((id) => {
        const list = routes.filter((r) => r.driver_id === id);
        const w = workers.find((x) => x.id === id);
        return {
          id,
          name: w?.full_name ?? "—",
          tabel: w?.tabel_no ?? null,
          count: list.length,
          cargo: list.filter((r) => tonKm(r) > 0).length,
          incomplete: list.filter((r) => r.work_type === "Тээвэр" && tonKm(r) === 0).length,
          tkm: list.reduce((a, r) => a + tonKm(r), 0),
        };
      })
      .sort((a, b) => b.tkm - a.tkm);
    const total = rows.reduce((a, r) => a + r.tkm, 0);

    return (
      <div className="flex flex-col gap-6">
        <PageTitle title="KPI — машинчийн тонн·км" />
        {nav}
        {!ready && <Notice tone="error">{missingColumn ? "routes.sql-ийн шинэ хувилбарыг ажиллуулна уу (туулсан зай багана)." : "Маршрутын бүртгэл хараахан идэвхжээгүй байна (routes.sql ажиллуулаагүй)."}</Notice>}
        {note}
        {ready && rows.length === 0 ? (
          <Empty>Энэ улиралд машинчийн маршрут бүртгэгдээгүй байна.</Empty>
        ) : (
          ready && (
            <div className="overflow-x-auto rounded-card border border-ph bg-white">
              <table className="w-full min-w-[620px] border-collapse text-sm tabular-nums">
                <thead className="bg-soft text-left text-navy">
                  <tr>
                    <th className="px-3 py-2">№</th>
                    <th className="px-3 py-2">Машинч</th>
                    <th className="px-3 py-2">Табель</th>
                    <th className="px-3 py-2 text-right">Маршрут</th>
                    <th className="px-3 py-2 text-right">Ачаатай</th>
                    <th className="px-3 py-2 text-right">Тонн·км</th>
                    <th className="px-3 py-2 text-right">Эзлэх хувь</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={r.id} className="border-t border-ph">
                      <td className="px-3 py-1.5 text-muted">{i + 1}</td>
                      <td className="px-3 py-1.5 font-semibold text-navy">
                        {r.name}
                        {r.incomplete > 0 && <span className="block text-xs font-normal text-[#c62828]">Жин, зай бичээгүй тээвэр: {r.incomplete}</span>}
                      </td>
                      <td className="px-3 py-1.5 text-muted">{tabelShort(r.tabel)}</td>
                      <td className="px-3 py-1.5 text-right">{r.count}</td>
                      <td className="px-3 py-1.5 text-right">{r.cargo}</td>
                      <td className="px-3 py-1.5 text-right font-bold">{fmt(r.tkm)}</td>
                      <td className="px-3 py-1.5 text-right">{total ? `${Math.round((r.tkm / total) * 1000) / 10}%` : "—"}</td>
                    </tr>
                  ))}
                  <tr className="border-t-2 border-navy font-bold text-navy">
                    <td className="px-3 py-2" colSpan={5}>
                      Нийт
                    </td>
                    <td className="px-3 py-2 text-right">{fmt(total)}</td>
                    <td />
                  </tr>
                </tbody>
              </table>
            </div>
          )
        )}
      </div>
    );
  }

  // Машинч өөрөө
  const quarters = [1, 2, 3, 4].map((n) => {
    const key = `${year}-Q${n}`;
    const list = routes.filter((r) => quarterOf(r.start_at.slice(0, 10)) === key);
    return { key, label: quarterRange(key).label, count: list.length, tkm: list.reduce((a, r) => a + tonKm(r), 0), incomplete: list.filter((r) => r.work_type === "Тээвэр" && tonKm(r) === 0).length };
  });
  const current = quarters.find((x) => x.key === quarterOf(todayUB()));

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title="Миний KPI" />
      {nav}
      {!ready && <Notice tone="error">{missingColumn ? "Туулсан зайн багана хараахан нэмэгдээгүй байна. Хүний нөөцөд хандана уу." : "Маршрутын бүртгэл хараахан идэвхжээгүй байна."}</Notice>}
      {current && (
        <div className="rounded-card border-2 border-blue bg-white p-5">
          <span className="text-sm font-semibold text-muted">{current.label} — тонн·км</span>
          <b className="block text-[32px] text-navy tabular-nums">{fmt(current.tkm)}</b>
          <span className="text-sm text-muted">{current.count} маршрут</span>
        </div>
      )}
      <div className="overflow-x-auto rounded-card border border-ph bg-white">
        <table className="w-full min-w-[420px] border-collapse text-sm tabular-nums">
          <thead className="bg-soft text-left text-navy">
            <tr>
              <th className="px-3 py-2">Улирал</th>
              <th className="px-3 py-2 text-right">Маршрут</th>
              <th className="px-3 py-2 text-right">Тонн·км</th>
            </tr>
          </thead>
          <tbody>
            {quarters.map((x) => (
              <tr key={x.key} className="border-t border-ph">
                <td className="px-3 py-1.5 font-semibold text-navy">
                  {x.label}
                  {x.incomplete > 0 && <span className="block text-xs font-normal text-[#c62828]">Жин, зай бичээгүй тээвэр: {x.incomplete}. Маршрутаа засна уу.</span>}
                </td>
                <td className="px-3 py-1.5 text-right">{x.count}</td>
                <td className="px-3 py-1.5 text-right font-bold">{fmt(x.tkm)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {note}
    </div>
  );
}
