import type { Metadata } from "next";
import { PageHero } from "@/components/layout/PageHero";
import { AutoGrid } from "@/components/ui/AutoGrid";
import { Container } from "@/components/ui/Container";
import { Section } from "@/components/ui/Section";
import { NewsCard } from "@/components/sections/NewsCard";
import { getNews } from "@/lib/data";

export const metadata: Metadata = {
  title: "Мэдээ",
  description: "Бодь Рэйлийн мэдээ, үйл явдал.",
};

/** Бүх мэдээ (нүүр хуудсанд сүүлийн 3 нь) */
export default async function NewsListPage() {
  const news = await getNews();

  return (
    <>
      <PageHero title="Мэдээ" breadcrumb={[{ label: "Мэдээ" }]} />
      <Section tone="soft">
        <Container>
          {news.length ? (
            <AutoGrid>
              {news.map((article) => (
                <NewsCard key={article.slug} article={article} />
              ))}
            </AutoGrid>
          ) : (
            <p className="text-center text-muted">Одоогоор мэдээ алга.</p>
          )}
        </Container>
      </Section>
    </>
  );
}
