"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { sendApplication } from "@/app/actions/send-application";
import type { Job } from "@/lib/data";
import { HONEYPOT_FIELD } from "@/lib/inquiry";
import {
  ACCEPT_ATTR,
  APPLICATION_STEPS,
  CONSENT_FIELDS,
  MAX_TOTAL_BYTES,
  MAX_TOTAL_LABEL,
  applicationFiles,
  applicationParts,
  groupFieldName,
  type ApplicationResult,
  type FieldDef,
  type GroupDef,
  type PartItem,
} from "@/lib/application";
import { clearDraft, fillForm, loadDraft, readForm, saveDraft, type DraftValues } from "@/lib/application-draft";
import { Button } from "@/components/ui/Button";
import { control } from "@/components/forms/Field";
import { cn } from "@/lib/cn";
import { compressImage } from "@/lib/compress-image";

/** Ажлын байрны картын "Анкет бөглөх" товч энэ event-ийг илгээж, албан тушаалыг сонгуулна. */
export const APPLY_EVENT = "bodi:apply";

const LAST_STEP = APPLICATION_STEPS.length - 1;

/** Ноорогт хадгалахгүй талбарууд: спам урхи, огноо, зөвшөөрөл (хүн илгээх бүрдээ өөрөө тэмдэглэнэ) */
const DRAFT_SKIP: ReadonlySet<string> = new Set([HONEYPOT_FIELD, "submitted_date", ...Object.keys(CONSENT_FIELDS)]);
/** React-аар удирддаг тул ноорог сэргээхэд state-ээр тавина */
const FILL_SKIP: ReadonlySet<string> = new Set([...DRAFT_SKIP, "position_1"]);

const invalid = "aria-[invalid=true]:border-[#c62828] aria-[invalid=true]:outline-2 aria-[invalid=true]:outline-[#c62828]/20";
const grid = "grid grid-cols-[repeat(auto-fit,minmax(min(100%,220px),1fr))] gap-x-5 gap-y-4";
const tightGrid = "grid grid-cols-[repeat(auto-fit,minmax(min(100%,180px),1fr))] gap-x-4 gap-y-3";
const subTitle = "mt-7 mb-3 text-[14px] font-bold text-navy";
const partBox = "min-w-0 rounded-card bg-white p-5 md:p-8";
const partLegend = "float-left mb-1 w-full border-b border-ph pb-5 text-xl font-extrabold text-navy";

function Req() {
  return <span className="text-[#c62828]"> *</span>;
}

function Hint({ children }: { children?: React.ReactNode }) {
  return children ? <small className="font-normal text-muted"> ({children})</small> : null;
}

type ControlProps = { field: FieldDef; name: string; required?: boolean; value?: string; onChange?: (v: string) => void };

