"use client";

import { useState } from "react";
import { saveQuotes } from "@/app/portal/actions";
import { control } from "@/components/forms/Field";
import { ActionForm, SubmitButton } from "@/components/staff/ActionForm";
import { cn } from "@/lib/cn";
import { money, type Quote } from "@/lib/purchase";

/** Худалдан авалтын ажилтан: нийлүүлэгчдийн үнийн санал оруулж, нэгийг сонгоод захиралд илгээнэ */
export function QuoteEditor({ id, initial, selected: initialSelected }: { id: string; initial: Quote[]; selected: string | null }) {
  const [quotes, setQuotes] = useState<Quote[]>(initial);
  const [selected, setSelected] = useState<string | null>(initialSelected);
  const [draft, setDraft] = useState({ supplier: "", price: "", days: "", note: "" });
  const [draftError, setDraftError] = useState<string | null>(null);

  function add() {
    if (!draft.supplier.trim() || !(Number(draft.price) > 0)) {
      setDraftError("Нийлүүлэгчийн нэр, нийт үнийг оруулна уу.");
      return;
    }
    const q: Quote = { id: crypto.randomUUID(), supplier: draft.supplier.trim(), price: Number(draft.price), days: draft.days, note: draft.note.trim() };
    setQuotes((list) => [...list, q]);
    if (!selected) setSelected(q.id);
    setDraft({ supplier: "", price: "", days: "", note: "" });
    setDraftError(null);
  }

  return (
    <ActionForm action={saveQuotes} className="rounded-card border-2 border-blue bg-white p-5 md:p-7">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="quotes" value={JSON.stringify(quotes)} />
      <input type="hidden" name="selected" value={selected ?? ""} />

      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-extrabold text-navy">Нийлүүлэгч сонгох</h2>
        <p className="text-sm text-muted">Хэд хэдэн нийлүүлэгчээс үнийн санал аваад энд оруулна. Нэгийг сонгож шалтгаанаа бичээд захиралд илгээнэ.</p>
      </div>

      {quotes.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs text-muted uppercase">
                <th className="w-10 py-2">Сонгох</th>
                <th className="py-2">Нийлүүлэгч</th>
                <th className="py-2 text-right">Нийт үнэ</th>
                <th className="py-2 text-right">Хугацаа</th>
                <th className="py-2 pl-4">Тайлбар</th>
                <th className="w-10" />
              </tr>
            </thead>
            <tbody>
              {quotes.map((q) => (
                <tr key={q.id} className={cn("border-b border-ph", q.id === selected && "bg-[#e5f6ea]")}>
                  <td className="py-2.5 text-center">
                    <input type="radio" aria-label={`${q.supplier} сонгох`} checked={q.id === selected} onChange={() => setSelected(q.id)} className="size-[18px] accent-[#1b7a3a]" />
                  </td>
                  <td className="py-2.5 font-semibold text-navy">{q.supplier}</td>
                  <td className="py-2.5 text-right tabular-nums">{money(q.price)}</td>
                  <td className="py-2.5 text-right tabular-nums">{q.days ? `${q.days} хоног` : "—"}</td>
                  <td className="py-2.5 pl-4 text-muted">{q.note}</td>
                  <td className="text-right">
                    <button
                      type="button"
                      aria-label="Устгах"
                      onClick={() => {
                        setQuotes((list) => list.filter((x) => x.id !== q.id));
                        if (selected === q.id) setSelected(null);
                      }}
                      className="size-9 rounded-md text-lg text-muted hover:bg-soft"
                    >
                      ×
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 rounded-[14px] bg-soft p-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_90px_minmax(0,2fr)_auto] md:items-end">
        <label className="col-span-2 flex flex-col gap-1.5 text-sm font-semibold md:col-span-1">
          Нийлүүлэгч
          <input value={draft.supplier} onChange={(e) => setDraft({ ...draft, supplier: e.target.value })} placeholder="Компанийн нэр" className={control} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Нийт үнэ (₮)
          <input type="number" min="0" inputMode="numeric" value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} className={control} />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Хоног
          <input type="number" min="0" inputMode="numeric" value={draft.days} onChange={(e) => setDraft({ ...draft, days: e.target.value })} className={control} />
        </label>
        <label className="col-span-2 flex flex-col gap-1.5 text-sm font-semibold md:col-span-1">
          Тайлбар
          <input value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} placeholder="НӨАТ, баталгаа, хүргэлт" className={control} />
        </label>
        <button type="button" onClick={add} className="col-span-2 min-h-12 rounded-[10px] bg-navy px-5 font-semibold text-white md:col-span-1">
          Нэмэх
        </button>
        {draftError && <p className="col-span-full text-sm font-semibold text-[#c62828]">{draftError}</p>}
      </div>

      <label className="flex flex-col gap-2 text-sm font-semibold">
        Сонгосон шалтгаан
        <textarea name="reason" rows={3} placeholder="Жишээ: хамгийн хямд, 5 хоногт нийлүүлнэ, 1 жилийн баталгаатай" className={cn(control, "resize-y py-3")} />
      </label>

      <div className="flex flex-wrap gap-3">
        <SubmitButton name="send" value="1" tone="ok">
          Гүйцэтгэх захиралд илгээх
        </SubmitButton>
        <SubmitButton name="send" value="0" tone="ghost">
          Зөвхөн хадгалах
        </SubmitButton>
      </div>
    </ActionForm>
  );
}
