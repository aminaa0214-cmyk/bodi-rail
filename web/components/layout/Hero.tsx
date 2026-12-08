import Image from "next/image";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Rule } from "@/components/ui/Rule";

/**
 * Нүүр хуудасны том баннер: зүтгүүрийн зураг бүтэн дэвсгэр, зүүн талаас цайвар хөх бүрхүүл.
 * Толгой цэсний ард орохоор дээш татсан (-mt-28), цэс тунгалаг дэвсгэртэй.
 */
export function Hero() {
  return (
    <section className="relative isolate -mt-28 overflow-hidden text-white">
      <Image
        src="/images/te33ac-1002.webp"
        alt="Бодь Рэйлийн Evolution ТЭ33АС-1002 зүтгүүр ачааны галт тэргийг татаж буй нь"
        fill
        priority
        sizes="100vw"
        className="-z-20 object-cover object-[70%_center]"
      />
      {/* Гар утсанд текст бүтэн өргөнөөр байх тул жигд, том дэлгэцэнд зүүнээс баруун тийш сулрах бүрхүүл */}
      <div
        aria-hidden="true"
        className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,rgba(9,94,166,.88)_0%,rgba(11,110,184,.72)_100%)] md:bg-[linear-gradient(90deg,rgba(9,94,166,.94)_0%,rgba(9,94,166,.82)_34%,rgba(11,110,184,.35)_62%,rgba(11,110,184,0)_85%)]"
      />
      <Container className="flex min-h-[600px] flex-col justify-center gap-6 pt-40 pb-24 md:min-h-[720px]">
        <div className="flex max-w-[600px] flex-col gap-6">
          <h1 className="text-[34px] leading-[1.1] font-extrabold uppercase md:text-[48px]">Тээвэр логистикийн компани</h1>
          <Rule />
          <p className="text-lg leading-[1.6] text-white/90">
            Төмөр замын ачаа тээвэр, зүтгүүр, вагон, сэлбэгийн нийлүүлэлт, хөдлөх бүрэлдэхүүний түрээс, ТЭ33АС серийн
            зүтгүүрийн засвар үйлчилгээ.
          </p>
          <div className="flex flex-wrap gap-4 pt-2">
            <ButtonLink href="/uil-ajillagaa" variant="outline-light" caps>
              Үйл ажиллагаа
            </ButtonLink>
            {/* Цэнхэр товч хөх дэвсгэр дээр уусдаг тул цагаан */}
            <ButtonLink href="#contact" variant="white" caps>
              Холбоо барих
            </ButtonLink>
          </div>
        </div>
      </Container>
    </section>
  );
}
