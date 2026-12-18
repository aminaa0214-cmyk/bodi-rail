-- Өвчтэй (SL), цалингүй чөлөө (UL)-ийн хүсэлт; цаг бүртгэлд батлагдсан чөлөө, амралтыг харуулах (2026-12-18). Дахин ажиллуулж болно.
--
-- Дүрэм (хүний нөөцийн шийдвэр):
--   * Ажилтан "Чөлөө" хэсгээс хүсэлт илгээнэ, хүний нөөц батална/татгалзана, ажилтан шийдвэрээс өмнө цуцална.
--   * Цаг бүртгэлд SL, UL, AL тэмдэглэгээ зөвхөн батлагдсан хүсэлт (SL/UL) эсвэл ээлжийн амралтын өргөдөл (AL)-ийн өдрүүдэд сонгогдоно.
--   * Цагийг нь оруулдаг зааварлагч, батлагч нар ажилтны чөлөөний өдрийг харах ёстой тул ts_period_absences() нь
--     зөвхөн огноо, төрлийг (шалтгаангүй) ts_can_view()-ийн дагуу буцаана.

begin;

create table if not exists public.absence_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  full_name text not null check (char_length(full_name) between 1 and 200),
  kind text not null check (kind in ('sl', 'ul')),
  date_from date not null,
  date_to date not null,
  days int check (days between 0 and 366),
  reason text check (char_length(reason) <= 1000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  decision_note text check (char_length(decision_note) <= 1000),
  decided_by uuid references auth.users(id) on delete set null,
  decided_at timestamptz,
  created_at timestamptz not null default now(),
  check (date_to >= date_from),
  check (date_to - date_from <= 366)
);
comment on table public.absence_requests is
  'Чөлөөний хүсэлт: kind sl = өвчтэй, ul = цалингүй чөлөө. Батлагдсан өдрүүдэд цаг бүртгэлд SL/UL сонгогдоно.';
create index if not exists absence_requests_user_idx on public.absence_requests (user_id, created_at desc);
create index if not exists absence_requests_dates_idx on public.absence_requests (date_from, date_to) where status = 'approved';

alter table public.absence_requests enable row level security;

drop policy if exists absence_select on public.absence_requests;
create policy absence_select on public.absence_requests for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role('hr')));

drop policy if exists absence_insert on public.absence_requests;
create policy absence_insert on public.absence_requests for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (select public.is_staff())
    and status = 'pending'
    and decision_note is null and decided_by is null and decided_at is null
  );

grant select, insert on public.absence_requests to authenticated;

-- Хүний нөөцийн шийдвэр
create or replace function public.absence_decide(p_id uuid, p_status text, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.absence_requests;
begin
  if not public.has_role('hr') then raise exception 'Чөлөөний хүсэлт батлах эрх танд алга.'; end if;
  if p_status not in ('approved', 'rejected') then raise exception 'Шийдвэрийг сонгоно уу.'; end if;
  select * into r from public.absence_requests where id = p_id for update;
  if not found then raise exception 'Хүсэлт олдсонгүй.'; end if;
  if r.status <> 'pending' then raise exception 'Энэ хүсэлтийг аль хэдийн шийдвэрлэсэн байна.'; end if;
  if p_status = 'rejected' and coalesce(trim(p_note), '') = '' then raise exception 'Татгалзсан шалтгааныг бичнэ үү.'; end if;
  update public.absence_requests
     set status = p_status, decision_note = nullif(left(trim(coalesce(p_note, '')), 1000), ''), decided_by = auth.uid(), decided_at = now()
   where id = p_id;
end $$;

-- Ажилтан өөрийн шийдвэрлэгдээгүй хүсэлтийг цуцлах
create or replace function public.absence_cancel(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.absence_requests set status = 'cancelled', decided_at = now()
   where id = p_id and user_id = auth.uid() and status = 'pending';
  if not found then raise exception 'Зөвхөн шийдвэрлэгдээгүй өөрийн хүсэлтийг цуцлах боломжтой.'; end if;
end $$;

revoke execute on function public.absence_decide(uuid, text, text), public.absence_cancel(uuid) from public, anon;
grant execute on function public.absence_decide(uuid, text, text), public.absence_cancel(uuid) to authenticated;

-- Цаг бүртгэл: тухайн хугацаанд батлагдсан ээлжийн амралт (AL), өвчтэй (SL), цалингүй чөлөө (UL)-ийн өдрүүд.
-- Шалтгаан, тайлбарыг буцаахгүй. Хүснэгтийг нь харах эрхтэй ажилтнуудынх л (ts_can_view).
create or replace function public.ts_period_absences(p_from date, p_to date)
returns table (worker_id uuid, kind text, date_from date, date_to date)
language sql stable security definer set search_path = '' as $$
  select w.id, 'al', (s->>'from')::date, (s->>'to')::date
    from public.leave_requests l
    join public.ts_workers w on w.user_id = l.user_id
    cross join lateral jsonb_array_elements(coalesce(l.segments, '[]'::jsonb)) s
   where l.status = 'approved' and l.mode <> 'none'
     and coalesce(s->>'from', '') <> '' and coalesce(s->>'to', '') <> ''
     and (s->>'from')::date <= p_to and (s->>'to')::date >= p_from
     and public.ts_can_view(w.id)
  union all
  select w.id, a.kind, a.date_from, a.date_to
    from public.absence_requests a
    join public.ts_workers w on w.user_id = a.user_id
   where a.status = 'approved' and a.date_from <= p_to and a.date_to >= p_from
     and public.ts_can_view(w.id);
$$;

revoke execute on function public.ts_period_absences(date, date) from public, anon;
grant execute on function public.ts_period_absences(date, date) to authenticated;

commit;
