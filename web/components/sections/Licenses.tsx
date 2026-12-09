import Image from "next/image";
import { LICENSE_IMAGE_SIZE, type License } from "@/content/licenses";
import { AutoGrid } from "@/components/ui/AutoGrid";

/** Тусгай зөвшөөрлийн картууд: жижиг зураг + мэдээлэл (томруулж харах, татаж авах боломжгүй) */
export function Licenses({ items }: { items: License[] }) {
  return (
    <AutoGrid min={380}>
      {items.map((license) => (
        <article key={license.number} className="flex items-stretch overflow-hidden rounded-card border border-ph bg-white">
          <div className="h-[115px] w-[82px] flex-[0_0_82px] self-center overflow-hidden border-r border-ph bg-soft">
            <Image
              src={license.image}
              alt={license.alt}
              {...LICENSE_IMAGE_SIZE}
              sizes="82px"
              draggable={false}
              className="protected size-full object-cover object-top"
            />
          </div>
          <div className="flex min-w-0 flex-1 flex-col justify-center gap-3 p-5">
            <h3 className="text-[16px] font-bold">{license.title}</h3>
            <dl className="grid grid-cols-[auto_1fr] gap-x-2.5 gap-y-1 text-[12px]">
              <dt className="text-muted">Олгосон</dt>
              <dd className="font-semibold">{license.issuer}</dd>
              <dt className="text-muted">Дугаар</dt>
              <dd className="font-semibold">{license.number}</dd>
              <dt className="text-muted">Хугацаа</dt>
              <dd className="font-semibold">{license.validity}</dd>
            </dl>
          </div>
        </article>
      ))}
    </AutoGrid>
  );
}
