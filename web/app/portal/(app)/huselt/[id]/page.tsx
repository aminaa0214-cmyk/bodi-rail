import { notFound } from "next/navigation";
import { actInquiry } from "@/app/portal/inquiry-actions";
import { Panel } from "@/components/admin/fields";
import { control } from "@/components/forms/Field";
import { ActionForm, SubmitButton } from "@/components/staff/ActionForm";
import { History, Notice, PageTitle, StatusPill } from "@/components/staff/ui";
import { portal } from "@/lib/areas";
import { cn } from "@/lib/cn";
import { inquiryForms } from "@/lib/inquiry";
import {
  INQUIRY_ACTIONS,
  INQUIRY_ROLES,
  inquiryAssignee,
  inquiryFieldLabel,
  inquiryKindLabel,
  inquiryStatus,
  type InquiryEvent,
  type InquiryRow,
} from "@/lib/inquiry-status";
import { fmtDateTime, requireStaff, staffNames } from "@/lib/staff";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> };

export default async function InquiryPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { saved } = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase } = await requireStaff();

  const [{ data }, { data: eventRows }, names] = await Promise.all([
    supabase.from("inquiries").select("*").eq("id", id).maybeSingle(),
    supabase.from("inquiry_events").select("*").eq("inquiry_id", id).order("at", { ascending: false }),
    staffNames(supabase),
  ]);
  if (!data) notFound();
  const row = data as InquiryRow;
  const events = (eventRows ?? []) as InquiryEvent[];

  const order = Object.keys(inquiryForms[row.kind]?.fields ?? {});
  const entries = Object.entries(row.answers ?? {}).sort(([a], [b]) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title={row.name} back={portal("/huselt")}>
        <StatusPill {...inquiryStatus(row.status)} />
      </PageTitle>
      <p className="-mt-3 text-sm text-muted">
        {inquiryKindLabel(row.kind)} · {fmtDateTime(row.created_at)} · Хариуцагч: {inquiryAssignee(row, names)}
        {row.assigned_role && row.assigned_to && ` (${INQUIRY_ROLES[row.assigned_role]})`}
      </p>
      {saved && <Notice>Хадгаллаа.</Notice>}

      <Panel title="Хүсэлтийн мэдээлэл">
        <dl className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,240px),1fr))] gap-x-6 gap-y-4">
          {entries.map(([field, value]) => (
            <div key={field} className={cn("flex min-w-0 flex-col gap-0.5", field === "message" && "col-span-full")}>
              <dt className="text-[13px] text-muted">{inquiryFieldLabel(row.kind, field)}</dt>
              <dd className="font-semibold break-words whitespace-pre-line text-navy">
                {field === "phone" ? <a href={`tel:${value}`}>{value}</a> : field === "email" ? <a href={`mailto:${value}`}>{value}</a> : value}
              </dd>
            </div>
          ))}
        </dl>
      </Panel>

      <Panel title="Шийдвэрлэх">
        <ActionForm action={actInquiry}>
          <input type="hidden" name="id" value={row.id} />
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-semibold text-navy">Тэмдэглэл</span>
            <textarea name="note" rows={3} className={control} placeholder="Жишээ: Утсаар холбогдож үнийн санал илгээсэн" />
          </label>
          <div className="flex flex-wrap gap-3">
            {row.status !== "contacted" && (
              <SubmitButton value="contacted" skipValidation>
                Холбогдсон
              </SubmitButton>
            )}
            {row.status !== "closed" && (
              <SubmitButton value="closed" tone="ok" skipValidation>
                Шийдвэрлэсэн
              </SubmitButton>
            )}
            {row.status === "closed" && (
              <SubmitButton value="contacted" tone="warn" skipValidation>
                Дахин нээх
              </SubmitButton>
            )}
            <SubmitButton value="comment" tone="ghost">
              Зөвхөн тэмдэглэл нэмэх
            </SubmitButton>
          </div>
        </ActionForm>
      </Panel>

      {events.length > 0 && (
        <Panel title="Түүх">
          <History
            items={events.map((e) => ({
              key: e.id,
              title:
                (INQUIRY_ACTIONS[e.action] ?? e.action) +
                (e.action === "assigned" && e.note ? `: ${INQUIRY_ROLES[e.note as keyof typeof INQUIRY_ROLES] ?? e.note}` : ""),
              who: (e.actor && names[e.actor]) || "Вэб админ",
              at: fmtDateTime(e.at),
              note: e.action === "assigned" ? null : e.note,
            }))}
          />
        </Panel>
      )}
    </div>
  );
}
