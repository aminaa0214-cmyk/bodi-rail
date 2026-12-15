import { portal } from "@/lib/areas";
import { PageTitle } from "@/components/staff/ui";

/** Цэсэнд байгаа ч хараахан хийгдээгүй хэсгийн хуудас (KPI, Чөлөө, Маршрут) */
export function ComingSoon({ title, text }: { title: string; text: string }) {
  return (
    <div className="flex flex-col gap-6">
      <PageTitle title={title} back={portal()} />
      <div className="flex flex-col items-start gap-2 rounded-card border border-dashed border-line bg-white p-8">
        <span className="rounded-full bg-sky px-3 py-1 text-xs font-bold tracking-[.08em] text-blue-dark uppercase">Удахгүй</span>
        <p className="text-[17px] font-bold text-navy">Энэ хэсэг удахгүй нээгдэнэ.</p>
        <p className="text-sm text-muted">{text}</p>
      </div>
    </div>
  );
}
