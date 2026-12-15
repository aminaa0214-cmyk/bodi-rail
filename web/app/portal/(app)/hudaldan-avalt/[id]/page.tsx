import { portal } from "@/lib/areas";
import Link from "next/link";
import { notFound } from "next/navigation";
import { actOnPurchase } from "@/app/portal/actions";
import { Panel } from "@/components/admin/fields";
import { control } from "@/components/forms/Field";
import { ActionForm, SubmitButton } from "@/components/staff/ActionForm";
import { QuoteEditor } from "@/components/staff/QuoteEditor";
import { History, Info, InfoGrid, Notice, PageTitle, StatusPill, Track } from "@/components/staff/ui";
import { buttonClass } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { FLOW, PURCHASE_ACTIONS, PURCHASE_TYPES, URGENCY, money, purchaseStatus, selectedQuote, type PurchaseEvent, type PurchaseRow } from "@/lib/purchase";
import { fmtDate, fmtDateTime, requireStaff, staffNames } from "@/lib/staff";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> };

function NoteField({ placeholder }: { placeholder: string }) {
  return (
    <label className="flex flex-col gap-2 text-sm font-semibold">
      Тайлбар
      <textarea name="note" rows={3} placeholder={placeholder} className={cn(control, "resize-y py-3")} />
    </label>
  );
}

