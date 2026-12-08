import Link from "next/link";
import { Empty, PageTitle, StatusPill, Tabs } from "@/components/staff/ui";
import { portal } from "@/lib/areas";
import { inquiryAssignee, inquiryKindLabel, inquiryStatus, type InquiryRow } from "@/lib/inquiry-status";
import { fmtDateTime, requireStaff, staffNames } from "@/lib/staff";

type Props = { searchParams: Promise<{ tab?: string }> };

/** Танд (эсвэл таны үүрэгт) хуваарилагдсан, вэбсайтаас ирсэн хүсэлтүүд. RLS зөвхөн хуваарилагдсаныг харуулна. */
export default async function InquiryListPage({ searchParams }: Props) {
  const { tab = "open" } = await searchParams;
  const { supabase } = await requireStaff();

  let query = supabase
    .from("inquiries")
    .select("id, created_at, kind, name, company, phone, answers, status, assigned_role, assigned_to")
    .order("created_at", { ascending: false })
    .limit(300);
  query = tab === "closed" ? query.eq("status", "closed") : query.neq("status", "closed");
  const [{ data }, names, { count: openCount }] = await Promise.all([
    query,
    staffNames(supabase),
    supabase.from("inquiries").select("id", { count: "exact", head: true }).eq("status", "new"),
  ]);
  const rows = (data ?? []) as Pick<InquiryRow, "id" | "created_at" | "kind" | "name" | "company" | "phone" | "answers" | "status" | "assigned_role" | "assigned_to">[];

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title="Харилцагчийн хүсэлт" />
      <p className="-mt-3 text-sm text-muted">Вэбсайтаар ирсэн, танд эсвэл таны үүрэгт хуваарилагдсан хүсэлтүүд. Харилцагчтай холбогдоод төлөвийг нь тэмдэглэнэ үү.</p>
      <Tabs
        items={[
          { href: "?tab=open", label: "Шийдвэрлээгүй", active: tab !== "closed", count: openCount ?? 0 },
          { href: "?tab=closed", label: "Шийдвэрлэсэн", active: tab === "closed" },
        ]}
      />
      {rows.length === 0 ? (
        <Empty>{tab === "closed" ? "Шийдвэрлэсэн хүсэлт алга." : "Танд хуваарилагдсан шийдвэрлээгүй хүсэлт алга."}</Empty>
      ) : (
        <div className="flex flex-col gap-3">
          {rows.map((r) => {
            const subject = r.answers.service || r.answers.product || (r.answers.from && `${r.answers.from} → ${r.answers.to}`);
            return (
              <Link
                key={r.id}
                href={portal(`/huselt/${r.id}`)}
                className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 rounded-card border border-ph bg-white px-5 py-4 text-navy no-underline hover:border-blue hover:text-navy"
              >
                <span className="text-[17px] font-bold break-words">
                  {r.name}
                  {r.company && <span className="font-normal text-muted"> · {r.company}</span>}
                </span>
                <StatusPill {...inquiryStatus(r.status)} />
                <span className="col-span-full text-sm text-muted">
                  {inquiryKindLabel(r.kind)}
                  {subject && ` · ${subject}`}
                </span>
                <span className="col-span-full text-sm text-muted tabular-nums">
                  {fmtDateTime(r.created_at)} · Хариуцагч: {inquiryAssignee(r, names)}
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
