-- Маршрутын бүртгэл; шөнийн цагийг маршрутаас автоматаар бодно; табелийн дугаар (2026-12-18). Дахин ажиллуулж болно.
--
-- Дүрэм (хүний нөөцийн шийдвэр):
--   * Маршрутыг тухайн маршрутын МАШИНЧ өөрөө бүртгэнэ, бүх мэдээллийг үнэн зөв бөглөнө. Хамт явсан туслах машинч,
--     дагалдан, зааварлагчийг табелийн дугаараар (E000427 → "427") бичихэд нэр нь автоматаар гарна; тэдэнд тухайн
--     маршрутын цаг, шөнийн цаг автоматаар ижил ногдоно (өөрсдөө бүртгэхгүй).
--   * Шөнийн цагийг гараар оруулахгүй: 22:00–06:00-д орсон минут (Excel-ийн NightHours-тай ижил), lib/routes.ts.
--   * Машинч өөрийн маршрутыг тухайн сарын цалин илгээгдэх (review/approved) хүртэл засна, устгана. Хүний нөөц үргэлж засна.
--   * Нэг ажилтан давхцсан хоёр маршрутад орохгүй.
--   * Харах: хүний нөөц, нягтлан, захирал, багийн гишүүд, тэдний цагийг оруулдаг зааварлагч, батлагч (ts_can_view).
--   * Цаг нь Улаанбаатарын цагаар, цагийн бүсгүй (timestamp).

begin;

-- ---------- Табелийн дугаар ----------
alter table public.ts_workers add column if not exists tabel_no text;
do $$ begin
  alter table public.ts_workers add constraint ts_workers_tabel_no_fmt check (tabel_no ~ '^E[0-9]{6}$');
exception when duplicate_object then null; end $$;
create unique index if not exists ts_workers_tabel_no_uq on public.ts_workers (tabel_no);
comment on column public.ts_workers.tabel_no is 'Табелийн дугаар E000427. Маршрут дээр "427" гэж бичихэд энэ ажилтныг олно.';

-- "427", "E000427", "е427" → E000427 (тоо биш бол null)
create or replace function public.tabel_norm(p text) returns text language sql immutable set search_path = '' as $$
  select case when nullif(regexp_replace(coalesce(p, ''), '[^0-9]', '', 'g'), '') is null then null
              when length(regexp_replace(p, '[^0-9]', '', 'g')) > 6 then null
              else 'E' || lpad(regexp_replace(p, '[^0-9]', '', 'g'), 6, '0') end;
$$;

-- Табелийн дугаараар идэвхтэй ажилтны нэр (маршрутын маягтад). Зөвхөн нэр, албан тушаал.
create or replace function public.tabel_lookup(p_codes text[])
returns table (code text, worker_id uuid, full_name text, job_title text)
language sql stable security definer set search_path = '' as $$
  select c, w.id, w.full_name, w.position
    from unnest(p_codes) c
    join public.ts_workers w on w.tabel_no = public.tabel_norm(c) and w.is_active
   where public.is_staff();
$$;

-- ---------- Маршрут ----------
create table if not exists public.routes (
  id uuid primary key default gen_random_uuid(),
  route_no text not null check (char_length(trim(route_no)) between 1 and 40),
  heat_sheet_no text check (char_length(heat_sheet_no) <= 40),
  loco text check (char_length(loco) <= 40),
  customer text check (char_length(customer) <= 100),
  work_type text check (char_length(work_type) <= 40),
  direction text check (char_length(direction) <= 100),
  start_at timestamp not null,
  end_at timestamp not null,
  driver_id uuid references public.ts_workers(id) on delete set null,
  assistant_id uuid references public.ts_workers(id) on delete set null,
  apprentice1_id uuid references public.ts_workers(id) on delete set null,
  apprentice2_id uuid references public.ts_workers(id) on delete set null,
  instructor_id uuid references public.ts_workers(id) on delete set null,
  fuel_route_no text check (char_length(fuel_route_no) <= 40),
  fuel_received numeric check (fuel_received between 0 and 100000),
  fuel_handed numeric check (fuel_handed between 0 and 100000),
  fuel_added numeric check (fuel_added between 0 and 100000),
  wagons int check (wagons between 0 and 500),
  gross_weight numeric check (gross_weight between 0 and 100000),
  net_weight numeric check (net_weight between 0 and 100000),
  -- Туулсан зай (км): чиглэлээс автоматаар, засаж болно. Тонн·км = бохир жин × зай (машинчийн улирлын KPI)
  distance_km numeric check (distance_km between 0 and 3000),
  note text check (char_length(note) <= 500),
  source text not null default 'portal' check (source in ('portal', 'excel')),
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  updated_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_at > start_at),
  check (end_at - start_at <= interval '48 hours'),
  check (coalesce(driver_id, assistant_id, apprentice1_id, apprentice2_id, instructor_id) is not null)
);
comment on table public.routes is
  'Маршрутын бүртгэл (машинч бүртгэнэ). Шөнийн цаг = 22:00–06:00-д орсон минут, багийн гишүүн бүрт (lib/routes.ts).';

