/**
 * Маршрутын бүртгэл ба шөнийн цаг.
 *
 * Шөнийн цагийг гараар оруулахгүй: маршрутын ажилд ирсэн, ажил дууссан цагаас 22:00–06:00-д орсон минутыг тоолно
 * (Marshrut_burtgel Excel-ийн NightHours функцтэй ижил, 2026 оны 2 092 маршрутаас 2 088 нь таарсан; зөрсөн 4 нь гараар
 * бичсэн утга). Багийн бүх гишүүнд (машинч, туслах, дагалдан, зааварлагч) тухайн маршрутын шөнийн цаг ногдоно.
 * Шөнийн цагийг минут бүрийн хуанлийн өдөрт ононо: 23:00–07:00 маршрут бол 1 цаг эхний өдөрт, 6 цаг дараагийн өдөрт.
 *
 * Цаг нь Улаанбаатарын цагаар, цагийн бүсгүй (timestamp) хадгалагдана: "2026-01-01T22:30:00".
 */

export const CREW_ROLES = {
  driver_id: "Машинч",
  assistant_id: "Туслах машинч",
  apprentice1_id: "Дагалдан 1",
  apprentice2_id: "Дагалдан 2",
  instructor_id: "Зааварлагч машинч",
} as const;
export type CrewRole = keyof typeof CREW_ROLES;
export const CREW_KEYS = Object.keys(CREW_ROLES) as CrewRole[];

/** Excel-ийн "Ажлын төрөл" баганын утгууд. Сулаар (зүтгүүр дангаараа) бол түлш заавал биш. */
export const WORK_TYPES = ["Тээвэр", "Резерв", "Сулаар", "Суудал", "Ачаа", "Маневр", "Бусад"] as const;
/** Зүтгүүрүүд (Excel-ийн хуудаснууд) */
export const LOCOS = ["ТЭ33АС-1001", "ТЭ33АС-1002", "ТЭ33АС-1003", "ТЭ33АС-1004"] as const;
/** Харилцагч (санал болгох) */
export const CUSTOMERS = ["МТЛ ХХК", "МТЗ ТӨХК", "УБТЗ"] as const;
/**
 * Чиглэл ба зай (км): Marshrut_burtgel Excel-ийн чиглэлийн баганын 1-р мөрөөс (1001 MTL, 1002 MTZ хуудас).
 * null: Excel-д зай бичигдээгүй, машинч гараар бичнэ. Хоёр хуудсанд зөрүүтэй (ЦЦ-Номгон 306 / 305.68) бол MTL-ийнхийг.
 */
export const DIRECTION_KM: Record<string, number | null> = {
  "ЦЦ-Номгон": 306, "Номгон-ЦЦ": 306, "Номгон-Ханги": 223, "Ханги-Номгон": 223,
  "Ханги-3-р зөрлөг": 108, "3-р зөрлөг-Ханги": 108, "3-р зөрлөг-Номгон": 115, "Номгон-3-р зөрлөг": 115,
  "Ханги-AGV": 18, "AGV-Ханги": 18, "Номгон-Борхошуу": 165, "Борхошуу-Номгон": 165,
  "ТТ-ЦЦ": 25, "ЦЦ-ТТ": 25, "ТТ-ГС": 227, "ГС-ТТ": 227,
  "ЦЦ-Цагаанцав": 302.68, "Цагаанцав-ЦЦ": 302.68, "Цагаанцав-ЗБ": 112.3, "ЗБ-Цагаанцав": 112.3,
  "ЦЦ-ЗБ": 415, "ЗБ-ЦЦ": 415, "ЦЦ-Х.шанд": 338.25, "Х.шанд-ЦЦ": 338.25, "Х.шанд-ЗБ": 76.73, "ЗБ-Х.шанд": 76.73,
  "Ханги-Цахиур": null, "Цахиур-Ханги": null, "Ханги-ШАТ": null, "ШАТ-Ханги": null,
};
/** Чиглэл (санал болгох) */
export const DIRECTIONS = Object.keys(DIRECTION_KM);
/** Чиглэлийн зай (хоосон зай, том жижиг үсэг хамаарахгүй) */
export function directionKm(direction: string | null | undefined): number | null {
  const key = (direction ?? "").replace(/\s+/g, "").toLowerCase();
  if (!key) return null;
  for (const [d, km] of Object.entries(DIRECTION_KM)) if (d.replace(/\s+/g, "").toLowerCase() === key) return km;
  return null;
}

