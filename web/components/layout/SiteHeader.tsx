"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { LogoLockup } from "@/components/brand/Logo";
import { mainNav, site, type NavItem } from "@/content/site";
import { languageOptions, defaultLocale } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import { Brand } from "./Brand";

function isActive(item: NavItem, pathname: string) {
  return item.activePrefix ? pathname.startsWith(item.activePrefix) : false;
}

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // Хуудас солигдоход гар утасны цэсийг хаана
  useEffect(() => setOpen(false), [pathname]);

  // Доош гүйлгэхэд цэс дээрээ тогтож үлдэнэ. Хуудасны оройд хар хөх дэвсгэртэй,
  // гүйлгэсний дараа дэвсгэр нь тунгалаг болж зөвхөн цагаан цэс хөвж харагдана.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 0);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Ажилтны дотоод систем: сайтын цэсгүй, зөвхөн лого ба вэбсайт руу буцах жижиг холбоос
  if (pathname.startsWith("/dotood")) return <StaffHeader />;

  return (
    <header
      className={cn(
        "pointer-events-none sticky top-0 z-50 px-6 pt-6 transition-colors duration-200",
        scrolled ? "bg-transparent" : "bg-navy",
      )}
    >
      <nav
        aria-label="Үндсэн цэс"
        className="pointer-events-auto mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-3xl bg-white py-3 pr-4 pl-6 shadow-[0_10px_30px_rgba(0,0,0,.25)]"
      >
        <Brand />

        <button
          type="button"
          className="inline-flex size-11 items-center justify-center rounded-[10px] border border-line bg-white md:hidden"
          aria-expanded={open}
          aria-controls="main-nav-links"
          aria-label={open ? "Цэс хаах" : "Цэс нээх"}
          onClick={() => setOpen((v) => !v)}
        >
          ☰
        </button>

        <div
          id="main-nav-links"
          className={cn(
            "w-full flex-col md:flex md:w-auto md:flex-row md:flex-wrap md:gap-x-7",
            open ? "flex" : "hidden",
          )}
        >
          {mainNav.map((item) => {
            const active = isActive(item, pathname);
            return (
              <Link
                key={item.label}
                href={item.href}
                aria-current={active ? "page" : undefined}
                onClick={() => setOpen(false)}
                className={cn(
                  "py-3 text-[15px] font-medium text-navy no-underline",
                  active && "border-b-2 border-blue-dark font-bold text-blue-dark",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </div>

        <div className={cn("rounded-full bg-[#eef2f7] p-[3px] md:flex", open ? "flex" : "hidden")}>
          {languageOptions.map((lang) => {
            const current = lang.code === defaultLocale;
            return (
              <button
                key={lang.code}
                type="button"
                aria-pressed={current}
                disabled={!lang.ready}
                title={lang.ready ? undefined : "Удахгүй"}
                className={cn(
                  "min-h-10 rounded-full px-4 text-[13px] font-semibold text-muted disabled:opacity-60",
                  current && "bg-white text-blue-dark shadow-[0_1px_3px_rgba(0,0,0,.12)]",
                )}
              >
                {lang.label}
              </button>
            );
          })}
        </div>
      </nav>
    </header>
  );
}

function StaffHeader() {
  return (
    <header className="border-b border-line bg-white">
      <div className="mx-auto flex max-w-[1080px] items-center justify-between gap-4 px-6 py-3">
        <Link
          href="/dotood"
          aria-label={`${site.brand} — дотоод системийн нүүр`}
          className="flex items-center text-brand no-underline hover:text-brand"
        >
          <LogoLockup className="h-8 w-auto" title={site.brand} />
        </Link>
        <Link href="/" className="text-[13px] font-medium text-muted no-underline hover:text-navy">
          ← Вэбсайт руу буцах
        </Link>
      </div>
    </header>
  );
}
