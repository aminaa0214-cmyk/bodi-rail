import { cancelAbsence, createAbsence, decideAbsence } from "@/app/portal/absence-actions";
import { control } from "@/components/forms/Field";
import { ActionForm, SubmitButton } from "@/components/staff/ActionForm";
import { Empty, Notice, PageTitle, StatusPill, Tabs } from "@/components/staff/ui";
import { ABSENCE_KINDS, ABSENCE_STATUSES, type AbsenceRow } from "@/lib/absence";
import { cn } from "@/lib/cn";
import { fmtDate, fmtDateTime, requireStaff, staffNames } from "@/lib/staff";
import { todayUB } from "@/lib/timesheet";

export const metadata = { title: "Чөлөө" };

type Props = { searchParams: Promise<{ tab?: string; saved?: string }> };

/**
 * Өвчтэй (SL), цалингүй чөлөө (UL)-ийн хүсэлт.
 * Миний хэсэг: өөрийн хүсэлт, шинэ хүсэлт. Хүний нөөц: ?tab=pending|all — бүх ажилтны хүсэлтийг шийдвэрлэнэ.
 * Батлагдсан өдрүүдэд цаг бүртгэлд SL/UL тэмдэглэгээ сонгогдоно (ts_period_absences).
 */
export default async function AbsencePage({ searchParams }: Props) {
  const sp = await searchParams;
  const { supabase, me, has } = await requireStaff();
  const hr = has("hr");
  const tab = hr && (sp.tab === "pending" || sp.tab === "all") ? sp.tab : "mine";

  let query = supabase.from("absence_requests").select("*").order("created_at", { ascending: false }).limit(500);
  if (tab === "mine") query = query.eq("user_id", me.user_id);
  if (tab === "pending") query = query.eq("status", "pending");
  const [{ data, error }, names, { count: pendingCount }] = await Promise.all([
    query,
    staffNames(supabase),
    hr ? supabase.from("absence_requests").select("id", { count: "exact", head: true }).eq("status", "pending") : Promise.resolve({ count: 0 }),
  ]);
  const ready = !error;
  const rows = (data ?? []) as AbsenceRow[];
  const today = todayUB();

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title={tab === "mine" ? "Миний чөлөө" : "Чөлөөний хүсэлт"} />

      {hr && tab !== "mine" && (
        <Tabs
          items={[
            { href: "?tab=pending", label: "Шийдвэр хүлээж буй", active: tab === "pending", count: pendingCount ?? 0 },
            { href: "?tab=all", label: "Бүх хүсэлт", active: tab === "all" },
          ]}
        />
      )}

      {!ready && <Notice tone="error">Чөлөөний хүсэлтийн хэсэг хараахан идэвхжээгүй байна (absence_requests.sql ажиллуулаагүй).</Notice>}
      {sp.saved && <Notice>Хүсэлт илгээгдлээ. Хүний нөөц шийдвэрлэмэгц энд харагдана.</Notice>}

      {tab === "mine" && ready && (
        <ActionForm action={createAbsence} className="rounded-card border border-ph bg-white p-5 md:p-7">
          <h2 className="text-lg font-extrabold text-navy">Шинэ хүсэлт</h2>
          <fieldset className="flex flex-wrap gap-3">
            <legend className="mb-2 text-sm font-semibold">Төрөл</legend>
            {(Object.keys(ABSENCE_KINDS) as (keyof typeof ABSENCE_KINDS)[]).map((k) => (
              <label key={k} className="flex min-w-[220px] flex-1 cursor-pointer items-start gap-3 rounded-[10px] border border-line p-3 has-[:checked]:border-blue has-[:checked]:bg-sky">
                <input type="radio" name="kind" value={k} required defaultChecked={k === "sl"} className="mt-1" />
                <span className="flex flex-col">
                  <span className="font-semibold text-navy">{ABSENCE_KINDS[k].label}</span>
                  <span className="text-xs text-muted">{ABSENCE_KINDS[k].hint}</span>
                </span>
              </label>
            ))}
          </fieldset>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,200px),1fr))] gap-4">
            <label className="flex flex-col gap-2 text-sm font-semibold">
              Эхлэх огноо
              <input type="date" name="date_from" required defaultValue={today} className={control} />
            </label>
            <label className="flex flex-col gap-2 text-sm font-semibold">
              Дуусах огноо
              <input type="date" name="date_to" required defaultValue={today} className={control} />
            </label>
          </div>
          <label className="flex flex-col gap-2 text-sm font-semibold">
            Шалтгаан, тайлбар
            <textarea
              name="reason"
              rows={3}
              maxLength={1000}
              placeholder="Цалингүй чөлөөнд заавал. Өвчтэй бол эмнэлгийн нэр, магадлагааны дугаар г.м."
              className={cn(control, "resize-y py-3")}
            />
          </label>
          <div>
            <SubmitButton>Хүсэлт илгээх</SubmitButton>
          </div>
        </ActionForm>
      )}

      {ready &&
        (rows.length === 0 ? (
          <Empty>{tab === "pending" ? "Шийдвэр хүлээж буй хүсэлт алга." : tab === "mine" ? "Та чөлөөний хүсэлт гаргаагүй байна." : "Хүсэлт алга."}</Empty>
        ) : (
          <div className="flex flex-col gap-3">
            {rows.map((r) => (
              <article key={r.id} className="flex flex-col gap-3 rounded-card border border-ph bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex flex-col gap-1">
                    {tab !== "mine" && <span className="font-bold text-navy">{r.full_name}</span>}
                    <span className="font-semibold text-navy">
                      {ABSENCE_KINDS[r.kind]?.label ?? r.kind} · {fmtDate(r.date_from)} – {fmtDate(r.date_to)} ({r.days ?? "—"} өдөр)
                    </span>
                    <span className="text-xs text-muted">Илгээсэн {fmtDateTime(r.created_at)}</span>
                  </div>
                  <StatusPill {...ABSENCE_STATUSES[r.status]} />
                </div>
                {r.reason && <p className="text-sm whitespace-pre-line text-navy">{r.reason}</p>}
                {r.decided_by && r.status !== "cancelled" && (
                  <p className="text-sm text-muted">
                    Шийдвэрлэсэн: {names[r.decided_by] ?? "—"} · {fmtDateTime(r.decided_at)}
                    {r.decision_note && <span className="block text-navy">{r.decision_note}</span>}
                  </p>
                )}

                {hr && r.status === "pending" && (
                  <ActionForm action={decideAbsence} className="gap-3 border-t border-ph pt-3">
                    <input type="hidden" name="id" value={r.id} />
                    <textarea name="note" rows={2} maxLength={1000} placeholder="Тайлбар (татгалзвал заавал)" className={cn(control, "resize-y py-2")} />
                    <div className="flex flex-wrap gap-3">
                      <SubmitButton value="approved" tone="ok">
                        Батлах
                      </SubmitButton>
                      <SubmitButton value="rejected" tone="danger">
                        Татгалзах
                      </SubmitButton>
                    </div>
                  </ActionForm>
                )}

                {r.status === "pending" && r.user_id === me.user_id && (
                  <ActionForm action={cancelAbsence} className="gap-3">
                    <input type="hidden" name="id" value={r.id} />
                    <div>
                      <SubmitButton value="cancel" tone="danger" skipValidation>
                        Хүсэлтийг цуцлах
                      </SubmitButton>
                    </div>
                  </ActionForm>
                )}
              </article>
            ))}
          </div>
        ))}
    </div>
  );
}
