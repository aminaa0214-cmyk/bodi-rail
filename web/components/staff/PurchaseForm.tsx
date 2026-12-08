"use client";

import { useState } from "react";
import { savePurchase } from "@/app/dotood/actions";
import { Grid, Input, Panel, Select, Textarea } from "@/components/admin/fields";
import { control } from "@/components/forms/Field";
import { ActionForm, SubmitButton } from "@/components/staff/ActionForm";
import { cn } from "@/lib/cn";
import { PURCHASE_TYPES, UNITS, URGENCY, type PurchaseItem, type PurchaseRow, type PurchaseType } from "@/lib/purchase";

const blank = (): PurchaseItem => ({ name: "", spec: "", qty: "", unit: UNITS[0] });

export function PurchaseForm({ initial }: { initial?: PurchaseRow }) {
  const [type, setType] = useState<PurchaseType>(initial?.type ?? "purchase");
  const [items, setItems] = useState<PurchaseItem[]>(initial?.items.length ? initial.items : [blank()]);
  const office = type === "office";

  const update = (i: number, patch: Partial<PurchaseItem>) => setItems((list) => list.map((it, k) => (k === i ? { ...it, ...patch } : it)));

  return (
    <ActionForm action={savePurchase}>
      <input type="hidden" name="id" value={initial?.id ?? ""} />
      <input type="hidden" name="items" value={JSON.stringify(items)} />

      <Panel title="Хүсэлтийн төрөл">
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,240px),1fr))] gap-3">
          {(Object.keys(PURCHASE_TYPES) as PurchaseType[]).map((key) => (
            <label
              key={key}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-[14px] border border-line p-4",
                type === key && "border-blue bg-sky",
              )}
            >
              <input type="radio" name="type" value={key} checked={type === key} onChange={() => setType(key)} className="mt-1 size-[18px] accent-blue" />
              <span className="flex flex-col">
                <b className="text-navy">{PURCHASE_TYPES[key].label}</b>
                <span className="text-sm text-muted">{PURCHASE_TYPES[key].hint}</span>
              </span>
            </label>
          ))}
        </div>
      </Panel>

      <Panel title="Ерөнхий мэдээлэл">
        <Grid>
          <Input
            label="Товч гарчиг"
            name="title"
            required
            full
            maxLength={150}
            defaultValue={initial?.title}
            placeholder={office ? "Жишээ: 12-р сарын бичиг хэргийн хангамж" : "Жишээ: Зүтгүүрийн тоормосны дэвсгэр солих"}
          />
          <Input
            label={office ? "Хэрэглэх хэлтэс, ажлын байр" : "Зориулалт (тоног төхөөрөмж, ажлын байр)"}
            name="purpose"
            defaultValue={initial?.purpose}
            placeholder={office ? "Жишээ: Санхүүгийн алба" : "Жишээ: ТЭМ2-045 зүтгүүр"}
          />
          <Input label="Шаардлагатай огноо" name="needed_by" type="date" defaultValue={initial?.needed_by} />
          <Select
            label="Яаралтай байдал"
            name="urgency"
            defaultValue={initial?.urgency ?? "normal"}
            options={Object.entries(URGENCY).map(([value, label]) => ({ value, label }))}
          />
        </Grid>
      </Panel>

      <Panel title="Авах зүйлсийн жагсаалт">
        <div className="flex flex-col gap-3">
          {items.map((it, i) => (
            <div key={i} className="grid grid-cols-[minmax(0,1fr)_88px_120px_44px] gap-2 md:grid-cols-[28px_minmax(0,2fr)_minmax(0,2fr)_88px_120px_44px] md:items-center">
              <span className="hidden text-center text-sm text-muted tabular-nums md:block">{i + 1}</span>
              <input
                aria-label="Барааны нэр"
                placeholder="Барааны нэр"
                value={it.name}
                onChange={(e) => update(i, { name: e.target.value })}
                className={cn(control, "col-span-full md:col-span-1")}
              />
              <input
                aria-label="Үзүүлэлт"
                placeholder="Загвар, хэмжээ, брэнд"
                value={it.spec ?? ""}
                onChange={(e) => update(i, { spec: e.target.value })}
                className={cn(control, "col-span-full md:col-span-1")}
              />
              <input
                aria-label="Тоо"
                placeholder="Тоо"
                type="number"
                min="0"
                step="any"
                inputMode="decimal"
                value={it.qty}
                onChange={(e) => update(i, { qty: e.target.value })}
                className={cn(control, "min-w-0")}
              />
              <select aria-label="Нэгж" value={it.unit} onChange={(e) => update(i, { unit: e.target.value })} className={cn(control, "min-w-0")}>
                {UNITS.map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </select>
              <button
                type="button"
                aria-label="Мөр хасах"
                disabled={items.length === 1}
                onClick={() => setItems((list) => list.filter((_, k) => k !== i))}
                className="min-h-12 rounded-[10px] border border-line text-lg text-muted disabled:opacity-30"
              >
                ×
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setItems((list) => [...list, blank()])}
            className="self-start rounded-[10px] border border-dashed border-line px-4 py-2 text-sm font-semibold text-blue-dark"
          >
            + Мөр нэмэх
          </button>
        </div>
      </Panel>

      <Panel>
        <Textarea label="Нэмэлт тайлбар" name="note" rows={3} defaultValue={initial?.note} />
      </Panel>

      <div>
        <SubmitButton>{initial ? "Засаад дахин илгээх" : office ? "Хүний нөөцөд илгээх" : "Ахлах инженерт илгээх"}</SubmitButton>
      </div>
    </ActionForm>
  );
}
