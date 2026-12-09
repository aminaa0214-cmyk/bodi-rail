import Image from "next/image";
import { Hero } from "@/components/layout/Hero";
import { AutoGrid } from "@/components/ui/AutoGrid";
import { Card, CardText, CardTitle, stretchedLink } from "@/components/ui/Card";
import { cn } from "@/lib/cn";
import { Container } from "@/components/ui/Container";
import { ImagePlaceholder } from "@/components/ui/ImagePlaceholder";
import { LinkArrow } from "@/components/ui/LinkArrow";
import { Section } from "@/components/ui/Section";
import { SectionHead } from "@/components/ui/SectionHead";
import { AboutIntro } from "@/components/sections/AboutIntro";
import { FleetCarousel } from "@/components/sections/FleetCarousel";
import { NewsCard } from "@/components/sections/NewsCard";
import { PartnerGroup } from "@/components/sections/PartnerLogos";
import { PromoCard } from "@/components/sections/PromoCard";
import { fleet } from "@/content/fleet";
import { domesticPartners, foreignPartners } from "@/content/partners";
import { getNews, getOfferings } from "@/lib/data";

export default async function HomePage() {
  const [services, news] = await Promise.all([getOfferings("home"), getNews()]);

  return (
    <>
      <Hero />

      {/* Бидний тухай */}
      <Section id="about">
        <AboutIntro
          short
          action={<LinkArrow href="/bidnii-tuhai">Дэлгэрэнгүй</LinkArrow>}
        />
      </Section>

      {/* Үйл ажиллагаа */}
      <Section tone="soft">
        {/* Хэсэг бүр голлосон нэг том гарчигтай (Law of Similarity) */}
        <Container>
          <SectionHead align="center" title="Үйл ажиллагаа" />
        </Container>
        {/* Картууд (offerings, section = home) толгой цэсний дэд цэсний дарааллаар. Энгийн Container-оос өргөн, намхан.
            Нэг эгнээнд 3 (жижиг дэлгэцэнд 2), сүүлийн эгнээ голлож байрлана. */}
        <div className="mx-auto flex max-w-[1520px] flex-wrap justify-center gap-5 px-6 *:basis-full sm:*:basis-[calc((100%-1.25rem)/2)] lg:*:basis-[calc((100%-2.5rem)/3)]">
          {services.map((service) => (
            <Card
              key={service.id}
              interactive={Boolean(service.href)}
              media={
                service.image ? (
                  <Image
                    src={service.image.src}
                    alt={service.image.alt}
                    width={1408}
                    height={768}
                    sizes="(max-width: 900px) 100vw, 500px"
                    className="h-[200px] w-full object-cover"
                  />
                ) : (
                  <ImagePlaceholder label={service.placeholder} className="h-[200px]" />
                )
              }
              className="[&>div]:gap-2 [&>div]:px-6 [&>div]:pt-4 [&>div]:pb-6"
            >
              <CardTitle className="text-xl">{service.title}</CardTitle>
              <CardText>
                <p className="line-clamp-2">{service.lines.join(" ")}</p>
              </CardText>
              {service.href && (
                <LinkArrow href={service.href} className={cn("mt-auto", stretchedLink)}>
                  Дэлгэрэнгүй
                </LinkArrow>
              )}
            </Card>
          ))}
        </div>
      </Section>

      {/* Хүчин чадал */}
      <Section id="fleet">
        <Container>
          <SectionHead
            align="center"
            title="Манай хөдлөх бүрэлдэхүүн"
            description="Гол замын зүтгүүр, тавцант болон хагас вагон, чингэлэг өргөгч, салбар зам, сэлбэгийн агуулах"
          />
        </Container>
        <FleetCarousel slides={fleet} />
      </Section>


      {/* Хамтрагчид */}
      <Section id="partners" tone="soft">
        <Container>
          <SectionHead align="center" title="Хамтран ажилладаг байгууллагууд" />
          <div className="flex flex-wrap gap-8">
            <PartnerGroup label="Дотоод хамтрагч, түншүүд" partners={domesticPartners} />
            <PartnerGroup label="Гадаад хамтрагч, түншүүд" partners={foreignPartners} />
          </div>
        </Container>
      </Section>

      {/* Ажлын байр / Үнийн санал */}
      <Section>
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
            title="Үнийн санал, захиалга"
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
          <SectionHead align="center" title="Онцлох мэдээ" />
          <AutoGrid>
            {news.slice(0, 3).map((article) => (
              <NewsCard key={article.slug} article={article} />
            ))}
          </AutoGrid>
          <div className="mt-10 flex justify-center">
            <LinkArrow href="/medee" className="self-auto">
              Бүгдийг үзэх
            </LinkArrow>
          </div>
        </Container>
      </Section>
    </>
  );
}
