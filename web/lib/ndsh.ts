/**
 * НДШ төлөлтийн лавлагааг (e-Mongolia, Нийгмийн даатгалын ерөнхий газар) уншина.
 * PDF-ийн мөр бүрт: # | НД газар | Ажил олгогчийн дугаар | Ажил олгогчийн нэр | Он | Сар | Даатгуулагчийн код | Цалин | Шимтгэл | Төлсөн эсэх.
 * Зөвхөн сервер дээр ажиллана. PDF-ийг хадгалахгүй: ажилласан сарын тоо, ажил олгогчийн түүхийг л буцаана.
 */

export type ServiceSpan = { employer: string; from: string; to: string; months: number; voluntary?: boolean };

export type NdshSummary = {
  registerNo: string | null;
  name: string | null;
  statementDate: string | null;
  /** Ажил олгогч шимтгэл төлсөн давхардаагүй сарын тоо (сайн дурын даатгалыг оруулаагүй) */
  insuredMonths: number;
  /** Зөвхөн сайн дурын даатгал төлсөн сар */
  voluntaryMonths: number;
  firstYm: string | null;
  lastYm: string | null;
  history: ServiceSpan[];
  rows: number;
};

type Row = { employerNo: string; employer: string; year: number; month: number; code: string; paid: boolean };

const ym = (n: number) => `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, "0")}`;

/** Мөр бүрийг нүднүүдэд хуваасан текстээс тооцоолно (PDF-ээс хамааралгүй, туршихад амар). */
export function summarizeLines(lines: string[][]): NdshSummary {
  const flat = lines.map((c) => c.join(" "));
  if (!flat.some((l) => /ШИМТГЭЛ\s+ТӨЛӨЛТИЙН\s+ЛАВЛАГАА/i.test(l))) {
    throw new Error("Энэ файл НДШ төлөлтийн лавлагаа биш байна. e-Mongolia-аас татсан PDF лавлагааг оруулна уу.");
  }

  let registerNo: string | null = null;
  let name: string | null = null;
  let statementDate: string | null = null;
  for (const c of lines) {
    const l = c.join(" ");
    if (!statementDate) {
      const d = l.match(/(\d{4})\s*оны\s*(\d{1,2})-р\s*сарын\s*(\d{1,2})/);
      if (d) statementDate = `${d[1]}-${d[2].padStart(2, "0")}-${d[3].padStart(2, "0")}`;
    }
    if (!registerNo && /Регистр/.test(l)) {
      const r = l.match(/[А-ЯЁӨҮ]{2}\d{8}/);
      if (r) registerNo = r[0];
      const i = c.findIndex((x) => /^Нэр\s*:?$/.test(x.trim()));
      if (i >= 0 && c[i + 1]) name = c[i + 1].trim();
    }
  }

  const rows: Row[] = [];
  let last: Row | null = null;
  for (const c of lines) {
    const cells = c.map((x) => x.trim()).filter(Boolean);
    // PDF-ийн текст нүдний хил дагахгүй (он, сар нэг нүдэнд нийлэх гэх мэт) тул мөрийг бүхэлд нь уншина:
    // # | НД газар (… дүүрэг/аймаг/сум) | ажил олгогчийн дугаар | нэр | он | сар | код | цалин | шимтгэл | төлөв
    const m = cells
      .join(" ")
      .replace(/\s+/g, " ")
      .match(/^(\d+) (.+?(?:дүүрэг|аймаг|сум|хот|газар)) (\d+) (.*?) ?((?:19|20)\d{2}) (\d{1,2}) (\d{2,6}) ([\d,.\-]+) ([\d,.\-]+) (Төлсөн|Төлөөгүй|Төлөгдөөгүй)/i);
    if (m) {
      const year = Number(m[5]);
      const month = Number(m[6]);
      if (month < 1 || month > 12) continue;
      const row: Row = { employerNo: m[3], employer: m[4].trim(), year, month, code: m[7], paid: /^Төлсөн/i.test(m[10]) };
      rows.push(row);
      last = row;
      continue;
    }
    // Ажил олгогчийн урт нэр дараагийн мөрөнд үргэлжилнэ
    const text = cells.join(" ");
    if (last && cells.length === 1 && /^[А-ЯЁӨҮA-Z0-9 .,"'\-/()«»]+$/.test(text) && !/ЛАВЛАГАА|БАЙГУУЛЛАГ/.test(text)) {
      last.employer = `${last.employer} ${text}`.trim();
    } else {
      last = null;
    }
  }

  const isVoluntary = (r: Row) => /^09/.test(r.code) || /сайн дурын/i.test(r.employer);
  const paid = rows.filter((r) => r.paid);
  const employed = new Set(paid.filter((r) => !isVoluntary(r)).map((r) => r.year * 12 + r.month - 1));
  const voluntary = new Set(paid.filter((r) => isVoluntary(r)).map((r) => r.year * 12 + r.month - 1).filter((n) => !employed.has(n)));

  // Ажил олгогч бүрийн тасралтгүй хугацаа
  const byEmployer = new Map<string, { employer: string; voluntary: boolean; months: Set<number> }>();
  for (const r of paid) {
    const key = `${r.employerNo}|${r.employer}`;
    const e = byEmployer.get(key) ?? { employer: r.employer || r.employerNo, voluntary: isVoluntary(r), months: new Set<number>() };
    e.months.add(r.year * 12 + r.month - 1);
    byEmployer.set(key, e);
  }
  const history: ServiceSpan[] = [];
  for (const e of byEmployer.values()) {
    const sorted = [...e.months].sort((a, b) => a - b);
    let start = sorted[0];
    for (let i = 1; i <= sorted.length; i++) {
      if (i === sorted.length || sorted[i] !== sorted[i - 1] + 1) {
        history.push({ employer: e.employer, from: ym(start), to: ym(sorted[i - 1]), months: sorted[i - 1] - start + 1, ...(e.voluntary ? { voluntary: true } : {}) });
        start = sorted[i];
      }
    }
  }
  history.sort((a, b) => (a.from < b.from ? 1 : a.from > b.from ? -1 : 0));

  const all = [...employed].sort((a, b) => a - b);
  return {
    registerNo,
    name,
    statementDate,
    insuredMonths: employed.size,
    voluntaryMonths: voluntary.size,
    firstYm: all.length ? ym(all[0]) : null,
    lastYm: all.length ? ym(all[all.length - 1]) : null,
    history,
    rows: rows.length,
  };
}

/** PDF-ийн текстийг мөр мөрөөр нь (y байрлалаар) бүлэглэнэ. */
export async function pdfLines(bytes: Uint8Array): Promise<string[][]> {
  const { getDocumentProxy } = await import("unpdf");
  const doc = await getDocumentProxy(bytes);
  const out: string[][] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();
    const rows: { y: number; items: [number, string][] }[] = [];
    for (const it of tc.items as { str?: string; transform?: number[] }[]) {
      if (!it.str || !it.str.trim() || !it.transform) continue;
      const y = it.transform[5];
      let row = rows.find((r) => Math.abs(r.y - y) <= 2);
      if (!row) rows.push((row = { y, items: [] }));
      row.items.push([it.transform[4], it.str]);
    }
    rows.sort((a, b) => b.y - a.y);
    for (const r of rows) out.push(r.items.sort((a, b) => a[0] - b[0]).map((x) => x[1]));
  }
  return out;
}

export async function readNdshStatement(bytes: Uint8Array): Promise<NdshSummary> {
  return summarizeLines(await pdfLines(bytes));
}
