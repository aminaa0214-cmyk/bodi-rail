import { PageHero } from "@/components/layout/PageHero";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Section } from "@/components/ui/Section";

/** Нийтийн сайтын 404. Портал, Вэб админ өөрийн not-found-тай. */
export default function NotFound() {
  return (
    <div className="site">
      <SiteHeader />
      <main>
        <PageHero
          title="Хуудас олдсонгүй"
          breadcrumb={[{ label: "404" }]}
          description="Таны хайсан хуудас устсан эсвэл хаяг нь өөрчлөгдсөн байж магадгүй."
        />
        <Section>
          <Container>
            <ButtonLink href="/">Нүүр хуудас руу буцах</ButtonLink>
          </Container>
        </Section>
      </main>
      <SiteFooter />
    </div>
  );
}
