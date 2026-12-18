-- Регистрийн дугаарыг автоматаар (2026-12-18). hr_rights.sql, timesheet.sql-ийн дараа ажиллуулна. Дахин ажиллуулж болно.
--
-- Хүний нөөц регистрийг цаг бүртгэлийн ажилтны тохиргоонд (ts_worker_private) оруулдаг. Хувийн мэдээллийн
-- (staff_profiles.register_no) хуудсууд түүнийг харуулдаг тул хоёрыг гараар давхар бөглөхгүйн тулд:
--   1) ts_worker_private-ийн регистр өөрчлөгдөх, эсвэл ажилтанд нэвтрэх бүртгэл холбогдоход staff_profiles руу хуулна;
--   2) одоо байгаа бүх ажилтны регистрийг нэг удаа хуулна.

-- Ажилтан өөрөө регистрээ өөрчилж чадахгүй хэвээр. Хүний нөөц, secret key, эсвэл өгөгдлийн сангийн
-- дотоод функц (доорх синк, SQL Editor) өөрчилж болно.
create or replace function public.staff_profiles_lock_register()
returns trigger language plpgsql set search_path = public as $$
begin
  if coalesce(auth.jwt() ->> 'role', '') = 'service_role' or public.has_role('hr')
     or current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.register_no := null;
  elsif new.register_no is distinct from old.register_no then
    new.register_no := old.register_no;
  end if;
  return new;
end $$;

-- Нэг ажилтны регистрийг хувийн мэдээлэл рүү хуулна (нэвтрэх бүртгэлгүй бол юу ч хийхгүй)
create or replace function public.sync_staff_register(p_worker uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.staff_profiles (user_id, register_no, updated_at)
  select w.user_id, nullif(upper(trim(p.register_no)), ''), now()
    from public.ts_workers w
    join public.ts_worker_private p on p.worker_id = w.id
   where w.id = p_worker and w.user_id is not null
  on conflict (user_id) do update
     set register_no = excluded.register_no
   where public.staff_profiles.register_no is distinct from excluded.register_no;
end;
$$;
revoke execute on function public.sync_staff_register(uuid) from public, anon, authenticated;

create or replace function public.ts_worker_private_sync()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.sync_staff_register(new.worker_id);
  return new;
end;
$$;

create or replace function public.ts_workers_sync_register()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.sync_staff_register(new.id);
  return new;
end;
$$;
revoke execute on function public.ts_worker_private_sync(), public.ts_workers_sync_register() from public, anon, authenticated;

drop trigger if exists ts_worker_private_sync on public.ts_worker_private;
create trigger ts_worker_private_sync
  after insert or update of register_no on public.ts_worker_private
  for each row execute function public.ts_worker_private_sync();

-- Ажилтанд нэвтрэх бүртгэл холбогдоход
drop trigger if exists ts_workers_sync_register on public.ts_workers;
create trigger ts_workers_sync_register
  after insert or update of user_id on public.ts_workers
  for each row when (new.user_id is not null)
  execute function public.ts_workers_sync_register();

-- Одоо байгаа бүх ажилтан
select public.sync_staff_register(w.id) from public.ts_workers w where w.user_id is not null;
