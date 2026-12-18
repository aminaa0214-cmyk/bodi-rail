"use server";

import { revalidatePath } from "next/cache";
import type { Condition, ServiceRow } from "@/lib/annual-leave";
import { CONDITIONS } from "@/lib/annual-leave";
import { readNdshStatement } from "@/lib/ndsh";
import { requireStaff } from "@/lib/staff";

export type LeaveResult = { error: string } | undefined;

const MAX_BYTES = 4 * 1024 * 1024;
const str = (fd: FormData, name: string) => String(fd.get(name) ?? "").trim();

function refresh() {
  revalidatePath("/portal", "layout");
}

/**
 * НДШ төлөлтийн лавлагааг (PDF) уншиж ажилласан сар, ажил олгогчийн түүхийг хадгална.
 * PDF өөрөө хадгалагдахгүй. Регистрийн дугаар таарч байгааг ts_service_upload() шалгана.
 */
export async function uploadNdsh(formData: FormData): Promise<LeaveResult> {
  const { supabase } = await requireStaff();
  const workerId = str(formData, "worker_id");
  const file = formData.get("file");
  if (!workerId) return { error: "Ажилтан олдсонгүй." };
  if (!(file instanceof File) || file.size === 0) return { error: "НДШ лавлагааны PDF файлаа сонгоно уу." };
  if (file.size > MAX_BYTES) return { error: "Файл 4 MB-аас том байна." };
  if (file.type && file.type !== "application/pdf") return { error: "PDF файл оруулна уу." };

  let summary;
  try {
    summary = await readNdshStatement(new Uint8Array(await file.arrayBuffer()));
  } catch (err) {
    const message = err instanceof Error && /лавлагаа/.test(err.message) ? err.message : "Лавлагааг уншиж чадсангүй. e-Mongolia-аас татсан PDF эсэхийг шалгана уу.";
    return { error: message };
  }
  if (!summary.registerNo) return { error: "Лавлагаанаас регистрийн дугаар олдсонгүй." };
  if (summary.rows === 0) return { error: "Лавлагаанаас шимтгэл төлөлтийн мөр олдсонгүй." };

  const { error } = await supabase.rpc("ts_service_upload", {
    p_worker: workerId,
    p_register: summary.registerNo,
    p_months: summary.insuredMonths,
    p_voluntary: summary.voluntaryMonths,
    p_date: summary.statementDate,
    p_first: summary.firstYm,
    p_last: summary.lastYm,
    p_history: summary.history,
  });
  if (error) return { error: error.message };
  refresh();
}

const intOrNull = (fd: FormData, name: string) => {
  const raw = str(fd, name);
  if (raw === "") return null;
  const n = Number(raw);
  return Number.isInteger(n) ? n : Number.NaN;
};

/**
 * Хүний нөөц: хөдөлмөрийн нөхцөл, үндсэн хоног; НДШ лавлагааны мэдээллийг баримтаар гараар оруулах;
 * 1990 оноос өмнөх ажилласан хугацаа (хөдөлмөрийн, НД-ын дэвтрээр). Гараар оруулсан бол баримтыг заавал бичнэ.
 */
export async function saveService(formData: FormData): Promise<LeaveResult> {
  const { supabase, has, me } = await requireStaff();
  if (!has("hr")) return { error: "Зөвхөн хүний нөөц өөрчилнө." };
  const workerId = str(formData, "worker_id");
  const condition = str(formData, "condition") as Condition;
  if (!workerId) return { error: "Ажилтан олдсонгүй." };
  if (!(condition in CONDITIONS)) return { error: "Хөдөлмөрийн нөхцөлийг сонгоно уу." };
  const base = Number(str(formData, "base_days") || "15");
  if (!(base > 0 && base <= 60)) return { error: "Үндсэн амралтын хоног буруу байна." };

  // НДШ лавлагааны мэдээлэл (гараар)
  const months = intOrNull(formData, "insured_months");
  if (months !== null && !(months >= 0 && months <= 900)) return { error: "Лавлагааны ажилласан сарын тоо буруу байна." };
  const statementDate = str(formData, "statement_date") || null;
  if (statementDate && !/^\d{4}-\d{2}-\d{2}$/.test(statementDate)) return { error: "Лавлагааны огноо буруу байна." };
  const lastYm = str(formData, "last_ym") || null;
  if (lastYm && !/^\d{4}-(0[1-9]|1[0-2])$/.test(lastYm)) return { error: "Сүүлд шимтгэл төлсөн сар буруу байна." };
  const manualNote = str(formData, "manual_note").slice(0, 500) || null;

  // 1990 оноос өмнөх хугацаа
  const priorY = intOrNull(formData, "prior_years") ?? 0;
  const priorM = intOrNull(formData, "prior_months") ?? 0;
  if (!(priorY >= 0 && priorY <= 50) || !(priorM >= 0 && priorM <= 11)) return { error: "1990 оноос өмнөх хугацаа буруу байна (жил 0–50, сар 0–11)." };
  const prior = priorY * 12 + priorM;
  const priorNote = str(formData, "prior_note").slice(0, 500) || null;
  if (prior > 0 && !priorNote) return { error: "1990 оноос өмнөх хугацааны баримтыг бичнэ үү (хөдөлмөрийн дэвтэр, НД-ын дэвтэр гэх мэт)." };

  const { data: old } = await supabase.from("ts_worker_service").select("*").eq("worker_id", workerId).maybeSingle<ServiceRow>();
  const statementChanged =
    months !== (old?.insured_months ?? null) || statementDate !== (old?.statement_date ?? null) || lastYm !== (old?.last_ym ?? null);
  const manual = statementChanged || old?.source === "manual";
  if (statementChanged && months !== null && !manualNote) {
    return { error: "Лавлагааны мэдээллийг гараар оруулсан баримтыг бичнэ үү (лавлагааны дугаар, огноо гэх мэт)." };
  }
  if (statementChanged && months !== null && !lastYm) {
    return { error: "Лавлагаанд сүүлд шимтгэл төлсөн сарыг бичнэ үү. Түүнээс хойших саруудыг автоматаар нэмж тооцно." };
  }

  const now = new Date().toISOString();
  const row: Record<string, unknown> = {
    worker_id: workerId,
    condition,
    base_days: base,
    prior_months: prior,
    prior_note: prior > 0 ? priorNote : null,
    updated_at: now,
  };
  if (statementChanged) {
    Object.assign(row, {
      insured_months: months,
      statement_date: statementDate,
      last_ym: lastYm,
      source: "manual",
      uploaded_by: me.user_id,
      uploaded_by_self: false,
      uploaded_at: now,
    });
  }
  if (manual) row.manual_note = months === null ? null : manualNote;

  const { error } = await supabase.from("ts_worker_service").upsert(row, { onConflict: "worker_id" });
  if (error) {
    return { error: /prior_months|manual_note|source/.test(error.message) ? "Өгөгдлийн санд service_manual.sql ажиллуулаагүй байна." : error.message };
  }
  refresh();
}