-- Өмнө нь ажиллуулсан бол шинэ багана
alter table public.routes add column if not exists distance_km numeric check (distance_km between 0 and 3000);

-- Excel-ээс дахин оруулахад давхардуулахгүй
create unique index if not exists routes_no_start_uq on public.routes (route_no, start_at);
create index if not exists routes_time_idx on public.routes (start_at, end_at);

alter table public.routes enable row level security;

drop policy if exists routes_select on public.routes;
create policy routes_select on public.routes for select to authenticated
  using (
    (select public.pay_staff())
    or public.ts_can_view(driver_id) or public.ts_can_view(assistant_id) or public.ts_can_view(apprentice1_id)
    or public.ts_can_view(apprentice2_id) or public.ts_can_view(instructor_id)
  );
-- Бичих нь зөвхөн route_save / route_delete-ээр (шалгалттай)
drop policy if exists routes_insert on public.routes;
drop policy if exists routes_update on public.routes;
drop policy if exists routes_delete on public.routes;
revoke all on public.routes from anon;
revoke insert, update, delete on public.routes from authenticated;
grant select on public.routes to authenticated;

-- Нэвтэрсэн хэрэглэгчийн идэвхтэй ажилтны мөр
create or replace function public.my_worker() returns public.ts_workers
language sql stable security definer set search_path = '' as $$
  select * from public.ts_workers where user_id = (select auth.uid()) and is_active order by created_at limit 1;
$$;

-- Машинч мөн эсэх (туслах машинч биш): албан тушаалд "машин" орсон, "туслах" ороогүй
create or replace function public.route_is_driver(p_position text) returns boolean language sql immutable set search_path = '' as $$
  select coalesce(p_position, '') ~* 'машин' and coalesce(p_position, '') !~* 'туслах';
$$;

-- Машинч засах боломжтой эсэх: тухайн сарын цалин илгээгдээгүй
create or replace function public.route_month_open(p_at timestamp) returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.pay_months m where m.month = date_trunc('month', p_at)::date and m.status <> 'draft');
$$;

/**
 * Маршрут хадгалах (p_id null бол шинэ). p: route_no, heat_sheet_no, loco, customer, work_type, direction, start_at, end_at,
 * driver (зөвхөн хүний нөөц; машинч бол өөрөө), assistant, apprentice1, apprentice2, instructor (табелийн дугаар),
 * fuel_route_no, fuel_received, fuel_handed, fuel_added, wagons, gross_weight, net_weight, distance_km, note.
 */
