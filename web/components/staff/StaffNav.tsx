"use client";

import { portal } from "@/lib/areas";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { cn } from "@/lib/cn";

type Item = { href: string; label: string; count?: number; active: (path: string, tab: string) => boolean };

/** Порталын үндсэн замыг (/portal угтвартай эсвэл угтваргүй) харьцуулахад */
const under = (path: string, sub: string) => path === portal(sub) || path.startsWith(`${portal(sub)}/`);

export type StaffNavProps = {
  manage: boolean;
  dashboard: boolean;
  can: { hr: boolean; chain: boolean; purchases: boolean; inquiries: boolean; payroll: boolean };
  counts: { sheets: number; purchases: number; leaves: number; inquiries: number; applications: number; payroll: number };
  pendingTotal: number;
  myReturned: number;
};

/**
 * Порталын цэс: 1) Хувийн — өөрийн цаг, цалин, амралт, хүсэлт, мэдээлэл;
 * 2) Удирдлага — хяналтын самбар, батлах, хянах ажлууд (зөвхөн үүрэгтэй ажилтанд);
 * 3) Дашбоард — компанийн хэмжээний тоо баримт (зөвхөн захирал, хүний нөөц).
 */
export function StaffNav({ manage, dashboard, can, counts, pendingTotal, myReturned }: StaffNavProps) {
  const pathname = usePathname();
  const tab = useSearchParams().get("tab") ?? "";

  const personal: Item[] = [
    { href: portal(), label: "Нүүр", active: (p) => p === portal() },
    { href: portal("/tsag?tab=enter"), label: "Миний цаг бүртгэл", active: (p, t) => under(p, "/tsag") && !under(p, "/tsag/ajiltan") && t !== "review" && t !== "all" },
    { href: portal("/tsalin"), label: "Цалингийн хуудас", active: (p) => under(p, "/tsalin") },
    { href: portal("/amralt?tab=mine"), label: "Ээлжийн амралт", active: (p, t) => under(p, "/amralt") && t !== "pending" && t !== "all" },
    { href: portal("/hudaldan-avalt?tab=mine"), label: "Худалдан авалт", count: myReturned, active: (p, t) => under(p, "/hudaldan-avalt") && t !== "todo" && t !== "all" },
    { href: portal("/minii-medeelel"), label: "Миний мэдээлэл", active: (p) => under(p, "/minii-medeelel") },
    { href: portal("/butets"), label: "Байгууллагын бүтэц", active: (p) => under(p, "/butets") },
  ];

  const management: Item[] = [
    { href: portal("/udirdlaga"), label: "Хяналтын самбар", count: pendingTotal, active: (p) => under(p, "/udirdlaga") },
    ...(can.chain
      ? [{ href: portal("/tsag?tab=review"), label: "Цаг бүртгэл батлах", count: counts.sheets, active: (p: string, t: string) => p === portal("/tsag") && (t === "review" || t === "all") }]
      : []),
    ...(can.purchases
      ? [{ href: portal("/hudaldan-avalt?tab=todo"), label: "Худалдан авалт хянах", count: counts.purchases, active: (p: string, t: string) => under(p, "/hudaldan-avalt") && (t === "todo" || t === "all") }]
      : []),
    ...(can.hr
      ? [{ href: portal("/amralt?tab=pending"), label: "Амралтын өргөдөл", count: counts.leaves, active: (p: string, t: string) => under(p, "/amralt") && (t === "pending" || t === "all") }]
      : []),
    ...(can.inquiries
      ? [{ href: portal("/huselt"), label: "Харилцагчийн хүсэлт", count: counts.inquiries, active: (p: string) => under(p, "/huselt") }]
      : []),
    ...(can.payroll
      ? [{ href: portal("/tsalin-bodolt"), label: "Цалин бодолт", count: counts.payroll, active: (p: string) => under(p, "/tsalin-bodolt") }]
      : []),
    ...(can.hr
      ? [
          { href: portal("/hunii-noots/ajiltan"), label: "Ажилтны бүртгэл", active: (p: string) => under(p, "/hunii-noots/ajiltan") },
          { href: portal("/tsag/ajiltan"), label: "Цаг бүртгэлийн тохиргоо", active: (p: string) => under(p, "/tsag/ajiltan") },
          { href: portal("/hunii-noots/anket"), label: "Анкет", count: counts.applications, active: (p: string) => under(p, "/hunii-noots/anket") },
        ]
      : []),
  ];

  const reports: Item[] = [{ href: portal("/dashboard/hunii-noots"), label: "Хүний нөөц", active: (p) => under(p, "/dashboard/hunii-noots") }];

  return (
    <nav aria-label="Порталын цэс" className="flex flex-col gap-4 md:sticky md:top-6 print:hidden">
      <Section title="Хувийн" items={personal} pathname={pathname} tab={tab} />
      {manage && <Section title="Удирдлага" items={management} pathname={pathname} tab={tab} tone="dark" />}
      {dashboard && <Section title="Дашбоард" items={reports} pathname={pathname} tab={tab} tone="ocean" />}
    </nav>
  );
}

function Section({ title, items, pathname, tab, tone }: { title: string; items: Item[]; pathname: string; tab: string; tone?: "dark" | "ocean" }) {
  const dark = !!tone;
  return (
    <div className={cn("flex flex-col gap-2 rounded-card p-3", tone === "dark" ? "bg-navy text-white" : tone === "ocean" ? "bg-ocean text-white" : "bg-white")}>
      <h2 className={cn("px-3 pt-1 text-xs font-bold tracking-[.1em] uppercase", dark ? "text-white/60" : "text-muted")}>{title}</h2>
      <ul className="flex flex-row flex-wrap gap-1 md:flex-col">
        {items.map((item) => {
          const active = item.active(pathname, tab);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-10 items-center justify-between gap-2 rounded-[9px] px-3 text-[15px] font-semibold no-underline",
                  dark ? "text-white/85 hover:bg-white/10 hover:text-white" : "text-blue-dark hover:bg-soft hover:text-navy",
                  active && (dark ? "bg-white/15 font-bold text-white" : "bg-sky font-bold text-navy"),
                )}
              >
                {item.label}
                {!!item.count && <span className="rounded-full bg-[#c62828] px-2 text-xs font-bold text-white">{item.count}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
