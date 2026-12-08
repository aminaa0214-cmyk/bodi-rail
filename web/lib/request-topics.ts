import type { InquiryKind } from "@/lib/inquiry";

/**
 * Нэгдсэн хүсэлтийн маягтын сэдвүүд (components/forms/RequestForm.tsx). Сэдэв бүр өмнөх маягтуудын
 * kind-аар (quote, order, service) илгээгдэх тул хариуцагчид автоматаар хуваарилах дүрэм
 * (inquiry_route: product, service талбарын үгээр) хэвээр ажиллана.
 */
export const REQUEST_TOPICS = {
  buy: { label: "Худалдан авах", hint: "Зүтгүүр, вагон, сэлбэг", kind: "quote" },
  rent: { label: "Түрээслэх", hint: "Хөдлөх бүрэлдэхүүн", kind: "service" },
  order: { label: "Ачаа тээвэрлүүлэх", hint: "Тээврийн захиалга", kind: "order" },
  other: { label: "Засвар, бусад", hint: "Засвар, зөвлөх, ачилт, зууч", kind: "service" },
} as const satisfies Record<string, { label: string; hint: string; kind: InquiryKind }>;

export type RequestTopic = keyof typeof REQUEST_TOPICS;
export const REQUEST_TOPIC_KEYS = Object.keys(REQUEST_TOPICS) as RequestTopic[];

/** Хуудас доторх холбоос: #request-buy гэх мэт. Хуучин #quote, #order холбоос ч сэдвээ сонгоно. */
export const requestHref = (topic: RequestTopic) => `#request-${topic}`;
export const REQUEST_ANCHORS = [...REQUEST_TOPIC_KEYS.map((t) => `request-${t}`), "quote", "order"];

export function topicFromHash(hash: string): RequestTopic | null {
  if (hash === "#quote") return "buy";
  if (hash === "#order") return "order";
  const t = hash.replace(/^#request-/, "");
  return hash.startsWith("#request-") && (REQUEST_TOPIC_KEYS as string[]).includes(t) ? (t as RequestTopic) : null;
}