/** Тонн·км = бохир жин (тн) × туулсан зай (км). Машинчийн улирлын KPI. */
export const tonKm = (r: Pick<Route, "gross_weight" | "distance_km">) =>
  r.gross_weight == null || r.distance_km == null ? 0 : Math.round(Number(r.gross_weight) * Number(r.distance_km) * 100) / 100;

/** "2026-05-..." → "2026-Q2" */
export const quarterOf = (date: string) => `${date.slice(0, 4)}-Q${Math.floor((Number(date.slice(5, 7)) - 1) / 3) + 1}`;
/** "2026-Q2" → { from: "2026-04-01", to: "2026-07-01" (орохгүй), label } */
export function quarterRange(q: string) {
  const y = Number(q.slice(0, 4));
  const n = Number(q.slice(6));
  const m = (n - 1) * 3 + 1;
  const pad = (x: number) => String(x).padStart(2, "0");
  return {
    from: `${y}-${pad(m)}-01`,
    to: n === 4 ? `${y + 1}-01-01` : `${y}-${pad(m + 3)}-01`,
    label: `${y} оны ${n}-р улирал`,
  };
}

/** Багийн гишүүний маягтын талбар (табелийн дугаар) → хүснэгтийн багана */
export const CREW_FIELDS = {
  driver: "driver_id",
  assistant: "assistant_id",
  apprentice1: "apprentice1_id",
  apprentice2: "apprentice2_id",
  instructor: "instructor_id",
} as const satisfies Record<string, CrewRole>;
export type CrewField = keyof typeof CREW_FIELDS;

export type Route = {
  id: string;
  route_no: string;
  heat_sheet_no: string | null;
  loco: string | null;
  customer: string | null;
  work_type: string | null;
  direction: string | null;
  start_at: string;
  end_at: string;
  driver_id: string | null;
  assistant_id: string | null;
  apprentice1_id: string | null;
  apprentice2_id: string | null;
  instructor_id: string | null;
  fuel_route_no: string | null;
  fuel_received: number | null;
  fuel_handed: number | null;
  fuel_added: number | null;
  wagons: number | null;
  gross_weight: number | null;
  net_weight: number | null;
  /** Туулсан зай, км (routes.sql-ийн шинэ багана; хуучин өгөгдөлд байхгүй байж болно) */
  distance_km?: number | null;
  note: string | null;
  source: "portal" | "excel";
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

/** Түлш зарцуулалт = хүлээн авсан − хүлээлгэн өгсөн + зэхсэн (Excel-ийн S = P − Q + R) */
export const fuelUsed = (r: Pick<Route, "fuel_received" | "fuel_handed" | "fuel_added">) =>
  r.fuel_received == null || r.fuel_handed == null ? null : Number(r.fuel_received) - Number(r.fuel_handed) + Number(r.fuel_added ?? 0);

/** "427", "E000427", "е427" → "E000427" (SQL tabel_norm-тэй ижил) */
export function tabelNorm(v: string | null | undefined) {
  const d = (v ?? "").replace(/\D/g, "");
  return d && d.length <= 6 ? `E${d.padStart(6, "0")}` : null;
}
/** "E000427" → "427" (бичихэд хялбар хэлбэр) */
export const tabelShort = (v: string | null | undefined) => (v ? String(Number(v.replace(/\D/g, "")) || "") : "");

/** Машинч мөн эсэх (SQL route_is_driver-тэй ижил): албан тушаалд "машин" орсон, "туслах" ороогүй */
export const isDriverPosition = (p: string | null | undefined) => /машин/i.test(p ?? "") && !/туслах/i.test(p ?? "");

/** Шөнийн цагийн эхлэл, төгсгөл (цаг) */
export const NIGHT_FROM = 22;
export const NIGHT_TO = 6;
/** Нэг маршрутын дээд хугацаа (оруулах алдаанаас хамгаалах) */
export const MAX_ROUTE_HOURS = 48;

/** "2026-01-01T22:30[:00]" эсвэл "2026-01-01 22:30" → UTC-ээр тоолсон минут (цагийн бүс хамаарахгүй) */
export function toMinutes(ts: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(ts ?? "");
  if (!m) return null;
  return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) / 60000;
}
const dateOf = (min: number) => new Date(min * 60000).toISOString().slice(0, 10);

