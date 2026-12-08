import Image from "next/image";
import { Hero } from "@/components/layout/Hero";
import { AutoGrid } from "@/components/ui/AutoGrid";
import { ButtonLink } from "@/components/ui/Button";
import { Card, CardText, CardTitle } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { ImagePlaceholder } from "@/components/ui/ImagePlaceholder";
import { LinkArrow } from "@/components/ui/LinkArrow";
import { Section } from "@/components/ui/Section";
import { SectionHead } from "@/components/ui/SectionHead";
import { Stats } from "@/components/ui/Stats";
import { FleetCarousel } from "@/components/sections/FleetCarousel";
import { Licenses } from "@/components/sections/Licenses";
import { NewsCard } from "@/components/sections/NewsCard";
import { PartnerGroup } from "@/components/sections/PartnerLogos";
import { PromoCard } from "@/components/sections/PromoCard";
import { Split, SplitText } from "@/components/sections/Split";
import { Timeline } from "@/components/sections/Timeline";
import { fleet } from "@/content/fleet";
import { licenses } from "@/content/licenses";
import { domesticPartners, foreignPartners } from "@/content/partners";
import { timeline } from "@/content/timeline";
import { getNews, getOfferings } from "@/lib/data";

export default async function HomePage() {
  const [services, news] = await Promise.all([getOfferings("home"), getNews()]);

  return (
    <>
      <Hero />

      {/* Бидний тухай */}
      <Section id="about">
        <Container>
          <Split>
            <Image
              src="/images/bidnii-tuhai.jpg"
              alt="ТЭ33АС зүтгүүр нар жаргах үеэр говийн замаар ачаатай галт тэрэг татаж буй нь"
              width={1365}
              height={768}
              sizes="(max-width: 900px) 100vw, 50vw"
              className="block h-[420px] w-full rounded-3xl object-cover"
            />
            <SplitText pill="Бидний тухай" title="Бодь Рэйл ХХК">
              <p>
                “Бодь Рэйл” ХХК нь Бодь Группийн хэмжээнд төмөр замын тээвэртэй холбоотой бүх үйл ажиллагааг
                төвлөрүүлэн гүйцэтгэх зорилгоор 2024 оны 10 дугаар сард “Инкон” ХХК-ийн төмөр замын тээврийн хэлтсийг
                бие даалгах замаар байгуулагдсан.
              </p>
              <p>
                Бид төмөр замын тээвэрлэлт, засвар үйлчилгээ, тээвэр зуучлалын тусгай зөвшөөрөлтэйгөөр шинэ инновац,
                технологи нэвтрүүлэн төмөр замын тээврийг үр ашигтай зохион байгуулахыг зорьж ажилладаг.
              </p>
              <Stats
                items={[
                  { value: "4", label: "Гол замын зүтгүүр" },
                  { value: "200", label: "Тавцант вагон" },
                  { value: "100", label: "Хагас вагон" },
                  { value: "3 сая тн", label: "ТТ–ГС чиглэлд тээвэрлэсэн ачаа" },
                ]}
              />
              <ButtonLink href="/uil-ajillagaa" variant="dark" className="self-start">
                Үйл ажиллагаатай танилцах →
              </ButtonLink>
            </SplitText>
          </Split>
        </Container>
      </Section>

      {/* Тусгай зөвшөөрөл */}
      <Section id="licenses" padding="pb-[72px] md:pb-28">
        <Container>
          <SectionHead
            pill="Тусгай зөвшөөрөл"
            title="Тусгай зөвшөөрөл, гэрчилгээ"
            description="Төмөр замын тээвэрлэлт, хөдлөх бүрэлдэхүүний засвар, тээвэр зуучлалын үйл ажиллагаа эрхлэх тусгай зөвшөөрөлтэй."
          />
          <Licenses items={licenses} />
        </Container>
      </Section>

      {/* Үйл ажиллагаа */}
      <Section tone="soft">
        <Container>
          <SectionHead
            align="center"
            pill="Үйл ажиллагаа"
            title="Бидний үйлчилгээ"
            description="Хөдлөх бүрэлдэхүүний нийлүүлэлт, түрээсээс эхлээд ачаа тээвэр, засвар үйлчилгээ хүртэл төмөр замын цогц үйлчилгээ"
          />
          <AutoGrid>
            {services.map((service) => (
              <Card
                key={service.id}
                media={
                  service.image ? (
                    <Image
                      src={service.image.src}
                      alt={service.image.alt}
                      width={1408}
                      height={768}
                      sizes="(max-width: 900px) 100vw, 420px"
                      className="h-[220px] w-full bg-white object-contain"
                    />
                  ) : (
                    <ImagePlaceholder label={service.placeholder} className="h-[220px]" />
                  )
                }
              >
                <CardTitle>{service.title}</CardTitle>
                <CardText>
                  {service.lines.map((line) => (
                    <p key={line}>{line}</p>
                  ))}
                </CardText>
                {service.href && <LinkArrow href={service.href}>Дэлгэрэнгүй</LinkArrow>}
              </Card>
            ))}
          </AutoGrid>
        </Container>
      </Section>

      {/* Хүчин чадал */}
      <Section>
        <Container>
          <SectionHead
            align="center"
            pill="Хүчин чадал"
            title="Манай хөдлөх бүрэлдэхүүн"
            description="Гол замын зүтгүүр, тавцант болон хагас вагон, чингэлэг өргөгч, салбар зам, сэлбэгийн агуулах"
          />
        </Container>
        <FleetCarousel slides={fleet} />
      </Section>

      {/* Бидний туршлага */}
      <Section tone="dark">
        <Container>
          <SectionHead align="center" onDark pill="Бидний туршлага" title="Хийж гүйцэтгэсэн ажлууд" />
          <Timeline items={timeline} />
        </Container>
      </Section>

      {/* Хамтрагчид */}
      <Section padding="pt-[72px] pb-16 md:pt-28">
        <Container>
          <SectionHead align="center" pill="Хамтрагчид" title="Хамтран ажилладаг байгууллагууд" />
          <div className="flex flex-wrap gap-8">
            <PartnerGroup label="Дотоод хамтрагч, түншүүд" partners={domesticPartners} />
            <PartnerGroup label="Гадаад хамтрагч, түншүүд" partners={foreignPartners} />
          </div>
        </Container>
      </Section>

      {/* Ажлын байр / Үнийн санал */}
      <Section padding="pb-[72px] md:pb-28">
        <Container className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,480px),1fr))] gap-6">
          <PromoCard
            title="Нээлттэй ажлын байр"
            text="Бодь Рэйлийн багт нэгдэж, төмөр замын салбарт карьераа хөгжүүлээрэй."
            cta={{ label: "Ажлын байр үзэх", href: "/hunii-nuuts#jobs" }}
            image={{
              src: "/images/ajliin-bair.jpg",
              alt: "Төмөр замын хяналтын төвд ажиллаж буй ажилтнууд",
              width: 1365,
              height: 768,
              position: "78% center",
            }}
          />
          <PromoCard
            title="Хүсэлт илгээх"
            text="Худалдан авах, түрээслэх, ачаа тээвэрлүүлэх болон бусад үйлчилгээний хүсэлтээ илгээгээрэй."
            cta={{ label: "Хүсэлт илгээх", href: "/uil-ajillagaa#request" }}
            image={{
              src: "/images/uniin-sanal.jpg",
              alt: "Харилцагчтай гар барьж буй Бодь Рэйлийн ажилтан",
              width: 1376,
              height: 768,
              position: "70% center",
            }}
          />
        </Container>
      </Section>

      {/* Мэдээ */}
      <Section id="news" tone="soft">
        <Container>
          <SectionHead pill="Мэдээ" title="Онцлох мэдээ" action={
              <LinkArrow href="/medee" className="self-auto">
                Бүгдийг үзэх
              </LinkArrow>
            } />
          <AutoGrid>
            {news.slice(0, 3).map((article) => (
              <NewsCard key={article.slug} article={article} />
            ))}
          </AutoGrid>
        </Container>
      </Section>
    </>
  );
}