function Control({ field, name, required = field.required, value, onChange }: ControlProps) {
  const common = {
    name,
    required,
    "aria-required": required || undefined,
    className: cn(control, invalid, "w-full"),
  };
  const controlled = value !== undefined ? { value, onChange: (e: React.ChangeEvent<HTMLSelectElement>) => onChange?.(e.target.value) } : {};

  if (field.type === "select") {
    return (
      <select {...common} {...controlled} defaultValue={value === undefined ? "" : undefined}>
        <option value="">{required ? "Сонгоно уу" : "—"}</option>
        {field.options?.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    );
  }
  if (field.type === "textarea") {
    return <textarea {...common} rows={field.rows ?? 3} className={cn(common.className, "resize-y py-3")} />;
  }
  return (
    <input
      {...common}
      type={field.type ?? "text"}
      placeholder={field.placeholder}
      pattern={field.pattern}
      autoComplete={field.autoComplete}
      min={field.type === "number" ? 0 : undefined}
      inputMode={field.inputMode ?? (field.name === "gpa" ? "decimal" : undefined)}
      maxLength={field.name === "driver_since" ? 4 : undefined}
    />
  );
}

function FieldBox({ field, children, required }: { field: FieldDef; children: React.ReactNode; required?: boolean }) {
  return (
    <label className={cn("flex min-w-0 flex-col gap-2 text-sm font-semibold", field.full && "col-span-full")}>
      <span>
        {field.label}
        <Hint>{field.hint}</Hint>
        {required && <Req />}
      </span>
      {children}
    </label>
  );
}

/**
 * "+ нэмэх" товчтой давтагддаг мөрүүд. count: ноорогоос сэргээх мөрийн тоо.
 * Маягтыг цэвэрлэх, ноорог сэргээхэд эцэг нь key-г сольж шинээр үүсгэнэ.
 */
function RepeatGroup({ group, count }: { group: GroupDef; count?: number }) {
  const min = group.min ?? 0;
  const max = group.max ?? 20;
  const initial = Math.min(max, Math.max(min, count ?? min));
  const nextId = useRef(initial);
  const [rows, setRows] = useState<number[]>(() => Array.from({ length: initial }, (_, i) => i));

  return (
    <div>
      <h4 className={subTitle}>
        {group.title}
        <Hint>{group.hint}</Hint>
      </h4>
      {rows.map((id, index) => (
        <div key={id} className="mb-3 rounded-xl border border-ph bg-soft p-4">
          <div className={tightGrid}>
            {group.fields.map((field) => (
              <FieldBox key={field.name} field={field}>
                <Control field={field} name={groupFieldName(group.key, index, field.name)} />
              </FieldBox>
            ))}
          </div>
          {rows.length > min && (
            <button
              type="button"
              onClick={() => setRows((r) => r.filter((x) => x !== id))}
              className="mt-3 min-h-9 rounded-lg border border-line bg-white px-3 text-[12px] font-semibold text-[#c62828]"
            >
              Устгах
            </button>
          )}
        </div>
      ))}
      {rows.length < max && (
        <button
          type="button"
          onClick={() => setRows((r) => [...r, nextId.current++])}
          className="min-h-11 rounded-[10px] border border-dashed border-blue-dark px-4 text-sm font-semibold text-blue-dark hover:bg-sky"
        >
          + {group.addLabel ?? "Нэмэх"}
        </button>
      )}
    </div>
  );
}

/** Алхмын явц: "Алхам 2/4 · Боловсрол, туршлага" + 4 хэсэгтэй шугам. Өмнөх алхам руу дарж буцаж болно. */
function Steps({ step, onSelect }: { step: number; onSelect: (i: number) => void }) {
  return (
    <nav aria-label="Анкетын алхмууд" className="rounded-card bg-white p-5 md:px-8">
      <p className="mb-3 text-sm font-semibold text-muted">
        Алхам {step + 1}/{APPLICATION_STEPS.length} · <span className="text-navy">{APPLICATION_STEPS[step]}</span>
      </p>
      <ol className="grid grid-cols-4 gap-2">
        {APPLICATION_STEPS.map((title, i) => (
          <li key={title}>
            <button
              type="button"
              onClick={() => onSelect(i)}
              disabled={i > step}
              aria-current={i === step ? "step" : undefined}
              className="flex w-full flex-col gap-2 text-left disabled:cursor-default"
            >
              <span className={cn("h-1.5 w-full rounded-full", i <= step ? "bg-blue" : "bg-ph")} />
              <span
                className={cn(
                  "hidden text-xs font-semibold md:block",
                  i === step ? "text-navy" : i < step ? "text-blue-dark" : "text-muted",
                )}
              >
                {i + 1}. {title}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function fieldLabel(el: Element) {
  const label = el.closest("label") ?? el.closest("fieldset");
  const text = label?.querySelector("span, legend")?.textContent ?? "Талбар";
  return text.replace("*", "").replace(/\(.*\)/, "").trim();
}

type JobOption = Pick<Job, "title" | "requiresDriverLicense" | "requiresRailDocuments">;

export function ApplicationForm({ jobs }: { jobs: JobOption[] }) {
  const formRef = useRef<HTMLFormElement>(null);
  const stepRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [step, setStep] = useState(0);
  const [position, setPosition] = useState("");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [today, setToday] = useState("");
  // resetKey солигдоход давтагддаг мөрүүд groupCounts-ийн тоогоор шинээр үүснэ
  const [resetKey, setResetKey] = useState(0);
  const [groupCounts, setGroupCounts] = useState<Record<string, number>>({});
  const [restored, setRestored] = useState(false);
  const [result, setResult] = useState<ApplicationResult>({ status: "idle" });
  const [pending, startTransition] = useTransition();
  const pendingValues = useRef<DraftValues | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const stepRef = useRef(step);

  const selectedJob = jobs.find((job) => job.title === position);
  const isDriver = selectedJob?.requiresDriverLicense ?? false;
  const isRail = selectedJob?.requiresRailDocuments ?? false;

  useEffect(() => {
    setToday(new Date().toISOString().slice(0, 10));
    const onApply = (e: Event) => {
      setPosition((e as CustomEvent<string>).detail);
      setStep(0);
    };
    window.addEventListener(APPLY_EVENT, onApply);

    // Өмнө бөглөж байсан ноорог байвал сэргээнэ
    const draft = loadDraft();
    if (draft) {
      pendingValues.current = draft.values;
      setGroupCounts(draft.counts);
      setPosition(typeof draft.values.position_1 === "string" ? draft.values.position_1 : "");
      setStep(Math.min(Math.max(draft.step, 0), LAST_STEP));
      setResetKey((k) => k + 1);
      setRestored(true);
    }
    return () => window.removeEventListener(APPLY_EVENT, onApply);
  }, []);

  // Давтагддаг мөрүүд ноорогийн тоогоор шинээр үүссэний дараа (resetKey > 0) утгуудыг бөглөнө
  useEffect(() => {
    const values = pendingValues.current;
    if (resetKey === 0 || !values || !formRef.current) return;
    pendingValues.current = null;
    fillForm(formRef.current, values, FILL_SKIP);
  }, [resetKey]);

  useEffect(() => () => {
    if (photoUrl) URL.revokeObjectURL(photoUrl);
  }, [photoUrl]);

  function scheduleSave() {
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      if (formRef.current) saveDraft({ step: stepRef.current, ...readForm(formRef.current, DRAFT_SKIP) });
    }, 500);
  }

  // Алхам солигдоход ноорогт алхмыг хадгална
  useEffect(() => {
    stepRef.current = step;
    scheduleSave();
    return () => clearTimeout(saveTimer.current);
  }, [step]);

  function goTo(next: number) {
    setResult({ status: "idle" });
    setStep(next);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function startOver() {
    clearDraft();
    formRef.current?.reset();
    setPosition("");
    setPhotoUrl(null);
    setGroupCounts({});
    setResetKey((k) => k + 1);
    setRestored(false);
    goTo(0);
  }

  /** Алдааг харуулж, тухайн талбар руу аваачна. Талбар өөр алхамд байвал тэр алхам руу шилжинэ. */
  function fail(message: string, el?: Element | null, atStep = step) {
    setResult({ status: "error", message });
    if (atStep !== step) setStep(atStep);
    if (el instanceof HTMLElement) {
      el.setAttribute("aria-invalid", "true");
      setTimeout(() => {
        el.focus();
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 0);
    }
  }

  /** Нэг алхмын заавал бөглөх талбаруудыг шалгана */
  function validateStep(i: number): boolean {
    const scope = stepRefs.current[i];
    if (!scope) return true;
    scope.querySelectorAll("[aria-invalid]").forEach((el) => el.removeAttribute("aria-invalid"));

    const el = scope.querySelector<HTMLInputElement>(":invalid:not(fieldset)");
    if (el) {
      if (el.name === "register_no" && el.value) fail("Регистрийн дугаар 2 үсэг, 8 тооноос бүрдэнэ (жишээ нь АА00000000).", el, i);
      else if (el.name === "driver_since" && el.value) fail("Жолооч болсон оноо 4 оронтой тоогоор бичнэ үү (жишээ нь 2015).", el, i);
      else if (el.type === "checkbox") fail("Баталгаажуулалтын хэсгийг зөвшөөрнө үү.", el, i);
      else if (el.type === "file") fail(`“${fieldLabel(el)}” файлыг хавсаргана уу.`, el, i);
      else fail(`“${fieldLabel(el)}” талбарыг зөв бөглөнө үү.`, el, i);
      return false;
    }
    const license = scope.querySelector('input[name="license_class"]');
    if (license && isDriver && !scope.querySelector('input[name="license_class"]:checked')) {
      fail(`“${position}” ажлын байранд жолооны үнэмлэхний ангиллаа сонгоно уу.`, license, i);
      return false;
    }
    return true;
  }

  function handleNext() {
    if (validateStep(step)) goTo(Math.min(step + 1, LAST_STEP));
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    // Enter дарахад сүүлийн алхмаас өмнө илгээхгүй, дараагийн алхам руу шилжинэ
    if (step < LAST_STEP) return handleNext();
    for (let i = 0; i <= LAST_STEP; i++) if (!validateStep(i)) return;

    const form = e.currentTarget;
    setResult({ status: "idle" });
    startTransition(async () => {
      const raw = new FormData(form);
      const data = new FormData();
      let total = 0;
      for (const [key, value] of raw.entries()) {
        if (value instanceof File) {
          if (value.size === 0) continue;
          const file = await compressImage(value);
          total += file.size;
          data.append(key, file);
        } else {
          data.append(key, value);
        }
      }
      if (total > MAX_TOTAL_BYTES) {
        setResult({
          status: "error",
          message: `Хавсралтын нийт хэмжээ ${MAX_TOTAL_LABEL}-аас их байна. PDF файлаа жижигрүүлэх эсвэл зураг хэлбэрээр хавсаргана уу.`,
        });
        return;
      }
      try {
        const res = await sendApplication(data);
        // Амжилттай бол ноорог, маягтыг цэвэрлээд 1-р алхам руу (мэдэгдэл дээд хэсэгт харагдана)
        if (res.status === "success") startOver();
        setResult(res);
      } catch {
        setResult({ status: "error", message: "Илгээхэд алдаа гарлаа. Файлын хэмжээ их байж магадгүй. Дахин оролдоно уу." });
      }
    });
  }

  function renderItem(item: PartItem, key: number) {
    if (item.kind === "group") {
      return <RepeatGroup key={`${item.group.key}-${resetKey}`} group={item.group} count={groupCounts[item.group.key]} />;
    }

    if (item.kind === "choice") {
      const required = item.choice.name === "license_class" && isDriver;
      return (
        <fieldset key={key} className="min-w-0">
          {item.title && (
            <legend className={subTitle}>
              {item.title}
              {required && <Req />}
            </legend>
          )}
          <div className="text-sm font-semibold">{item.choice.label}</div>
          <div className="flex flex-wrap gap-x-5 gap-y-2 pt-1 text-[14px]">
            {item.choice.options.map((option) => (
              <label key={option} className="inline-flex min-h-11 cursor-pointer items-center gap-2">
                <input type={item.choice.kind} name={item.choice.name} value={option} className="size-[18px] accent-blue" />
                {option}
              </label>
            ))}
          </div>
        </fieldset>
      );
    }

    return (
      <div key={key}>
        {item.title && (
          <h4 className={subTitle}>
            {item.title}
            <Hint>{item.hint}</Hint>
          </h4>
        )}
        <div className={cn(grid, !item.title && key > 0 && "mt-5")}>
          {item.fields.map((field) => {
            const required = field.required || (field.name === "driver_since" && isDriver);
            return (
              <FieldBox key={field.name} field={field} required={required}>
                {field.name === "position_1" ? (
                  <Control
                    field={{ ...field, options: jobs.map((job) => job.title) }}
                    name={field.name}
                    value={position}
                    onChange={setPosition}
                  />
                ) : (
                  <Control field={field} name={field.name} required={required} />
                )}
              </FieldBox>
            );
          })}
        </div>
      </div>
    );
  }

  const attachments = (
    <fieldset className={partBox}>
      <legend className={partLegend}>8. Хавсралт</legend>
      <div className="clear-both">
        <p className="mt-4 mb-4 text-sm text-muted">
          Зураг (JPG, PNG) эсвэл PDF файл хавсаргана. Нийт хэмжээ {MAX_TOTAL_LABEL}-аас ихгүй байна. Зургийг илгээхдээ
          автоматаар жижигрүүлнэ.
        </p>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,260px),1fr))] gap-5">
          {applicationFiles.map((file) => {
            const required = file.required === "always" || (file.required === "rail" && isRail);
            const input = (
              <input
                type="file"
                name={file.name}
                accept={file.imageOnly ? "image/jpeg,image/png" : ACCEPT_ATTR}
                multiple={file.multiple}
                required={required}
                className={cn(control, invalid, "w-full border-dashed bg-soft p-2.5")}
                onChange={
                  file.name === "photo"
                    ? (e) => {
                        const f = e.target.files?.[0];
                        setPhotoUrl(f ? URL.createObjectURL(f) : null);
                      }
                    : undefined
                }
              />
            );
            const label = (
              <span>
                {file.label}
                <Hint>{file.hint}</Hint>
                {required && <Req />}
              </span>
            );
            if (file.name !== "photo") {
              return (
                <label key={file.name} className="flex min-w-0 flex-col gap-2 text-sm font-semibold">
                  {label}
                  {input}
                </label>
              );
            }
            return (
              <div key={file.name} className="flex items-end gap-4">
                <div
                  aria-hidden="true"
                  className="flex h-[120px] w-[90px] flex-none items-center justify-center overflow-hidden rounded-lg border border-dashed border-line bg-soft text-center text-xs text-muted"
                >
                  {photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- хэрэглэгчийн сонгосон файлын урьдчилсан харагдац
                    <img src={photoUrl} alt="" className="size-full object-cover" />
                  ) : (
                    <span>
                      Цээж зураг
                      <br />
                      3×4
                    </span>
                  )}
                </div>
                <label className="flex min-w-0 flex-1 flex-col gap-2 text-sm font-semibold">
                  {label}
                  {input}
                </label>
              </div>
            );
          })}
        </div>
      </div>
    </fieldset>
  );

  const consent = (
    <fieldset className={partBox}>
      <legend className={partLegend}>Баталгаажуулалт</legend>
      <div className="clear-both flex flex-col gap-4 pt-4">
        {Object.entries(CONSENT_FIELDS).map(([name, text]) => (
          <label key={name} className="flex cursor-pointer items-start gap-3 text-[14px] leading-[1.6]">
            <input type="checkbox" name={name} required className={cn("mt-1 size-5 flex-none accent-blue", invalid)} />
            <span>
              {text}
              <Req />
            </span>
          </label>
        ))}
        <div className={grid}>
          <FieldBox field={{ name: "signature", label: "Өргөдөл гаргагчийн овог нэр (гарын үсгийн оронд)" }} required>
            <input name="signature" required className={cn(control, invalid, "w-full")} />
          </FieldBox>
          <FieldBox field={{ name: "submitted_date", label: "Өргөдөл гаргасан огноо" }}>
            <input name="submitted_date" type="date" value={today} readOnly className={cn(control, "w-full bg-soft")} />
          </FieldBox>
        </div>
      </div>
    </fieldset>
  );

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      onInput={(e) => {
        (e.target as HTMLElement).removeAttribute?.("aria-invalid");
        scheduleSave();
      }}
      noValidate
      className="flex scroll-mt-28 flex-col gap-5"
    >
      {/* Спам ботын урхи: хүнд харагдахгүй */}
      <div aria-hidden="true" className="absolute -left-[9999px] size-px overflow-hidden">
        <label>
          Вэбсайт
          <input type="text" name={HONEYPOT_FIELD} tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <Steps step={step} onSelect={goTo} />

      {result.status === "success" ? (
        <div role="status" className="rounded-card border border-[#bfe3cb] bg-[#eef9f2] px-5 py-4 text-[15px] font-semibold text-[#1b5e33]">
          {result.message}
        </div>
      ) : restored ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-[#bfe3cb] bg-[#eef9f2] px-5 py-4 text-sm text-[#1b5e33]">
          <span>Өмнө бөглөж байсан мэдээллийг тань сэргээлээ. Хавсралт файлаа дахин сонгоно уу.</span>
          <button type="button" onClick={startOver} className="min-h-11 font-semibold text-blue-dark underline">
            Шинээр эхлэх
          </button>
        </div>
      ) : (
        <p className="text-sm text-muted">
          Бөглөсөн мэдээлэл тань энэ төхөөрөмжийн хөтөчид түр хадгалагдах тул хуудсыг хаасан ч дараа нь үргэлжлүүлж болно.
        </p>
      )}

      {/* Бүх алхам DOM-д байх тул илгээхэд бүх талбар (файл ч) хамт явна; зөвхөн харагдах нь солигдоно */}
      {APPLICATION_STEPS.map((title, i) => (
        <div key={title} ref={(el) => void (stepRefs.current[i] = el)} hidden={i !== step} className="flex flex-col gap-5">
          {applicationParts
            .filter((part) => part.step === i)
            .map((part) => (
              <fieldset key={part.legend} className={partBox}>
                <legend className={partLegend}>{part.legend}</legend>
                <div className="clear-both">{part.items.map(renderItem)}</div>
              </fieldset>
            ))}
          {i === LAST_STEP && (
            <>
              {attachments}
              {consent}
            </>
          )}
        </div>
      ))}

      <div className="flex flex-wrap items-center justify-between gap-4">
        {/* Алдаа товчны хажууд; амжилттай илгээсэн мэдэгдэл маягтын дээд хэсэгт */}
        <p role="status" aria-live="polite" className="min-w-0 flex-[1_1_320px] text-[14px] font-semibold text-[#c62828]">
          {result.status === "error" && result.message}
        </p>
        <div className="flex flex-wrap gap-3">
          {step > 0 && (
            <button
              type="button"
              onClick={() => goTo(step - 1)}
              className="inline-flex min-h-12 items-center rounded-[10px] border border-line bg-white px-6 text-[15px] font-semibold text-navy"
            >
              ← Буцах
            </button>
          )}
          {step < LAST_STEP ? (
            <Button type="button" onClick={handleNext}>
              Үргэлжлүүлэх →
            </Button>
          ) : (
            <Button type="submit" disabled={pending}>
              {pending ? "Илгээж байна…" : "Анкет илгээх"}
            </Button>
          )}
        </div>
      </div>
    </form>
  );
}
