-- Хүний нөөцийн эрх (2026-12-08). Порталын "Хүний нөөц" хэсэг рүү шилжсэн ажлуудыг Вэб админ биш
-- Хүний нөөц (staff.roles-д 'hr') удирдана:
--   * ирсэн анкет болон түүний хавсралт файлууд
--   * ажилтны нэвтрэх бүртгэл, үүрэг (staff), ажилтны зураг
--   * ажилтны хувийн мэдээлэл (staff_profiles)
-- Вэб админ (admins хүснэгт) порталын өгөгдлийг (амралт, худалдан авалт, цаг бүртгэл) харахаа больж,
-- зөвхөн вэбсайтын агуулга болон холбоо барих хүсэлтийг удирдана.
-- Админ эрхийг info@bodirail.mn руу шилжүүлэх нь тусдаа файл: web_admin_switch.sql.
-- Дахин ажиллуулж болно.

-- 1. Ирсэн анкет
drop policy if exists "Admins read applications" on public.applications;
drop policy if exists "Admins update applications" on public.applications;
drop policy if exists "Admins delete applications" on public.applications;
drop policy if exists "HR read applications" on public.applications;
drop policy if exists "HR update applications" on public.applications;
drop policy if exists "HR delete applications" on public.applications;
create policy "HR read applications" on public.applications for select to authenticated
  using ((select public.has_role('hr')));
create policy "HR update applications" on public.applications for update to authenticated
  using ((select public.has_role('hr'))) with check ((select public.has_role('hr')));
create policy "HR delete applications" on public.applications for delete to authenticated
  using ((select public.has_role('hr')));

drop policy if exists "Admins read application files" on storage.objects;
drop policy if exists "Admins delete application files" on storage.objects;
drop policy if exists "HR read application files" on storage.objects;
drop policy if exists "HR delete application files" on storage.objects;
create policy "HR read application files" on storage.objects for select to authenticated
  using (bucket_id = 'applications' and (select public.has_role('hr')));
create policy "HR delete application files" on storage.objects for delete to authenticated
  using (bucket_id = 'applications' and (select public.has_role('hr')));

-- 2. Ажилтны нэвтрэх бүртгэл, үүрэг. Вэб админ ажилтны нэрсийг (хүсэлт хуваарилахад) уншсаар байна.
drop policy if exists staff_admin_insert on public.staff;
drop policy if exists staff_admin_update on public.staff;
drop policy if exists staff_admin_delete on public.staff;
drop policy if exists staff_hr_insert on public.staff;
drop policy if exists staff_hr_update on public.staff;
drop policy if exists staff_hr_delete on public.staff;
create policy staff_hr_insert on public.staff for insert to authenticated
  with check ((select public.has_role('hr')));
create policy staff_hr_update on public.staff for update to authenticated
  using ((select public.has_role('hr'))) with check ((select public.has_role('hr')));
create policy staff_hr_delete on public.staff for delete to authenticated
  using ((select public.has_role('hr')));

-- Ажилтныг и-мэйлээр нь хайх (шинэ ажилтан нэмэхэд)
create or replace function public.admin_find_user(p_email text)
returns uuid language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.has_role('hr') then raise exception 'Хүний нөөцийн эрх шаардлагатай.'; end if;
  return (select id from auth.users where lower(email) = lower(trim(p_email)) limit 1);
end $$;

-- Хүний нөөц ажилтны зургийг site-images/staff/ хавтсанд оруулж, сольж чадна
drop policy if exists "site-images: hr staff photos insert" on storage.objects;
drop policy if exists "site-images: hr staff photos delete" on storage.objects;
create policy "site-images: hr staff photos insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'site-images' and (storage.foldername(name))[1] = 'staff' and (select public.has_role('hr')));
create policy "site-images: hr staff photos delete" on storage.objects for delete to authenticated
  using (bucket_id = 'site-images' and (storage.foldername(name))[1] = 'staff' and (select public.has_role('hr')));

-- 3. Ажилтны хувийн мэдээлэл: тухайн ажилтан болон Хүний нөөц
drop policy if exists "staff_profiles: own or admin read" on public.staff_profiles;
drop policy if exists "staff_profiles: own or hr read" on public.staff_profiles;
create policy "staff_profiles: own or hr read" on public.staff_profiles for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role('hr')));

-- Регистрийн дугаарыг ажилтан өөрөө өөрчилж чадахгүй (Хүний нөөц эсвэл secret key-ээр л)
create or replace function public.staff_profiles_lock_register()
returns trigger language plpgsql set search_path = public as $$
begin
  if coalesce(auth.jwt() ->> 'role', '') = 'service_role' or public.has_role('hr') then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.register_no := null;
  elsif new.register_no is distinct from old.register_no then
    new.register_no := old.register_no;
  end if;
  return new;
end $$;

-- 4. Порталын өгөгдлөөс Вэб админы (is_admin) эрхийг хасна
drop policy if exists leave_select on public.leave_requests;
create policy leave_select on public.leave_requests for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role('hr')));

drop policy if exists purchase_select on public.purchase_requests;
create policy purchase_select on public.purchase_requests for select to authenticated using (
  created_by = (select auth.uid())
  or (select public.has_role('senior'))
  or (select public.has_role('procurement'))
  or (select public.has_role('ceo'))
  or (type = 'office' and (select public.has_role('hr')))
);

drop policy if exists "ts_crews: hr write" on public.ts_crews;
create policy "ts_crews: hr write" on public.ts_crews for update to authenticated
  using ((select public.has_role('hr'))) with check ((select public.has_role('hr')));
drop policy if exists "ts_crews: staff read" on public.ts_crews;
create policy "ts_crews: staff read" on public.ts_crews for select to authenticated using ((select public.is_staff()));

drop policy if exists "ts_holidays: hr write" on public.ts_holidays;
create policy "ts_holidays: hr write" on public.ts_holidays for all to authenticated
  using ((select public.has_role('hr'))) with check ((select public.has_role('hr')));
drop policy if exists "ts_holidays: staff read" on public.ts_holidays;
create policy "ts_holidays: staff read" on public.ts_holidays for select to authenticated using ((select public.is_staff()));

drop policy if exists "ts_worker_private: hr only" on public.ts_worker_private;
create policy "ts_worker_private: hr only" on public.ts_worker_private for all to authenticated
  using ((select public.has_role('hr'))) with check ((select public.has_role('hr')));

drop policy if exists "ts_workers: hr write" on public.ts_workers;
create policy "ts_workers: hr write" on public.ts_workers for all to authenticated
  using ((select public.has_role('hr'))) with check ((select public.has_role('hr')));
drop policy if exists "ts_workers: staff read" on public.ts_workers;
create policy "ts_workers: staff read" on public.ts_workers for select to authenticated using ((select public.is_staff()));

create or replace function public.ts_can_view(p_worker uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_staff() and (
    public.has_role('hr') or public.has_role('ceo') or public.ts_can_enter(p_worker)
    or exists (
      select 1 from public.ts_workers w, public.staff st
       where w.id = p_worker and st.user_id = (select auth.uid())
         and (w.user_id = st.user_id or w.chain && st.roles)));
$$;

-- 5. Хүний нөөцийн үйлдэл (hr-actions.ts) Вэб админы бүртгэлийг өөрчлөхгүй байхыг secret key-ээр шалгадаг
grant select on public.admins to service_role;
