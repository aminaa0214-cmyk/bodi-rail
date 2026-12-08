import { ContactBox, FormIntro, FormSection } from "@/components/forms/FormSection";
import { RequestForm } from "@/components/forms/RequestForm";
import { Container } from "@/components/ui/Container";
import { Section } from "@/components/ui/Section";
import { getOfferings } from "@/lib/data";
import { REQUEST_ANCHORS, type RequestTopic } from "@/lib/request-topics";

const OTHER_SERVICES = [
  "ТЭ33АС зүтгүүрийн засвар үйлчилгээ",
  "Ачаа тээврийн зөвлөх үйлчилгээ",
  "Ачилт, буулгалт",
  "Тээвэр зууч, гаалийн зууч",
];

/**
 * Нэгдсэн "Хүсэлт илгээх" хэсэг. Холбоос: #request (хуудасны анхдагч сэдэв), #request-buy,
 * #request-rent, #request-order, #request-other. Хуучин #quote, #order холбоос ч ажиллана.
 */
export async function RequestSection({ defaultTopic }: { defaultTopic: RequestTopic }) {
  const [sale, rental] = await Promise.all([getOfferings("sale"), getOfferings("rental")]);
  const products = sale.map((p) => p.title);
  const rentals = [...rental.map((r) => `Түрээс: ${r.title}`), "Түрээс: Бусад хөдлөх бүрэлдэхүүн"];

  return (
    <Section id="request" tone="soft" padding="py-24" className="relative">
      {/* Сэдэв сонгосон холбоосоор ирэхэд энэ хэсэг рүү гүйлгэнэ */}
      {REQUEST_ANCHORS.map((id) => (
        <span key={id} id={id} aria-hidden="true" className="absolute top-0" />
      ))}
      <Container>
        <FormSection>
          <FormIntro
            pill="Хүсэлт"
            title="Хүсэлт илгээх"
            description="Худалдан авах, түрээслэх, ачаа тээвэрлүүлэх болон бусад үйлчилгээний хүсэлтээ эндээс илгээнэ үү. Манай мэргэжилтэн [хугацаа] дотор холбогдоно."
          >
            <ContactBox />
          </FormIntro>
          <RequestForm defaultTopic={defaultTopic} products={products} rentals={rentals} otherServices={OTHER_SERVICES} />
        </FormSection>
      </Container>
    </Section>
  );
}
