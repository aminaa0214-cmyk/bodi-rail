-- Цаг бүртгэл (/dotood/tsag): ажилтнууд, хагас сарын хүснэгт, батлах урсгал, мэдэгдэл.
-- Supabase → SQL Editor дээр нэг удаа ажиллуулна. Дахин ажиллуулахад алдаагүй.
--
-- Батлах урсгал: хүснэгтийг оруулагч (ажилтан өөрөө, хариуцсан зааварлагч эсвэл хүний нөөц) илгээнэ →
-- ts_workers.chain-д заасан үүргүүд дарааллаар нь батална. chain хоосон бол илгээмэгц батлагдана.
-- Батлагч бүр засах, батлах, буцаах эрхтэй. Хүний нөөц шөнийн цаг, ирсэн/явсан цаг, фонд хоногийг хэзээ ч засна.
-- Бүх бичилт ts_save, ts_act функцээр дамжина. Өөрчлөлт бүр ts_events-д хадгалагдана.

-- 1. Шинэ үүргүүд
alter table public.staff drop constraint if exists staff_roles_check;
alter table public.staff add constraint staff_roles_check
  check (roles <@ array['senior','procurement','ceo','hr','repair_engineer','transport_engineer']);
comment on table public.staff is 'Дотоод систем (/dotood)-д нэвтрэх ажилтнууд. roles: senior = ахлах инженер, procurement = худалдан авалтын ажилтан, ceo = гүйцэтгэх захирал, hr = хүний нөөц (ээлжийн амралт батлах, цаг бүртгэл), repair_engineer = зүтгүүрийн засварын инженер, transport_engineer = тээвэр зохион байгуулалтын инженер.';

-- 2. Ростерын багууд. anchor = багийн аль нэг "сайт руу ирэх" өдөр (14 хоног тутмын мягмар).
create table if not exists public.ts_crews (
  code text primary key check (code in ('site_a','site_b')),
  label text not null,
  anchor date not null
);
comment on table public.ts_crews is 'Ростерын багууд. Мөчлөг 28 хоног: ирэх (зам 8 цаг), 14 хоног сайт (11 цаг), буцах (зам 8 цаг), 12 хоног амралт.';
insert into public.ts_crews (code, label, anchor) values
  ('site_a', 'Сайт-A', '2026-12-01'),
  ('site_b', 'Сайт-Б', '2026-11-17')
on conflict (code) do nothing;

-- 3. Бүх нийтийн амралтын өдөр. Хүний нөөц жил бүр нэмнэ (Цагаан сар зэрэг сараар өөрчлөгддөг өдрүүд).
create table if not exists public.ts_holidays (
  day date primary key,
  name text not null
);
insert into public.ts_holidays (day, name) values
  ('2026-11-10', 'Бүх нийтийн амралтын өдөр'),
  ('2026-11-26', 'Тусгаар тогтнолын өдөр'),
  ('2026-12-29', 'Үндэсний эрх чөлөө, тусгаар тогтнолоо сэргээсний өдөр'),
  ('2027-01-01', 'Шинэ жил'),
  ('2027-03-08', 'Олон улсын эмэгтэйчүүдийн өдөр'),
  ('2027-06-01', 'Хүүхдийн баяр'),
  ('2027-07-11', 'Үндэсний их баяр наадам'),
  ('2027-07-12', 'Үндэсний их баяр наадам'),
  ('2027-07-13', 'Үндэсний их баяр наадам'),
  ('2027-07-14', 'Үндэсний их баяр наадам'),
  ('2027-07-15', 'Үндэсний их баяр наадам'),
  ('2027-11-26', 'Тусгаар тогтнолын өдөр'),
  ('2027-12-29', 'Үндэсний эрх чөлөө, тусгаар тогтнолоо сэргээсний өдөр')
on conflict (day) do nothing;

