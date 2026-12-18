import ExcelJS from "exceljs";
import type { NextRequest } from "next/server";
import { mergeNight } from "@/lib/routes";
import { requireStaff } from "@/lib/staff";
import {
  DAY_TYPES,
  DAY_TYPE_KEYS,
  GROUPS,
  WEEKDAYS,
  cellText,
  isPeriodStart,
  nightOf,
  periodDates,
  periodOf,
  statusLabel,
  summarize,
  todayUB,
  weekday,
  type Days,
  type Worker,
} from "@/lib/timesheet";
import { fundDays, loadPeriod, sheetDays } from "@/lib/timesheet-server";

/**
 * Хүний нөөц: цаг бүртгэлийг одоогийн Excel-ийн (TS хуудас) бүтцээр татна.
 * ?p=2026-12-01 → тухайн хагас сар, ?p=2026-12-01&range=month → бүтэн сар (өдрийн 31 багана, цалингийн Excel-ийн VLOOKUP-тай ижил байрлал).
 */
export async function GET(request: NextRequest) {
  const { supabase, has } = await requireStaff();
  if (!has("hr")) return new Response("Зөвхөн хүний нөөц татна.", { status: 403 });

  const p = request.nextUrl.searchParams.get("p") ?? "";
  const month = request.nextUrl.searchParams.get("range") === "month";
  const start = isPeriodStart(p) ? p : periodOf(todayUB());
  const halves = month ? [`${start.slice(0, 8)}01`, `${start.slice(0, 8)}16`] : [start];
  const datas = await Promise.all(halves.map((h) => loadPeriod(supabase, h)));
  const dates = halves.flatMap((h) => periodDates(h));
  const slots = month ? 31 : dates.length;
  const holidays = new Set(datas.flatMap((d) => [...d.holidays]));

  const { data: priv } = await supabase.from("ts_worker_private").select("worker_id, register_no");
  const rd = new Map((priv ?? []).map((r) => [r.worker_id as string, (r.register_no as string) ?? ""]));

  const workers = datas[0].workers.filter((w) => w.is_active || datas.some((d) => d.sheets.has(w.id)));

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet(`TS ${dates.at(-1)!.replaceAll("-", "")}`);
  const ym = `${start.slice(0, 4)} ОНЫ ${Number(start.slice(5, 7))} САРЫН`;
  ws.getCell("A1").value = `${ym} ЦАЛИНГИЙН ЦАГ БҮРТГЭЛ${month ? "" : start.endsWith("-01") ? " /ЭХНИЙ ХАГАС/" : " /СҮҮЛИЙН ХАГАС/"}`;
  ws.getCell("A1").font = { bold: true, size: 14 };

  // Тайлбар (2–4-р мөр)
  const legend = DAY_TYPE_KEYS.map((k) => ({ k, t: DAY_TYPES[k] as (typeof DAY_TYPES)[typeof k] & { code?: string } }));
  legend.forEach(({ t }, i) => {
    const col = 6 + Math.floor(i / 3) * 6;
    const row = 2 + (i % 3);
    const c = ws.getCell(row, col);
    c.value = t.code ?? t.hours;
    c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${t.bg.slice(1)}` } };
    c.font = { color: { argb: `FF${t.fg.slice(1)}` }, bold: true };
    c.alignment = { horizontal: "center" };
    ws.getCell(row, col + 1).value = t.label;
  });
  ws.getCell("B4").value = "Эхлэх огноо:";
  ws.getCell("C4").value = dates[0];
  ws.getCell("B5").value = "Дуусах огноо:";
  ws.getCell("C5").value = dates.at(-1)!;

  const first = 6; // F
  const after = first + slots; // фонд хоногийн багана
  const summaryHeaders = [
    "Фонд хоног",
    "Фонд цаг",
    "Нийт ажилласан цаг",
    "Илүү цаг",
    "Шөнө цаг",
    "Баярын өдөр ажилласан илүү цаг",
    "Энгийн цаг",
    "Сайт дээр ажилласан хоног",
    "Замд явсан хоног",
    "Оффист ажилласан хоног",
    "Цахим, томилолт, цалинтай чөлөө",
    "Засвар үйлчилгээ хийсэн хоног",
    "УБТЗ и/т дагасан хоног",
    "Нийт тооцох хоног",
    "Төлөв",
  ];
  const header = ws.getRow(7);
  ["№", "РД", "Ажилтны овог нэр", "Албан тушаал", "Ростер"].forEach((h, i) => (header.getCell(i + 1).value = h));
  for (let i = 0; i < slots; i++) {
    const d = dates[i];
    header.getCell(first + i).value = d ? WEEKDAYS[weekday(d)] : "";
    ws.getRow(8).getCell(first + i).value = d ? Number(d.slice(8)) : null;
    if (d && holidays.has(d)) header.getCell(first + i).font = { bold: true, color: { argb: "FFC62828" } };
  }
  summaryHeaders.forEach((h, i) => (header.getCell(after + i).value = h));
  header.font = { bold: true };
  header.alignment = { wrapText: true, vertical: "middle", horizontal: "center" };
  header.height = 48;

  const rosterLabel = (w: Worker) => (w.grp === "site_a" ? "Сайт-A" : w.grp === "site_b" ? "Сайт-Б" : GROUPS[w.grp]);

  workers.forEach((w, idx) => {
    const r = ws.getRow(9 + idx);
    const days: Days = Object.assign({}, ...halves.map((h, i) => sheetDays(w, datas[i], h)));
    // Шөнийн цаг: маршрутаас (маршрутгүй ажилтанд + гараар)
    const night = nightOf(days, mergeNight(...datas.map((x) => x.night.get(w.id))), w.night_manual);
    const s = summarize(days, holidays, night);
    const fund = halves.reduce((n, h, i) => n + Number(fundDays(w, datas[i], h) || 0), 0);
    const statuses = halves.map((_, i) => statusLabel(datas[i].sheets.get(w.id))).join(" / ");
    r.getCell(1).value = idx + 1;
    r.getCell(2).value = rd.get(w.id) ?? "";
    r.getCell(3).value = w.full_name;
    r.getCell(4).value = w.position ?? "";
    r.getCell(5).value = rosterLabel(w);
    dates.forEach((d, i) => {
      const day = days[d];
      if (!day) return;
      const t = DAY_TYPES[day.t];
      const c = r.getCell(first + i);
      const text = cellText(day);
      c.value = /^\d+(\.\d+)?$/.test(text) ? Number(text) : text;
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${t.bg.slice(1)}` } };
      c.font = { color: { argb: `FF${t.fg.slice(1)}` } };
      c.alignment = { horizontal: "center" };
      if (night[d]) c.note = `Шөнө: ${night[d]} цаг (${w.night_manual ? "гараар" : "маршрут"})`;
    });
    [fund, fund * 8, s.total, s.ot, s.night, s.holiday, s.normal, s.site, s.travel, s.office, s.remote, s.repair, s.escort + s.heat, s.counted, statuses].forEach(
      (v, i) => (r.getCell(after + i).value = v),
    );
  });

  const foot = 9 + workers.length + 2;
  ws.getCell(foot, 4).value = "Баталсан: ____________________ /Гүйцэтгэх захирал/";
  ws.getCell(foot + 1, 4).value = "Боловсруулсан: ____________________ /Хүний нөөцийн мэргэжилтэн/";

  ws.getColumn(1).width = 5;
  ws.getColumn(2).width = 13;
  ws.getColumn(3).width = 28;
  ws.getColumn(4).width = 26;
  ws.getColumn(5).width = 9;
  for (let i = 0; i < slots; i++) ws.getColumn(first + i).width = 5;
  for (let i = 0; i < summaryHeaders.length; i++) ws.getColumn(after + i).width = 11;
  ws.views = [{ state: "frozen", xSplit: 3, ySplit: 8 }];

  const buf = await wb.xlsx.writeBuffer();
  const name = `tsag-burtgel-${start.slice(0, 7)}${month ? "" : start.endsWith("-01") ? "-1" : "-2"}.xlsx`;
  return new Response(buf, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${name}"`,
      "Cache-Control": "no-store",
    },
  });
}
