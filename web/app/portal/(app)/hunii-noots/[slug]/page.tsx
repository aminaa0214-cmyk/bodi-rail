import { notFound } from "next/navigation";
import { ComingSoon } from "@/components/staff/ComingSoon";
import { HR_SOON } from "@/lib/hr-soon";
import { requireHr } from "@/lib/staff";

type Props = { params: Promise<{ slug: string }> };

const find = (slug: string) => HR_SOON.find((s) => s.slug === slug);

export async function generateMetadata({ params }: Props) {
  return { title: find((await params).slug)?.label ?? "Хүний нөөц" };
}

/** Хүний нөөц → KPI, Зөрчил, Тушаал, Хөдөлмөрийн гэрээ, Журам дүрэм, Ажлын зар: хараахан хийгдээгүй. Зөвхөн хүний нөөц. */
export default async function HrSoonPage({ params }: Props) {
  const { slug } = await params;
  await requireHr();
  const section = find(slug);
  if (!section) notFound();
  return <ComingSoon title={section.label} text={section.text} />;
}
