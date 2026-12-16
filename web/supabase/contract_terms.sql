-- Хөдөлмөрийн гэрээний хугацаа (Хөдөлмөрийн тухай хууль, 50 дугаар зүйл)
-- Үндсэн ажилтан: хугацаагүй гэрээ. Гэрээт ажилтан: хугацаатай гэрээ, дуусах өдөртэй.
-- Өдөр бүрийн cron (/api/cron/timesheet) дуусахаас 30, 14, 7 хоногийн өмнө болон дууссан өдөр хүний нөөцөд мэдэгдэнэ.
-- Supabase SQL Editor дээр нэг удаа ажиллуулна. Дахин ажиллуулахад аюулгүй.

begin;

alter table public.ts_workers
  add column if not exists contract_type text not null default 'indefinite',
  add column if not exists contract_start date,
  add column if not exists contract_end date;

alter table public.ts_workers drop constraint if exists ts_workers_contract_type_check;
alter table public.ts_workers add constraint ts_workers_contract_type_check
  check (contract_type in ('indefinite', 'fixed'));

alter table public.ts_workers drop constraint if exists ts_workers_contract_end_check;
alter table public.ts_workers add constraint ts_workers_contract_end_check
  check (
    (contract_type = 'indefinite' and contract_end is null)
    or (contract_type = 'fixed' and contract_end is not null and (contract_start is null or contract_end >= contract_start))
  );

comment on column public.ts_workers.contract_type is 'indefinite = хугацаагүй, fixed = хугацаатай (ХТХ 50.1)';
comment on column public.ts_workers.contract_start is 'Хугацаатай гэрээ анх эхэлсэн өдөр (сунгалтуудыг оролцуулан нийт хугацааг ХТХ 50.4-өөр 2 жилээс хэтэрч буйг шалгахад)';
comment on column public.ts_workers.contract_end is 'Хугацаатай гэрээ дуусах өдөр';

-- Одоогийн гэрээт ажилтнууд: Худалдан авалтын мэргэжилтэн 2027-01-15, бусад нь 2026-12-31
update public.ts_workers
   set contract_type = 'fixed',
       contract_end = case when position = 'Худалдан авалтын мэргэжилтэн' then date '2027-01-15' else date '2026-12-31' end
 where grp = 'contract' and is_active and contract_type = 'indefinite';

-- ХТХ 97.1.6 (2023-07-07-ны нэмэлт): Наадам 7 сарын 10–15. 2027 оны жагсаалтад 10-ны өдөр дутуу байсан.
insert into public.ts_holidays (day, name)
values (date '2027-07-10', 'Үндэсний их баяр наадам')
on conflict (day) do nothing;

commit;

select full_name, position, contract_type, contract_end
  from public.ts_workers
 where contract_type = 'fixed'
 order by contract_end;
