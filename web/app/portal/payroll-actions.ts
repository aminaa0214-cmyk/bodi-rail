"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { portal } from "@/lib/areas";
import { alMonthLabel, buildLeavePay } from "@/lib/annual-leave";
import { workingYear } from "@/lib/leave";
import { INPUT_NUMBER_KEYS, PAY_RULES, payDefaults, defaultMonthFundDays, isMonth, monthEnd, type PayInputs, type PayRule } from "@/lib/payroll";
import { loadPayAccounts, loadPayMonth } from "@/lib/payroll-server";
import { requireHr, requireStaff } from "@/lib/staff";
import { todayUB } from "@/lib/timesheet";

/** Цалин бодолтын үйлдлүүд. Эрхийг RLS (pay_editor, цалингийн мэдээлэлд зөвхөн hr) болон pay_act функц эцэслэн шалгана. */

export type PayActionResult = { error: string } | undefined;

const str = (fd: FormData, name: string) => String(fd.get(name) ?? "").trim();
/** "1,234.5" эсвэл "1 234,5" → 1234.5; хоосон → null */
function numOrNull(v: string) {
  const s = v.replace(/[\s,]/g, "");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}
/** Хувь: "9.5" эсвэл "9.5%" → 0.095. 1-ээс бага бол аль хэдийн бутархай гэж үзнэ (0.095). */
function pctOrNull(v: string) {
  const n = numOrNull(v.replace("%", ""));
  if (n == null || Number.isNaN(n)) return n;
  return n >= 1 ? n / 100 : n;
}

async function requirePayEditor() {
  const ctx = await requireStaff();
  if (!ctx.has("accountant") && !ctx.has("hr")) redirect(portal());
  return ctx;
}

function done(path: string): never {
  revalidatePath("/portal", "layout");
  redirect(portal(path));
}

/** Шинэ сар нээх (ноорог). Фонд хоногийн санал = ажлын өдөр − баярын өдөр. */
export async function createPayMonth(formData: FormData): Promise<PayActionResult> {
  const { supabase } = await requirePayEditor();
  const ym = str(formData, "month"); // 2026-12
  const month = `${ym}-01`;
  if (!isMonth(month)) return { error: "Сараа сонгоно уу." };
  const { data: hol } = await supabase.from("ts_holidays").select("day");
  const fund = defaultMonthFundDays(month, new Set((hol ?? []).map((h) => h.day as string)));
  const { error } = await supabase.from("pay_months").insert({ month, fund_days: fund, ...payDefaults(month) });
  if (error) {
    if (error.message.includes("duplicate key")) return done(`/tsalin-bodolt/${month}`);
    return { error: `Сар нээж чадсангүй: ${error.message}` };
  }
  await recompute(supabase, month);
  done(`/tsalin-bodolt/${month}`);
}

export async function savePayMonthSettings(formData: FormData): Promise<PayActionResult> {
  const { supabase } = await requirePayEditor();
  const month = str(formData, "month");
  const fund_days = numOrNull(str(formData, "fund_days"));
  const shi_cap = numOrNull(str(formData, "shi_cap"));
  const field_rate = numOrNull(str(formData, "field_rate"));
  const meal_rate = numOrNull(str(formData, "meal_rate"));
  if (!isMonth(month)) return { error: "Сар буруу байна." };
  if (!fund_days || fund_days <= 0 || [shi_cap, field_rate, meal_rate].some((v) => v == null || Number.isNaN(v) || v < 0)) {
    return { error: "Тоон утгуудыг зөв бөглөнө үү." };
  }
  const { data, error } = await supabase
    .from("pay_months")
    .update({ fund_days, shi_cap, field_rate, meal_rate })
    .eq("month", month)
    .select("month");
  if (error) return { error: `Хадгалж чадсангүй: ${error.message}` };
  if (!data?.length) return { error: "Зөвхөн ноорог төлөвтэй сарын тохиргоог өөрчилнө." };
  await recompute(supabase, month);
  done(`/tsalin-bodolt/${month}`);
}

/** Нэг ажилтны сарын оролт (ээлжийн амралт, KPI, суутгал, цаг солих гэх мэт) */
export async function savePayInputs(formData: FormData): Promise<PayActionResult> {
  const { supabase } = await requirePayEditor();
  const month = str(formData, "month");
  const worker_id = str(formData, "worker_id");
  if (!isMonth(month) || !worker_id) return { error: "Сар, ажилтан буруу байна." };

  const inputs: PayInputs = {};
  for (const key of INPUT_NUMBER_KEYS) {
    const raw = str(formData, key);
    const v = key === "advance_pct" ? pctOrNull(raw) : numOrNull(raw);
    if (v == null) continue;
    if (Number.isNaN(v)) return { error: "Тоон талбарт зөвхөн тоо бичнэ үү." };
    inputs[key] = v;
  }
  const note = str(formData, "other_deduction_note");
  if (note) inputs.other_deduction_note = note.slice(0, 500);

  const { error } = await supabase.from("pay_items").upsert({ month, worker_id, inputs, updated_at: new Date().toISOString() });
  if (error) return { error: `Хадгалж чадсангүй (сар ноорог төлөвтэй байх ёстой): ${error.message}` };
  await recompute(supabase, month);
  done(`/tsalin-bodolt/${month}/${worker_id}`);
}

