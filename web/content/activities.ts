/**
 * Үйл ажиллагааны дэд хуудсууд (/uil-ajillagaa/<slug>).
 * Толгой цэсний дэд цэс, Үйл ажиллагаа тойм хуудасны картууд эндээс уншина.
 */
export const activities = [
  {
    slug: "teever",
    title: "Төмөр замын тээвэр",
    summary: "Тавантолгойгоос Гашуунсухайт, Зүүнбаян, Ханги чиглэлд төмөр замын ачаа тээвэр.",
  },
  {
    slug: "hudaldaa",
    title: "Хөдлөх бүрэлдэхүүн, сэлбэг худалдаа",
    summary: "Бүх төрлийн зүтгүүр, вагон болон сэлбэг материал нийлүүлнэ.",
  },
  {
    slug: "turees",
    title: "Хөдлөх бүрэлдэхүүн түрээс",
    summary: "Гол замын зүтгүүр, тавцант вагон, чингэлэг өргөгч түрээслүүлнэ.",
  },
  {
    slug: "zasvar",
    title: "Илчит тэрэг засвар үйлчилгээ",
    summary: "Evolution ТЭ33АС серийн гол замын зүтгүүрийн засвар үйлчилгээ.",
  },
  {
    slug: "zovloh",
    title: "Зөвлөх үйлчилгээ",
    summary: "Төмөр замын ачаа тээврийг төлөвлөх, зохион байгуулахад мэргэжлийн зөвлөгөө.",
  },
] as const;

export type ActivitySlug = (typeof activities)[number]["slug"];

export const activityHref = (slug: ActivitySlug) => `/uil-ajillagaa/${slug}`;

export const getActivity = (slug: ActivitySlug) => activities.find((a) => a.slug === slug)!;

/** Хуучин /uil-ajillagaa#<хэсэг> холбоосыг шинэ хуудас руу шилжүүлэх */
export const legacyActivityAnchors: Record<string, ActivitySlug> = {
  cargo: "teever",
  hudaldaa: "hudaldaa",
  selbeg: "hudaldaa",
  rent: "turees",
  repair: "zasvar",
  consult: "zovloh",
};
