"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

const nav = [
  { href: "/dotood", label: "Нүүр", exact: true },
  { href: "/dotood/tsag", label: "Цаг бүртгэл" },
  { href: "/dotood/hudaldan-avalt", label: "Худалдан авалт" },
  { href: "/dotood/amralt", label: "Ээлжийн амралт" },
];

export function StaffNav({ badge }: { badge?: number }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Дотоод системийн цэс" className="flex flex-wrap items-center gap-x-6 gap-y-2">
      <Link href="/dotood" className="text-lg font-extrabold text-navy no-underline">
        Дотоод систем
      </Link>
      {nav.map((item) => {
        const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex items-center gap-2 border-b-2 border-transparent py-2 text-[15px] font-semibold text-blue-dark no-underline",
              active && "border-blue-dark font-bold text-navy",
            )}
          >
            {item.label}
            {item.exact && !!badge && <span className="rounded-full bg-[#c62828] px-2 text-xs text-white">{badge}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
