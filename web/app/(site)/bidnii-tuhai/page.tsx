import type { Metadata } from "next";
import { PageHero } from "@/components/layout/PageHero";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Section } from "@/components/ui/Section";
import { SectionHead } from "@/components/ui/SectionHead";
import { AboutIntro } from "@/components/sections/AboutIntro";
import { Licenses } from "@/components/sections/Licenses";
import { Timeline } from "@/components/sections/Timeline";
import { licenses } from "@/content/licenses";
import { timeline } from "@/content/timeline";

export const metadata: Metadata = {
  title: "Товч танилцуулга",
  description:
    "“Бодь Рэйл” ХХК-ийн товч танилцуулга: хөдлөх бүрэлдэхүүн, тусгай зөвшөөрөл, хийж гүйцэтгэсэн ажлууд.",
};

/** Бидний тухай → Товч танилцуулга */
export default function AboutPage() {
  return (
    <>
      <PageHero title="Товч танилцуулга" breadcrumb={[{ label: "Бидний тухай", href: "/bidnii-tuhai" }, { label: "Товч танилцуулга" }]} />

      <Section id="about">
        <AboutIntro
          action={
            <ButtonLink href="/uil-ajillagaa" variant="dark" className="self-start">
              Үйл ажиллагаатай танилцах →
            </ButtonLink>
          }
        />
      </Section>

      {/* Тусгай зөвшөөрөл */}
      <Section id="licenses" padding="pb-[72px] md:pb-28">
        <Container>
          <SectionHead title="Тусгай зөвшөөрөл, гэрчилгээ" />
          <Licenses items={licenses} />
        </Container>
      </Section>

      {/* Бидний туршлага */}
      <Section id="experience" tone="dark">
        <Container>
          <SectionHead align="center" onDark pill="Бидний туршлага" title="Хийж гүйцэтгэсэн ажлууд" />
          <Timeline items={timeline} />
        </Container>
      </Section>
    </>
  );
}
