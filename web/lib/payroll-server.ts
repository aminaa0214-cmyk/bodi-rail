import type { SupabaseClient } from "@supabase/supabase-js";
import {
  EMPTY_PROFILE,
  calcPay,
  childcarePay,
  monthEnd,
  type PayAccount,
  type PayInputs,
  type PayItem,
  type PayMonth,
  type PayProfile,
  type PayResult,
  type PayslipHead,
} from "@/lib/payroll";
import { mergeNight } from "@/lib/routes";
import { addDays, nightOf, onChildcare, summarize, type Days, type SchedReason, type SheetStatus, type Worker } from "@/lib/timesheet";
import { fundDays, loadPeriod } from "@/lib/timesheet-server";

/** Ажилтны мөрийн анхааруулга (цаг бүртгэл батлагдаагүй, цалингийн мэдээлэл алга гэх мэт) */
export type PayWarning = "no_profile" | "no_sheet" | "not_approved";

export const WARNINGS: Record<PayWarning, string> = {
  no_profile: "Цалингийн мэдээлэл бөглөөгүй",
  no_sheet: "Цаг бүртгэлийн хүснэгт алга",
  not_approved: "Цаг бүртгэл батлагдаагүй",
};

export type PayRow = {
  worker: Worker;
  profile: PayProfile | null;
  item: PayItem | null;
  head: PayslipHead;
  /** Одоогийн цаг бүртгэл, мэдээллээр бодсон дүн */
  live: PayResult;
  /** Сарын хоёр хагасын хүснэгтийн төлөв */
  halves: (SheetStatus | null)[];
  /** Хагас бүрийн хуваарь өөрчлөгдсөн шалтгаан (компанийн шийдвэр бол фонд хоног = тооцох хоног) */
  sched: ({ reason: SchedReason; note: string | null } | null)[];
  warnings: PayWarning[];
};

/**
 * Цалин орох данс, ажилтнаар: ажилтны өөрийн оруулсан данс, эс бөгөөс хүний нөөцийн оруулсан.
 * payroll_2_accounts.sql ажиллаагүй бол хоосон Map (тэр үед pay_profiles-ийн данс хэрэглэгдэнэ).
 */
export async function loadPayAccounts(supabase: SupabaseClient) {
  const { data } = await supabase.rpc("pay_accounts");
  return new Map(((data ?? []) as PayAccount[]).map((a) => [a.worker_id, a]));
}

/** Сарын цалин бодоход хэрэгтэй бүгдийг уншиж, ажилтан бүрийн цалинг одоогийн байдлаар бодно. */
export async function loadPayMonth(supabase: SupabaseClient, month: string) {
  const second = addDays(month, 15);
  const [{ data: monthRow }, { data: profiles }, { data: items }, { data: priv }, accountBy, first, rest] = await Promise.all([
    supabase.from("pay_months").select("*").eq("month", month).maybeSingle<PayMonth>(),
    supabase.from("pay_profiles").select("*"),
    supabase.from("pay_items").select("*").eq("month", month),
    supabase.from("ts_worker_private").select("worker_id, register_no"),
    loadPayAccounts(supabase),
    loadPeriod(supabase, month),
    loadPeriod(supabase, second),
  ]);

  const profileBy = new Map(((profiles ?? []) as PayProfile[]).map((p) => [p.worker_id, p]));
  const itemBy = new Map(((items ?? []) as PayItem[]).map((i) => [i.worker_id, i]));
  const registerBy = new Map(((priv ?? []) as { worker_id: string; register_no: string | null }[]).map((r) => [r.worker_id, r.register_no]));

  const rows: PayRow[] = [];
  if (!monthRow) return { month: null, rows, holidays: first.holidays, routesReady: first.routesReady };

  for (const w of first.workers) {
    const item = itemBy.get(w.id) ?? null;
    if (!w.is_active && !item) continue;
    const profile = profileBy.get(w.id) ?? null;
    const account = accountBy.get(w.id);
    const sheets = [first.sheets.get(w.id), rest.sheets.get(w.id)];
    const days: Days = { ...(sheets[0]?.days ?? {}), ...(sheets[1]?.days ?? {}) };
    // Шөнийн цаг: маршрутаас (маршрутгүй ажилтанд + гараар), сарын хоёр хагасын
    const night = nightOf(days, mergeNight(first.night.get(w.id), rest.night.get(w.id)), w.night_manual);
    const s = summarize(days, first.holidays, night);
    const half1 = summarize(sheets[0]?.days ?? {}, first.holidays, nightOf(sheets[0]?.days ?? {}, first.night.get(w.id), w.night_manual));
    const fund1 = fundDays(w, first, month);
    const fund2 = fundDays(w, rest, second);

    // Сар бүтэн хүүхэд асрах чөлөөтэй: цаг бүртгэл, цалингийн мэдээлэл шаардахгүй
    const childcare = onChildcare(w, month) && onChildcare(w, monthEnd(month));

    const warnings: PayWarning[] = [];
    if (!childcare) {
      if (!profile || !profile.base_salary) warnings.push("no_profile");
      if (!sheets[0] || !sheets[1]) warnings.push("no_sheet");
      else if (sheets.some((x) => x?.status !== "approved")) warnings.push("not_approved");
    }

    const live = childcare ? childcarePay(profile?.base_salary, Number(monthRow.fund_days) || 0, month) : calcPay({
      group: w.grp,
      schedule: w.schedule,
      profile: profile ?? EMPTY_PROFILE,
      settings: monthRow,
      hours: s,
      plannedDefault: fund1 + fund2,
      firstHalf: { counted: half1.counted, fund: fund1 },
      inputs: (item?.inputs ?? {}) as PayInputs,
    });

    rows.push({
      worker: w,
      profile,
      item,
      head: {
        name: w.full_name,
        position: w.position,
        group: w.grp,
        register_no: registerBy.get(w.id) ?? null,
        taxpayer_no: profile?.taxpayer_no ?? null,
        hired_on: profile?.hired_on ?? null,
        bank: account ? account.bank : (profile?.bank ?? null),
        account_no: account ? account.account_no : (profile?.account_no ?? null),
        emp_code: profile?.emp_code ?? null,
      },
      live,
      halves: sheets.map((x) => x?.status ?? null),
      sched: sheets.map((x) => (x?.sched_reason ? { reason: x.sched_reason, note: x.sched_note ?? null } : null)),
      warnings,
    });
  }

  return { month: monthRow, rows, holidays: first.holidays, routesReady: first.routesReady };
}

export type PayMonthData = Awaited<ReturnType<typeof loadPayMonth>>;

/** Харуулах дүн: ноорог үед одоогийн бодолт, илгээсэн/батлагдсан үед хадгалсан дүн */
export function shownResult(row: PayRow, month: PayMonth): PayResult {
  return month.status === "draft" ? row.live : ((row.item?.result as PayResult | null) ?? row.live);
}
export function shownHead(row: PayRow, month: PayMonth): PayslipHead {
  return month.status === "draft" ? row.head : ((row.item?.head as PayslipHead | null) ?? row.head);
}

export const sumBy = (rows: PayResult[], key: keyof PayResult) => rows.reduce((a, r) => a + (Number(r[key]) || 0), 0);
