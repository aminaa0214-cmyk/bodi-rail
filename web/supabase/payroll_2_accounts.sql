-- Цалингийн данс, цалингийн мэдээллийн эрх. payroll.sql-ийн дараа ажиллуулна. Дахин ажиллуулахад аюулгүй.
--
-- 1. Цалингийн мэдээллийг (үндсэн цалин, зэрэг, НДШ хувь г.м.) зөвхөн хүний нөөц засна. Нягтлан, захирал харна.
-- 2. Цалингийн дансыг ажилтан өөрөө "Хувийн мэдээлэл"-д оруулна (staff_profiles.bank_name, bank_account).
--    Ажилтан оруулаагүй бол хүний нөөцийн оруулсан данс (pay_profiles.bank, account_no) ашиглагдана.

drop policy if exists "pay_profiles: write" on public.pay_profiles;
create policy "pay_profiles: write" on public.pay_profiles for all to authenticated
  using ((select public.has_role('hr'))) with check ((select public.has_role('hr')));

-- Цалин орох данс. by_self = ажилтан өөрөө оруулсан.
-- Нягтлан, хүний нөөц, захирал бүх ажилтныхыг; бусад ажилтан зөвхөн өөрийнхийг харна.
drop function if exists public.pay_accounts();
create function public.pay_accounts()
returns table (worker_id uuid, user_id uuid, bank text, account_no text, by_self boolean)
language sql stable security definer set search_path = '' as $$
  select w.id, w.user_id,
         case when x.self then nullif(trim(sp.bank_name), '') else pp.bank end,
         case when x.self then trim(sp.bank_account) else pp.account_no end,
         x.self
    from public.ts_workers w
    left join public.staff_profiles sp on sp.user_id = w.user_id
    left join public.pay_profiles pp on pp.worker_id = w.id
    cross join lateral (select coalesce(trim(sp.bank_account), '') <> '' as self) x
   where public.pay_staff() or (w.user_id is not null and w.user_id = (select auth.uid()));
$$;
revoke execute on function public.pay_accounts() from public, anon;
grant execute on function public.pay_accounts() to authenticated;
