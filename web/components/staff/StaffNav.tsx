"use client";

import { portal } from "@/lib/areas";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { cn } from "@/lib/cn";
import { HR_SOON } from "@/lib/hr-soon";

type Item = { href: string; label: string; count?: number; active: (path: string, tab: string) => boolean };

/** Порталын үндсэн замыг (/portal угтвартай эсвэл угтваргүй) харьцуулахад */
const under = (path: string, sub: string) => path === portal(sub) || path.startsWith(`${portal(sub)}/`);

export type StaffNavProps = {
  manage: boolean;
  dashboard: boolean;
  /** Бригадын ажилтан (машинч, туслах, зааварлагч): Миний → Маршрут */
  brigade: boolean;
  /** Гүйцэтгэх захирал: Удирдах → Маршрутын бүртгэл (харах) */
  ceo: boolean;
  can: { hr: boolean; chain: boolean; entersOthers: boolean; purchases: boolean; inquiries: boolean; payroll: boolean; finance: boolean };
  counts: { sheets: number; purchases: number; leaves: number; absences: number; inquiries: number; applications: number; payroll: number };
  pendingTotal: number;
  myReturned: number;
};

/**
 * Порталын цэс:
 * 1) Миний — өөрийн цаг, цалин, амралт, захиалга, мэдээлэл (бүх ажилтан);
 * 2) Удирдах — хяналтын самбар, батлах, хянах ажлууд (шийдвэр гаргадаг ажилтанд);
 * 3) Хүний нөөц — ажилтны бүртгэл, анкет гэх мэт (зөвхөн хүний нөөц);
 * 4) Санхүү — цалин бодолт (зөвхөн Ерөнхий нягтлан бодогч);
 * 5) Дашбоард — компанийн хэмжээний тоо баримт (захирал, хүний нөөц).
 */