export default async function PurchaseDetailPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { saved } = await searchParams;
  const { supabase, me, has } = await requireStaff();

  const [{ data: row }, { data: events }, names] = await Promise.all([
    supabase.from("purchase_requests").select("*").eq("id", id).maybeSingle<PurchaseRow>(),
    supabase.from("purchase_events").select("*").eq("request_id", id).order("at", { ascending: false }),
    staffNames(supabase),
  ]);
  if (!row) notFound();

  const status = purchaseStatus(row);
  const flow = FLOW[row.type];
  const stopped = row.status === "rejected" || row.status === "cancelled";
  const current = stopped ? (row.rejected_step ?? 1) : flow.stepOf[row.status];
  const q = selectedQuote(row);
  const mine = row.created_by === me.user_id;
  const office = row.type === "office";
  const canQuote = !office && row.status === "sourcing" && has("procurement");
  const showQuotes = row.quotes.length > 0 && !canQuote;

  return (
    <div className="flex flex-col gap-6">
      {/* Өөрийн захиалга бол Миний → Захиалга руу, бусдынх бол хянах жагсаалт руу буцна */}
      <PageTitle title={row.title} back={portal(mine ? "/zahialga" : "/hudaldan-avalt")}>
        <StatusPill {...status} />
      </PageTitle>
      <div className="-mt-3 flex flex-wrap items-center gap-2 text-sm text-muted">
        <b className="text-navy">{row.no}</b>
        <span className="rounded-full bg-white px-2.5 py-0.5 font-semibold">{PURCHASE_TYPES[row.type].label}</span>
      </div>
      {saved && <Notice>Хүсэлт илгээгдлээ. {flow.reviewerLabel} хянаж шийдвэрлэнэ.</Notice>}

      <Panel>
        <Track steps={[...flow.steps]} current={current} stopped={stopped} />
        <InfoGrid>
          <Info label="Хүсэлт гаргасан">{names[row.created_by]}</Info>
          <Info label="Огноо">{fmtDateTime(row.created_at)}</Info>
          <Info label="Шаардлагатай огноо">{fmtDate(row.needed_by)}</Info>
          <Info label={office ? "Хэлтэс, ажлын байр" : "Зориулалт"}>{row.purpose}</Info>
          <Info label="Яаралтай байдал">
            <span className={row.urgency !== "normal" ? "font-bold text-[#c62828]" : undefined}>{URGENCY[row.urgency]}</span>
          </Info>
          {row.note && (
            <Info label="Тайлбар" full>
              {row.note}
            </Info>
          )}
        </InfoGrid>
      </Panel>

      <Panel title="Авах зүйлс">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs text-muted uppercase">
                <th className="w-8 py-2">#</th>
                <th className="py-2">Нэр</th>
                <th className="py-2">Үзүүлэлт</th>
                <th className="py-2 text-right">Тоо хэмжээ</th>
              </tr>
            </thead>
            <tbody>
              {row.items.map((it, i) => (
                <tr key={i} className="border-b border-ph">
                  <td className="py-2.5 text-muted tabular-nums">{i + 1}</td>
                  <td className="py-2.5 font-semibold text-navy">{it.name}</td>
                  <td className="py-2.5 text-muted">{it.spec}</td>
                  <td className="py-2.5 text-right whitespace-nowrap tabular-nums">
                    {it.qty} {it.unit}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      {showQuotes && (
        <Panel title="Нийлүүлэгчдийн үнийн санал">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs text-muted uppercase">
                  <th className="py-2">Нийлүүлэгч</th>
                  <th className="py-2 text-right">Нийт үнэ</th>
                  <th className="py-2 text-right">Хугацаа</th>
                  <th className="py-2 pl-4">Тайлбар</th>
                </tr>
              </thead>
              <tbody>
                {row.quotes.map((x) => (
                  <tr key={x.id} className={cn("border-b border-ph", x.id === row.selected_quote && "bg-[#e5f6ea]")}>
                    <td className="py-2.5 font-semibold text-navy">
                      {x.supplier}
                      {x.id === row.selected_quote && <span className="ml-2 text-xs font-bold text-[#1b7a3a]">✓ Сонгосон</span>}
                    </td>
                    <td className="py-2.5 text-right tabular-nums">{money(x.price)}</td>
                    <td className="py-2.5 text-right tabular-nums">{x.days ? `${x.days} хоног` : "—"}</td>
                    <td className="py-2.5 pl-4 text-muted">{x.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {row.reason && (
            <p className="text-sm">
              <b>Сонгосон шалтгаан:</b> {row.reason}
            </p>
          )}
        </Panel>
      )}

      {/* ---------- Шийдвэрийн хэсэг: тухайн шатны хариуцагчид харагдана ---------- */}

      {row.status === "review" && has(flow.reviewer) && (
        <ActionForm action={actOnPurchase} className="rounded-card border-2 border-blue bg-white p-5 md:p-7">
          <input type="hidden" name="id" value={row.id} />
          <h2 className="text-lg font-extrabold text-navy">{flow.reviewerLabel}ийн шийдвэр</h2>
          <NoteField placeholder="Буцаах, татгалзах бол шалтгааныг заавал бичнэ" />
          <div className="flex flex-wrap gap-3">
            <SubmitButton value="approve" tone="ok">
              {office ? "Батлах, захиралд илгээх" : "Батлах, худалдан авалтад шилжүүлэх"}
            </SubmitButton>
            <SubmitButton value="return" tone="warn">
              Засварт буцаах
            </SubmitButton>
            <SubmitButton value="reject" tone="danger">
              Татгалзах
            </SubmitButton>
          </div>
        </ActionForm>
      )}

      {canQuote && <QuoteEditor id={row.id} initial={row.quotes} selected={row.selected_quote} />}

      {row.status === "ceo" && has("ceo") && (
        <ActionForm action={actOnPurchase} className="rounded-card border-2 border-blue bg-white p-5 md:p-7">
          <input type="hidden" name="id" value={row.id} />
          <h2 className="text-lg font-extrabold text-navy">Гүйцэтгэх захирлын шийдвэр</h2>
          {q && (
            <p className="rounded-[12px] bg-soft px-4 py-3">
              Сонгосон нийлүүлэгч: <b>{q.supplier}</b> · <b>{money(q.price)}</b>
              {q.days && ` · ${q.days} хоног`}
            </p>
          )}
          <NoteField placeholder="Буцаах, татгалзах бол шалтгааныг бичнэ" />
          <div className="flex flex-wrap gap-3">
            <SubmitButton value="ceo_ok" tone="ok">
              Батлах, захиалга өгөх
            </SubmitButton>
            <SubmitButton value="ceo_back" tone="warn">
              {office ? "Хүний нөөцөд буцаах" : "Судалгаанд буцаах"}
            </SubmitButton>
            <SubmitButton value="reject" tone="danger">
              Татгалзах
            </SubmitButton>
          </div>
        </ActionForm>
      )}

      {row.status === "ordered" && has(flow.buyer) && (
        <ActionForm action={actOnPurchase} className="rounded-card border-2 border-blue bg-white p-5 md:p-7">
          <input type="hidden" name="id" value={row.id} />
          <h2 className="text-lg font-extrabold text-navy">Бараа хүлээлцэх</h2>
          <NoteField placeholder="Хүлээн авсан тоо, нэхэмжлэх, тэмдэглэл" />
          <div>
            <SubmitButton value="received" tone="ok">
              Хүлээн авсан
            </SubmitButton>
          </div>
        </ActionForm>
      )}

      {mine && (row.status === "review" || row.status === "returned") && (
        <ActionForm action={actOnPurchase} className="rounded-card border border-ph bg-white p-5 md:p-7">
          <input type="hidden" name="id" value={row.id} />
          <h2 className="text-lg font-extrabold text-navy">
            {row.status === "returned" ? "Засварт буцаагдсан. Доорх түүхээс тайлбарыг уншаад засна уу." : `${flow.reviewerLabel}ийн хяналтыг хүлээж байна`}
          </h2>
          <div className="flex flex-wrap gap-3">
            <Link href={portal(`/hudaldan-avalt/shine?edit=${row.id}`)} className={buttonClass({ size: "sm" })}>
              {row.status === "returned" ? "Засаад дахин илгээх" : "Засах"}
            </Link>
            <SubmitButton value="cancel" tone="danger" skipValidation>
              Хүсэлтийг цуцлах
            </SubmitButton>
          </div>
        </ActionForm>
      )}

      <Panel title="Түүх">
        <History
          items={((events ?? []) as PurchaseEvent[]).map((e) => ({
            key: e.id,
            title: PURCHASE_ACTIONS[e.action] ?? e.action,
            who: (e.actor && names[e.actor]) || "—",
            at: fmtDateTime(e.at),
            note: e.note,
          }))}
        />
      </Panel>
    </div>
  );
}
