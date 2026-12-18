import { portal } from "@/lib/areas";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LeaveCard, PurchaseCard } from "@/components/staff/cards";
import { PageTitle } from "@/components/staff/ui";
import { cn } from "@/lib/cn";
import { portalSummary } from "@/lib/portal-summary";
import { fmtDate, staffNames } from "@/lib/staff";
import { GROUPS, SHEET_STATUSES, periodLabel, periodOf, todayUB, type DayType, type Worker } from "@/lib/timesheet";
import { loadPeriod, sheetDays } from "@/lib/timesheet-server";

export const metadata = { title: "Хяналтын самбар" };

/** Өнөөдрийн байдлын ангилал: цаг бүртгэлийн өдрийн төрлөөр */
const TODAY: { key: string; label: string; types: DayType[]; className: string }[] = [
  { key: "site", label: "Сайт дээр", types: ["site", "repair", "heat", "escort"], className: "bg-[#e5f6ea] text-[#1b7a3a]" },
  { key: "office", label: "Оффист", types: ["office"], className: "bg-soft text-navy" },
  { key: "travel", label: "Замд", types: ["travel"], className: "bg-[#e3f1fb] text-[#0a5c94]" },
  { key: "remote", label: "Цахим, томилолт", types: ["remote"], className: "bg-sky text-blue-dark" },
  { key: "rest", label: "Амарч буй", types: ["rest"], className: "bg-soft text-muted" },
  { key: "leave", label: "Чөлөө, амралттай", types: ["al", "ul", "pl"], className: "bg-[#fff4e0] text-[#9a5b00]" },
  { key: "sick", label: "Өвчтэй", types: ["sl"], className: "bg-[#fdecea] text-[#c62828]" },
];

