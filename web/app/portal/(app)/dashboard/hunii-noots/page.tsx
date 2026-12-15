import { portal } from "@/lib/areas";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Notice, PageTitle } from "@/components/staff/ui";
import { APPLICATION_STATUSES } from "@/lib/application-status";
import { cn } from "@/lib/cn";
import { portalSummary } from "@/lib/portal-summary";
import { fmtDate } from "@/lib/staff";
import { GROUPS, type Group } from "@/lib/timesheet";

export const metadata = { title: "Хүний нөөцийн тойм" };

type LeaveSpan = { name: string; from: string; to: string };
type HrDashboard = {
  today: string;
  workers: { by_group: Partial<Record<Group, number>>; inactive: number; no_login: number; logins: number };
  leave: { pending: number; approved_year: number; approved_year_days: number; today: LeaveSpan[]; upcoming: LeaveSpan[] };
  hiring: { open_jobs: number; by_status: Record<string, number>; this_month: number; open_by_position: { position: string; n: number }[] };
};

const tile = "flex flex-col gap-1 rounded-card bg-white px-5 py-4 text-navy";
const linkTile = `${tile} border border-ph no-underline hover:border-blue hover:text-navy`;

/** Дашбоард → Хүний нөөц: ажилтны тоо, ээлжийн амралт, сонгон шалгаруулалт. Захирал, хүний нөөц харна. */
export default async function HrDashboardPage() {
  const s = await portalSummary();
  if (!s.dashboard) redirect(portal());
  const hr = s.can.hr;

  const { data, error } = await s.supabase.rpc("hr_dashboard");
  if (error || !data) {
    return (
      <div className="flex flex-col gap-6">
        <PageTitle title="Хүний нөөцийн тойм" />
        <Notice tone="info">Тоо баримтыг уншиж чадсангүй. Supabase дээр web/supabase/hr_dashboard.sql-ийг ажиллуулсан эсэхээ шалгана уу.</Notice>
      </div>
    );
  }
  const d = data as HrDashboard;
  const groups = Object.keys(GROUPS) as Group[];
  const active = groups.reduce((sum, g) => sum + (d.workers.by_group[g] ?? 0), 0);
  const applicationsTotal = Object.values(d.hiring.by_status).reduce((a, b) => a + b, 0);

  return (
    <div className="flex flex-col gap-8">
      <PageTitle title="Хүний нөөцийн тойм">
        <span className="text-sm text-muted">{fmtDate(d.today)}-ны байдлаар</span>
      </PageTitle>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-extrabold text-navy">Ажилтнууд</h2>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,150px),1fr))] gap-3">
          <Tile n={active} label="Нийт идэвхтэй" strong />
          {groups.map((g) => (
            <Tile key={g} n={d.workers.by_group[g] ?? 0} label={GROUPS[g]} />
          ))}
        </div>
        <p className="text-sm text-muted">
          Порталд нэвтрэх эрхтэй {d.workers.logins} · нэвтрэх эрхгүй {d.workers.no_login} · идэвхгүй болсон {d.workers.inactive}
          {hr && (
            <>
              {" · "}
              <Link href={portal("/hunii-noots/ajiltan")} className="font-semibold">
                Ажилтны бүртгэл →
              </Link>
            </>
          )}
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-extrabold text-navy">Ээлжийн амралт</h2>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))] gap-3">
          <Tile n={d.leave.pending} label="Хүлээгдэж буй өргөдөл" warn={d.leave.pending > 0} href={hr ? portal("/amralt?tab=pending") : undefined} />
          <Tile n={d.leave.today.length} label="Өнөөдөр амарч буй" />
          <Tile n={d.leave.upcoming.length} label="Ойрын 30 хоногт эхлэх" />
          <Tile n={d.leave.approved_year} label={`Энэ жил зөвшөөрсөн · ${d.leave.approved_year_days} хоног`} />
        </div>
        {d.leave.today.length + d.leave.upcoming.length > 0 && (
          <div className="grid gap-3 md:grid-cols-2">
            <LeaveList title="Өнөөдөр амарч буй" rows={d.leave.today} empty="Өнөөдөр амарч буй ажилтан алга." />
            <LeaveList title="Ойрын 30 хоногт эхлэх" rows={d.leave.upcoming} empty="Ойрын 30 хоногт эхлэх амралт алга." />
          </div>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-extrabold text-navy">Сонгон шалгаруулалт</h2>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))] gap-3">
          <Tile n={d.hiring.open_jobs} label="Нээлттэй ажлын зар" />
          <Tile n={d.hiring.this_month} label="Энэ сард ирсэн анкет" />
          <Tile
            n={d.hiring.by_status.new ?? 0}
            label="Шинэ, хянаагүй анкет"
            warn={(d.hiring.by_status.new ?? 0) > 0}
            href={hr ? portal("/hunii-noots/anket?status=new") : undefined}
          />
        </div>
        <div className="flex flex-col gap-3 rounded-card bg-white px-5 py-4">
          <span className="text-sm font-semibold text-navy">Нийт {applicationsTotal} анкет, төлөвөөр</span>
          <div className="flex flex-wrap gap-2 text-sm">
            {APPLICATION_STATUSES.map((st) => {
              const label = `${st.label}: ${d.hiring.by_status[st.value] ?? 0}`;
              const className = cn("rounded-full px-3 py-1 font-semibold no-underline", st.className);
              return hr ? (
                <Link key={st.value} href={portal(`/hunii-noots/anket?status=${st.value}`)} className={className}>
                  {label}
                </Link>
              ) : (
                <span key={st.value} className={className}>
                  {label}
                </span>
              );
            })}
          </div>
          {d.hiring.open_by_position.length > 0 && (
            <div className="flex flex-col gap-1 border-t border-ph pt-3">
              <span className="text-xs font-bold tracking-[.08em] text-muted uppercase">Шийдвэрлээгүй анкет, албан тушаалаар</span>
              <ul className="flex flex-col text-[15px] text-navy">
                {d.hiring.open_by_position.map((p) => (
                  <li key={p.position} className="flex justify-between gap-4">
                    <span>{p.position}</span>
                    <span className="font-bold tabular-nums">{p.n}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

function Tile({ n, label, strong, warn, href }: { n: number; label: string; strong?: boolean; warn?: boolean; href?: string }) {
  const body = (
    <>
      <span className={cn("text-[32px] leading-none font-extrabold tabular-nums", warn ? "text-[#9a5b00]" : strong ? "text-navy" : "text-navy/80")}>{n}</span>
      <span className="text-sm font-semibold">{label}</span>
    </>
  );
  return href ? (
    <Link href={href} className={cn(linkTile, warn && "border-[#f0c36d]")}>
      {body}
    </Link>
  ) : (
    <div className={tile}>{body}</div>
  );
}

function LeaveList({ title, rows, empty }: { title: string; rows: LeaveSpan[]; empty: string }) {
  return (
    <div className="flex flex-col gap-2 rounded-card bg-white px-5 py-4">
      <span className="text-xs font-bold tracking-[.08em] text-muted uppercase">{title}</span>
      {rows.length === 0 ? (
        <p className="text-sm text-muted">{empty}</p>
      ) : (
        <ul className="flex flex-col gap-1 text-[15px] text-navy">
          {rows.map((r, i) => (
            <li key={`${r.name}-${r.from}-${i}`} className="flex flex-wrap justify-between gap-x-4">
              <span>{r.name}</span>
              <span className="text-sm text-muted tabular-nums">
                {fmtDate(r.from)} – {fmtDate(r.to)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
