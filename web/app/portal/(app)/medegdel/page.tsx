import { portal, portalLink } from "@/lib/areas";
import Link from "next/link";
import { MarkRead } from "@/components/staff/MarkRead";
import { Empty, PageTitle } from "@/components/staff/ui";
import { cn } from "@/lib/cn";
import { fmtDateTime, requireStaff } from "@/lib/staff";

type Row = { id: number; at: string; title: string; body: string | null; link: string | null; read_at: string | null };

export default async function NotificationsPage() {
  const { supabase } = await requireStaff();
  const { data } = await supabase.from("notifications").select("id, at, title, body, link, read_at").order("at", { ascending: false }).limit(100);
  const rows = (data ?? []) as Row[];
  const unread = rows.some((r) => !r.read_at);

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title="Мэдэгдэл" back={portal()} />
      {unread && <MarkRead />}
      {rows.length === 0 ? (
        <Empty>Мэдэгдэл алга.</Empty>
      ) : (
        <ol className="flex flex-col gap-3">
          {rows.map((r) => (
            <li key={r.id} className={cn("flex flex-col gap-1 rounded-card border bg-white px-5 py-4", r.read_at ? "border-ph" : "border-blue")}>
              <span className="flex flex-wrap items-center justify-between gap-2">
                <b className="text-navy">{r.title}</b>
                <span className="text-xs text-muted tabular-nums">{fmtDateTime(r.at)}</span>
              </span>
              {r.body && <span className="text-sm whitespace-pre-line text-muted">{r.body}</span>}
              {r.link && (
                <Link href={portalLink(r.link)} className="text-sm font-semibold">
                  Нээх →
                </Link>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
