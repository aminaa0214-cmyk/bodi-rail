-- Холбоо барих хүсэлтийг хариуцагчид автоматаар хуваарилах (2026-12-08). hr_rights.sql-ийн дараа ажиллуулна.
--   Тээврийн захиалга, тээвэр, ачилт, зууч, чингэлэг өргөгч (калмар) → Тээвэр зохион байгуулалтын инженер
--   Вагон худалдаа, түрээс                                           → Вагоны инженер (бүгд хамт харна)
--   Зүтгүүр худалдаа, түрээс                                         → ХБХ ахлах инженер
--   Бусад (сэлбэг, засвар г.м.)                                      → хуваарилахгүй, Вэб админ гараар
-- Вэб админ хариуцагчийг өөр үүрэг эсвэл тодорхой ажилтан руу сольж болно. Хариуцагч порталаас
-- төлөв, тэмдэглэлээ хөтөлнө. Дахин ажиллуулж болно.

-- 1. Шинэ үүрэг: Вагоны инженер. "Вагоны инженер" албан тушаалтай ажилтнуудад олгоно.
alter table public.staff drop constraint if exists staff_roles_check;
alter table public.staff add constraint staff_roles_check check (
  roles <@ array['senior','procurement','ceo','hr','repair_engineer','transport_engineer','wagon_engineer']
);
update public.staff set roles = array_append(roles, 'wagon_engineer')
 where position = 'Вагоны инженер' and not ('wagon_engineer' = any(roles));

-- 2. Хариуцагч, түүх
alter table public.inquiries
  add column if not exists assigned_role text,
  add column if not exists assigned_to uuid references public.staff(user_id) on delete set null,
  add column if not exists assigned_at timestamptz,
  add column if not exists updated_at timestamptz;
comment on column public.inquiries.assigned_role is 'Хариуцах үүрэг (staff.roles). Тухайн үүрэгтэй бүх ажилтан харна.';
comment on column public.inquiries.assigned_to is 'Хариуцаж буй ажилтан: Вэб админ томилсон эсвэл хариуцагч өөрөө авсан.';

create table if not exists public.inquiry_events (
  id bigint generated always as identity primary key,
  inquiry_id uuid not null references public.inquiries(id) on delete cascade,
  at timestamptz not null default now(),
  actor uuid references auth.users(id) on delete set null,
  action text not null,   -- assigned | contacted | closed | new | comment
  note text
);
create index if not exists inquiry_events_inquiry_idx on public.inquiry_events (inquiry_id, at);
alter table public.inquiry_events enable row level security;

-- 3. Хуваарилах дүрэм. Маягтын "Бүтээгдэхүүн" (product), "Үйлчилгээ" (service) сонголтын үгээр.
create or replace function public.inquiry_route(p_kind text, p_answers jsonb)
returns text language sql immutable set search_path = '' as $$
  select case
    when p_kind = 'order' then 'transport_engineer'
    when t ~ '([Чч]ингэлэг өргөгч|[Кк]алмар|[Kk]almar)' then 'transport_engineer'
    when t ~ '[Вв]агон' then 'wagon_engineer'
    when t ~ '[Зз]үтгүүр' and t !~ '[Зз]асвар' then 'senior'
    when t ~ '([Тт]ээвр|[Тт]ээвэр|[Аа]чилт|[Бб]уулгалт|[Зз]ууч)' then 'transport_engineer'
  end
  from (select coalesce(p_answers->>'product', '') || ' ' || coalesce(p_answers->>'service', '') as t) x;
$$;

