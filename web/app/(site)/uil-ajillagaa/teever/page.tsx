import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Section } from "@/components/ui/Section";
import { ActivityHero, activityMetadata } from "@/components/sections/ActivityHero";
import { RouteChips } from "@/components/sections/Lists";
import { Split, SplitMedia, SplitText } from "@/components/sections/Split";
import { RequestSection } from "@/components/forms/RequestSection";

export const metadata: Metadata = activityMetadata("teever");

export default function TransportPage() {
  return (
    <>
      <ActivityHero slug="teever" />

      <Section>
        <Container>
          <Split>
            <SplitMedia
              src="/images/teever.jpg"
              alt="ТЭ33АС зүтгүүр цастай уулсын дундуур нүүрсний ачаатай галт тэрэг татаж буй нь"
              width={1500}
              height={1000}
            />
            <SplitText>
              <p>“МТЗ” ТӨХК болон “МТЛ” ХХК-тай хамтран зүтгүүр түрээслүүлж, тээврийн үйл ажиллагаа эрхэлдэг.</p>
              <div className="text-sm font-bold">Тээврийн чиглэлүүд</div>
              <RouteChips routes={["Тавантолгой – Гашуунсухайт", "Тавантолгой – Зүүнбаян", "Тавантолгой – Ханги"]} />
              <ButtonLink href="#request-order" className="self-start">
                Тээврийн захиалга өгөх
              </ButtonLink>
            </SplitText>
          </Split>
        </Container>
      </Section>

      <RequestSection defaultTopic="order" />
    </>
  );
}
