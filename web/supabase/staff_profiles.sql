-- Ажилтны хувийн мэдээлэл (/dotood/minii-medeelel) ба өөрийн зургийг солих эрх.
-- Supabase → SQL Editor дээр нэг удаа ажиллуулна. Дахин ажиллуулахад алдаагүй.

-- 1. Зургийн багана (админ хэсгээс оруулах зураг)
alter table public.staff add column if not exists photo_url text;

-- 2. Хувийн мэдээлэл. staff хүснэгтийг бүх ажилтан уншиж чаддаг тул хаяг, утас зэргийг
--    тусдаа хүснэгтэд хадгалж, зөвхөн тухайн ажилтан болон админд харуулна.
create table if not exists public.staff_profiles (
  user_id uuid primary key references public.staff(user_id) on delete cascade,
  phone text,
  personal_email text,
  birth_date date,
  address text,
  emergency_name text,
  emergency_relation text,
  emergency_phone text,
  updated_at timestamptz not null default now()
);

alter table public.staff_profiles enable row level security;

drop policy if exists "staff_profiles: own or admin read" on public.staff_profiles;
create policy "staff_profiles: own or admin read" on public.staff_profiles
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "staff_profiles: own insert" on public.staff_profiles;
create policy "staff_profiles: own insert" on public.staff_profiles
  for insert to authenticated
  with check (user_id = auth.uid() and exists (select 1 from public.staff s where s.user_id = auth.uid() and s.is_active));

drop policy if exists "staff_profiles: own update" on public.staff_profiles;
create policy "staff_profiles: own update" on public.staff_profiles
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.staff s where s.user_id = auth.uid() and s.is_active));

grant select, insert, update on public.staff_profiles to authenticated;

-- 3. Ажилтан зөвхөн өөрийн staff/<user_id>/ хавтсанд зураг байршуулж, устгаж чадна
drop policy if exists "site-images: staff own photo read" on storage.objects;
create policy "site-images: staff own photo read" on storage.objects
  for select to authenticated
  using (bucket_id = 'site-images' and (storage.foldername(name))[1] = 'staff' and (storage.foldername(name))[2] = auth.uid()::text);

drop policy if exists "site-images: staff own photo insert" on storage.objects;
create policy "site-images: staff own photo insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'site-images' and (storage.foldername(name))[1] = 'staff' and (storage.foldername(name))[2] = auth.uid()::text
    and exists (select 1 from public.staff s where s.user_id = auth.uid() and s.is_active)
  );

drop policy if exists "site-images: staff own photo delete" on storage.objects;
create policy "site-images: staff own photo delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'site-images' and (storage.foldername(name))[1] = 'staff' and (storage.foldername(name))[2] = auth.uid()::text);

-- 4. Ажилтан staff хүснэгтэд зөвхөн өөрийн photo_url-ийг солино (нэр, үүрэг зэрэгт хүрэхгүй).
--    Зөвхөн энэ төслийн site-images/staff/<өөрийн id>/ доторх зургийг зөвшөөрнө.
create or replace function public.set_my_photo(p_url text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_url is not null and p_url not like
    'https://qmcjfkimrqqmsnsnndzx.supabase.co/storage/v1/object/public/site-images/staff/' || auth.uid()::text || '/%' then
    raise exception 'Зургийн хаяг буруу байна.';
  end if;
  update public.staff set photo_url = p_url where user_id = auth.uid() and is_active;
  if not found then
    raise exception 'Ажилтны бүртгэл олдсонгүй.';
  end if;
end;
$$;

revoke execute on function public.set_my_photo(text) from public, anon;
grant execute on function public.set_my_photo(text) to authenticated;
