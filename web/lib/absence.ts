/** Чөлөөний хүсэлт (absence_requests.sql): өвчтэй (SL), цалингүй чөлөө (UL). Батлагдсан өдрүүдэд цаг бүртгэлд SL/UL сонгогдоно. */

export const ABSENCE_KINDS = {
  sl: { label: "Өвчтэй (SL)", hint: "Эмнэлгийн магадлагаа, хуудсыг хүний нөөцөд өгнө." },
  ul: { label: "Цалингүй чөлөө (UL)", hint: "Хувийн шалтгаанаар цалингүй чөлөө авах." },
} as const;
export type AbsenceKind = keyof typeof ABSENCE_KINDS;

export const ABSENCE_STATUSES = {
  pending: { label: "Шийдвэр хүлээж буй", className: "bg-[#fff4e0] text-[#9a5b00]" },
  approved: { label: "Батлагдсан", className: "bg-[#e5f6ea] text-[#1b7a3a]" },
  rejected: { label: "Татгалзсан", className: "bg-[#fdecea] text-[#c62828]" },
  cancelled: { label: "Цуцалсан", className: "bg-soft text-muted" },
} as const;
export type AbsenceStatus = keyof typeof ABSENCE_STATUSES;

export type AbsenceRow = {
  id: string;
  user_id: string;
  full_name: string;
  kind: AbsenceKind;
  date_from: string;
  date_to: string;
  days: number | null;
  reason: string | null;
  status: AbsenceStatus;
  decision_note: string | null;
  decided_by: string | null;
  decided_at: string | null;
  created_at: string;
};

/** Хоёр огнооны хоорондох хуанлийн өдөр (хоёуланг нь оруулна) */
export function calendarDays(from: string, to: string): number {
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b) || b < a) return 0;
  return Math.round((b - a) / 86_400_000) + 1;
}
