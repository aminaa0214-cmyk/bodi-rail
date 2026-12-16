-- Хүүхэд асрах чөлөө: ажилтны чөлөөний хугацаа.
-- Чөлөөтэй өдрүүд цаг бүртгэлд PL гэж бөглөгдөнө. Сар бүтэн чөлөөтэй бол цалин олгохгүй,
-- ажил олгогчийн НДШ-ийг хөдөлмөрийн хөлсний доод хэмжээгээр бодно (lib/payroll.ts CHILDCARE_SHI).
-- Дахин ажиллуулахад аюулгүй.

alter table public.ts_workers
  add column if not exists childcare_from date,
  add column if not exists childcare_until date;

alter table public.ts_workers drop constraint if exists ts_workers_childcare_check;
alter table public.ts_workers add constraint ts_workers_childcare_check
  check (childcare_from is null or (childcare_until is not null and childcare_until >= childcare_from));

comment on column public.ts_workers.childcare_from is 'Хүүхэд асрах чөлөө эхэлсэн өдөр (хоосон бол өмнөөс нь)';
comment on column public.ts_workers.childcare_until is 'Хүүхэд асрах чөлөө дуусах өдөр (хамааруулан). Эрт ажилд орвол ажилд орохын өмнөх өдөр.';

-- Байгууллагын бүтэц: өнөөдөр чөлөөтэй бол дуусах өдрийг буцаана
drop function if exists public.org_chart();
create function public.org_chart()
returns table (id uuid, full_name text, "position" text, grp text, instructor_id uuid, photo_url text, procurement boolean, childcare_until date)
language sql
stable
security definer
set search_path = ''
as $$
  select w.id, w.full_name, w.position, w.grp, w.instructor_id, s.photo_url,
         coalesce('procurement' = any(s.roles), false),
         case
           when w.childcare_until >= (now() at time zone 'Asia/Ulaanbaatar')::date
            and (w.childcare_from is null or w.childcare_from <= (now() at time zone 'Asia/Ulaanbaatar')::date)
           then w.childcare_until
         end
    from public.ts_workers w
    left join public.staff s on s.user_id = w.user_id
   where w.is_active and public.is_staff()
   order by w.sort_order, w.full_name;
$$;

revoke execute on function public.org_chart() from public, anon;
grant execute on function public.org_chart() to authenticated;
