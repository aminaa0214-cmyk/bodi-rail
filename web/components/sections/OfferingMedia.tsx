import Image from "next/image";
import { ImagePlaceholder } from "@/components/ui/ImagePlaceholder";
import type { Offering } from "@/lib/data";

/** Худалдаа, түрээсийн картын зураг эсвэл орлуулга */
export function OfferingMedia({ item, height, sizes }: { item: Offering; height: string; sizes: string }) {
  if (!item.image) return <ImagePlaceholder label={item.placeholder} className={height} />;
  return (
    <div className={`relative ${height}`}>
      <Image
        src={item.image.src}
        alt={item.image.alt}
        fill
        sizes={sizes}
        className="object-cover"
        style={item.image.position ? { objectPosition: item.image.position } : undefined}
      />
    </div>
  );
}
