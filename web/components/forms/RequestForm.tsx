"use client";

import { useEffect, useState } from "react";
import { FormFieldset, FormGrid, SelectField, TextareaField, TextField, UnitField } from "@/components/forms/Field";
import { InquiryForm } from "@/components/forms/InquiryForm";
import { cn } from "@/lib/cn";
import { REQUEST_TOPICS, REQUEST_TOPIC_KEYS as TOPIC_KEYS, topicFromHash, type RequestTopic } from "@/lib/request-topics";

/** Нэгдсэн хүсэлтийн маягт (Худалдаа, Үйлчилгээ хуудас). Сэдвээс хамааран талбар өөрчлөгдөнө. */
type Props = {
  defaultTopic: RequestTopic;
  products: string[];
  rentals: string[];
  otherServices: string[];
};

export function RequestForm({ defaultTopic, products, rentals, otherServices }: Props) {
  const [topic, setTopic] = useState<RequestTopic>(defaultTopic);

  useEffect(() => {
    const sync = () => {
      const t = topicFromHash(window.location.hash);
      if (t) setTopic(t);
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  const { kind } = REQUEST_TOPICS[topic];

  return (
    <InquiryForm kind={kind} submitLabel={topic === "order" ? "Захиалга илгээх" : "Илгээх"}>
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 text-sm font-semibold">Хүсэлтийн төрөл</legend>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,150px),1fr))] gap-2">
          {TOPIC_KEYS.map((key) => {
            const t = REQUEST_TOPICS[key];
            const active = key === topic;
            return (
              <label
                key={key}
                className={cn(
                  "flex cursor-pointer flex-col gap-0.5 rounded-xl border px-4 py-3 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-blue",
                  active ? "border-blue bg-sky" : "border-line bg-white hover:border-blue",
                )}
              >
                <input type="radio" name="topic" value={key} checked={active} onChange={() => setTopic(key)} className="sr-only" />
                <span className={cn("text-sm font-bold", active ? "text-blue-dark" : "text-navy")}>{t.label}</span>
                <span className="text-xs text-muted">{t.hint}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {topic === "order" && (
        <>
          <FormFieldset legend="Маршрут">
            <div className="flex flex-wrap items-end gap-3">
              <TextField label="Хаанаас (ачих өртөө)" name="from" placeholder="Жишээ: Тавантолгой" required className="min-w-0 flex-[1_1_220px]" />
              <span aria-hidden="true" className="flex size-12 flex-none items-center justify-center rounded-full bg-sky text-xl text-blue-dark">
                →
              </span>
              <TextField label="Хаашаа (буулгах өртөө)" name="to" placeholder="Жишээ: Гашуунсухайт" required className="min-w-0 flex-[1_1_220px]" />
            </div>
          </FormFieldset>
          <FormFieldset legend="Ачааны мэдээлэл">
            <FormGrid>
              <SelectField label="Ачааны төрөл" name="cargo_type" options={["Нүүрс", "Хүдэр, баяжмал", "Барилгын материал", "Чингэлэгтэй ачаа", "Бусад"]} />
              <UnitField label="Ачааны хэмжээ" name="tonnes" unit="тонн" min={0} placeholder="0" required />
              <SelectField label="Вагоны төрөл" name="wagon_type" options={["Тавцант вагон", "Хагас вагон", "Чингэлэг", "Мэдэхгүй, зөвлөгөө хэрэгтэй"]} />
              <TextField label="Ачих огноо" name="date" type="date" />
              <SelectField label="Тээврийн давтамж" name="frequency" options={["Нэг удаагийн", "Сар бүр", "Тогтмол (урт хугацааны гэрээ)"]} />
            </FormGrid>
          </FormFieldset>
        </>
      )}

      {topic === "buy" && (
        <FormGrid>
          <SelectField label="Бүтээгдэхүүн" name="product" options={products} />
          <TextField label="Загвар, тоо ширхэг" name="quantity" />
        </FormGrid>
      )}
      {topic === "rent" && <SelectField label="Түрээслэх хөдлөх бүрэлдэхүүн" name="service" options={rentals} />}
      {topic === "other" && <SelectField label="Үйлчилгээ" name="service" options={otherServices} />}

      <FormFieldset legend="Холбоо барих">
        <FormGrid>
          <TextField label="Овог, нэр" name="name" required autoComplete="name" />
          <TextField label="Байгууллагын нэр" name="company" autoComplete="organization" />
          <TextField label="Утас" name="phone" type="tel" required autoComplete="tel" />
          <TextField label="И-мэйл" name="email" type="email" autoComplete="email" />
        </FormGrid>
      </FormFieldset>

      <TextareaField
        label={
          topic === "order"
            ? "Нэмэлт мэдээлэл (ачааны онцлог, савлагаа гэх мэт)"
            : topic === "rent"
              ? "Дэлгэрэнгүй (тоо ширхэг, хугацаа гэх мэт)"
              : "Нэмэлт мэдээлэл"
        }
        name="message"
        rows={3}
      />
    </InquiryForm>
  );
}
