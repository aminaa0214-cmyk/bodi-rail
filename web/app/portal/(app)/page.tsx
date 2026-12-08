import { portal } from "@/lib/areas";
import Link from "next/link";
import { LeaveCard, PurchaseCard } from "@/components/staff/cards";
import { Notice, StatusPill } from "@/components/staff/ui";
import type { LeaveRow } from "@/lib/leave";
import { portalSummary } from "@/lib/portal-summary";
import { fmtDate, staffNames } from "@/lib/staff";
import { SHEET_STATUSES, periodLabel, periodOf, statusLabel, submitDeadline, todayUB, type Sheet, type Worker } from "@/lib/timesheet";

type Props = { searchParams: Promise<{ password?: string }> };

const card = "flex flex-col gap-1 rounded-card border border-ph bg-white p-6 text-navy no-underline hover:border-blue hover:text-navy";

/** Порталын нүүр: зөвхөн тухайн ажилтны өөрийн зүйлс. Удирдлагын ажлууд /udirdlaga-д. */
export default async function StaffHomePage({ searchParams }: Props) {
  const { password } = await searchParams;
  const s = await portalSummary();
  const { supabase, me } = s;
  const period = periodOf(todayUB());

  const [{ data: myWorkers }, { data: myLeaves }, names] = await Promise.all([
    supabase.from("ts_workers").select("id, full_name").eq("user_id", me.user_id).eq("is_active", true),
    supabase.from("leave_requests").select("*").eq("user_id", me.user_id).eq("status", "pending").order("created_at", { ascending: false }),
    staffNames(supabase),
  ]);
  const workers = (myWorkers ?? []) as Pick<Worker, "id" | "full_name">[];
  const { data: mySheets } = workers.length
    ? await supabase.from("ts_sheets").select("worker_id, status, chain, step").eq("period_start", period).in("worker_id", workers.map((w) => w.id))
    : { data: [] };
  const sheet = (mySheets ?? [])[0] as Pick<Sheet, "worker_id" | "status" | "chain" | "step"> | undefined;
  const sheetPill = sheet ? SHEET_STATUSES[sheet.status] : SHEET_STATUSES.none;

  const myOpen = [...s.myReturned, ...s.myOpenPurchases];
  const leaves = (myLeaves ?? []) as LeaveRow[];

  return (
    <div className="flex flex-col gap-8">
      {password === "changed" && <Notice>Нууц үг амжилттай солигдлоо.</Notice>}

      {s.manage && s.pendingTotal > 0 && (
        <Link
          href={portal("/udirdlaga")}
          className="flex flex-wrap items-center justify-between gap-3 rounded-card bg-navy px-6 py-4 text-white no-underline hover:text-white"
        >
          <span className="text-[17px] font-bold">Удирдлага: таны шийдвэр хүлээж буй {s.pendingTotal} зүйл байна</span>
          <span className="text-sm font-semibold text-white/80">Хяналтын самбар →</span>
        </Link>
      )}

      {workers.length > 0 && (
        <Link href={portal("/tsag?tab=enter")} className={`${card} sm:flex-row sm:items-center sm:justify-between`}>
          <span className="flex flex-col gap-1">
            <span className="text-[13px] font-bold tracking-[.08em] text-blue-dark uppercase">Миний цаг бүртгэл · {periodLabel(period)}</span>
            <span className="text-sm text-muted">Илгээх эцсийн хугацаа: {fmtDate(submitDeadline(period))}</span>
          </span>
          <StatusPill label={statusLabel(sheet)} className={sheetPill.className} />
        </Link>
      )}

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,240px),1fr))] gap-4">
        <Link href={portal("/amralt/shine")} className={card}>
          <span className="text-[13px] font-bold tracking-[.08em] text-blue-dark uppercase">Шинэ өргөдөл</span>
          <span className="text-xl font-extrabold">Ээлжийн амралт</span>
          <span className="text-sm text-muted">Бүтнээр эсвэл хэсэгчлэн амрах өргөдөл гаргах</span>
        </Link>
        <Link href={portal("/hudaldan-avalt/shine")} className={card}>
          <span className="text-[13px] font-bold tracking-[.08em] text-blue-dark uppercase">Шинэ хүсэлт</span>
          <span className="text-xl font-extrabold">Худалдан авалт, оффисын хангамж</span>
          <span className="text-sm text-muted">Сэлбэг, багаж, материал эсвэл бичиг хэрэг, ахуйн хэрэглээ</span>
        </Link>
        <Link href={portal("/tsalin")} className={card}>
          <span className="text-[13px] font-bold tracking-[.08em] text-blue-dark uppercase">Сар бүр</span>
          <span className="text-xl font-extrabold">Цалингийн хуудас</span>
          <span className="text-sm text-muted">Сарын цалингийн задаргаа</span>
        </Link>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-extrabold text-navy">Миний явцад байгаа хүсэлтүүд</h2>
        {myOpen.length + leaves.length === 0 ? (
          <p className="text-muted">Явцад байгаа хүсэлт алга.</p>
        ) : (
          <div className="flex flex-col gap-3">
            {s.myReturned.length > 0 && <p className="text-sm font-semibold text-[#c62828]">Засварт буцсан хүсэлтээ засаж дахин илгээнэ үү.</p>}
            {myOpen.map((r) => (
              <PurchaseCard key={r.id} row={r} who={names[r.created_by] ?? "—"} />
            ))}
            {leaves.map((r) => (
              <LeaveCard key={r.id} row={r} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
