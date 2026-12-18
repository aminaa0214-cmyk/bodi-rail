-- Ээлжийн амралтын мөнгө бодуулах хүсэлт, "Биеэр эдлэхгүй" сонголтыг хасах (2026-12-18). Дахин ажиллуулж болно.
--
-- Дүрэм (хүний нөөцийн шийдвэр):
--   * Ээлжийн амралтыг биеэр эдэлнэ (ХТХ 99.1): шинэ өргөдөлд mode = 'none' сонгох боломжгүй. Хуучин өргөдлүүд хэвээр.
--   * Амралтын мөнгийг зөвхөн сарын сүүлийн цалинтай хамт бодно: pay_month = тухайн цалингийн сарын 1-ний өдөр.
--   * Ажлын жилд 1 удаа, бүтнээр олгоно (А/191 журмын 3.2): нэг ажилтны нэг ажлын жилд (year_from) хүлээгдэж буй
--     эсвэл зөвшөөрсөн мөнгөний хүсэлт нэгээс илүү байж болохгүй. Татгалзсан, цуцалсан хүсэлт тооцогдохгүй.
--   * А/191 журмын 3.1: амралтын цалинг амралт эдлэхээс өмнө олгоно. Порталд анхааруулга харуулна (хориглохгүй).
--   * Эрх: анх ажилд орсноос 6 сар (ХТХ), дараа нь өмнөх ээлжийн амралтаас 6 сарын дараа (компанийн журам). Порталд анхааруулга.

begin;

alter table public.leave_requests
  add column if not exists pay_month date check (pay_month is null or extract(day from pay_month) = 1);
comment on column public.leave_requests.pay_month is
  'Ээлжийн амралтын мөнгийг бодуулах сарын сүүлийн цалин (сарын 1-ний өдөр). null = энэ өргөдлөөр мөнгө хүсээгүй. pay, pay_date = хуучин өргөдлийн талбар.';

-- Ажлын жилд нэг удаа
create unique index if not exists leave_requests_pay_once
  on public.leave_requests (user_id, year_from)
  where pay_month is not null and status in ('pending', 'approved');

-- Шинэ өргөдөл: биеэр эдлэхгүй сонголтгүй; мөнгө хүсвэл ажлын жилийг заавал бичнэ
drop policy if exists leave_insert on public.leave_requests;
create policy leave_insert on public.leave_requests for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and (select public.is_staff())
    and status = 'pending'
    and extra_days is null and decision_note is null and decided_by is null and decided_at is null
    and mode in ('full', 'partial')
    and (pay_month is null or year_from is not null)
  );

-- Нягтлан, захирал: цалин бодоход зөвшөөрсөн мөнгөний хүсэлтийг харна
drop policy if exists leave_select_pay on public.leave_requests;
create policy leave_select_pay on public.leave_requests for select to authenticated
  using (pay_month is not null and status = 'approved' and (select public.pay_staff()));

-- Ээлжийн амралтын цалингийн бодолт порталаар (Excel-ийн AL_ хуудасны арга) бодогдоно. Ажилтан өөрийн бодолтыг
-- цалингийн хуудастай адил тухайн сарын цалин батлагдсаны дараа харна (Excel-ээс оруулсныг шууд).
drop policy if exists "pay_leave_calcs: read" on public.pay_leave_calcs;
create policy "pay_leave_calcs: read" on public.pay_leave_calcs for select to authenticated
  using (
    (select public.pay_staff())
    or (
      exists (select 1 from public.ts_workers w where w.id = pay_leave_calcs.worker_id and w.user_id = (select auth.uid()))
      and (
        pay_leave_calcs.source = 'excel'
        or exists (select 1 from public.pay_months m where m.month = pay_leave_calcs.month and m.status = 'approved')
      )
    )
  );

commit;
