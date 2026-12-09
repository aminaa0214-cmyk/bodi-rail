/**
 * Анкетын ноорог: бөглөсөн мэдээллийг зөвхөн хэрэглэгчийн өөрийн хөтөчид (localStorage) хадгалж,
 * хуудсыг дахин нээхэд сэргээнэ. Сервер рүү юу ч илгээхгүй.
 * Файл (хавсралт) хөтөч хадгалж чаддаггүй тул хадгалагдахгүй. Баталгаажуулалтын зөвшөөрлийг
 * хүн илгээх бүрдээ өөрөө тэмдэглэх ёстой тул мөн хадгалахгүй.
 */

const KEY = "bodi-rail:application-draft";
const VERSION = 1;
/** Хуучирсан ноорог автоматаар устана */
const MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;

export type DraftValues = Record<string, string | string[]>;

export type Draft = {
  step: number;
  values: DraftValues;
  /** Давтагддаг мөрийн тоо: { school: 2, job_official: 3 } */
  counts: Record<string, number>;
};

type Stored = Draft & { v: number; savedAt: number };

type FormControl = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

function controls(form: HTMLFormElement) {
  return Array.from(form.elements).filter(
    (el): el is FormControl =>
      (el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) && !!el.name,
  );
}

/** Маягтын одоогийн утгуудыг уншина. skip: хадгалахгүй талбарын нэрс */
export function readForm(form: HTMLFormElement, skip: ReadonlySet<string>): Omit<Draft, "step"> {
  const values: DraftValues = {};
  const counts: Record<string, number> = {};

  for (const el of controls(form)) {
    if (skip.has(el.name) || el.type === "file") continue;

    // Давтагддаг мөрийн нэр: school.0.name → school мөр 1+
    const row = /^([a-z_]+)\.(\d+)\./.exec(el.name);
    if (row) counts[row[1]] = Math.max(counts[row[1]] ?? 0, Number(row[2]) + 1);

    if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) {
      if (el.checked) values[el.name] = [...((values[el.name] as string[] | undefined) ?? []), el.value];
    } else if (el.value) {
      values[el.name] = el.value;
    }
  }
  return { values, counts };
}

/** Хадгалсан утгуудыг маягтад буцааж бөглөнө. skip: удирддаг (controlled) талбарууд */
export function fillForm(form: HTMLFormElement, values: DraftValues, skip: ReadonlySet<string>) {
  for (const el of controls(form)) {
    if (skip.has(el.name) || el.type === "file") continue;
    const value = values[el.name];
    if (el instanceof HTMLInputElement && (el.type === "checkbox" || el.type === "radio")) {
      el.checked = Array.isArray(value) && value.includes(el.value);
    } else if (typeof value === "string") {
      el.value = value;
    }
  }
}

export function saveDraft(draft: Draft) {
  try {
    if (Object.keys(draft.values).length === 0) {
      localStorage.removeItem(KEY);
      return;
    }
    const stored: Stored = { ...draft, v: VERSION, savedAt: Date.now() };
    localStorage.setItem(KEY, JSON.stringify(stored));
  } catch {
    // Хувийн горим, дүүрсэн санах ой: ноорог хадгалахгүй ч маягт ажиллана
  }
}

export function loadDraft(): Draft | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const stored = JSON.parse(raw) as Stored;
    if (stored.v !== VERSION || Date.now() - stored.savedAt > MAX_AGE_MS) {
      localStorage.removeItem(KEY);
      return null;
    }
    return { step: stored.step, values: stored.values, counts: stored.counts };
  } catch {
    return null;
  }
}

export function clearDraft() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}
