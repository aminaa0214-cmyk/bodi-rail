import { PageHero } from "@/components/layout/PageHero";
import { getActivity, type ActivitySlug } from "@/content/activities";

/** Үйл ажиллагааны дэд хуудасны толгой: Нүүр / Үйл ажиллагаа / <нэр> */
export function ActivityHero({ slug, children }: { slug: ActivitySlug; children?: React.ReactNode }) {
  const { title, summary } = getActivity(slug);
  return (
    <PageHero
      title={title}
      breadcrumb={[{ label: "Үйл ажиллагаа", href: "/uil-ajillagaa" }, { label: title }]}
      description={summary}
    >
      {children}
    </PageHero>
  );
}

export function activityMetadata(slug: ActivitySlug) {
  const { title, summary } = getActivity(slug);
  return { title, description: summary };
}
