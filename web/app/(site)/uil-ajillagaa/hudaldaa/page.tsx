import type { Metadata } from "next";
import { AutoGrid } from "@/components/ui/AutoGrid";
import { ButtonLink } from "@/components/ui/Button";
import { Card, CardText, CardTitle } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Section } from "@/components/ui/Section";
import { ActivityHero, activityMetadata } from "@/components/sections/ActivityHero";
import { OfferingMedia } from "@/components/sections/OfferingMedia";
import { Steps } from "@/components/sections/Steps";
import { RequestSection } from "@/components/forms/RequestSection";
import { getOfferings } from "@/lib/data";

export const metadata: Metadata = activityMetadata("hudaldaa");

const buySteps = [
  { title: "Хүсэлт илгээх", text: "Хэрэгцээт бүтээгдэхүүн, тоо хэмжээгээ илгээнэ." },
  { title: "Үнийн санал", text: "Бид үнэ, нийлүүлэх хугацааны саналаа хүргүүлнэ." },
  { title: "Гэрээ байгуулах", text: "Нөхцөлөө тохирч нийлүүлэлтийн гэрээ байгуулна." },
  { title: "Нийлүүлэлт", text: "Бүтээгдэхүүнийг тохирсон хугацаанд хүлээлгэн өгнө." },
];

export default async function SalePage() {
  // Картууд: Supabase → offerings (section = sale): зүтгүүр, вагон, сэлбэг
  const products = await getOfferings("sale");

  return (
    <>
      <ActivityHero slug="hudaldaa" />

      <Section>
        <Container className="flex flex-col gap-14">
          <AutoGrid>
            {products.map((product) => (
              <Card
                key={product.id}
                variant="bordered"
                media={<OfferingMedia item={product} height="h-60" sizes="(max-width: 900px) 100vw, 420px" />}
              >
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
          <div className="flex flex-col gap-6">
            <h2 className="text-xl font-extrabold">Худалдан авалтын алхмууд</h2>
            <Steps items={buySteps} />
          </div>
        </Container>
      </Section>

      <RequestSection defaultTopic="buy" />
    </>
  );
}
