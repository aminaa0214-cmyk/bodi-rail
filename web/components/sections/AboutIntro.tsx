import Image from "next/image";
import { Container } from "@/components/ui/Container";
import { CoalWagonsIcon, ContainerLifterIcon, FlatWagonIcon, LocomotiveIcon } from "./FleetIcons";
import { Split, SplitText } from "./Split";

/** Тоон үзүүлэлт */
const figures = [
  { Icon: LocomotiveIcon, value: "4", label: "ширхэг ТЭ33АС Evolution маркийн гол замын зүтгүүр" },
  { Icon: FlatWagonIcon, value: "208", label: "ширхэг тавцант вагон" },
  { Icon: ContainerLifterIcon, value: "1", label: "ширхэг чингэлэг өргөгч" },
  { Icon: CoalWagonsIcon, value: "200.000", label: "тонн ачаа тээвэр" },
];

/**
 * "Бидний тухай": зураг + танилцуулга текст, доор нь 4 тоон үзүүлэлт.
 * Нүүр хуудас болон "Товч танилцуулга" (/bidnii-tuhai) хуудсанд хэрэглэнэ.
 * short: нүүр хуудсанд зөвхөн эхний догол мөр (Law of Prägnanz); бүтэн текст /bidnii-tuhai-д.
 */
export function AboutIntro({ action, short = false }: { action?: React.ReactNode; short?: boolean }) {
  return (
    <Container className="flex flex-col gap-12">
      {/* Зураг текстийн өндөртэй тэнцүү: дээд, доод ирмэг нь тексттэй зэрэгцэнэ */}
      <Split className="items-stretch">
        <div className="relative min-h-[320px] overflow-hidden rounded-3xl">
          <Image
            src="/images/bidnii-tuhai.jpg"
            alt="ТЭ33АС зүтгүүр нар жаргах үеэр говийн замаар ачаатай галт тэрэг татаж буй нь"
            fill
            sizes="(max-width: 900px) 100vw, 50vw"
            className="object-cover"
          />
        </div>
        <SplitText pill="Бидний тухай" title="Бодь Рэйл ХХК">
          <p>
            “Бодь Рэйл” ХХК нь Бодь группын 2024 оны 10 дугаар сарын 07 өдрийн 10/24 тоот ТУЗ-ийн тогтоолоор Бодь
            группын хэмжээнд төмөр замын тээвэртэй холбоотой бүхий л үйл ажиллагааг төвлөрүүлж дагнан гүйцэтгэх
            зорилгоор Инкон ХХК-ийн төмөр замын тээврийн хэлтсийг бие даалгах замаар шинээр үүсгэн байгуулагдсан.
          </p>
          {!short && (
            <p>
              Компани бие дааж байгуулагдсанаас хойш ЗТЯ-аас Тусгай зөвшөөрлүүдээ авч 2024 оны 07 дугаар сард УИХ-аар
              шинэчлэн батлагдаж 2025 оны 01 дүгээр сарын 01-ээс хэрэгжиж эхэлсэн “Төмөр замын тээврийн тухай хууль”-ийн
              дагуу өсөн нэмэгдэж байгаа тээврийн хэрэгцээ, уул уурхайн бүтээгдэхүүний экспорт, төмөр замын салбар дахь
              хувийн хэвшлийн оролцоог нэмэгдүүлж, шинэ инновац, технологи нэвтрүүлэн төмөр замын тээврийг үр ашигтайгаар
              зохион байгуулахыг зорилго болгон ажиллаж байна.
            </p>
          )}
          {action}
        </SplitText>
      </Split>

      {/* Тоон үзүүлэлт: зураг, текстийн доор бүтэн өргөнөөр. Нэг самбар, нимгэн зураасаар тусгаарласан
          (Law of Uniform Connectedness) — эцэг элементийн дэвсгэр 1px зайгаар зураас болж харагдана. */}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-card bg-ph lg:grid-cols-4">
        {figures.map(({ Icon, value, label }) => (
          <div
            key={label}
            className="flex flex-col items-center gap-3 bg-soft px-4 pt-7 pb-6 text-center md:px-6 md:pt-8 md:pb-7"
          >
            <Icon className="h-9 w-auto text-blue-dark md:h-11" />
            <div className="text-[34px] leading-none font-extrabold text-blue md:text-[48px]">{value}</div>
            <div className="max-w-[220px] text-sm leading-[1.5] text-muted">{label}</div>
          </div>
        ))}
      </div>
    </Container>
  );
}