/** Маршрутын нийт ажилласан цаг */
export function routeHours(start: string, end: string) {
  const a = toMinutes(start);
  const b = toMinutes(end);
  return a == null || b == null || b <= a ? 0 : (b - a) / 60;
}

/**
 * Маршрутын шөнийн цаг, хуанлийн өдрөөр: { "2026-01-02": 6, ... }.
 * Excel-ийн NightHours: эхлэх минутаас 1 минутаар алхаж, 22:00-с хойш эсвэл 06:00-с өмнөх минутыг тоолно.
 */
export function nightByDate(start: string, end: string): Record<string, number> {
  const a = toMinutes(start);
  const b = toMinutes(end);
  const out: Record<string, number> = {};
  if (a == null || b == null || b <= a || b - a > MAX_ROUTE_HOURS * 60) return out;
  // Өдөр бүрийн шөнийн хоёр цонх: [00:00, 06:00) ба [22:00, 24:00)
  for (let day = Math.floor(a / 1440) * 1440; day < b; day += 1440) {
    let mins = 0;
    for (const [w0, w1] of [
      [day, day + NIGHT_TO * 60],
      [day + NIGHT_FROM * 60, day + 1440],
    ]) {
      const s = Math.max(a, w0);
      const e = Math.min(b, w1);
      if (e > s) mins += e - s;
    }
    if (mins) out[dateOf(day)] = mins / 60;
  }
  return out;
}

/** Маршрутын нийт шөнийн цаг */
export const routeNight = (start: string, end: string) => Object.values(nightByDate(start, end)).reduce((x, y) => x + y, 0);

/** Маршрутын багийн гишүүд (давхардалгүй) */
export const crewOf = (r: Pick<Route, CrewRole>) => [...new Set(CREW_KEYS.map((k) => r[k]).filter((x): x is string => !!x))];

/**
 * Ажилтан бүрийн өдрийн шөнийн цаг: Map<workerId, { date: цаг }>. from–to (огноо, хоёулаа орно) хугацааны өдрүүд л.
 * 2 оронтой бутархайгаар (Excel-ийн NS2 = HOUR + MINUTE/60).
 */
export function nightByWorker(routes: Pick<Route, CrewRole | "start_at" | "end_at">[], from: string, to: string) {
  const out = new Map<string, Record<string, number>>();
  for (const r of routes) {
    const nights = Object.entries(nightByDate(r.start_at, r.end_at)).filter(([d]) => d >= from && d <= to);
    if (!nights.length) continue;
    for (const w of crewOf(r)) {
      const m = out.get(w) ?? {};
      for (const [d, h] of nights) m[d] = Math.round(((m[d] ?? 0) + h) * 100) / 100;
      out.set(w, m);
    }
  }
  return out;
}

/** Хоёр өдрийн шөнийн цагийг нэгтгэнэ (сарын хоёр хагас) */
export function mergeNight(...maps: (Record<string, number> | undefined)[]) {
  const out: Record<string, number> = {};
  for (const m of maps) for (const [d, h] of Object.entries(m ?? {})) out[d] = Math.round(((out[d] ?? 0) + h) * 100) / 100;
  return out;
}

// ---------- Түлшний дараалал (Excel-ийн "Түлш хүлээлцэн маршрут" багана) ----------

export type ChainIssue = { kind: "missing" | "no_ref" | "fuel" | "other_loco" | "order" | "split"; text: string };
export type SheetLine =
  | { type: "route"; route: Route; issues: ChainIssue[] }
  /** Түлшний дараалал тасарсан газар: бүртгэгдээгүй маршрут байх магадлалтай */
  | { type: "gap"; text: string; missing: string | null };
export type MissingRoute = { no: string; loco: string; by: string; at: string };

const NO_LOCO = "Зүтгүүргүй";
/** Сулаар явсан, түлш бичээгүй маршрутыг түлшний дараалалд оруулахгүй */
const inChain = (r: Route) => !!r.loco && !(r.work_type === "Сулаар" && r.fuel_received == null && r.fuel_handed == null);
/** Дугааргүй ("б/д ...") маршрутыг халаалгын хуудасны №-оор нь нэрлэнэ (Excel-д халаалгын мөрийн № энэ баганад бичигддэг) */
const no = (r: Route) => (/^б\/д/i.test(r.route_no) && r.heat_sheet_no ? r.heat_sheet_no : r.route_no || "дугааргүй");
const key = (s: string) => s.trim().toUpperCase();

