import type { Metadata } from "next";
import { PageHero } from "@/components/layout/PageHero";
import { AutoGrid } from "@/components/ui/AutoGrid";
import { Container } from "@/components/ui/Container";
import { Section } from "@/components/ui/Section";

export const metadata: Metadata = {
  title: "Эрхэм зорилго, алсын хараа",
  description: "“Бодь Рэйл” ХХК-ийн эрхэм зорилго, алсын хараа, үнэт зүйлс.",
};

const mission = [
  {
    title: "Эрхэм зорилго",
    text: "Монгол Улсын тээврийн салбарт аюулгүй, найдвартай, үр ашигтай төмөр замын тээврийн үйлчилгээг өөрийн хөрөнгө, мэргэжлийн чадавх, хариуцлагатай удирдлагад тулгуурлан харилцагч, түншүүд болон нийгэмд тогтвортой үнэ цэнэ бий болгоно.",
  },
  {
    title: "Алсын хараа",
    text: "Монгол Улсын төмөр замын салбарт аюулгүй ажиллагаа, ашигт ажиллагаа, засаглалын жишиг тогтоосон, түрээсээс тээврийн оператор руу амжилттай шилжсэн манлай тээврийн байгууллага байна.",
  },
];

const values = [
  {
    title: "Аюулгүй байдал",
    note: "Суурь зарчим",
    text: "Бид нийгмийн хариуцлагын үнэт зүйлсэд нийцүүлэн хүний амь нас, хөдөлгөөний аюулгүй байдлыг ямар ч бизнесийн шийдвэрээс дээгүүр тавина.",
  },
  {
    title: "Үр ашиг ба сахилга бат",
    text: "Бид хөрөнгө, нөөцийг оновчтой, хэмнэлттэй, сахилга баттай удирдаж, ашигт ажиллагааг тогтвортой өсгөнө.",
  },
  {
    title: "Мэргэжлийн чадавх ба тасралтгүй хөгжил",
    text: "Бид хүний нөөцийн хөгжлийн бодлоготой уялдуулан мэдлэг, ур чадвар, манлайллыг тасралтгүй хөгжүүлж, мэргэжлийн өндөр стандарт тогтооно.",
  },
  {
    title: "Хамтын үнэ цэнэ",
    text: "Бид харилцагч, түнш, хамт олонтойгоо итгэлцэлд суурилсан урт хугацааны хамтын ажиллагааг бизнесийн өсөлтийн үндэс гэж үзнэ.",
  },
];

/** Бидний тухай → Эрхэм зорилго, алсын хараа */
export default function MissionPage() {
  return (
    <>
      <PageHero
        title="Эрхэм зорилго, алсын хараа"
        breadcrumb={[{ label: "Бидний тухай", href: "/bidnii-tuhai" }, { label: "Эрхэм зорилго, алсын хараа" }]}
      />

      <Section id="mission">
        <Container className="flex flex-col gap-6">
          <AutoGrid min={380}>
            {mission.map((item) => (
              <div
                key={item.title}
                className="relative isolate flex flex-col gap-3 overflow-hidden rounded-card bg-[linear-gradient(135deg,#073f73_0%,#095ea6_50%,#1a78c2_100%)] p-8 text-white md:p-10"
              >
                {/* Баруун дээд буланд зөөлөн гэрэлтэлт */}
                <div
                  aria-hidden="true"
                  className="absolute -top-24 -right-24 -z-10 size-72 rounded-full bg-[radial-gradient(circle,rgba(255,255,255,.22)_0%,rgba(255,255,255,0)_70%)]"
                />
                <span className="text-[12px] font-medium tracking-[.14em] text-white/75 uppercase">{item.title}</span>
                <p className="text-[15px] leading-[1.7] font-normal text-white">{item.text}</p>
              </div>
            ))}
          </AutoGrid>
          <div className="flex flex-col gap-4 rounded-card bg-soft p-8 md:p-10">
            <span className="text-[12px] font-bold tracking-[.12em] text-blue-dark uppercase">Үнэт зүйлс</span>
            <AutoGrid min={260}>
              {values.map((v, i) => (
                <div key={v.title} className="flex flex-col gap-2">
                  <span className="text-[28px] leading-none font-extrabold text-blue-dark/30">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <h3 className="text-[16px] font-bold text-navy">
                    {v.title}
                    {v.note && <span className="font-semibold text-blue-dark"> – {v.note}</span>}
                  </h3>
                  <p className="text-[14px] leading-[1.6] text-muted">{v.text}</p>
                </div>
              ))}
            </AutoGrid>
          </div>
        </Container>
      </Section>
    </>
  );
}
