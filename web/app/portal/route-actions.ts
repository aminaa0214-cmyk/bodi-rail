"use server";

import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/staff";

export type RouteInput = {
  route_no: string;
  heat_sheet_no: string;
  loco: string;
  customer: string;
  work_type: string;
  direction: string;
  /** "2026-12-01T22:30" (Улаанбаатарын цаг) */
  start_at: string;
  end_at: string;
  /** Табелийн дугаар ("427"). driver зөвхөн хүний нөөц; машинч бол өөрөө. */
  driver: string;
  assistant: string;
  apprentice1: string;
  apprentice2: string;
  instructor: string;
  fuel_route_no: string;
  fuel_received: string;
  fuel_handed: string;
  fuel_added: string;
  wagons: string;
  gross_weight: string;
  net_weight: string;
  /** Туулсан зай (км), чиглэлээс автоматаар */
  distance_km: string;
  note: string;
};

/** Сангийн алдааг ойлгомжтой болгоно (route_save-ийн мессеж монголоор ирнэ) */
function friendly(message: string, code?: string) {
  if (code === "PGRST202" || code === "42883" || /route_save|tabel_lookup|routes/.test(message)) {
    return "Маршрутын бүртгэл хараахан идэвхжээгүй байна (routes.sql ажиллуулаагүй). Хүний нөөцөд хандана уу.";
  }
  return message || "Хадгалж чадсангүй.";
}

const clean = (v: unknown, max = 100) => String(v ?? "").trim().slice(0, max);

export async function saveRoute(id: string | null, input: RouteInput): Promise<{ error: string } | { id: string }> {
  const { supabase } = await requireStaff();
  const p = Object.fromEntries(Object.entries(input).map(([k, v]) => [k, clean(v, k === "note" ? 500 : 100)]));
  const { data, error } = await supabase.rpc("route_save", { p_id: id, p });
  if (error) return { error: friendly(error.message, error.code) };
  revalidatePath("/portal", "layout");
  return { id: data as string };
}

export async function deleteRoute(id: string): Promise<{ error: string } | { ok: true }> {
  const { supabase } = await requireStaff();
  const { error } = await supabase.rpc("route_delete", { p_id: id });
  if (error) return { error: friendly(error.message, error.code) };
  revalidatePath("/portal", "layout");
  return { ok: true };
}

/** Табелийн дугаараар нэр, албан тушаал (маягт бичих үед) */
export async function lookupTabel(codes: string[]): Promise<Record<string, { name: string; position: string | null }>> {
  const { supabase } = await requireStaff();
  const list = [...new Set(codes.map((c) => clean(c, 10)).filter(Boolean))].slice(0, 10);
  if (!list.length) return {};
  const { data } = await supabase.rpc("tabel_lookup", { p_codes: list });
  return Object.fromEntries(((data ?? []) as { code: string; full_name: string; job_title: string | null }[]).map((r) => [r.code, { name: r.full_name, position: r.job_title }]));
}