create or replace function public.route_save(p_id uuid, p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  hr boolean := public.has_role('hr');
  me public.ts_workers := public.my_worker();
  old public.routes;
  v_start timestamp;
  v_end timestamp;
  v_crew uuid[] := '{}';
  v_ids jsonb := '{}';
  k text;
  w public.ts_workers;
  v_id uuid;
  clash text;
  ub_now timestamp := now() at time zone 'Asia/Ulaanbaatar';
begin
  if not public.is_staff() then raise exception 'Эрх алга.'; end if;
  if p_id is not null then
    select * into old from public.routes where id = p_id for update;
    if not found then raise exception 'Маршрут олдсонгүй.'; end if;
    if not hr then
      if me.id is null or old.driver_id is distinct from me.id then raise exception 'Зөвхөн өөрийн бүртгэсэн маршрутыг засна.'; end if;
      if not public.route_month_open(old.start_at) then raise exception 'Энэ сарын цалин илгээгдсэн тул маршрутыг засах боломжгүй. Хүний нөөцөд хандана уу.'; end if;
    end if;
  end if;
  if not hr then
    if me.id is null then raise exception 'Таны бүртгэл цаг бүртгэлийн ажилтантай холбогдоогүй байна. Хүний нөөцөд хандана уу.'; end if;
    if not public.route_is_driver(me.position) then raise exception 'Маршрутыг зөвхөн машинч бүртгэнэ.'; end if;
  end if;

  -- Заавал бөглөх
  if coalesce(trim(p->>'route_no'), '') = '' then raise exception 'Маршрутын дугаарыг бичнэ үү.'; end if;
  if coalesce(trim(p->>'loco'), '') = '' then raise exception 'Зүтгүүрийг сонгоно уу.'; end if;
  if coalesce(trim(p->>'customer'), '') = '' then raise exception 'Харилцагчийг бичнэ үү.'; end if;
  if coalesce(trim(p->>'work_type'), '') = '' then raise exception 'Ажлын төрлийг сонгоно уу.'; end if;
  begin
    v_start := (p->>'start_at')::timestamp;
    v_end := (p->>'end_at')::timestamp;
  exception when others then raise exception 'Ажилд ирсэн, ажил дууссан цагийг зөв бичнэ үү.'; end;
  if v_start is null or v_end is null then raise exception 'Ажилд ирсэн, ажил дууссан цагийг бичнэ үү.'; end if;
  if v_end <= v_start then raise exception 'Ажил дууссан цаг ажилд ирсэн цагаас хойш байх ёстой.'; end if;
  if v_end - v_start > interval '48 hours' then raise exception 'Маршрут 48 цагаас урт байж болохгүй. Огноогоо шалгана уу.'; end if;
  if v_end > ub_now + interval '30 minutes' then raise exception 'Дуусаагүй маршрутыг бүртгэхгүй: ажил дууссан цаг ирээдүйд байна.'; end if;
  if not hr and not (public.route_month_open(v_start) and public.route_month_open(v_end)) then
    raise exception 'Энэ сарын цалин илгээгдсэн тул тухайн сард маршрут нэмэх, өөрчлөх боломжгүй. Хүний нөөцөд хандана уу.';
  end if;
  if (p->>'work_type') <> 'Сулаар' and (nullif(p->>'fuel_received', '') is null or nullif(p->>'fuel_handed', '') is null) then
    raise exception 'Хүлээн авсан, хүлээлгэн өгсөн түлшийг бичнэ үү.';
  end if;
  -- Тээвэр: тонн·км (KPI) бодогдохын тулд чиглэл, зай, жин заавал
  if (p->>'work_type') = 'Тээвэр' and (coalesce(trim(p->>'direction'), '') = '' or nullif(p->>'distance_km', '') is null or nullif(p->>'gross_weight', '') is null) then
    raise exception 'Тээврийн маршрутад чиглэл, туулсан зай, бохир жинг бичнэ үү.';
  end if;

  -- Баг: табелийн дугаараар
  if not hr then
    v_ids := jsonb_build_object('driver_id', me.id);
  elsif coalesce(trim(p->>'driver'), '') <> '' then
    select * into w from public.ts_workers where tabel_no = public.tabel_norm(p->>'driver');
    if not found then raise exception 'Машинчийн табель № % олдсонгүй.', p->>'driver'; end if;
    v_ids := jsonb_build_object('driver_id', w.id);
  else
    raise exception 'Машинчийн табелийн дугаарыг бичнэ үү.';
  end if;
  foreach k in array array['assistant', 'apprentice1', 'apprentice2', 'instructor'] loop
    if coalesce(trim(p->>k), '') <> '' then
      select * into w from public.ts_workers where tabel_no = public.tabel_norm(p->>k) and is_active;
      if not found then raise exception 'Табель № % олдсонгүй.', p->>k; end if;
      v_ids := v_ids || jsonb_build_object(k || '_id', w.id);
    end if;
  end loop;
  select array_agg(value::uuid) into v_crew from jsonb_each_text(v_ids);
  if (select count(distinct x) from unnest(v_crew) x) <> cardinality(v_crew) then
    raise exception 'Нэг хүнийг багт хоёр удаа бичсэн байна.';
  end if;

  -- Давхцал: багийн гишүүн өөр маршрутад тэр үед бүртгэгдсэн эсэх
  select r.route_no || ' (' || to_char(r.start_at, 'MM.DD HH24:MI') || '–' || to_char(r.end_at, 'MM.DD HH24:MI') || ')' into clash
    from public.routes r
   where r.id is distinct from p_id and r.start_at < v_end and r.end_at > v_start
     and array[r.driver_id, r.assistant_id, r.apprentice1_id, r.apprentice2_id, r.instructor_id] && v_crew
   limit 1;
  if clash is not null then raise exception 'Багийн гишүүн энэ хугацаанд өөр маршрутад бүртгэгдсэн байна: %.', clash; end if;

  if p_id is null then
    insert into public.routes (route_no, start_at, end_at, driver_id) values (trim(p->>'route_no'), v_start, v_end, (v_ids->>'driver_id')::uuid)
      returning id into v_id;
  else
    v_id := p_id;
  end if;
  update public.routes set
    route_no = trim(p->>'route_no'),
    heat_sheet_no = nullif(trim(coalesce(p->>'heat_sheet_no', '')), ''),
    loco = trim(p->>'loco'),
    customer = trim(p->>'customer'),
    work_type = trim(p->>'work_type'),
    direction = nullif(trim(coalesce(p->>'direction', '')), ''),
    start_at = v_start,
    end_at = v_end,
    driver_id = (v_ids->>'driver_id')::uuid,
    assistant_id = (v_ids->>'assistant_id')::uuid,
    apprentice1_id = (v_ids->>'apprentice1_id')::uuid,
    apprentice2_id = (v_ids->>'apprentice2_id')::uuid,
    instructor_id = (v_ids->>'instructor_id')::uuid,
    fuel_route_no = nullif(trim(coalesce(p->>'fuel_route_no', '')), ''),
    fuel_received = nullif(p->>'fuel_received', '')::numeric,
    fuel_handed = nullif(p->>'fuel_handed', '')::numeric,
    fuel_added = nullif(p->>'fuel_added', '')::numeric,
    wagons = nullif(p->>'wagons', '')::int,
    gross_weight = nullif(p->>'gross_weight', '')::numeric,
    net_weight = nullif(p->>'net_weight', '')::numeric,
    distance_km = nullif(p->>'distance_km', '')::numeric,
    note = nullif(left(trim(coalesce(p->>'note', '')), 500), ''),
    updated_by = auth.uid(),
    updated_at = now()
  where id = v_id;
  return v_id;
exception
  when unique_violation then raise exception 'Ийм дугаартай, ижил цагт эхэлсэн маршрут бүртгэгдсэн байна.';
  when invalid_text_representation or numeric_value_out_of_range then raise exception 'Тоон талбаруудыг (түлш, жин, вагон) зөв бичнэ үү.';
  when check_violation then raise exception 'Утга зөвшөөрөгдөх хязгаараас гарсан байна (түлш, жин, вагон, хугацаа).';
end $$;

create or replace function public.route_delete(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.routes; me public.ts_workers := public.my_worker();
begin
  select * into r from public.routes where id = p_id for update;
  if not found then raise exception 'Маршрут олдсонгүй.'; end if;
  if not public.has_role('hr') then
    if me.id is null or r.driver_id is distinct from me.id then raise exception 'Зөвхөн өөрийн бүртгэсэн маршрутыг устгана.'; end if;
    if not public.route_month_open(r.start_at) then raise exception 'Энэ сарын цалин илгээгдсэн тул устгах боломжгүй.'; end if;
  end if;
  delete from public.routes where id = p_id;
end $$;

revoke execute on function public.tabel_lookup(text[]), public.my_worker(), public.route_month_open(timestamp),
  public.route_save(uuid, jsonb), public.route_delete(uuid) from public, anon;
grant execute on function public.tabel_lookup(text[]), public.my_worker(), public.route_month_open(timestamp),
  public.route_save(uuid, jsonb), public.route_delete(uuid) to authenticated;

commit;
