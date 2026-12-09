import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Section } from "@/components/ui/Section";
import { ActivityHero, activityMetadata } from "@/components/sections/ActivityHero";
import { Checklist } from "@/components/sections/Lists";
import { Split, SplitMedia, SplitText } from "@/components/sections/Split";
import { RequestSection } from "@/components/forms/RequestSection";

export const metadata: Metadata = activityMetadata("zasvar");

export default function RepairPage() {
  return (
    <>
      <ActivityHero slug="zasvar" />

      <Section>
        <Container>
          <Split reverse>
            <SplitText>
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

      <RequestSection defaultTopic="other" />
    </>
  );
}
