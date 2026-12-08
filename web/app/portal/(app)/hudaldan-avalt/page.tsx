import { portal } from "@/lib/areas";
import { PurchaseCard } from "@/components/staff/cards";
import { Empty, PageTitle, Tabs } from "@/components/staff/ui";
import { buttonClass } from "@/components/ui/Button";
import { control } from "@/components/forms/Field";
import { FLOW, PURCHASE_STATUSES, PURCHASE_TYPES, waitingOn, type PurchaseRow } from "@/lib/purchase";
import { requireStaff, staffNames } from "@/lib/staff";
import Link from "next/link";

type Props = { searchParams: Promise<{ tab?: string; status?: string; type?: string; q?: string }> };

export default async function PurchaseListPage({ searchParams }: Props) {
  const sp = await searchParams;
  const { supabase, me, has } = await requireStaff();
  // Хүний нөөц: оффисын хангамжийн хүсэлтүүдийг (RLS-ээр) харна
  const seesAll = has("senior") || has("procurement") || has("ceo") || has("hr");
  const tab = sp.tab === "mine" || (sp.tab === "all" && seesAll) ? sp.tab : seesAll ? "todo" : "mine";

  const [{ data }, names] = await Promise.all([
    supabase.from("purchase_requests").select("*").order("updated_at", { ascending: false }).limit(500),
    staffNames(supabase),
  ]);
  const all = (data ?? []) as PurchaseRow[];
  const todo = all.filter((r) => waitingOn(r, me.user_id, has));

  let rows = tab === "todo" ? todo : tab === "mine" ? all.filter((r) => r.created_by === me.user_id) : all;
  if (tab === "all") {
    const status = sp.status ?? "open";
    if (status === "open") rows = rows.filter((r) => !["done", "rejected", "cancelled"].includes(r.status));
    else if (status !== "any") rows = rows.filter((r) => r.status === status);
    if (sp.type && sp.type in PURCHASE_TYPES) rows = rows.filter((r) => r.type === sp.type);
    const q = sp.q?.trim().toLowerCase();
    if (q) rows = rows.filter((r) => [r.no, r.title, r.purpose, ...r.items.map((i) => i.name)].join(" ").toLowerCase().includes(q));
  }

  const tabs = [
    ...(seesAll ? [{ href: "?tab=todo", label: "Миний хийх ажил", active: tab === "todo", count: todo.length }] : []),
    { href: "?tab=mine", label: "Миний хүсэлтүүд", active: tab === "mine" },
    ...(seesAll ? [{ href: "?tab=all", label: "Бүх хүсэлт", active: tab === "all" }] : []),
  ];

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title="Худалдан авалт">
        <Link href={portal("/hudaldan-avalt/shine")} className={buttonClass()}>
          + Шинэ хүсэлт
        </Link>
      </PageTitle>
      <div className="-mt-3 flex flex-col gap-1 text-sm text-muted">
        {Object.entries(FLOW).map(([type, f]) => (
          <p key={type}>
            <b className="text-navy">{PURCHASE_TYPES[type as keyof typeof FLOW].label}:</b> {f.summary}
          </p>
        ))}
      </div>

      <Tabs items={tabs} />

      {tab === "all" && (
        <form className="flex flex-wrap gap-2">
          <input type="hidden" name="tab" value="all" />
          <select name="status" defaultValue={sp.status ?? "open"} aria-label="Төлөв" className={control}>
            <option value="open">Идэвхтэй</option>
            {Object.entries(PURCHASE_STATUSES).map(([value, s]) => (
              <option key={value} value={value}>
                {s.label}
              </option>
            ))}
            <option value="any">Бүгд</option>
          </select>
          <select name="type" defaultValue={sp.type ?? ""} aria-label="Төрөл" className={control}>
            <option value="">Бүх төрөл</option>
            {Object.entries(PURCHASE_TYPES).map(([value, t]) => (
              <option key={value} value={value}>
                {t.label}
              </option>
            ))}
          </select>
          <input name="q" defaultValue={sp.q} placeholder="Дугаар, гарчиг, барааны нэр" className={`${control} min-w-[200px] flex-1`} />
          <button type="submit" className="min-h-12 rounded-[10px] bg-navy px-5 font-semibold text-white">
            Шүүх
          </button>
        </form>
      )}

      {rows.length === 0 ? (
        <Empty>
          {tab === "todo"
            ? "Одоогоор таны шийдвэр хүлээж буй хүсэлт алга."
            : tab === "mine"
              ? "Та одоогоор хүсэлт гаргаагүй байна."
              : "Энэ шүүлтүүрт тохирох хүсэлт алга."}
        </Empty>
      ) : (
        <div className="flex flex-col gap-3">
          {rows.map((r) => (
            <PurchaseCard key={r.id} row={r} who={names[r.created_by] ?? "—"} />
          ))}
        </div>
      )}
    </div>
  );
}
