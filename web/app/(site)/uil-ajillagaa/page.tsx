import type { Metadata } from "next";
import Image from "next/image";
import { PageHero } from "@/components/layout/PageHero";
import { AutoGrid } from "@/components/ui/AutoGrid";
import { ButtonLink } from "@/components/ui/Button";
import { Card, CardText, CardTitle } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { Container } from "@/components/ui/Container";
import { ImagePlaceholder } from "@/components/ui/ImagePlaceholder";
import { Section } from "@/components/ui/Section";
import { SectionHead } from "@/components/ui/SectionHead";
import { Stats } from "@/components/ui/Stats";
import { Tag } from "@/components/ui/Tag";
import { Checklist, DarkCard, RouteChips } from "@/components/sections/Lists";
import { Split, SplitMedia, SplitText } from "@/components/sections/Split";
import { Steps } from "@/components/sections/Steps";
import { RequestSection } from "@/components/forms/RequestSection";
import { getOfferings, type Offering } from "@/lib/data";

/**
 * Үйл ажиллагаа: хуучин Худалдаа (/hudaldaa), Үйлчилгээ (/uilchilgee) хуудсыг нэгтгэсэн.
 * Хуучин хаягууд next.config.ts-ийн redirect-ээр энд шилжинэ.
 */
export const metadata: Metadata = {
  title: "Үйл ажиллагаа",
  description:
    "Зүтгүүр, вагон, сэлбэгийн нийлүүлэлт, төмөр замын ачаа тээвэр, хөдлөх бүрэлдэхүүний түрээс, ТЭ33АС зүтгүүрийн засвар, ачаа тээврийн зөвлөх үйлчилгээ.",
};

const buySteps = [
  { title: "Хүсэлт илгээх", text: "Хэрэгцээт бүтээгдэхүүн, тоо хэмжээгээ илгээнэ." },
  { title: "Үнийн санал", text: "Бид үнэ, нийлүүлэх хугацааны саналаа хүргүүлнэ." },
  { title: "Гэрээ байгуулах", text: "Нөхцөлөө тохирч нийлүүлэлтийн гэрээ байгуулна." },
  { title: "Нийлүүлэлт", text: "Бүтээгдэхүүнийг тохирсон хугацаанд хүлээлгэн өгнө." },
];