-- Хариуцагч(ид)-д порталын мэдэгдэл
create or replace function public.inquiry_notify(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.inquiries;
begin
  select * into r from public.inquiries where id = p_id;
  if not found or (r.assigned_to is null and r.assigned_role is null) then return; end if;
  insert into public.notifications (user_id, kind, ref, title, body, link)
  select s.user_id, 'inquiry', p_id::text || ':' || coalesce(r.assigned_at::text, ''),
         'Танд хүсэлт хуваарилагдлаа: ' || case r.kind when 'quote' then 'үнийн санал' when 'order' then 'тээврийн захиалга' else 'түрээс, үйлчилгээ' end,
         r.name || coalesce(' (' || r.company || ')', '') || ' · ' || r.phone,
         '/huselt/' || p_id
    from public.staff s
   where s.is_active and (s.user_id = r.assigned_to or (r.assigned_role is not null and r.assigned_role = any(s.roles)))
  on conflict (user_id, kind, ref) do nothing;
end $$;

create or replace function public.inquiries_route_trg()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_when = 'BEFORE' then
    new.assigned_role := public.inquiry_route(new.kind, new.answers);
    new.assigned_to := null;
    new.assigned_at := case when new.assigned_role is not null then now() end;
    return new;
  end if;
  perform public.inquiry_notify(new.id);
  return null;
end $$;

drop trigger if exists inquiries_route on public.inquiries;
create trigger inquiries_route before insert on public.inquiries for each row execute function public.inquiries_route_trg();
drop trigger if exists inquiries_notify on public.inquiries;
create trigger inquiries_notify after insert on public.inquiries for each row execute function public.inquiries_route_trg();

-- 4. Хэн харах, шийдвэрлэх вэ
create or replace function public.inquiry_can_handle(p_id uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.inquiries i
     where i.id = p_id and public.is_staff()
       and (i.assigned_to = (select auth.uid()) or (i.assigned_role is not null and public.has_role(i.assigned_role))));
$$;

drop policy if exists "Handlers read assigned inquiries" on public.inquiries;
create policy "Handlers read assigned inquiries" on public.inquiries for select to authenticated
  using (public.inquiry_can_handle(id));

drop policy if exists "inquiry_events: read" on public.inquiry_events;
create policy "inquiry_events: read" on public.inquiry_events for select to authenticated
  using ((select public.is_admin()) or public.inquiry_can_handle(inquiry_id));

grant select on public.inquiry_events to authenticated;
grant select on public.inquiries, public.inquiry_events to service_role;

-- Вэб админ хуваарилна: p_user өгвөл тэр ажилтан, эс бөгөөс p_role-той бүх ажилтан, хоёулаа хоосон бол хуваарилалтгүй
create or replace function public.inquiry_assign(p_id uuid, p_role text, p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_role text := case when p_user is null then nullif(trim(p_role), '') end;
        v_label text;
begin
  if not public.is_admin() then raise exception 'Вэб админы эрх шаардлагатай.'; end if;
  if p_user is not null and not exists (select 1 from public.staff where user_id = p_user and is_active) then
    raise exception 'Ажилтан олдсонгүй эсвэл идэвхгүй байна.';
  end if;
  update public.inquiries
     set assigned_role = v_role, assigned_to = p_user, assigned_at = now(), updated_at = now()
   where id = p_id;
  if not found then raise exception 'Хүсэлт олдсонгүй.'; end if;
  v_label := coalesce((select full_name from public.staff where user_id = p_user), v_role, 'Хуваарилалтыг хассан');
  insert into public.inquiry_events (inquiry_id, actor, action, note) values (p_id, auth.uid(), 'assigned', v_label);
  perform public.inquiry_notify(p_id);
end $$;

-- Хариуцагч (эсвэл Вэб админ) төлөв солих, тэмдэглэл бичих. Үүргээр хуваарилагдсан хүсэлтэд
-- анх үйлдэл хийсэн ажилтан хариуцагч болно (бусад нь харсаар байна).
create or replace function public.inquiry_act(p_id uuid, p_status text, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare r public.inquiries;
        v_note text := nullif(trim(p_note), '');
        v_admin boolean := public.is_admin();
begin
  select * into r from public.inquiries where id = p_id for update;
  if not found then raise exception 'Хүсэлт олдсонгүй.'; end if;
  if not (v_admin or public.inquiry_can_handle(p_id)) then raise exception 'Энэ хүсэлтийг шийдвэрлэх эрх танд алга.'; end if;
  if p_status not in ('new', 'contacted', 'closed') then raise exception 'Төлөв буруу байна.'; end if;
  if p_status = r.status and v_note is null then return; end if;

  update public.inquiries
     set status = p_status,
         note = coalesce(v_note, note),
         assigned_to = case when assigned_to is null and not v_admin then auth.uid() else assigned_to end,
         updated_at = now()
   where id = p_id;
  insert into public.inquiry_events (inquiry_id, actor, action, note)
  values (p_id, auth.uid(), case when p_status <> r.status then p_status else 'comment' end, v_note);
end $$;

-- 5. Одоо байгаа, шийдвэрлээгүй хүсэлтүүдийг дүрмээр хуваарилна (мэдэгдэл илгээхгүй)
update public.inquiries
   set assigned_role = public.inquiry_route(kind, answers),
       assigned_at = case when public.inquiry_route(kind, answers) is not null then now() end
 where assigned_role is null and assigned_to is null and status <> 'closed';