-- 4. Цаг бүртгэлийн ажилтнууд. Нэвтрэх эрхгүй (машинч гэх мэт) ажилтан ч энд бүртгэгдэнэ.
--    user_id нь /dotood-д нэвтэрдэг staff бүртгэлтэй холбоно.
create table if not exists public.ts_workers (
  id uuid primary key default gen_random_uuid(),
  sort_order integer not null default 0,
  full_name text not null check (char_length(full_name) <= 200),
  position text check (char_length(position) <= 200),
  grp text not null check (grp in ('office','site_a','site_b','contract')),
  schedule text not null default 'weekdays' check (schedule in ('weekdays','roster','mwf','none')),
  roster_anchor date,
  entry_by text not null default 'self' check (entry_by in ('self','instructor','hr')),
  instructor_id uuid references public.ts_workers(id) on delete set null,
  chain text[] not null default '{hr,ceo}' check (chain <@ array['hr','ceo','senior','repair_engineer','transport_engineer']),
  user_id uuid unique references public.staff(user_id) on delete set null,
  track_times boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
comment on table public.ts_workers is 'Цаг бүртгэлийн ажилтнууд. grp: office/site_a/site_b/contract. schedule: weekdays = ажлын өдөр 8 цаг, roster = 14/14, mwf = даваа/лхагва/баасан, none = гараар. roster_anchor хоосон бол ts_crews-ийн anchor. entry_by: self/instructor/hr. chain: батлах үүргүүд дарааллаар. track_times = ирсэн/явсан цагийг хүний нөөц оруулна (жолооч).';

-- Регистрийн дугаар: зөвхөн хүний нөөц, админ харна (Excel экспорт, цалин бодолтод)
create table if not exists public.ts_worker_private (
  worker_id uuid primary key references public.ts_workers(id) on delete cascade,
  register_no text check (char_length(register_no) <= 20)
);

-- 5. Хагас сарын хүснэгт. days: {"2026-12-01": {"t": "site", "h": 11, "n": 4.5, "in": "08:00", "out": "19:30"}}
create table if not exists public.ts_sheets (
  id uuid primary key default gen_random_uuid(),
  worker_id uuid not null references public.ts_workers(id) on delete cascade,
  period_start date not null check (extract(day from period_start) in (1, 16)),
  days jsonb not null default '{}'::jsonb check (jsonb_typeof(days) = 'object'),
  fund_days numeric(5,2),
  status text not null default 'draft' check (status in ('draft','review','returned','approved')),
  chain text[] not null default '{}',
  step integer not null default 0,
  step_since timestamptz,
  submitted_at timestamptz,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (worker_id, period_start)
);
comment on table public.ts_sheets is 'Ажилтны хагас сарын цаг бүртгэл. status: draft → review (chain[step]-ийн үүрэгтэй хүн хянана) → approved; буцаавал returned. chain нь илгээх үеийн хуулбар. fund_days хоосон бол автоматаар тооцно.';
create index if not exists ts_sheets_period_idx on public.ts_sheets (period_start, status);

create table if not exists public.ts_events (
  id bigint generated always as identity primary key,
  sheet_id uuid not null references public.ts_sheets(id) on delete cascade,
  at timestamptz not null default now(),
  actor uuid references auth.users(id),
  action text not null,
  note text,
  changes jsonb
);
create index if not exists ts_events_sheet_idx on public.ts_events (sheet_id, at);

-- 6. Порталын мэдэгдэл (цаг бүртгэлийн сануулга гэх мэт). Сервер (secret key) бичнэ, ажилтан өөрийнхөө мэдэгдлийг уншина.
create table if not exists public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.staff(user_id) on delete cascade,
  at timestamptz not null default now(),
  kind text not null,
  ref text not null,
  title text not null,
  body text,
  link text,
  read_at timestamptz,
  unique (user_id, kind, ref)
);
create index if not exists notifications_user_idx on public.notifications (user_id, at desc);

