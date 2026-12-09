import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Section } from "@/components/ui/Section";
import { ActivityHero, activityMetadata } from "@/components/sections/ActivityHero";
import { Checklist } from "@/components/sections/Lists";
import { Split, SplitMedia, SplitText } from "@/components/sections/Split";
import { RequestSection } from "@/components/forms/RequestSection";

export const metadata: Metadata = activityMetadata("zovloh");

export default function ConsultingPage() {
  return (
    <>
      <ActivityHero slug="zovloh" />

      <Section>
        <Container>
          <Split>
            <SplitMedia placeholder="мэргэжилтнүүд, төлөвлөлт" />
            <SplitText>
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

      <RequestSection defaultTopic="other" />
    </>
  );
}
