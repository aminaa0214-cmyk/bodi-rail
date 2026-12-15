-- Цалин бодолт ба цалингийн хуудас (2026-12-15). Дахин ажиллуулж болно.
-- Урсгал: Хүний нөөц цаг бүртгэлийг батлуулна → Ерөнхий нягтлан бодогч ('accountant') сарын цалинг бодно →
--         Гүйцэтгэх захирал ('ceo') батална → ажилтан порталын "Цалингийн хуудас" хэсэгт өөрийн хуудсыг харна.
-- Тооцоолол нь web/lib/payroll.ts-д (Tsalin.xlsm-ийн Salary хуудасны томъёо). Энд зөвхөн өгөгдөл, эрх, төлөв.

-- 0. Шинэ үүрэг: Ерөнхий нягтлан бодогч. Хүний нөөц "Ажилтны бүртгэл"-ээс ононо.
alter table public.staff drop constraint if exists staff_roles_check;
alter table public.staff add constraint staff_roles_check check (
  roles <@ array['senior','procurement','ceo','hr','repair_engineer','transport_engineer','wagon_engineer','accountant']
);

-- 1. Нягтлан бүх ажилтны цаг бүртгэл, регистрийн дугаарыг уншина (цалин бодоход)
create or replace function public.ts_can_view(p_worker uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_staff() and (
    public.has_role('hr') or public.has_role('ceo') or public.has_role('accountant') or public.ts_can_enter(p_worker)
    or exists (
      select 1 from public.ts_workers w, public.staff st
       where w.id = p_worker and st.user_id = (select auth.uid())
         and (w.user_id = st.user_id or w.chain && st.roles)));
$$;

drop policy if exists "ts_worker_private: accountant read" on public.ts_worker_private;
create policy "ts_worker_private: accountant read" on public.ts_worker_private for select to authenticated
  using ((select public.has_role('accountant')));

-- 2. Ажилтны цалингийн үндсэн мэдээлэл (Salary хуудасны A–W). Хувь: 0.095 = 9.5%.
create table if not exists public.pay_profiles (
  worker_id uuid primary key references public.ts_workers(id) on delete cascade,
  taxpayer_no text check (char_length(taxpayer_no) <= 30),
  bank text check (char_length(bank) <= 100),
  account_no text check (char_length(account_no) <= 40),
  emp_code text check (char_length(emp_code) <= 100),
  grade text check (char_length(grade) <= 20),
  hired_on date,
  base_salary numeric(14,2) not null default 0 check (base_salary >= 0),
  grade_pct numeric(6,4) not null default 0 check (grade_pct between 0 and 1),
  phone_limit numeric(12,2) not null default 0 check (phone_limit >= 0),
  ard numeric(12,2) not null default 0 check (ard >= 0),
  shi_emp numeric(6,4) not null default 0.095 check (shi_emp between 0 and 1),
  hi_emp numeric(6,4) not null default 0.02 check (hi_emp between 0 and 1),
  shi_er numeric(6,4) not null default 0.1 check (shi_er between 0 and 1),
  hi_er numeric(6,4) not null default 0.02 check (hi_er between 0 and 1),
  ui_er numeric(6,4) not null default 0.005 check (ui_er between 0 and 1),
  rule text not null default 'normal' check (rule in ('normal','idle60','driver')),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);
comment on table public.pay_profiles is 'Ажилтны цалингийн үндсэн мэдээлэл. rule: normal = энгийн; idle60 = сул зогсолт (үндсэн цалингийн 60% + энгийн цаг + хоол унаа); driver = жолооч (энгийн + илүү цаг + хоол унаа).';

-- 3. Сар. status: draft (нягтлан бодож байна) → review (захирал батлах) → approved (ажилтанд харагдана)
create table if not exists public.pay_months (
  month date primary key check (extract(day from month) = 1),
  fund_days numeric(5,2) not null check (fund_days > 0),
  shi_cap numeric(14,2) not null default 910800 check (shi_cap >= 0),
  field_rate numeric(12,2) not null default 18000 check (field_rate >= 0),
  meal_rate numeric(12,2) not null default 20000 check (meal_rate >= 0),
  status text not null default 'draft' check (status in ('draft','review','approved')),
  note text check (char_length(note) <= 2000),
  submitted_at timestamptz,
  submitted_by uuid references auth.users(id),
  approved_at timestamptz,
  approved_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
comment on table public.pay_months is 'Сарын цалин. fund_days = сарын фонд хоног (цагийн хөлс = үндсэн цалин / (фонд хоног × 8)). shi_cap = ажилтны НДШ-ийн дээд хэмжээ.';

-- 4. Ажилтны сарын цалин. inputs = нягтлангийн оруулсан утга; head, result = бодсон дүн (илгээх үед хадгалагдана)
create table if not exists public.pay_items (
  month date not null references public.pay_months(month) on delete cascade,
  worker_id uuid not null references public.ts_workers(id) on delete cascade,
  inputs jsonb not null default '{}'::jsonb check (jsonb_typeof(inputs) = 'object'),
  head jsonb,
  result jsonb,
  updated_at timestamptz not null default now(),
  primary key (month, worker_id)
);
create index if not exists pay_items_worker_idx on public.pay_items (worker_id);

create table if not exists public.pay_events (
  id bigint generated always as identity primary key,
  month date not null references public.pay_months(month) on delete cascade,
  at timestamptz not null default now(),
  actor uuid references auth.users(id),
  action text not null,
  note text
);

-- 5. RLS
alter table public.pay_profiles enable row level security;
alter table public.pay_months enable row level security;
alter table public.pay_items enable row level security;
alter table public.pay_events enable row level security;

create or replace function public.pay_staff()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.has_role('accountant') or public.has_role('hr') or public.has_role('ceo');
$$;
create or replace function public.pay_editor()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.has_role('accountant') or public.has_role('hr');
$$;

drop policy if exists "pay_profiles: read" on public.pay_profiles;
create policy "pay_profiles: read" on public.pay_profiles for select to authenticated
  using ((select public.pay_staff()));
drop policy if exists "pay_profiles: write" on public.pay_profiles;
create policy "pay_profiles: write" on public.pay_profiles for all to authenticated
  using ((select public.pay_editor())) with check ((select public.pay_editor()));

-- Сарын төлөв, тохиргоог бүх ажилтан харна (өөрийн хуудас батлагдсан эсэхийг шалгахад). Мөнгөн дүн энд байхгүй.
drop policy if exists "pay_months: read" on public.pay_months;
create policy "pay_months: read" on public.pay_months for select to authenticated
  using ((select public.is_staff()));
drop policy if exists "pay_months: create" on public.pay_months;
create policy "pay_months: create" on public.pay_months for insert to authenticated
  with check ((select public.pay_editor()) and status = 'draft');
drop policy if exists "pay_months: edit draft" on public.pay_months;
create policy "pay_months: edit draft" on public.pay_months for update to authenticated
  using ((select public.pay_editor()) and status = 'draft') with check ((select public.pay_editor()) and status = 'draft');
drop policy if exists "pay_months: delete draft" on public.pay_months;
create policy "pay_months: delete draft" on public.pay_months for delete to authenticated
  using ((select public.pay_editor()) and status = 'draft');

drop policy if exists "pay_items: read" on public.pay_items;
create policy "pay_items: read" on public.pay_items for select to authenticated
  using (
    (select public.pay_staff())
    or (exists (select 1 from public.pay_months m where m.month = pay_items.month and m.status = 'approved')
        and exists (select 1 from public.ts_workers w where w.id = pay_items.worker_id and w.user_id = (select auth.uid())))
  );
drop policy if exists "pay_items: write draft" on public.pay_items;
create policy "pay_items: write draft" on public.pay_items for all to authenticated
  using ((select public.pay_editor()) and exists (select 1 from public.pay_months m where m.month = pay_items.month and m.status = 'draft'))
  with check ((select public.pay_editor()) and exists (select 1 from public.pay_months m where m.month = pay_items.month and m.status = 'draft'));

drop policy if exists "pay_events: read" on public.pay_events;
create policy "pay_events: read" on public.pay_events for select to authenticated
  using ((select public.pay_staff()));

grant select, insert, update, delete on public.pay_profiles, public.pay_items to authenticated;
grant select, insert, delete on public.pay_months to authenticated;
-- Төлөвийг зөвхөн pay_act()-аар өөрчилнө
grant update (fund_days, shi_cap, field_rate, meal_rate) on public.pay_months to authenticated;
grant select on public.pay_events to authenticated;

-- 6. Илгээх (нягтлан), батлах, буцаах (захирал), батлагдсаныг засварт нээх (нягтлан). Мэдэгдэл илгээнэ.
create or replace function public.pay_act(p_month date, p_action text, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.pay_months;
  v_note text := nullif(trim(p_note), '');
  v_label text := to_char(p_month, 'YYYY') || ' оны ' || extract(month from p_month)::int || '-р сар';
begin
  if p_action not in ('submit','approve','return','reopen') then raise exception 'Үйлдэл буруу байна.'; end if;
  if p_action in ('return','reopen') and v_note is null then raise exception 'Шалтгааныг тайлбар хэсэгт бичнэ үү.'; end if;
  select * into m from public.pay_months where month = p_month for update;
  if not found then raise exception 'Сар олдсонгүй.'; end if;

  if p_action = 'submit' then
    if m.status <> 'draft' or not public.pay_editor() then raise exception 'Илгээх эрх алга, эсвэл аль хэдийн илгээгдсэн байна.'; end if;
    if not exists (select 1 from public.pay_items where month = p_month and result is not null) then
      raise exception 'Бодсон цалин алга. Эхлээд "Дахин бодох" товчийг дарна уу.';
    end if;
    update public.pay_months set status = 'review', submitted_at = now(), submitted_by = auth.uid(), note = v_note where month = p_month;
    insert into public.notifications (user_id, kind, ref, title, body, link)
    select s.user_id, 'payroll', p_month::text || ':' || now()::text, v_label || 'ын цалин батлуулахаар ирлээ', v_note,
           '/tsalin-bodolt/' || p_month::text
      from public.staff s where s.is_active and 'ceo' = any(s.roles)
    on conflict (user_id, kind, ref) do nothing;

  elsif p_action in ('approve','return') then
    if m.status <> 'review' or not public.has_role('ceo') then raise exception 'Зөвхөн Гүйцэтгэх захирал илгээгдсэн цалинг шийдвэрлэнэ.'; end if;
    if p_action = 'approve' then
      update public.pay_months set status = 'approved', approved_at = now(), approved_by = auth.uid() where month = p_month;
      -- Ажилтан бүрт: цалингийн хуудас гарлаа
      insert into public.notifications (user_id, kind, ref, title, link)
      select w.user_id, 'payslip', p_month::text, v_label || 'ын цалингийн хуудас гарлаа', '/tsalin/' || p_month::text
        from public.pay_items i join public.ts_workers w on w.id = i.worker_id
       where i.month = p_month and w.user_id is not null
      on conflict (user_id, kind, ref) do nothing;
    else
      update public.pay_months set status = 'draft', submitted_at = null where month = p_month;
    end if;
    insert into public.notifications (user_id, kind, ref, title, body, link)
    select s.user_id, 'payroll', p_month::text || ':' || now()::text,
           v_label || 'ын цалин ' || case p_action when 'approve' then 'батлагдлаа' else 'буцаагдлаа' end, v_note,
           '/tsalin-bodolt/' || p_month::text
      from public.staff s where s.is_active and s.roles && array['accountant','hr']
    on conflict (user_id, kind, ref) do nothing;

  else -- reopen
    if m.status <> 'approved' or not public.pay_editor() then raise exception 'Зөвхөн батлагдсан цалинг засварт нээнэ.'; end if;
    update public.pay_months set status = 'draft', submitted_at = null, approved_at = null, approved_by = null where month = p_month;
  end if;

  insert into public.pay_events (month, actor, action, note) values (p_month, auth.uid(), p_action, v_note);
end;
$$;

revoke execute on function public.pay_staff(), public.pay_editor(), public.pay_act(date, text, text) from public, anon;
grant execute on function public.pay_staff(), public.pay_editor(), public.pay_act(date, text, text) to authenticated;
