import type { Role } from "@/lib/staff";

/** Худалдан авалтын хүсэлт (purchase_requests) */

export const PURCHASE_TYPES = {
  purchase: { label: "Худалдан авалт", hint: "Сэлбэг, багаж, тоног төхөөрөмж, материал" },
  office: { label: "Оффисын хангамж", hint: "Бичиг хэрэг, цаас, хор, ахуйн хэрэглээ" },
} as const;
export type PurchaseType = keyof typeof PURCHASE_TYPES;

export const PURCHASE_STATUSES = {
  review: { label: "Хяналтад", className: "bg-[#fff4e0] text-[#9a5b00]" },
  returned: { label: "Засварт буцсан", className: "bg-sky text-blue-dark" },
  sourcing: { label: "Нийлүүлэгч судалж байна", className: "bg-[#fff4e0] text-[#9a5b00]" },
  ceo: { label: "Захирлын батлалтад", className: "bg-[#fff4e0] text-[#9a5b00]" },
  ordered: { label: "Захиалга өгсөн", className: "bg-[#e3f1fb] text-[#0a5c94]" },
  done: { label: "Хүлээн авсан", className: "bg-[#e5f6ea] text-[#1b7a3a]" },
  rejected: { label: "Татгалзсан", className: "bg-[#fdecea] text-[#c62828]" },
  cancelled: { label: "Цуцалсан", className: "bg-soft text-muted" },
} as const;
export type PurchaseStatus = keyof typeof PURCHASE_STATUSES;

/**
 * Төрөл бүрийн урсгал.
 *  Худалдан авалт: Ахлах инженер хянана → Худалдан авалтын ажилтан үнийн санал авна → Захирал → Худалдан авалтын ажилтан захиалж хүлээн авна
 *  Оффисын хангамж: Хүний нөөц хянана → Захирал → Хүний нөөц хүлээн авна
 */
export const FLOW = {
  purchase: {
    reviewer: "senior",
    reviewerLabel: "Ахлах инженер",
    buyer: "procurement",
    steps: ["Хүсэлт", "Хяналт", "Судалгаа", "Захирал", "Захиалга", "Хүлээн авсан"],
    stepOf: { returned: 0, review: 1, sourcing: 2, ceo: 3, ordered: 4, done: 6, rejected: -1, cancelled: -1 },
    summary: "Хүсэлт → Ахлах инженер хянана → Худалдан авалтын ажилтан нийлүүлэгч сонгоно → Гүйцэтгэх захирал батална → Захиалга → Хүлээн авна",
  },
  office: {
    reviewer: "hr",
    reviewerLabel: "Хүний нөөц",
    buyer: "hr",
    steps: ["Хүсэлт", "Хүний нөөц", "Захирал", "Хүлээн авах", "Хүлээн авсан"],
    stepOf: { returned: 0, review: 1, sourcing: 1, ceo: 2, ordered: 3, done: 5, rejected: -1, cancelled: -1 },
    summary: "Хүсэлт → Хүний нөөц хянана → Гүйцэтгэх захирал батална → Хүний нөөц хүлээн авна",
  },
} as const satisfies Record<PurchaseType, { reviewer: Role; reviewerLabel: string; buyer: Role; steps: string[]; stepOf: Record<PurchaseStatus, number>; summary: string }>;

/** Төлвийн шошго: хяналтын шат төрлөөс хамаарна */
export function purchaseStatus(row: Pick<PurchaseRow, "status" | "type">) {
  const s = PURCHASE_STATUSES[row.status];
  return row.status === "review" ? { ...s, label: `${FLOW[row.type].reviewerLabel}ийн хяналтад` } : s;
}

export const URGENCY = {
  normal: "Энгийн",
  urgent: "Яаралтай",
  critical: "Нэн яаралтай",
} as const;
export type Urgency = keyof typeof URGENCY;

export const UNITS = ["ширхэг", "багц", "хайрцаг", "боодол", "хос", "ком", "кг", "тн", "литр", "метр"];

export const PURCHASE_ACTIONS: Record<string, string> = {
  create: "Хүсэлт гаргасан",
  edit: "Хүсэлтийг зассан",
  resubmit: "Засаж дахин илгээсэн",
  approve: "Хянаж баталсан",
  return: "Засварт буцаасан",
  reject: "Татгалзсан",
  to_ceo: "Нийлүүлэгч сонгож захиралд илгээсэн",
  ceo_ok: "Гүйцэтгэх захирал баталсан",
  ceo_back: "Судалгаанд буцаасан",
  received: "Бараа хүлээн авсан",
  cancel: "Цуцалсан",
};

export type PurchaseItem = { name: string; spec?: string; qty: string; unit: string };
export type Quote = { id: string; supplier: string; price: number; days?: string; note?: string };

export type PurchaseRow = {
  id: string;
  no: string;
  type: PurchaseType;
  title: string;
  purpose: string | null;
  needed_by: string | null;
  urgency: Urgency;
  note: string | null;
  items: PurchaseItem[];
  status: PurchaseStatus;
  created_by: string;
  created_at: string;
  updated_at: string;
  quotes: Quote[];
  selected_quote: string | null;
  reason: string | null;
  rejected_step: number | null;
};

export type PurchaseEvent = { id: number; at: string; actor: string | null; action: string; note: string | null };

/** Энэ хүсэлт одоо тухайн хүний шийдвэрийг хүлээж байгаа эсэх */
export function waitingOn(row: Pick<PurchaseRow, "status" | "created_by" | "type">, userId: string, has: (r: Role) => boolean) {
  const flow = FLOW[row.type];
  switch (row.status) {
    case "review":
      return has(flow.reviewer);
    case "sourcing":
      return row.type === "purchase" && has("procurement");
    case "ordered":
      return has(flow.buyer);
    case "ceo":
      return has("ceo");
    case "returned":
      return row.created_by === userId;
    default:
      return false;
  }
}

export function selectedQuote(row: Pick<PurchaseRow, "quotes" | "selected_quote">) {
  return row.quotes.find((q) => q.id === row.selected_quote);
}

/** 1200000 → "1 200 000 ₮" */
export const money = (n?: number | null) => `${Math.round(Number(n) || 0).toLocaleString("en-US").replace(/,/g, " ")} ₮`;