export function StaffNav({ manage, dashboard, brigade, ceo, can, counts, pendingTotal, myReturned }: StaffNavProps) {
  /** Маршрутын бүртгэл (Excel-ийн хуудас шиг), дутуу маршрутын анхааруулга. Хүний нөөц эндээс засна. */
  const routeSheet: Item = { href: portal("/marshrut/burtgel"), label: "Маршрутын бүртгэл", active: (p) => under(p, "/marshrut/burtgel") };
  const pathname = usePathname();
  const tab = useSearchParams().get("tab") ?? "";

  const personal: Item[] = [
    { href: portal(), label: "Нүүр", active: (p) => p === portal() },
    // Зөвхөн өөрийн хүснэгт. Бусдын цаг оруулах, хянах нь Удирдах хэсэгт.
    { href: portal("/tsag?tab=mine"), label: "Цаг бүртгэл", active: (p, t) => p === portal("/tsag") && (t === "mine" || t === "") },
    { href: portal("/tsalin"), label: "Цалингийн хуудас", active: (p) => under(p, "/tsalin") },
    { href: portal("/amralt?tab=mine"), label: "Ээлжийн амралт", active: (p, t) => under(p, "/amralt") && t !== "pending" && t !== "all" },
    { href: portal("/kpi"), label: "KPI", active: (p) => under(p, "/kpi") },
    { href: portal("/chuluu"), label: "Чөлөө", active: (p, t) => under(p, "/chuluu") && t !== "pending" && t !== "all" },
    // Зөвхөн бригадын ажилтанд (маршрутаа бүртгэх, харах)
    ...(brigade ? [{ href: portal("/marshrut"), label: "Маршрут", active: (p: string) => under(p, "/marshrut") && !under(p, "/marshrut/burtgel") }] : []),
    // Захиалгын дэлгэрэнгүй, шинэ захиалгын маягт /hudaldan-avalt/... дор байна
    {
      href: portal("/zahialga"),
      label: "Захиалга",
      count: myReturned,
      active: (p, t) => under(p, "/zahialga") || (under(p, "/hudaldan-avalt") && t !== "todo" && t !== "all"),
    },
    { href: portal("/minii-medeelel"), label: "Хувийн мэдээлэл", active: (p) => under(p, "/minii-medeelel") },
    { href: portal("/butets"), label: "Байгууллагын бүтэц", active: (p) => under(p, "/butets") },
  ];

  const management: Item[] = [
    { href: portal("/udirdlaga"), label: "Хяналтын самбар", count: pendingTotal, active: (p) => under(p, "/udirdlaga") },
    ...(can.chain || can.entersOthers
      ? [
          {
            href: portal(can.chain ? "/tsag?tab=review" : "/tsag?tab=enter"),
            label: "Цагийн бүртгэл",
            count: counts.sheets,
            active: (p: string, t: string) => (p === portal("/tsag") && (t === "enter" || t === "review" || t === "all")) || (under(p, "/tsag") && !under(p, "/tsag/ajiltan") && p !== portal("/tsag")),
          },
        ]
      : []),
    ...(can.purchases
      ? [{ href: portal("/hudaldan-avalt?tab=todo"), label: "Худалдан авалт", count: counts.purchases, active: (p: string, t: string) => under(p, "/hudaldan-avalt") && (t === "todo" || t === "all") }]
      : []),
    // Ажилтнуудын ээлжийн амралт (дараа нь чөлөө) өргөдөл: хүний нөөц шийдвэрлэнэ
    ...(can.hr
      ? [
          { href: portal("/amralt?tab=pending"), label: "Ажилтны хүсэлт", count: counts.leaves, active: (p: string, t: string) => under(p, "/amralt") && (t === "pending" || t === "all") },
          { href: portal("/chuluu?tab=pending"), label: "Чөлөөний хүсэлт", count: counts.absences, active: (p: string, t: string) => under(p, "/chuluu") && (t === "pending" || t === "all") },
        ]
      : []),
    ...(can.hr || ceo ? [routeSheet] : []),
    ...(can.inquiries
      ? [{ href: portal("/huselt"), label: "Харилцагчийн хүсэлт", count: counts.inquiries, active: (p: string) => under(p, "/huselt") }]
      : []),
  ];

  const hrItems: Item[] = [
    { href: portal("/hunii-noots/ajiltan"), label: "Ажилтны бүртгэл", active: (p) => under(p, "/hunii-noots/ajiltan") },
    { href: portal("/tsag/ajiltan"), label: "Цаг бүртгэл эрхийн тохиргоо", active: (p) => under(p, "/tsag/ajiltan") },
    { href: portal("/tsalin-bodolt/ajiltan"), label: "Цалингийн мэдээлэл", active: (p) => under(p, "/tsalin-bodolt/ajiltan") },
    ...HR_SOON.map(({ slug, label }) => ({ href: portal(`/hunii-noots/${slug}`), label, active: (p: string) => under(p, `/hunii-noots/${slug}`) })),
    { href: portal("/hunii-noots/anket"), label: "Анкетын сан", count: counts.applications, active: (p) => under(p, "/hunii-noots/anket") },
  ];

  const finance: Item[] = [
    { href: portal("/tsalin-bodolt"), label: "Цалин бодолт", count: counts.payroll, active: (p) => under(p, "/tsalin-bodolt") },
    // Нягтлан (хүний нөөцгүй бол): маршрутын бүртгэлийг эндээс харна
    ...(can.hr ? [] : [routeSheet]),
  ];

  const reports: Item[] = [{ href: portal("/dashboard/hunii-noots"), label: "Хүний нөөц", active: (p) => under(p, "/dashboard/hunii-noots") }];

  const right = manage || can.hr || can.finance;

  return (
    // md: хоёр цэс зүүн баганад дараалан (нэг гүйлгэгчтэй). xl: wrapper "contents" болж,
    // Миний/Дашбоард зүүн (1-р багана), Удирдах/Хүний нөөц/Санхүү баруун (3-р багана) талд тус тусдаа наалдана.
    // Цэс урт бол дэлгэцээс өндөр үед цэс дотроо гүйлгэнэ.
    <div className="flex flex-col gap-4 md:sticky md:top-6 md:max-h-[calc(100dvh-3rem)] md:overflow-y-auto xl:contents print:hidden">
      <nav
        aria-label="Миний цэс"
        className="flex flex-col gap-4 xl:sticky xl:top-6 xl:col-start-1 xl:row-start-1 xl:max-h-[calc(100dvh-3rem)] xl:overflow-y-auto print:hidden"
      >
        <Section title="Миний" items={personal} pathname={pathname} tab={tab} />
        {dashboard && <Section title="Дашбоард" items={reports} pathname={pathname} tab={tab} tone="ocean" />}
      </nav>
      {right && (
        <nav
          aria-label="Удирдах цэс"
          className="flex flex-col gap-4 xl:sticky xl:top-6 xl:col-start-3 xl:row-start-1 xl:max-h-[calc(100dvh-3rem)] xl:overflow-y-auto print:hidden"
        >
          {manage && <Section title="Удирдах" items={management} pathname={pathname} tab={tab} tone="dark" />}
          {can.hr && <Section title="Хүний нөөц" items={hrItems} pathname={pathname} tab={tab} tone="dark" />}
          {can.finance && <Section title="Санхүү" items={finance} pathname={pathname} tab={tab} tone="dark" />}
        </nav>
      )}
    </div>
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
