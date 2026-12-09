import type { Metadata } from "next";
import Link from "next/link";
import { PageHero } from "@/components/layout/PageHero";
import { AutoGrid } from "@/components/ui/AutoGrid";
import { Chip } from "@/components/ui/Chip";
import { Container } from "@/components/ui/Container";
import { Section } from "@/components/ui/Section";
import { SectionHead } from "@/components/ui/SectionHead";
import { DarkCard } from "@/components/sections/Lists";
import { LegacyAnchorRedirect } from "@/components/sections/LegacyAnchorRedirect";
import { RequestSection } from "@/components/forms/RequestSection";
import { activities, activityHref } from "@/content/activities";

/**
 * Үйл ажиллагаа: тойм. Үйл ажиллагаа бүр өөрийн хуудастай (/uil-ajillagaa/<slug>).
 * Хуучин /uil-ajillagaa#<хэсэг> холбоосыг LegacyAnchorRedirect шинэ хуудас руу шилжүүлнэ.
 */
export const metadata: Metadata = {
  title: "Үйл ажиллагаа",
  description:
    "Төмөр замын ачаа тээвэр, хөдлөх бүрэлдэхүүн, сэлбэг худалдаа, түрээс, ТЭ33АС зүтгүүрийн засвар, ачаа тээврийн зөвлөх үйлчилгээ.",
};

export default function ActivitiesPage() {
  return (
    <>
      <LegacyAnchorRedirect />

      <PageHero
        title="Үйл ажиллагаа"
        breadcrumb={[{ label: "Үйл ажиллагаа" }]}
        description="Төмөр замын ачаа тээвэр, хөдлөх бүрэлдэхүүн, сэлбэгийн худалдаа, түрээс, зүтгүүрийн засвар, зөвлөх үйлчилгээ."
      >
        <div className="pt-2">
          <Chip href="#request" primary>
            Хүсэлт илгээх
          </Chip>
        </div>
      </PageHero>

      {/* Үйл ажиллагаа бүрийн хуудас руу орох картууд */}
      <Section>
        <Container>
          <AutoGrid min={320}>
            {activities.map((a, i) => (
              <Link
                key={a.slug}
                href={activityHref(a.slug)}
                className="group flex flex-col gap-3 rounded-card border border-ph bg-white p-7 text-navy no-underline transition-shadow hover:shadow-[0_12px_30px_rgba(9,94,166,.12)]"
              >
                <span className="text-[28px] leading-none font-extrabold text-blue-dark/30">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h2 className="text-xl font-bold group-hover:text-blue-dark">{a.title}</h2>
                <p className="text-[14px] leading-[1.6] text-muted">{a.summary}</p>
                <span className="mt-auto pt-2 text-sm font-semibold text-blue-dark">Дэлгэрэнгүй →</span>
              </Link>
            ))}
          </AutoGrid>
        </Container>
      </Section>

      {/* Бусад үйлчилгээ */}
      <Section tone="dark" padding="py-24">
        <Container>
          <SectionHead onDark title="Бусад үйлчилгээ" />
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