/**
 * Маршрутуудыг зүтгүүр тус бүрээр түлш хүлээлцсэн дарааллаар эрэмбэлж, зөрчлийг тэмдэглэнэ.
 *   * Маршрут бүр "түлш хүлээлцсэн маршрут"-аасаа түлш хүлээж авна: хүлээн авсан түлш = тэр маршрутын хүлээлгэн өгсөн түлш.
 *   * Заасан маршрут бүртгэлд алга бол "бүртгэгдээгүй маршрут" (мэдэгдэл).
 *   * Дараалал тасарсан газар (нэг маршрутаас хүлээж авсан маршрут алга, дараагийнх нь өөр газраас авсан) "gap" мөр.
 * Багийн ажилд ирэх цаг өмнөх багийн ажил дуусахаас өмнө байдаг тул дарааллыг цагаар биш, түлшний холбоосоор тогтооно.
 * month: харуулах маршрутууд; lookup: өмнөх, дараах маршрутыг олоход (өмнөх сар + энэ сар + дараах хэдэн өдөр).
 */
export function fuelChain(month: Route[], lookup: Route[]) {
  const all = new Map<string, Route>();
  for (const r of [...lookup, ...month]) all.set(r.id, r);
  // Маршрутын №, мөн халаалгын хуудасны №-оор (түлш хүлээлцсэн маршрутад аль нэгийг нь бичдэг)
  const byNo = new Map<string, Route[]>();
  const add = (k: string | null | undefined, r: Route) => {
    if (!k?.trim()) return;
    const list = byNo.get(key(k)) ?? [];
    if (!list.includes(r)) byNo.set(key(k), [...list, r]);
  };
  for (const r of all.values()) {
    if (!/^б\/д/i.test(r.route_no)) add(r.route_no, r);
    add(r.heat_sheet_no, r);
  }

  /** Түлш өгсөн маршрут: ижил дугаартай хэд байвал энэ маршрутаас өмнө эхэлсэн хамгийн сүүлийнх */
  const predOf = (r: Route): Route | null | undefined => {
    if (!r.fuel_route_no) return undefined;
    const c = byNo.get(key(r.fuel_route_no));
    if (!c?.length) return null;
    const before = c.filter((p) => p.id !== r.id && p.start_at <= r.start_at).sort((a, b) => b.start_at.localeCompare(a.start_at));
    return before[0] ?? c.find((p) => p.id !== r.id) ?? null;
  };
  const pred = new Map<string, Route | null | undefined>();
  const succ = new Map<string, Route[]>();
  for (const r of all.values()) {
    const p = predOf(r);
    pred.set(r.id, p);
    if (p) succ.set(p.id, [...(succ.get(p.id) ?? []), r]);
  }

  const missing: MissingRoute[] = [];
  const issuesOf = (r: Route): ChainIssue[] => {
    if (!inChain(r)) return [];
    const out: ChainIssue[] = [];
    const p = pred.get(r.id);
    if (p === undefined) {
      const earlier = [...all.values()].some((x) => x.loco === r.loco && x.id !== r.id && x.start_at < r.start_at);
      if (earlier) out.push({ kind: "no_ref", text: "Түлш хүлээлцсэн маршрутын дугаарыг бичээгүй." });
    } else if (p === null) {
      out.push({ kind: "missing", text: `№${r.fuel_route_no} маршрут бүртгэгдээгүй байна.` });
      missing.push({ no: r.fuel_route_no!, loco: r.loco ?? NO_LOCO, by: no(r), at: r.start_at });
    } else {
      if (p.loco && r.loco && p.loco !== r.loco) out.push({ kind: "other_loco", text: `№${no(p)} нь өөр зүтгүүрийн (${p.loco}) маршрут.` });
      if (r.fuel_received != null && p.fuel_handed != null && Math.abs(Number(r.fuel_received) - Number(p.fuel_handed)) > 0.5)
        out.push({ kind: "fuel", text: `Хүлээн авсан түлш ${Number(r.fuel_received)} л, №${no(p)}-ийн хүлээлгэн өгсөн түлш ${Number(p.fuel_handed)} л.` });
      if (p.start_at > r.start_at) out.push({ kind: "order", text: `№${no(p)} маршрут энэ маршрутаас хойш эхэлсэн байна.` });
    }
    const s = succ.get(r.id) ?? [];
    if (s.length > 1) out.push({ kind: "split", text: `Энэ маршрутаас ${s.length} маршрут (${s.map((x) => `№${no(x)}`).join(", ")}) түлш хүлээж авсан.` });
    return out;
  };

  const groups = new Map<string, Route[]>();
  for (const r of [...month].sort((a, b) => a.start_at.localeCompare(b.start_at))) {
    const k = r.loco ?? NO_LOCO;
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }

  const sheets = new Map<string, SheetLine[]>();
  for (const [loco, list] of groups) {
    const ids = new Set(list.map((r) => r.id));
    const chained = list.filter(inChain);
    const visited = new Set<string>();
    const chains: Route[][] = [];
    // Дарааллын эхлэл: түлш өгсөн маршрут нь энэ жагсаалтад байхгүй
    const heads = chained.filter((r) => {
      const p = pred.get(r.id);
      return !p || !ids.has(p.id) || p.loco !== r.loco;
    });
    const walk = (start: Route) => {
      const chain: Route[] = [];
      let cur: Route | undefined = start;
      while (cur && !visited.has(cur.id)) {
        visited.add(cur.id);
        chain.push(cur);
        cur = (succ.get(cur.id) ?? []).filter((x) => ids.has(x.id) && !visited.has(x.id) && inChain(x) && x.loco === loco).sort((a, b) => a.start_at.localeCompare(b.start_at))[0];
      }
      if (chain.length) chains.push(chain);
    };
    for (const h of heads) walk(h);
    // Салаалсан (нэг маршрутаас хоёр) эсвэл тойрог болсон үлдэгдэл
    for (const r of chained) if (!visited.has(r.id)) walk(r);
    chains.sort((a, b) => a[0].start_at.localeCompare(b[0].start_at));

    const lines: SheetLine[] = [];
    chains.forEach((chain, i) => {
      const head = chain[0];
      if (i > 0) {
        const tail = chains[i - 1][chains[i - 1].length - 1];
        const p = pred.get(head.id);
        lines.push({
          type: "gap",
          missing: p === null ? head.fuel_route_no : null,
          text:
            p === null
              ? `Бүртгэгдээгүй маршрут: №${head.fuel_route_no}. №${no(head)} түлшээ үүнээс хүлээж авсан гэж бичсэн; өмнөх нь №${no(tail)}.`
              : `Түлшний дараалал тасарсан: №${no(tail)}-аас түлш хүлээж авсан маршрут алга, №${no(head)} ${p ? `№${no(p)}` : "тодорхойгүй маршрут"}-аас хүлээж авсан.`,
        });
      }
      for (const r of chain) lines.push({ type: "route", route: r, issues: issuesOf(r) });
    });
    // Түлшний дараалалд ороогүй (Сулаар, зүтгүүргүй) маршрутуудыг цагаар нь төгсгөлд
    for (const r of list) if (!inChain(r)) lines.push({ type: "route", route: r, issues: [] });
    sheets.set(loco, lines);
  }

  const order = [...sheets.keys()].sort((a, b) => (a === NO_LOCO ? 1 : b === NO_LOCO ? -1 : a.localeCompare(b)));
  return { sheets: new Map(order.map((k) => [k, sheets.get(k)!])), missing };
}

/** "Ганзориг Алтаншагай" → "Г.Алтаншагай" (Excel-ийн маршрутын хуудас шиг) */
export const shortName = (full: string | null | undefined) => {
  const p = (full ?? "").trim().split(/\s+/);
  return p.length >= 2 ? `${p[0][0]}.${p.slice(1).join(" ")}` : (full ?? "");
};

/** Цагийг "7.5" эсвэл "7:30" хэлбэрээр */
export const fmtNight = (h?: number | null) => (!h ? "" : String(Math.round(h * 100) / 100));
/** "2026-01-01T22:30:00" → "01.01 22:30" */
export const fmtStamp = (ts: string) => (ts ? `${ts.slice(5, 7)}.${ts.slice(8, 10)} ${ts.slice(11, 16)}` : "");