/**
 * Ээлжийн амралтын цалинг Excel-ийн AL_ хуудасны аргаар бодож (lib/annual-leave.ts buildLeavePay)
 * бодолтыг pay_leave_calcs-д хадгалаад "Ээлжийн амралтын мөнгө" оролтод оруулна. Дүнг сервер дээр дахин боддог.
 */
export async function saveLeavePay(formData: FormData): Promise<PayActionResult> {
  const { supabase } = await requirePayEditor();
  const month = str(formData, "month");
  const worker_id = str(formData, "worker_id");
  const requestId = str(formData, "request_id");
  const payDaysRaw = numOrNull(str(formData, "pay_days"));
  if (!isMonth(month) || !worker_id) return { error: "Сар, ажилтан буруу байна." };
  if (payDaysRaw == null || Number.isNaN(payDaysRaw) || payDaysRaw <= 0 || payDaysRaw > 60) return { error: "ЭА бодох хоногийг зөв бичнэ үү (1–60)." };

  const data = await loadPayMonth(supabase, month);
  if (!data.month || data.month.status !== "draft") return { error: "Зөвхөн ноорог төлөвтэй сард бодно." };
  const row = data.rows.find((r) => r.worker.id === worker_id);
  if (!row) return { error: "Ажилтан олдсонгүй." };

  const hiredOn = row.profile?.hired_on ?? null;
  const lp = await buildLeavePay(supabase, row.worker, month, row.live, { payDays: payDaysRaw, start: str(formData, "start") || null, hiredOn });
  if (lp.sumDays <= 0) return { error: "Бодолтод орох саруудад ажилласан хоног алга. Цалингийн мэдээллийг шалгана уу." };

  // Ажлын жил: зөвшөөрсөн өргөдлөөс, эс бөгөөс ажилд орсон өдрөөс
  let year = hiredOn ? workingYear(hiredOn, monthEnd(month)) : { from: "", to: "" };
  if (requestId) {
    const { data: req } = await supabase.from("leave_requests").select("year_from, year_to").eq("id", requestId).maybeSingle();
    if (req?.year_from) year = { from: req.year_from, to: req.year_to ?? "" };
  }

  const calc = {
    worker_id,
    month,
    kind: "leave",
    calc_date: todayUB(),
    position: row.worker.position,
    hired_on: hiredOn,
    work_year_from: year.from || null,
    work_year_to: year.to || null,
    insured_months: lp.served?.total ?? null,
    base_days: lp.ent?.base ?? null,
    extra_days: lp.ent?.extra ?? null,
    total_days: lp.ent?.total ?? null,
    pay_days: lp.payDays,
    months: lp.rows.map((r) => ({ label: alMonthLabel(r.month), pay: r.pay, days: r.days })),
    sum_pay: lp.sumPay,
    sum_days: lp.sumDays,
    daily: Math.round(lp.daily * 100) / 100,
    amount: lp.amount,
    paid: lp.amount,
    note: lp.missing.length ? `Цалингийн мэдээлэлгүй сар: ${lp.missing.map(alMonthLabel).join(", ")}` : null,
    source: "portal",
  };
  const { error: calcError } = await supabase.from("pay_leave_calcs").upsert(calc, { onConflict: "worker_id,month,kind" });
  if (calcError) return { error: `Бодолтыг хадгалж чадсангүй: ${calcError.message}` };

  const inputs = { ...((row.item?.inputs ?? {}) as PayInputs), annual_leave: lp.amount };
  const { error } = await supabase.from("pay_items").upsert({ month, worker_id, inputs, updated_at: new Date().toISOString() });
  if (error) return { error: `Цалинд оруулж чадсангүй: ${error.message}` };
  await recompute(supabase, month);
  done(`/tsalin-bodolt/${month}/${worker_id}`);
}

