-- Ажилтны хувийн мэдээлэлд регистрийн дугаар, банкны данс нэмнэ. staff_profiles.sql-ийн дараа ажиллуулна.
-- Дахин ажиллуулахад алдаагүй. Эдгээрийг staff_profiles-ийн RLS-ээр зөвхөн тухайн ажилтан болон админ харна.

alter table public.staff_profiles
  add column if not exists register_no text,
  add column if not exists bank_name text,
  add column if not exists bank_account text;

-- Регистрийн дугаарыг ажилтан өөрөө өөрчилж чадахгүй (админ эсвэл secret key-ээр л өөрчилнө).
-- Өөрчлөхийг оролдвол алдаа өгөхгүй, хуучин утгыг нь хадгална.
create or replace function public.staff_profiles_lock_register()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if coalesce(auth.jwt() ->> 'role', '') = 'service_role' or public.is_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.register_no := null;
  elsif new.register_no is distinct from old.register_no then
    new.register_no := old.register_no;
  end if;
  return new;
end;
$$;

drop trigger if exists staff_profiles_lock_register on public.staff_profiles;
create trigger staff_profiles_lock_register
  before insert or update on public.staff_profiles
  for each row execute function public.staff_profiles_lock_register();
