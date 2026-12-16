import Link from "next/link";
import { cn } from "@/lib/cn";

/** Дотоод системийн жижиг UI хэсгүүд */

export function StatusPill({ label, className }: { label: string; className: string }) {
  return <span className={cn("inline-flex shrink-0 rounded-full px-3 py-1 text-xs font-bold whitespace-nowrap", className)}>{label}</span>;
}

export function PageTitle({ title, back, children }: { title: string; back?: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        {back && (
          <Link href={back} className="text-sm font-semibold text-blue-dark">
            ← Буцах
          </Link>
        )}
        <h1 className="text-[26px] font-extrabold text-balance text-navy">{title}</h1>
      </div>
      {children}
    </div>
  );
}

export function Tabs({ items }: { items: { href: string; label: string; active: boolean; count?: number }[] }) {
  return (
    <nav className="flex gap-1 overflow-x-auto rounded-[12px] bg-white p-1">
      {items.map((t) => (
        <Link
          key={t.href}
          href={t.href}
          aria-current={t.active ? "page" : undefined}
          className={cn(
            "flex min-h-10 flex-1 items-center justify-center gap-2 rounded-[9px] px-4 text-sm font-semibold whitespace-nowrap text-muted no-underline",
            t.active && "bg-navy text-white hover:text-white",
          )}
        >
          {t.label}
          {!!t.count && <span className="rounded-full bg-[#c62828] px-2 text-xs text-white">{t.count}</span>}
        </Link>
      ))}
    </nav>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-card border border-dashed border-line bg-white p-8 text-center text-muted">{children}</p>;
}

export function Notice({ tone = "ok", children }: { tone?: "ok" | "info" | "error"; children: React.ReactNode }) {
  return (
    <p
      role={tone === "error" ? "alert" : undefined}
      className={cn(
        "rounded-[10px] px-4 py-3 text-sm font-semibold",
        tone === "ok" ? "bg-[#e5f6ea] text-[#1b7a3a]" : tone === "error" ? "bg-[#fdecea] text-[#c62828]" : "bg-sky text-blue-dark",
      )}
    >
      {children}
    </p>
  );
}

/** Шошго + утга */
export function Info({ label, children, full }: { label: string; children: React.ReactNode; full?: boolean }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-0.5", full && "col-span-full")}>
      <span className="text-xs font-semibold text-muted">{label}</span>
      <span className="text-[15px] break-words whitespace-pre-line text-navy">{children || "—"}</span>
    </div>
  );
}

export function InfoGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,200px),1fr))] gap-x-6 gap-y-4">{children}</div>;
}

export function History({ items }: { items: { key: string | number; title: string; who: string; at: string; note?: string | null }[] }) {
  return (
    <ol className="flex flex-col gap-4">
      {items.map((h) => (
        <li key={h.key} className="grid grid-cols-[10px_minmax(0,1fr)] gap-3 text-sm">
          <span className="mt-1.5 size-2.5 rounded-full bg-blue" />
          <div className="flex flex-col gap-0.5">
            <span>
              <b className="text-navy">{h.title}</b> · {h.who}
            </span>
            <span className="text-xs text-muted tabular-nums">{h.at}</span>
            {h.note && <span className="mt-1 rounded-md bg-soft px-3 py-2 whitespace-pre-line text-navy">{h.note}</span>}
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Явцын шат: done = дууссан, current = одоо, stop = татгалзсан шат */
export function Track({ steps, current, stopped }: { steps: string[]; current: number; stopped?: boolean }) {
  return (
    <ol className="grid gap-1" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
      {steps.map((s, i) => {
        const state = i < current ? "done" : i === current ? (stopped ? "stop" : "now") : "todo";
        return (
          <li key={s} className="flex flex-col gap-1.5 text-center text-[11px] font-semibold sm:text-xs">
            <span
              className={cn(
                "h-1.5 rounded-full",
                state === "done" && "bg-blue",
                state === "now" && "bg-[#e09a1b]",
                state === "stop" && "bg-[#c62828]",
                state === "todo" && "bg-ph",
              )}
            />
            <span className={cn(state === "todo" ? "text-muted" : "text-navy", state === "stop" && "text-[#c62828]")}>{s}</span>
          </li>
        );
      })}
    </ol>
  );
}
