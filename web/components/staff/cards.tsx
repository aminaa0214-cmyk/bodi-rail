import { portal } from "@/lib/areas";
import Link from "next/link";
import { StatusPill } from "@/components/staff/ui";
import { LEAVE_MODES, LEAVE_STATUSES, type LeaveRow } from "@/lib/leave";
import { PURCHASE_TYPES, purchaseStatus, URGENCY, money, selectedQuote, type PurchaseRow } from "@/lib/purchase";
import { fmtDate } from "@/lib/staff";

const cardClass =
  "grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 rounded-card border border-ph bg-white px-5 py-4 text-navy no-underline hover:border-blue hover:text-navy";

/** own: ажилтны өөрийн захиалгын жагсаалтад (/zahialga) нэрийн оронд үүсгэсэн, сүүлд шинэчлэгдсэн огноог харуулна */
export function PurchaseCard({ row, who, own }: { row: PurchaseRow; who: string; own?: boolean }) {
  const q = selectedQuote(row);
  const items = row.items.slice(0, 3).map((i) => `${i.name} ${i.qty} ${i.unit}`).join(", ") + (row.items.length > 3 ? ` … (+${row.items.length - 3})` : "");
  return (
    <Link href={portal(`/hudaldan-avalt/${row.id}`)} className={cardClass}>
      <span className="flex flex-wrap items-center gap-2 text-xs text-muted tabular-nums">
        <b className="text-navy">{row.no}</b>
        <span className="rounded-full bg-soft px-2.5 py-0.5 font-semibold">{PURCHASE_TYPES[row.type].label}</span>
        {row.urgency !== "normal" && <b className="text-[#c62828]">{URGENCY[row.urgency]}</b>}
      </span>
      <StatusPill {...purchaseStatus(row)} />
      <span className="col-span-full text-[17px] font-bold break-words">{row.title}</span>
      <span className="col-span-full text-sm text-muted">{items}</span>
      <span className="col-span-full text-sm text-muted tabular-nums">
        {own ? `Үүсгэсэн ${fmtDate(row.created_at)} · Сүүлд шинэчлэгдсэн ${fmtDate(row.updated_at)}` : `${who} · ${fmtDate(row.created_at)}`}
        {row.needed_by && ` · Шаардлагатай: ${fmtDate(row.needed_by)}`}
        {q && ` · ${q.supplier}, ${money(q.price)}`}
      </span>
    </Link>
  );
}

export function LeaveCard({ row }: { row: LeaveRow }) {
  const period =
    row.mode === "none" ? "Биеэр эдлэхгүй" : `${row.segments.map((s) => `${fmtDate(s.from)} – ${fmtDate(s.to)}`).join(", ")} · ${row.total_days} ажлын өдөр`;
  return (
    <Link href={portal(`/amralt/${row.id}`)} className={cardClass}>
      <span className="text-[17px] font-bold">{row.full_name}</span>
      <StatusPill {...LEAVE_STATUSES[row.status]} />
      <span className="col-span-full text-sm text-muted">
        {row.department} · {row.position} · {LEAVE_MODES[row.mode].label}
      </span>
      <span className="col-span-full text-sm text-muted tabular-nums">
        {period} · Илгээсэн {fmtDate(row.created_at)}
      </span>
    </Link>
  );
}