export default async function ManagementPage() {
  const s = await portalSummary();
  if (!s.manage) redirect(portal());
  const { supabase, me, has, counts } = s;

  const today = todayUB();
  const period = periodOf(today);
  const [data, names] = await Promise.all([loadPeriod(supabase, period), staffNames(supabase)]);

  // Харьяа ажилтан: хүний нөөц, захирал бүгдийг; бусад нь батлах урсгалд нь өөрийн үүрэг орсон ажилтнуудыг
  const seesAll = has("hr") || has("ceo");
  const team = data.workers.filter((w) => w.is_active && w.user_id !== me.user_id && (seesAll || w.chain.some((r) => has(r))));

  const byStatus = new Map<string, Worker[]>(TODAY.map((t) => [t.key, []]));
  for (const w of team) {
    const t = sheetDays(w, data, period)[today]?.t;
    const key = (t && TODAY.find((x) => x.types.includes(t))?.key) || "rest";
    byStatus.get(key)!.push(w);
  }
  const sheetCounts = { none: 0, draft: 0, returned: 0, review: 0, approved: 0 };
  for (const w of team) sheetCounts[data.sheets.get(w.id)?.status ?? "none"]++;

  const firstSheetPeriod = [...s.sheetTodo.keys()].sort()[0];
  const tiles = [
    s.can.chain && { label: "Батлах цаг бүртгэл", n: counts.sheets, href: portal(firstSheetPeriod ? `/tsag?p=${firstSheetPeriod}&tab=review` : "/tsag?tab=review") },
    s.can.purchases && { label: "Хянах худалдан авалт", n: counts.purchases, href: portal("/hudaldan-avalt?tab=todo") },
    s.can.hr && { label: "Амралтын өргөдөл", n: counts.leaves, href: portal("/amralt?tab=pending") },
    s.can.hr && { label: "Чөлөөний хүсэлт", n: counts.absences, href: portal("/chuluu?tab=pending") },
    s.can.inquiries && { label: "Харилцагчийн хүсэлт", n: counts.inquiries, href: portal("/huselt") },
    s.can.hr && { label: "Шинэ анкет", n: counts.applications, href: portal("/hunii-noots/anket?status=new") },
    // Цалин бодолт цэсэнд зөвхөн нягтлангийн Санхүү хэсэгт байгаа тул захирал батлах цалингаа эндээс нээнэ
    has("ceo") && { label: "Батлах цалин", n: counts.payroll, href: portal("/tsalin-bodolt") },
  ].filter((t): t is { label: string; n: number; href: string } => !!t);

  return (
    <div className="flex flex-col gap-8">
      <PageTitle title="Хяналтын самбар" />

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-extrabold text-navy">Шийдвэр хүлээж буй</h2>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))] gap-3">
          {tiles.map((t) => (
            <Link
              key={t.label}
              href={t.href}
              className={cn(
                "flex flex-col gap-1 rounded-card border bg-white px-5 py-4 text-navy no-underline hover:border-blue hover:text-navy",
                t.n ? "border-[#f0c36d]" : "border-ph",
              )}
            >
              <span className={cn("text-[32px] leading-none font-extrabold tabular-nums", t.n ? "text-[#9a5b00]" : "text-muted")}>{t.n}</span>
              <span className="text-sm font-semibold">{t.label}</span>
            </Link>
          ))}
        </div>
      </section>

      {team.length > 0 && (
        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h2 className="text-xl font-extrabold text-navy">Харьяа ажилтнууд өнөөдөр</h2>
            <span className="text-sm text-muted">
              {fmtDate(today)} · нийт {team.length} ажилтан · цаг бүртгэлээр
            </span>
          </div>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,150px),1fr))] gap-3">
            {TODAY.map((t) => (
              <div key={t.key} className="flex flex-col gap-1 rounded-card bg-white px-5 py-4">
                <span className="text-[28px] leading-none font-extrabold text-navy tabular-nums">{byStatus.get(t.key)!.length}</span>
                <span className={cn("self-start rounded-full px-2.5 py-0.5 text-xs font-bold", t.className)}>{t.label}</span>
              </div>
            ))}
          </div>
          <details className="rounded-card bg-white px-5 py-3">
            <summary className="cursor-pointer text-sm font-semibold text-blue-dark">Нэрсээр харах</summary>
            <div className="mt-3 grid grid-cols-[repeat(auto-fit,minmax(min(100%,240px),1fr))] gap-x-6 gap-y-4">
              {TODAY.filter((t) => byStatus.get(t.key)!.length).map((t) => (
                <div key={t.key} className="flex flex-col gap-1">
                  <span className="text-xs font-bold tracking-[.08em] text-muted uppercase">{t.label}</span>
                  <ul className="flex flex-col text-[15px] text-navy">
                    {byStatus.get(t.key)!.map((w) => (
                      <li key={w.id}>
                        {w.full_name} <span className="text-sm text-muted">· {GROUPS[w.grp]}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </details>

          <div className="flex flex-col gap-2 rounded-card bg-white px-5 py-4">
            <span className="text-sm font-semibold text-navy">Цаг бүртгэлийн явц · {periodLabel(period)}</span>
            <div className="flex flex-wrap gap-2 text-sm">
              {(Object.keys(sheetCounts) as (keyof typeof sheetCounts)[]).map((k) => (
                <span key={k} className={cn("rounded-full px-3 py-1 font-semibold", SHEET_STATUSES[k].className)}>
                  {SHEET_STATUSES[k].label}: {sheetCounts[k]}
                </span>
              ))}
            </div>
          </div>
        </section>
      )}

      {s.sheetTodo.size + s.purchaseTodo.length + s.pendingLeaves.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-extrabold text-navy">Таны шийдвэр хүлээж буй</h2>
          <div className="flex flex-col gap-3">
            {[...s.sheetTodo].sort().map(([p, n]) => (
              <Link
                key={p}
                href={portal(`/tsag?p=${p}&tab=review`)}
                className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-ph bg-white px-5 py-4 text-navy no-underline hover:border-blue hover:text-navy"
              >
                <span className="text-[17px] font-bold">Цаг бүртгэл · {periodLabel(p)}</span>
                <span className="rounded-full bg-[#fff4e0] px-3 py-1 text-xs font-bold text-[#9a5b00]">{n} хүснэгт батлах</span>
              </Link>
            ))}
            {s.purchaseTodo.map((r) => (
              <PurchaseCard key={r.id} row={r} who={names[r.created_by] ?? "—"} />
            ))}
            {s.pendingLeaves.map((r) => (
              <LeaveCard key={r.id} row={r} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
