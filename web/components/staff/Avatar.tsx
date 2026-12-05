import { cn } from "@/lib/cn";

/** Ажилтны дугуй зураг. Зураггүй бол нэрний эхний үсгийг харуулна. */
export function StaffAvatar({ name, src, className }: { name: string; src?: string | null; className?: string }) {
  const base = cn("size-11 shrink-0 rounded-full", className);
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" className={cn(base, "object-cover")} />;
  }
  return (
    <span aria-hidden="true" className={cn(base, "flex items-center justify-center bg-sky text-base font-bold text-blue-dark")}>
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}
