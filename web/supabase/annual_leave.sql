-- Ээлжийн амралт: улсад ажилласан хугацаа (НДШ лавлагаанаас), хөдөлмөрийн нөхцөл, ээлжийн амралтын цалингийн бодолт.
-- Supabase SQL Editor дээр нэг удаа ажиллуулна. Дахин ажиллуулахад аюулгүй. Одоо байгаа өгөгдөлд хүрэхгүй.
--
-- Хууль: Хөдөлмөрийн тухай хуулийн 99 дүгээр зүйл; ХНХ сайдын 2021 оны А/191 тушаалаар баталсан
-- "Ээлжийн амралт олгох, ээлжийн амралтын цалин тооцох журам"-ын 2.13 (нэмэгдэл амралтын хүснэгт).

begin;

-- 1. Ажилтны ажилласан хугацаа, хөдөлмөрийн нөхцөл ------------------------------------------------
create table if not exists public.ts_worker_service (
  worker_id uuid primary key references public.ts_workers(id) on delete cascade,
  condition text not null default 'normal' check (condition in ('normal', 'abnormal')),
  base_days numeric not null default 15 check (base_days > 0 and base_days <= 60),
  insured_months int check (insured_months >= 0),
  voluntary_months int check (voluntary_months >= 0),
  statement_date date,
  first_ym text,
  last_ym text,
  history jsonb not null default '[]'::jsonb,
  uploaded_by uuid references auth.users(id) on delete set null,
  uploaded_by_self boolean not null default false,
  uploaded_at timestamptz,
  updated_at timestamptz not null default now()
);
comment on table public.ts_worker_service is
  'Ээлжийн амралтын эрх. condition: normal = хөдөлмөрийн хэвийн, abnormal = хэвийн бус нөхцөл. base_days: үндсэн амралт (хуулиар 15, 18 нас хүрээгүй/хөгжлийн бэрхшээлтэй бол 20). insured_months: НДШ лавлагаанаас ажил олгогч шимтгэл төлсөн давхардаагүй сар (сайн дурын даатгалгүй). history: ажил олгогч бүрийн хугацаа.';

alter table public.ts_worker_service enable row level security;

drop policy if exists "ts_worker_service: read" on public.ts_worker_service;
create policy "ts_worker_service: read" on public.ts_worker_service for select to authenticated
  using (
    (select public.pay_staff())
    or exists (select 1 from public.ts_workers w where w.id = ts_worker_service.worker_id and w.user_id = (select auth.uid()))
  );
-- Нөхцөл, үндсэн хоног, сарын тоог зөвхөн хүний нөөц засна. Лавлагааг ts_service_upload()-аар оруулна.
drop policy if exists "ts_worker_service: hr write" on public.ts_worker_service;
create policy "ts_worker_service: hr write" on public.ts_worker_service for all to authenticated
  using ((select public.has_role('hr'))) with check ((select public.has_role('hr')));

grant select, insert, update, delete on public.ts_worker_service to authenticated;

-- НДШ лавлагааг ажилтан өөрөө эсвэл хүний нөөц оруулна. Лавлагааны регистр ажилтны регистртэй таарах ёстой.
-- Хөдөлмөрийн нөхцөл, үндсэн хоногт хүрэхгүй.
create or replace function public.ts_service_upload(
  p_worker uuid, p_register text, p_months int, p_voluntary int, p_date date, p_first text, p_last text, p_history jsonb
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_hr boolean := public.has_role('hr');
  v_reg text;
begin
  if not public.is_staff() then raise exception 'Нэвтэрнэ үү.'; end if;
  if not v_hr and not exists (select 1 from public.ts_workers w where w.id = p_worker and w.user_id = (select auth.uid())) then
    raise exception 'Зөвхөн өөрийн лавлагааг оруулна.';
  end if;
  select upper(trim(register_no)) into v_reg from public.ts_worker_private where worker_id = p_worker;
  if coalesce(v_reg, '') = '' then
    raise exception 'Ажилтны регистрийн дугаар бүртгэгдээгүй байна. Хүний нөөцөд хандана уу.';
  end if;
  if v_reg <> upper(trim(coalesce(p_register, ''))) then
    raise exception 'Лавлагааны регистрийн дугаар ажилтны регистртэй таарахгүй байна.';
  end if;
  if p_months is null or p_months < 0 or p_months > 900 then raise exception 'Сарын тоо буруу байна.'; end if;

  insert into public.ts_worker_service as s
    (worker_id, insured_months, voluntary_months, statement_date, first_ym, last_ym, history, uploaded_by, uploaded_by_self, uploaded_at, updated_at)
  values (p_worker, p_months, coalesce(p_voluntary, 0), p_date, p_first, p_last, coalesce(p_history, '[]'::jsonb), (select auth.uid()), not v_hr, now(), now())
  on conflict (worker_id) do update set
    insured_months = excluded.insured_months, voluntary_months = excluded.voluntary_months, statement_date = excluded.statement_date,
    first_ym = excluded.first_ym, last_ym = excluded.last_ym, history = excluded.history,
    uploaded_by = excluded.uploaded_by, uploaded_by_self = excluded.uploaded_by_self, uploaded_at = excluded.uploaded_at, updated_at = now();
end $$;

revoke execute on function public.ts_service_upload(uuid, text, int, int, date, text, text, jsonb) from public, anon;
grant execute on function public.ts_service_upload(uuid, text, int, int, date, text, text, jsonb) to authenticated;

-- 2. Ээлжийн амралтын цалингийн бодолт -------------------------------------------------------------
create table if not exists public.pay_leave_calcs (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references public.ts_workers(id) on delete cascade,
  month date not null,
  kind text not null default 'leave' check (kind in ('leave', 'settlement')),
  calc_date date,
  position text,
  hired_on date,
  work_year_from date,
  work_year_to date,
  insured_months numeric,
  base_days numeric,
  extra_days numeric,
  total_days numeric,
  pay_days numeric,
  months jsonb not null default '[]'::jsonb,
  sum_pay numeric,
  sum_days numeric,
  daily numeric,
  amount numeric not null,
  paid numeric,
  note text,
  source text not null default 'excel' check (source in ('excel', 'portal')),
  created_at timestamptz not null default now(),
  unique (worker_id, month, kind)
);
comment on table public.pay_leave_calcs is
  'Ээлжийн амралтын цалингийн бодолт. month: олгосон цалингийн сар. kind: leave = ээлжийн амралт, settlement = ажлаас гарах үеийн тооцоо. months: [{label, pay, days}] өмнөх саруудын цалин, ажилласан хоног. amount: бодогдсон дүн. paid: цалингийн хуудсанд орсон дүн (null = ороогүй).';
create index if not exists pay_leave_calcs_worker_idx on public.pay_leave_calcs (worker_id, month desc);

alter table public.pay_leave_calcs enable row level security;

drop policy if exists "pay_leave_calcs: read" on public.pay_leave_calcs;
create policy "pay_leave_calcs: read" on public.pay_leave_calcs for select to authenticated
  using (
    (select public.pay_staff())
    or exists (select 1 from public.ts_workers w where w.id = pay_leave_calcs.worker_id and w.user_id = (select auth.uid()))
  );
drop policy if exists "pay_leave_calcs: write" on public.pay_leave_calcs;
create policy "pay_leave_calcs: write" on public.pay_leave_calcs for all to authenticated
  using ((select public.pay_editor())) with check ((select public.pay_editor()));

grant select, insert, update, delete on public.pay_leave_calcs to authenticated;

commit;