-- 7. Эрхийн функцууд
create or replace function public.ts_can_enter(p_worker uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_staff() and exists (
    select 1 from public.ts_workers w
     where w.id = p_worker and w.is_active and (
       (w.entry_by = 'self' and w.user_id = (select auth.uid()))
       or (w.entry_by = 'instructor' and exists (
             select 1 from public.ts_workers i where i.id = w.instructor_id and i.is_active and i.user_id = (select auth.uid())))
       or (w.entry_by = 'hr' and public.has_role('hr'))
     ));
$$;

create or replace function public.ts_can_view(p_worker uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_admin() or (public.is_staff() and (
    public.has_role('hr') or public.has_role('ceo') or public.ts_can_enter(p_worker)
    or exists (
      select 1 from public.ts_workers w, public.staff st
       where w.id = p_worker and st.user_id = (select auth.uid())
         and (w.user_id = st.user_id or w.chain && st.roles))));
$$;

-- 8. RLS
alter table public.ts_crews enable row level security;
alter table public.ts_holidays enable row level security;
alter table public.ts_workers enable row level security;
alter table public.ts_worker_private enable row level security;
alter table public.ts_sheets enable row level security;
alter table public.ts_events enable row level security;
alter table public.notifications enable row level security;

drop policy if exists "ts_crews: staff read" on public.ts_crews;
create policy "ts_crews: staff read" on public.ts_crews for select to authenticated
  using ((select public.is_staff()) or (select public.is_admin()));
drop policy if exists "ts_crews: hr write" on public.ts_crews;
create policy "ts_crews: hr write" on public.ts_crews for update to authenticated
  using ((select public.has_role('hr')) or (select public.is_admin()))
  with check ((select public.has_role('hr')) or (select public.is_admin()));

drop policy if exists "ts_holidays: staff read" on public.ts_holidays;
create policy "ts_holidays: staff read" on public.ts_holidays for select to authenticated
  using ((select public.is_staff()) or (select public.is_admin()));
drop policy if exists "ts_holidays: hr write" on public.ts_holidays;
create policy "ts_holidays: hr write" on public.ts_holidays for all to authenticated
  using ((select public.has_role('hr')) or (select public.is_admin()))
  with check ((select public.has_role('hr')) or (select public.is_admin()));

drop policy if exists "ts_workers: staff read" on public.ts_workers;
create policy "ts_workers: staff read" on public.ts_workers for select to authenticated
  using ((select public.is_staff()) or (select public.is_admin()));
drop policy if exists "ts_workers: hr write" on public.ts_workers;
create policy "ts_workers: hr write" on public.ts_workers for all to authenticated
  using ((select public.has_role('hr')) or (select public.is_admin()))
  with check ((select public.has_role('hr')) or (select public.is_admin()));

drop policy if exists "ts_worker_private: hr only" on public.ts_worker_private;
create policy "ts_worker_private: hr only" on public.ts_worker_private for all to authenticated
  using ((select public.has_role('hr')) or (select public.is_admin()))
  with check ((select public.has_role('hr')) or (select public.is_admin()));

drop policy if exists "ts_sheets: read" on public.ts_sheets;
create policy "ts_sheets: read" on public.ts_sheets for select to authenticated
  using (public.ts_can_view(worker_id));

drop policy if exists "ts_events: read" on public.ts_events;
create policy "ts_events: read" on public.ts_events for select to authenticated
  using (exists (select 1 from public.ts_sheets s where s.id = sheet_id));

drop policy if exists "notifications: own read" on public.notifications;
create policy "notifications: own read" on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists "notifications: own mark read" on public.notifications;
create policy "notifications: own mark read" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

grant select on public.ts_crews, public.ts_holidays, public.ts_workers, public.ts_sheets, public.ts_events, public.notifications to authenticated;
grant update on public.ts_crews to authenticated;
grant insert, update, delete on public.ts_holidays, public.ts_workers to authenticated;
grant select, insert, update, delete on public.ts_worker_private to authenticated;
grant update (read_at) on public.notifications to authenticated;
-- Серверийн түлхүүр (SUPABASE_SECRET_KEY): өдөр тутмын сануулга (/api/cron/timesheet), бөөнөөр бүртгэл үүсгэх скрипт
grant select on public.ts_crews, public.ts_holidays, public.ts_worker_private, public.ts_sheets, public.staff to service_role;
grant select, update on public.ts_workers to service_role;
grant insert, update (roles) on public.staff to service_role;
grant select, insert on public.notifications to service_role;

-- 9. Хүснэгт хадгалах. Хүснэгт байхгүй бол үүсгэнэ.
--    Эрх: хүний нөөц үргэлж; оруулагч ноорог/буцаасан үед; батлагч өөрийн шатанд.
--    Хүний нөөцөөс бусад нь шөнийн цаг (n), ирсэн/явсан цаг (in, out)-ыг өөрчилж чадахгүй, фонд хоногийг ч мөн.
create or replace function public.ts_save(p_worker uuid, p_period date, p_days jsonb, p_fund numeric default null, p_set_fund boolean default false)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  w public.ts_workers;
  s public.ts_sheets;
  v_exists boolean;
  v_hr boolean := public.has_role('hr');
  v_end date;
  v_days jsonb;
  v_old jsonb;
  v_changes jsonb;
  v_fund_changed boolean;
begin
  select * into w from public.ts_workers where id = p_worker;
  if not found then raise exception 'Ажилтан олдсонгүй.'; end if;
  if extract(day from p_period) not in (1, 16) then raise exception 'Хугацаа буруу байна.'; end if;
  v_end := case when extract(day from p_period) = 1 then p_period + 14
                else (date_trunc('month', p_period) + interval '1 month - 1 day')::date end;

  if p_days is null or jsonb_typeof(p_days) <> 'object' then raise exception 'Өдрийн мэдээлэл буруу байна.'; end if;
  if exists (
    select 1 from jsonb_each(p_days) e
     where e.key !~ '^\d{4}-\d{2}-\d{2}$' or jsonb_typeof(e.value) <> 'object'
        or coalesce(e.value->>'t', '') not in ('office','travel','remote','site','repair','escort','heat','rest','sl','ul','al','pl')
  ) then
    raise exception 'Өдрийн мэдээлэл буруу байна.';
  end if;
  if exists (select 1 from jsonb_each(p_days) e where e.key::date < p_period or e.key::date > v_end) then
    raise exception 'Хугацаанаас гадуурх өдөр байна.';
  end if;
  if exists (
    select 1 from jsonb_each(p_days) e
     where coalesce((e.value->>'h')::numeric, 0) not between 0 and 24
        or coalesce((e.value->>'n')::numeric, 0) not between 0 and 24
        or coalesce(e.value->>'in', '00:00') !~ '^([01]\d|2[0-3]):[0-5]\d$'
        or coalesce(e.value->>'out', '00:00') !~ '^([01]\d|2[0-3]):[0-5]\d$'
  ) then
    raise exception 'Цаг 0–24 хооронд, ирсэн/явсан цаг 08:30 хэлбэртэй байна.';
  end if;
  if p_set_fund and p_fund is not null and (p_fund < 0 or p_fund > 31) then raise exception 'Фонд хоног буруу байна.'; end if;

  select * into s from public.ts_sheets where worker_id = p_worker and period_start = p_period for update;
  v_exists := found;
  if v_exists then
    if not (v_hr
            or (s.status in ('draft','returned') and public.ts_can_enter(p_worker))
            or (s.status = 'review' and public.has_role(s.chain[s.step]))) then
      raise exception 'Энэ хүснэгтийг засах эрх танд алга, эсвэл төлөв нь өөрчлөгдсөн байна. Хуудсыг дахин ачаална уу.';
    end if;
  else
    if not w.is_active then raise exception 'Идэвхгүй ажилтан байна.'; end if;
    if not (v_hr or public.ts_can_enter(p_worker)) then raise exception 'Энэ ажилтны цагийг оруулах эрх танд алга.'; end if;
  end if;
  v_old := coalesce(s.days, '{}'::jsonb);

  if v_hr then
    v_days := p_days;
  else
    select coalesce(jsonb_object_agg(e.key,
             (e.value - 'n' - 'in' - 'out')
             || jsonb_strip_nulls(jsonb_build_object('n', v_old->e.key->'n', 'in', v_old->e.key->'in', 'out', v_old->e.key->'out'))),
           '{}'::jsonb)
      into v_days
      from jsonb_each(p_days) e;
  end if;

  select jsonb_object_agg(k, jsonb_build_array(v_old->k, v_days->k))
    into v_changes
    from (select jsonb_object_keys(v_old) k union select jsonb_object_keys(v_days)) x
   where (v_old->k) is distinct from (v_days->k);
  v_fund_changed := v_hr and p_set_fund and p_fund is distinct from s.fund_days;

  if not v_exists then
    insert into public.ts_sheets (worker_id, period_start, days, fund_days)
    values (p_worker, p_period, v_days, case when v_fund_changed then p_fund end)
    returning * into s;
    insert into public.ts_events (sheet_id, actor, action) values (s.id, auth.uid(), 'create');
  elsif v_changes is not null or v_fund_changed then
    update public.ts_sheets
       set days = v_days,
           fund_days = case when v_fund_changed then p_fund else fund_days end,
           updated_at = now()
     where id = s.id;
    insert into public.ts_events (sheet_id, actor, action, changes, note)
    values (s.id, auth.uid(), 'edit', v_changes,
            case when v_fund_changed then 'Фонд хоног: ' || coalesce(s.fund_days::text, 'автомат') || ' → ' || coalesce(p_fund::text, 'автомат') end);
  end if;
  return s.id;
end;
$$;

-- 10. Илгээх, батлах, буцаах, (хүний нөөц) засварт нээх. Олон хүснэгтийг нэг дор.
create or replace function public.ts_act(p_ids uuid[], p_action text, p_note text default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  s public.ts_sheets;
  v_chain text[];
  v_note text := nullif(trim(p_note), '');
  v_role text;
  n integer := 0;
begin
  if p_action not in ('submit','approve','return','reopen') then raise exception 'Үйлдэл буруу байна.'; end if;
  if p_action in ('return','reopen') and v_note is null then raise exception 'Шалтгааныг тайлбар хэсэгт бичнэ үү.'; end if;

  for s in select * from public.ts_sheets where id = any(p_ids) order by id for update loop
    v_role := case when s.status = 'review' then s.chain[s.step] end;

    if p_action = 'submit' then
      if s.status not in ('draft','returned') or not (public.has_role('hr') or public.ts_can_enter(s.worker_id)) then
        raise exception 'Хүснэгтийг илгээх эрх танд алга, эсвэл аль хэдийн илгээгдсэн байна. Хуудсыг дахин ачаална уу.';
      end if;
      select chain into v_chain from public.ts_workers where id = s.worker_id;
      if cardinality(v_chain) = 0 then
        update public.ts_sheets set status = 'approved', chain = v_chain, step = 0, step_since = null,
               submitted_at = now(), approved_at = now(), updated_at = now() where id = s.id;
        insert into public.ts_events (sheet_id, actor, action, note) values (s.id, auth.uid(), 'submit', v_note);
        insert into public.ts_events (sheet_id, actor, action) values (s.id, null, 'auto_approve');
      else
        update public.ts_sheets set status = 'review', chain = v_chain, step = 1, step_since = now(),
               submitted_at = now(), approved_at = null, updated_at = now() where id = s.id;
        insert into public.ts_events (sheet_id, actor, action, note) values (s.id, auth.uid(), 'submit', v_note);
      end if;

    elsif p_action = 'reopen' then
      if s.status <> 'approved' or not public.has_role('hr') then
        raise exception 'Зөвхөн хүний нөөц батлагдсан хүснэгтийг засварт нээнэ.';
      end if;
      update public.ts_sheets set status = 'returned', step = 0, step_since = null, approved_at = null, updated_at = now() where id = s.id;
      insert into public.ts_events (sheet_id, actor, action, note) values (s.id, auth.uid(), 'reopen', v_note);

    else
      if v_role is null or not public.has_role(v_role) then
        raise exception 'Энэ хүснэгтийг шийдвэрлэх эрх танд алга, эсвэл төлөв нь өөрчлөгдсөн байна. Хуудсыг дахин ачаална уу.';
      end if;
      if p_action = 'approve' then
        if s.step >= cardinality(s.chain) then
          update public.ts_sheets set status = 'approved', step = 0, step_since = null, approved_at = now(), updated_at = now() where id = s.id;
        else
          update public.ts_sheets set step = s.step + 1, step_since = now(), updated_at = now() where id = s.id;
        end if;
      else
        update public.ts_sheets set status = 'returned', step = 0, step_since = null, updated_at = now() where id = s.id;
      end if;
      insert into public.ts_events (sheet_id, actor, action, note, changes)
      values (s.id, auth.uid(), p_action, v_note, jsonb_build_object('role', v_role));
    end if;
    n := n + 1;
  end loop;

  if n <> coalesce(cardinality(p_ids), 0) then raise exception 'Зарим хүснэгт олдсонгүй. Хуудсыг дахин ачаална уу.'; end if;
  return n;
end;
$$;

revoke execute on function public.ts_can_enter(uuid), public.ts_can_view(uuid),
  public.ts_save(uuid, date, jsonb, numeric, boolean), public.ts_act(uuid[], text, text) from public, anon;
grant execute on function public.ts_can_enter(uuid), public.ts_can_view(uuid),
  public.ts_save(uuid, date, jsonb, numeric, boolean), public.ts_act(uuid[], text, text) to authenticated;