/** Бүх ажилтны цалинг одоогийн цаг бүртгэл, мэдээллээр бодож pay_items-д хадгална (оролтыг хэвээр нь). */
async function recompute(supabase: Awaited<ReturnType<typeof requireStaff>>["supabase"], month: string) {
  const data = await loadPayMonth(supabase, month);
  if (!data.month || data.month.status !== "draft") return { error: "Зөвхөн ноорог төлөвтэй сарыг дахин бодно." };
  const now = new Date().toISOString();
  const rows = data.rows.map((r) => ({
    month,
    worker_id: r.worker.id,
    inputs: r.item?.inputs ?? {},
    head: r.head,
    result: r.live,
    updated_at: now,
  }));
  if (!rows.length) return undefined;
  const { error } = await supabase.from("pay_items").upsert(rows);
  if (error) return { error: `Бодож хадгалж чадсангүй: ${error.message}` };
  return undefined;
}

export async function recomputePayMonth(formData: FormData): Promise<PayActionResult> {
  const { supabase } = await requirePayEditor();
  const month = str(formData, "month");
  if (!isMonth(month)) return { error: "Сар буруу байна." };
  const r = await recompute(supabase, month);
  if (r?.error) return r;
  done(`/tsalin-bodolt/${month}`);
}

/** Илгээх (нягтлан), батлах / буцаах (захирал), засварт нээх (нягтлан). Илгээхийн өмнө дахин бодно. */
export async function actPayMonth(formData: FormData): Promise<PayActionResult> {
  const { supabase } = await requireStaff();
  const month = str(formData, "month");
  const action = str(formData, "action");
  const note = str(formData, "note");
  if (!isMonth(month) || !["submit", "approve", "return", "reopen"].includes(action)) return { error: "Үйлдэл буруу байна." };
  if (action === "submit") {
    const r = await recompute(supabase, month);
    if (r?.error) return r;
  }
  const { error } = await supabase.rpc("pay_act", { p_month: month, p_action: action, p_note: note });
  if (error) return { error: error.message };
  done(`/tsalin-bodolt/${month}`);
}

export async function deletePayMonth(formData: FormData): Promise<PayActionResult> {
  const { supabase } = await requirePayEditor();
  const month = str(formData, "month");
  const { data, error } = await supabase.from("pay_months").delete().eq("month", month).eq("status", "draft").select("month");
  if (error) return { error: error.message };
  if (!data?.length) return { error: "Зөвхөн ноорог төлөвтэй сарыг устгана." };
  done("/tsalin-bodolt");
}

/**
 * Ажилтны цалингийн үндсэн мэдээлэл. Зөвхөн хүний нөөц засна.
 * Дансыг ажилтан өөрөө "Хувийн мэдээлэл"-д оруулна; ажилтан оруулаагүй үед л хүний нөөцийн оруулсан данс хадгалагдана.
 */
export async function savePayProfile(formData: FormData): Promise<PayActionResult> {
  const { supabase, me } = await requireHr();
  const worker_id = str(formData, "worker_id");
  if (!worker_id) return { error: "Ажилтан олдсонгүй." };

  const bySelf = (await loadPayAccounts(supabase)).get(worker_id)?.by_self ?? false;
  const bankFields: { bank?: string | null; account_no?: string | null } =
    !bySelf && formData.has("account_no") ? { bank: str(formData, "bank") || null, account_no: str(formData, "account_no") || null } : {};

  const money = (name: string) => numOrNull(str(formData, name)) ?? 0;
  const rate = (name: string) => pctOrNull(str(formData, name)) ?? 0;
  const rule = str(formData, "rule") as PayRule;
  const row = {
    worker_id,
    taxpayer_no: str(formData, "taxpayer_no") || null,
    ...bankFields,
    emp_code: str(formData, "emp_code") || null,
    grade: str(formData, "grade") || null,
    hired_on: str(formData, "hired_on") || null,
    base_salary: money("base_salary"),
    grade_pct: rate("grade_pct"),
    phone_limit: money("phone_limit"),
    ard: money("ard"),
    shi_emp: rate("shi_emp"),
    hi_emp: rate("hi_emp"),
    shi_er: rate("shi_er"),
    hi_er: rate("hi_er"),
    ui_er: rate("ui_er"),
    rule: rule in PAY_RULES ? rule : "normal",
    updated_at: new Date().toISOString(),
    updated_by: me.user_id,
  };
  const nums = [row.base_salary, row.grade_pct, row.phone_limit, row.ard, row.shi_emp, row.hi_emp, row.shi_er, row.hi_er, row.ui_er];
  if (nums.some((n) => Number.isNaN(n) || n < 0)) return { error: "Тоон талбарт зөвхөн эерэг тоо бичнэ үү." };
  if (!row.base_salary) return { error: "Үндсэн цалинг бөглөнө үү." };

  const { error } = await supabase.from("pay_profiles").upsert(row);
  if (error) return { error: `Хадгалж чадсангүй: ${error.message}` };
  done("/tsalin-bodolt/ajiltan?saved=1");
}
