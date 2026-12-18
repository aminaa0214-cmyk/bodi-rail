-- Улсад ажилласан хугацаа: гараар оруулах, 1990 оноос өмнөх хугацаа, ээлжийн амралтын өргөдөлд автоматаар бөглөх (2026-12-18).
-- annual_leave.sql-ийн дараа ажиллуулна. Дахин ажиллуулж болно. Одоо байгаа өгөгдөлд хүрэхгүй.
--
-- Улсад ажилласан хугацаа = НДШ лавлагааны сар (+ лавлагаанаас хойш манайд ажилласан сар) + 1990 оноос өмнөх сар.
--   source = 'pdf'    : e-Mongolia-гийн PDF лавлагааг уншсан (ts_service_upload)
--   source = 'manual' : хүний нөөц лавлагааны мэдээллийг баримтыг үндэслэн гараар оруулсан (manual_note-д баримт)
--   prior_months      : 1990 оноос өмнөх ажилласан хугацаа, хөдөлмөрийн болон НД-ын дэвтрээр (prior_note-д баримт). Зөвхөн хүний нөөц.
-- Тооцоо lib/annual-leave.ts-ийн currentMonths()-тэй ижил.

begin;

alter table public.ts_worker_service
  add column if not exists source text not null default 'pdf' check (source in ('pdf', 'manual')),
  add column if not exists manual_note text check (char_length(manual_note) <= 500),
  add column if not exists prior_months int not null default 0 check (prior_months between 0 and 600),
  add column if not exists prior_note text check (char_length(prior_note) <= 500);

comment on column public.ts_worker_service.source is 'pdf = e-Mongolia лавлагааг уншсан, manual = хүний нөөц баримтаар гараар оруулсан';
comment on column public.ts_worker_service.manual_note is 'Гараар оруулсан лавлагааны баримт (лавлагааны дугаар, огноо гэх мэт)';
comment on column public.ts_worker_service.prior_months is '1990 оноос өмнөх ажилласан сар (хөдөлмөрийн, НД-ын дэвтрээр). Улсад ажилласан хугацаанд нэмж тооцно.';
comment on column public.ts_worker_service.prior_note is '1990 оноос өмнөх хугацааны баримт (дэвтрийн дугаар, байгууллага гэх мэт)';

-- PDF лавлагаа оруулахад source = pdf болно. 1990 оноос өмнөх хугацаанд хүрэхгүй.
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
    (worker_id, insured_months, voluntary_months, statement_date, first_ym, last_ym, history, uploaded_by, uploaded_by_self, uploaded_at,
     source, manual_note, updated_at)
  values (p_worker, p_months, coalesce(p_voluntary, 0), p_date, p_first, p_last, coalesce(p_history, '[]'::jsonb), (select auth.uid()), not v_hr, now(),
          'pdf', null, now())
  on conflict (worker_id) do update set
    insured_months = excluded.insured_months, voluntary_months = excluded.voluntary_months, statement_date = excluded.statement_date,
    first_ym = excluded.first_ym, last_ym = excluded.last_ym, history = excluded.history,
    uploaded_by = excluded.uploaded_by, uploaded_by_self = excluded.uploaded_by_self, uploaded_at = excluded.uploaded_at,
    source = 'pdf', manual_note = null, updated_at = now();
end $$;

-- Улсад ажилласан нийт сар (бүртгэлгүй бол null). Идэвхтэй ажилтанд лавлагааны сүүлийн сараас өмнөх сар хүртэл нэмж тооцно.
-- Зөвхөн доорх триггер дуудна (ажилтан бусдын мэдээллийг харахгүйн тулд эрх олгохгүй).
create or replace function public.ts_service_months(p_worker uuid) returns int language sql stable security definer set search_path = '' as $$
  select case
           when s.insured_months is null and coalesce(s.prior_months, 0) = 0 then null
           else coalesce(s.insured_months, 0) + coalesce(s.prior_months, 0)
                + case when s.insured_months is not null and w.is_active and s.last_ym ~ '^\d{4}-\d{2}$'
                       then greatest(0, (extract(year from d.t)::int * 12 + extract(month from d.t)::int - 2)
                                        - (split_part(s.last_ym, '-', 1)::int * 12 + split_part(s.last_ym, '-', 2)::int - 1))
                       else 0 end
         end
    from public.ts_worker_service s
    join public.ts_workers w on w.id = s.worker_id
   cross join lateral (select (now() at time zone 'Asia/Ulaanbaatar')::date as t) d
   where s.worker_id = p_worker
$$;
revoke execute on function public.ts_service_months(uuid) from public, anon, authenticated;

-- Ээлжийн амралтын өргөдөл: ажилтны бүртгэлтэй ажилласан хугацааг автоматаар бичнэ (ажилтны бичсэнийг дарна).
alter table public.leave_requests add column if not exists service_auto boolean not null default false;
comment on column public.leave_requests.service_auto is 'true = улсад ажилласан жилийг системийн бүртгэлээс (НДШ лавлагаа + 1990 оноос өмнөх) автоматаар бичсэн';

create or replace function public.leave_fill_service() returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_worker uuid;
  v_months int;
begin
  select id into v_worker from public.ts_workers where user_id = new.user_id;
  if v_worker is not null then v_months := public.ts_service_months(v_worker); end if;
  if v_months is not null then
    new.service_years := v_months / 12;
    new.service_months := v_months % 12;
    new.service_auto := true;
  else
    new.service_auto := false;
  end if;
  return new;
end $$;
revoke execute on function public.leave_fill_service() from public, anon, authenticated;

drop trigger if exists leave_fill_service on public.leave_requests;
create trigger leave_fill_service before insert on public.leave_requests
  for each row execute function public.leave_fill_service();

commit;
