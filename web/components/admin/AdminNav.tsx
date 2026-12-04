"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

const nav = [
  { href: "/admin/inquiries", label: "Хүсэлт" },
  { href: "/admin/applications", label: "Анкет" },
  { href: "/admin/news", label: "Мэдээ" },
  { href: "/admin/jobs", label: "Ажлын зар" },
  { href: "/admin/offerings", label: "Хөдлөх бүрэлдэхүүн, карт" },
  { href: "/admin/staff", label: "Ажилтан" },
];

/** Админ цэс: одоо байгаа хэсэг (дэд хуудас, жишээ нь /admin/offerings/new ч мөн адил) тодорч харагдана. */
export function AdminNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Админ цэс" className="flex flex-wrap items-center gap-x-6 gap-y-2">
      <Link href="/admin" className="text-lg font-extrabold text-navy no-underline">
        Админ
      </Link>
      {nav.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "border-b-2 border-transparent py-2 text-[15px] font-semibold text-blue-dark no-underline",
              active && "border-blue-dark font-bold text-navy",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
