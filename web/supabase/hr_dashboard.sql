-- Порталын "Дашбоард" хэсгийн хүний нөөцийн тойм (2026-12-11).
-- Захирал ('ceo') болон Хүний нөөц ('hr') харна. Анкет, амралтын хүснэгтийг захирал шууд уншиж чадахгүй (RLS),
-- тиймээс энэ функц зөвхөн нэгтгэсэн тоо, амарч буй ажилтны нэр, огноог буцаана: анкетын хувийн мэдээлэл гарахгүй.
-- Дахин ажиллуулж болно.

create or replace function public.hr_dashboard()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_today date := (now() at time zone 'Asia/Ulaanbaatar')::date;
  v_month date := date_trunc('month', v_today)::date;
  v_year  date := date_trunc('year', v_today)::date;
begin
  if not (public.has_role('hr') or public.has_role('ceo')) then
    raise exception 'Захирал эсвэл хүний нөөцийн эрх шаардлагатай.';
  end if;

  return jsonb_build_object(
    'today', v_today,

    -- Ажилтнууд: цаг бүртгэлийн жагсаалтаар (нэвтрэх эрхгүй ажилтан ч орно)
    'workers', jsonb_build_object(
      'by_group', coalesce((
        select jsonb_object_agg(grp, n) from (
          select grp, count(*) n from public.ts_workers where is_active group by grp) g), '{}'::jsonb),
      'inactive', (select count(*) from public.ts_workers where not is_active),
      'no_login', (select count(*) from public.ts_workers where is_active and user_id is null),
      'logins',   (select count(*) from public.staff where is_active)
    ),

    -- Ээлжийн амралт
    'leave', jsonb_build_object(
      'pending', (select count(*) from public.leave_requests where status = 'pending'),
      'approved_year', (select count(*) from public.leave_requests
                         where status = 'approved' and created_at >= v_year),
      'approved_year_days', (select coalesce(sum(total_days), 0) from public.leave_requests
                              where status = 'approved' and created_at >= v_year),
      -- Өнөөдөр амарч буй: зөвшөөрсөн өргөдлийн аль нэг хэсэг өнөөдрийг агуулсан
      'today', coalesce((
        select jsonb_agg(jsonb_build_object('name', full_name, 'from', f, 'to', t) order by t, full_name) from (
          select distinct on (l.id) l.full_name, (s->>'from')::date f, (s->>'to')::date t
            from public.leave_requests l, jsonb_array_elements(l.segments) s
           where l.status = 'approved' and v_today between (s->>'from')::date and (s->>'to')::date
           order by l.id, (s->>'from')::date) x), '[]'::jsonb),
      -- Ойрын 30 хоногт эхлэх
      'upcoming', coalesce((
        select jsonb_agg(jsonb_build_object('name', full_name, 'from', f, 'to', t) order by f, full_name) from (
          select l.full_name, (s->>'from')::date f, (s->>'to')::date t
            from public.leave_requests l, jsonb_array_elements(l.segments) s
           where l.status = 'approved' and (s->>'from')::date between v_today + 1 and v_today + 30) x), '[]'::jsonb)
    ),

    -- Сонгон шалгаруулалт
    'hiring', jsonb_build_object(
      'open_jobs', (select count(*) from public.jobs where is_active),
      'by_status', coalesce((
        select jsonb_object_agg(status, n) from (
          select status, count(*) n from public.applications group by status) a), '{}'::jsonb),
      'this_month', (select count(*) from public.applications
                      where (created_at at time zone 'Asia/Ulaanbaatar')::date >= v_month),
      -- Шийдвэрлээгүй (шинэ, хянасан) анкет албан тушаалаар
      'open_by_position', coalesce((
        select jsonb_agg(jsonb_build_object('position', position, 'n', n) order by n desc, position) from (
          select position, count(*) n from public.applications
           where status in ('new', 'reviewed') group by position) p), '[]'::jsonb)
    )
  );
end $$;

revoke all on function public.hr_dashboard() from public, anon;
grant execute on function public.hr_dashboard() to authenticated;
