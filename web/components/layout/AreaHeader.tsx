import Link from "next/link";
import { LogoLockup } from "@/components/brand/Logo";
import { site } from "@/content/site";

/** Портал, Вэб админы толгой: лого + хэсгийн нэр. Нийтийн сайтын цэс байхгүй. */
export function AreaHeader({ home, label }: { home: string; label: string }) {
  return (
    <header className="border-b border-line bg-white">
      <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-4 px-6 py-3">
        <Link href={home} aria-label={`${site.brand} ${label} — нүүр`} className="flex items-center gap-3 text-brand no-underline hover:text-brand">
          <LogoLockup className="h-8 w-auto" title={site.brand} />
          <span className="border-l border-line pl-3 text-[15px] font-bold text-navy">{label}</span>
        </Link>
        <a href={site.url} className="text-[13px] font-medium text-muted no-underline hover:text-navy">
          bodirail.mn ↗
        </a>
      </div>
    </header>
  );
}
