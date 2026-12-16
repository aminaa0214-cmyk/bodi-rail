"use server";

import { revalidatePath } from "next/cache";
import type { Condition } from "@/lib/annual-leave";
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

/** Хүний нөөц: хөдөлмөрийн нөхцөл, үндсэн хоног, ажилласан сарыг гараар засна */
export async function saveService(formData: FormData): Promise<LeaveResult> {
  const { supabase, has } = await requireStaff();
  if (!has("hr")) return { error: "Зөвхөн хүний нөөц өөрчилнө." };
  const workerId = str(formData, "worker_id");
  const condition = str(formData, "condition") as Condition;
  if (!workerId) return { error: "Ажилтан олдсонгүй." };
  if (!(condition in CONDITIONS)) return { error: "Хөдөлмөрийн нөхцөлийг сонгоно уу." };
  const base = Number(str(formData, "base_days") || "15");
  if (!(base > 0 && base <= 60)) return { error: "Үндсэн амралтын хоног буруу байна." };
  const monthsRaw = str(formData, "insured_months");
  const months = monthsRaw === "" ? null : Number.parseInt(monthsRaw, 10);
  if (months !== null && !(months >= 0 && months <= 900)) return { error: "Ажилласан сарын тоо буруу байна." };

  const row: Record<string, unknown> = { worker_id: workerId, condition, base_days: base, updated_at: new Date().toISOString() };
  if (formData.has("insured_months")) row.insured_months = months;
  const { error } = await supabase.from("ts_worker_service").upsert(row, { onConflict: "worker_id" });
  if (error) return { error: error.message };
  refresh();
}
