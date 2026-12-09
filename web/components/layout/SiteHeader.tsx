"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { mainNav, type NavItem } from "@/content/site";
import { languageOptions, defaultLocale } from "@/lib/i18n";
import { cn } from "@/lib/cn";
import { Brand } from "./Brand";

function isActive(item: NavItem, pathname: string) {
  return item.activePrefix ? pathname.startsWith(item.activePrefix) : false;
}

/** Дэд цэстэй цэсний хажуух доош заасан сум */
function Chevron({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 12 12" aria-hidden="true" className={cn("size-3 shrink-0", className)}>
      <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Дарсны дараа фокус үлдэж дэд цэс нээлттэй хоцрохгүй байх */
const blurSelf = (e: React.MouseEvent<HTMLElement>) => e.currentTarget.blur();

function LanguageSwitch({ className }: { className?: string }) {
  return (
    <div className={cn("flex rounded-full bg-[#eef2f7] p-[3px]", className)}>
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
              "min-h-9 rounded-full px-4 text-[12px] font-semibold text-muted disabled:opacity-60",
              current && "bg-white text-blue-dark shadow-[0_1px_3px_rgba(0,0,0,.12)]",
            )}
          >
            {lang.label}
          </button>
        );
      })}
    </div>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // Хуудас солигдоход гар утасны цэсийг хаана
  useEffect(() => setOpen(false), [pathname]);

  return (
    // Дэлгэцийн дээд ирмэгт тулсан, бүтэн өргөнтэй цагаан цэс
    <header className="sticky top-0 z-50 bg-white shadow-[0_2px_14px_rgba(0,0,0,.08)]">
      <nav aria-label="Үндсэн цэс" className="relative mx-auto flex h-[72px] max-w-[1280px] items-center gap-10 px-6">
        <Brand />

        {/* Том дэлгэц: курсор очиход дэд цэс доош сунана */}
        <ul className="me-auto hidden h-full items-stretch lg:flex">
          {mainNav.map((item) => {
            const active = isActive(item, pathname);
            return (
              <li key={item.label} className="group relative flex">
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  aria-haspopup={item.children ? "true" : undefined}
                  onClick={blurSelf}
                  className={cn(
                    "relative flex items-center gap-1.5 px-4 text-[14px] font-semibold text-navy no-underline transition-colors hover:text-blue-dark",
                    "after:absolute after:inset-x-4 after:bottom-0 after:h-[3px] after:rounded-t after:bg-blue-dark after:transition-transform",
                    active ? "text-blue-dark after:scale-x-100" : "after:scale-x-0 group-hover:after:scale-x-100",
                  )}
                >
                  {item.label}
                  {item.children && (
                    <Chevron className="text-muted transition-transform duration-200 group-focus-within:rotate-180 group-hover:rotate-180" />
                  )}
                </Link>

                {item.children && (
                  <div className="invisible absolute top-full left-0 z-10 -translate-y-1 pt-2 opacity-0 transition-all duration-200 group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:visible group-hover:translate-y-0 group-hover:opacity-100">
                    <ul className="min-w-[240px] rounded-xl border border-line bg-white p-2 shadow-[0_14px_36px_rgba(0,0,0,.14)]">
                      {item.children.map((child) => (
                        <li key={child.href}>
                          <Link
                            href={child.href}
                            onClick={blurSelf}
                            className="block rounded-lg px-3.5 py-2.5 text-[13px] font-medium whitespace-nowrap text-navy no-underline hover:bg-light hover:text-blue-dark focus-visible:bg-light"
                          >
                            {child.label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        <LanguageSwitch className="ms-auto hidden lg:ms-0 lg:flex" />

        <button
          type="button"
          className="ms-auto inline-flex size-11 items-center justify-center rounded-[10px] border border-line bg-white lg:hidden"
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? "Цэс хаах" : "Цэс нээх"}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? "✕" : "☰"}
        </button>

        {/* Гар утас: дэд цэсүүд үндсэн цэсийн доор шууд харагдана */}
        {open && (
          <div
            id="mobile-nav"
            className="absolute inset-x-0 top-full max-h-[calc(100dvh-72px)] overflow-y-auto border-t border-line bg-white px-6 pt-2 pb-6 shadow-[0_14px_24px_rgba(0,0,0,.1)] lg:hidden"
          >
            <ul className="flex flex-col">
              {mainNav.map((item) => {
                const active = isActive(item, pathname);
                return (
                  <li key={item.label} className="border-b border-line py-1 last:border-b-0">
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      onClick={() => setOpen(false)}
                      className={cn(
                        "block py-3 text-[15px] font-semibold text-navy no-underline",
                        active && "text-blue-dark",
                      )}
                    >
                      {item.label}
                    </Link>
                    {item.children && (
                      <ul className="mb-2 flex flex-col border-l-2 border-light pl-4">
                        {item.children.map((child) => (
                          <li key={child.href}>
                            <Link
                              href={child.href}
                              onClick={() => setOpen(false)}
                              className="block py-2 text-[13px] font-medium text-muted no-underline hover:text-blue-dark"
                            >
                              {child.label}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
            <LanguageSwitch className="mt-4 w-fit" />
          </div>
        )}
      </nav>
    </header>
  );
}
