import type { Metadata } from "next";
import { AutoGrid } from "@/components/ui/AutoGrid";
import { Card, CardText, CardTitle } from "@/components/ui/Card";
import { Chip } from "@/components/ui/Chip";
import { Container } from "@/components/ui/Container";
import { Section } from "@/components/ui/Section";
import { Tag } from "@/components/ui/Tag";
import { ActivityHero, activityMetadata } from "@/components/sections/ActivityHero";
import { OfferingMedia } from "@/components/sections/OfferingMedia";
import { RequestSection } from "@/components/forms/RequestSection";
import { getOfferings } from "@/lib/data";

export const metadata: Metadata = activityMetadata("turees");

export default async function RentalPage() {
  // Картууд: Supabase → offerings (section = rental)
  const rentals = await getOfferings("rental");

  return (
    <>
      <ActivityHero slug="turees">
        <div className="pt-2">
          <Chip href="#request-rent" primary>
            Түрээсийн хүсэлт илгээх
          </Chip>
        </div>
      </ActivityHero>

      <Section>
        <Container>
          <AutoGrid min={260}>
            {rentals.map((item) => (
              <Card
                key={item.id}
                variant="bordered"
                compact
                media={<OfferingMedia item={item} height="h-[180px]" sizes="(max-width: 900px) 100vw, 320px" />}
              >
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

      <RequestSection defaultTopic="rent" />
    </>
  );
}