export default async function ActivitiesPage() {
  // Картууд: Supabase → offerings (section = sale, rental)
  const [products, rentals] = await Promise.all([getOfferings("sale"), getOfferings("rental")]);

  return (
    <>
      <PageHero
        title="Үйл ажиллагаа"
        breadcrumb={[{ label: "Үйл ажиллагаа" }]}
        description="Зүтгүүр, вагон, сэлбэгийн нийлүүлэлт, төмөр замын ачаа тээвэр, хөдлөх бүрэлдэхүүний түрээс, зүтгүүрийн засвар, зөвлөх үйлчилгээ. Тээвэрлэлт, засвар үйлчилгээ, тээвэр зуучлалын тусгай зөвшөөрөлтэй."
      >
        <div className="flex flex-wrap gap-2 pt-2">
          <Chip href="#request" primary>
            Хүсэлт илгээх
          </Chip>
          <Chip href="#hudaldaa">Худалдаа</Chip>
          <Chip href="#cargo">Ачаа тээвэр</Chip>
          <Chip href="#rent">Түрээс</Chip>
          <Chip href="#repair">Зүтгүүрийн засвар</Chip>
          <Chip href="#consult">Зөвлөх үйлчилгээ</Chip>
        </div>
      </PageHero>

      {/* 01 Худалдаа */}
      <Section id="hudaldaa" padding="pt-24 pb-12">
        <Container className="flex flex-col gap-14">
          <div>
            <SectionHead
              pill="01"
              title="Зүтгүүр, вагон, сэлбэгийн худалдаа"
              description="Бүх төрлийн зүтгүүр, вагон болон сэлбэг нийлүүлнэ."
              className="mb-8"
            />
            <AutoGrid>
              {products.map((product) => (
                <Card key={product.id} variant="bordered" media={<OfferingMedia item={product} height="h-60" sizes="(max-width: 900px) 100vw, 420px" />}>
                  <CardTitle>{product.title}</CardTitle>
                  <CardText>
                    {product.lines.map((line) => (
                      <p key={line}>{line}</p>
                    ))}
                    {product.details.length > 0 && (
                      <ul className="list-disc pl-[18px]">
                        {product.details.map((d) => (
                          <li key={d}>{d}</li>
                        ))}
                      </ul>
                    )}
                  </CardText>
                  <ButtonLink href="#request-buy" className="mt-auto self-start">
                    Үнийн санал авах
                  </ButtonLink>
                </Card>
              ))}
            </AutoGrid>
          </div>
          <div className="flex flex-col gap-6">
            <h3 className="text-xl font-extrabold">Худалдан авалтын алхмууд</h3>
            <Steps items={buySteps} />
          </div>
        </Container>
      </Section>

      {/* 02 Ачаа тээвэр */}
      <Section id="cargo" padding="py-12">
        <Container>
          <Split>
            <SplitMedia placeholder="ачааны галт тэрэг" />
            <SplitText pill="02" title="Төмөр замын ачаа тээвэр">
              <p>“МТЗ” ТӨХК болон “МТЛ” ХХК-тай хамтран зүтгүүр түрээслүүлж, тээврийн үйл ажиллагаа эрхэлдэг.</p>
              <div className="text-sm font-bold">Тээврийн чиглэлүүд</div>
              <RouteChips routes={["Тавантолгой – Гашуунсухайт", "Тавантолгой – Зүүнбаян", "Тавантолгой – Ханги"]} />
              <Stats
                size="md"
                items={[
                  { value: "3 сая тн", label: "ТТ–ГС чиглэл, 2023–2024" },
                  { value: "1.5 сая тн", label: "ТТ–Зүүнбаян чиглэл, 2024" },
                ]}
              />
              <ButtonLink href="#request-order" className="self-start">
                Тээврийн захиалга өгөх
              </ButtonLink>
            </SplitText>
          </Split>
        </Container>
      </Section>

      {/* 03 Түрээс */}
      <Section id="rent" padding="py-12">
        <Container>
          <SectionHead
            pill="03"
            title="Хөдлөх бүрэлдэхүүний түрээс"
            description="Гол замын 4 зүтгүүр, 208 тавцант вагон, чингэлэг өргөгч түрээслүүлнэ. Харилцагчийн хүсэлтээр бүх төрлийн хөдлөх бүрэлдэхүүнийг түрээслүүлэх боломжтой."
            action={<ButtonLink href="#request-rent">Түрээсийн хүсэлт илгээх</ButtonLink>}
            className="mb-8"
          />
          <AutoGrid min={260}>
            {rentals.map((item) => (
              <Card key={item.id} variant="bordered" compact media={<OfferingMedia item={item} height="h-[180px]" sizes="(max-width: 900px) 100vw, 320px" />}>
                {item.tag && <Tag>{item.tag}</Tag>}
                <CardTitle compact>{item.title}</CardTitle>
                <CardText>
                  {item.lines.map((line, i) => (
                    <span key={line}>
                      {i > 0 && <br />}
                      {line}
                    </span>
                  ))}
                  {item.details.length > 0 && (
                    <ul className="mt-2 list-disc pl-[18px]">
                      {item.details.map((s) => (
                        <li key={s}>{s}</li>
                      ))}
                    </ul>
                  )}
                </CardText>
              </Card>
            ))}
            <Card
              variant="dashed"
              compact
              media={<div className="flex h-[180px] items-center justify-center font-semibold text-blue-dark">＋ Хүсэлтээр</div>}
            >
              <Tag>Бусад</Tag>
              <CardTitle compact>Бусад хөдлөх бүрэлдэхүүн</CardTitle>
              <CardText>Харилцагчийн хүсэлтээр бүх төрлийн зүтгүүр, вагоныг түрээслүүлнэ.</CardText>
            </Card>
          </AutoGrid>
        </Container>
      </Section>

      {/* 04 Зүтгүүрийн засвар */}
      <Section id="repair" padding="py-12">
        <Container>
          <Split reverse>
            <SplitText pill="04" title="ТЭ33АС серийн зүтгүүрийн засвар үйлчилгээ">
              <p>
                Evolution ТЭ33АС серийн гол замын зүтгүүрийн засвар үйлчилгээ. Засвар үйлчилгээний тусгай зөвшөөрөлтэй,
                өөрийн сэлбэг материалын агуулахтай.
              </p>
              <Checklist
                items={[
                  "[Засварын төрөл 1: жишээ нь урсгал засвар]",
                  "[Засварын төрөл 2: жишээ нь техникийн үйлчилгээ]",
                  "Сэлбэг материалын нийлүүлэлт",
                ]}
              />
              <ButtonLink href="#request-other" className="self-start">
                Засварын хүсэлт илгээх
              </ButtonLink>
            </SplitText>
            <SplitMedia placeholder="ТЭ33АС зүтгүүрийн засвар" />
          </Split>
        </Container>
      </Section>

      {/* 05 Зөвлөх үйлчилгээ */}
      <Section id="consult" padding="pt-12 pb-24">
        <Container>
          <Split>
            <SplitMedia placeholder="мэргэжилтнүүд, төлөвлөлт" />
            <SplitText pill="05" title="Ачаа тээврийн зөвлөх үйлчилгээ">
              <p>Төмөр замын ачаа тээврийг төлөвлөх, зардал тооцоолох, зохион байгуулахад мэргэжлийн зөвлөгөө өгнө.</p>
              <Checklist
                items={[
                  "Тээвэр логистикийн тооцоолол",
                  "Тээврийн чиглэл, хөдлөх бүрэлдэхүүний сонголт",
                  "[Нэмэлт зөвлөгөөний чиглэл]",
                ]}
              />
              <ButtonLink href="#request-other" className="self-start">
                Зөвлөгөө авах
              </ButtonLink>
            </SplitText>
          </Split>
        </Container>
      </Section>

      {/* Нэмэлт үйлчилгээ */}
      <Section tone="dark" padding="py-24">
        <Container>
          <SectionHead onDark pill="Нэмэлт үйлчилгээ" title="Бусад үйлчилгээ" />
          <AutoGrid min={380}>
            <DarkCard title="Төмөр замын ачилт, буулгалт">
              <ul className="list-disc pl-[18px]">
                <li>ТТӨ-ний 28 вагоны хүчин чадалтай 24-р салбар замыг эзэмшдэг.</li>
                <li>“Инкон” ХХК-ийн 14 вагоны хүчин чадалтай салбар замыг гэрээгээр хамтран ашигладаг.</li>
              </ul>
            </DarkCard>
            <DarkCard title="Тээвэр зууч, гаалийн зууч">
              <p>Тээвэр зуучлалын тусгай зөвшөөрөлтэйгөөр ачааг гаалийн бүрдүүлэлттэй нь зуучилна.</p>
            </DarkCard>
          </AutoGrid>
        </Container>
      </Section>

      <RequestSection defaultTopic="buy" />
    </>
  );
}

/** Картын зураг эсвэл орлуулга */
function OfferingMedia({ item, height, sizes }: { item: Offering; height: string; sizes: string }) {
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
