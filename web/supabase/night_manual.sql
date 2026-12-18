-- Маршрутгүй ажилтны шөнийн цаг гараар (2026-12-18). schedule_change.sql-ийн дараа ажиллуулна. Дахин ажиллуулж болно.
--
-- Шөнийн цагийг үндсэндээ маршрутын бүртгэлээс автоматаар бодно (lib/routes.ts).
-- Маршрутгүй ч шөнө ажилладаг ажилтанд (чингэлэг өргөгчийн оператор, тээврийн хэлтэс) хүний нөөц
-- ts_workers.night_manual-ийг асаана. Тэдний хагас сарын хүснэгтэд өдөр бүрийн шөнө ажилласан цагийг
-- (days->'n', 22:00–06:00) хүснэгтийг засах эрхтэй хүн бичнэ: хүний нөөц, оруулагч, эсвэл батлах шатандаа
-- тээвэр зохион байгуулалтын инженер. Шөнийн цаг = маршрутаас + гараар (lib/timesheet.ts nightOf).
-- Бусад ажилтны 'n'-ийг тооцохгүй (хуучин хүснэгтэд үлдсэн утгыг давхар тоолохгүйн тулд).

alter table public.ts_workers
  add column if not exists night_manual boolean not null default false;

comment on column public.ts_workers.night_manual is 'true: маршрутгүй ажилтан, шөнийн цагийг хүснэгтэд гараар оруулна (days->n). false: шөнийн цаг зөвхөн маршрутаас.';

create or replace function public.ts_save(
  p_worker uuid,
  p_period date,
  p_days jsonb,
  p_fund numeric default null,
  p_set_fund boolean default false,
  p_sched_reason text default null,
  p_sched_note text default null,
  p_set_sched boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  w public.ts_workers;
  s public.ts_sheets;
  v_exists boolean;
  v_hr boolean := public.has_role('hr');
  v_end date;
  v_days jsonb;
  v_old jsonb;
  v_changes jsonb;
  v_fund_changed boolean;
  v_reason text := nullif(trim(coalesce(p_sched_reason, '')), '');
  v_snote text := nullif(trim(coalesce(p_sched_note, '')), '');
  v_sched_changed boolean;
  v_notes text[] := '{}';
begin
  select * into w from public.ts_workers where id = p_worker;
  if not found then raise exception 'Ажилтан олдсонгүй.'; end if;
  if extract(day from p_period) not in (1, 16) then raise exception 'Хугацаа буруу байна.'; end if;
  v_end := case when extract(day from p_period) = 1 then p_period + 14
                else (date_trunc('month', p_period) + interval '1 month - 1 day')::date end;

  if p_days is null or jsonb_typeof(p_days) <> 'object' then raise exception 'Өдрийн мэдээлэл буруу байна.'; end if;
  if exists (
    select 1 from jsonb_each(p_days) e
     where e.key !~ '^\d{4}-\d{2}-\d{2}$' or jsonb_typeof(e.value) <> 'object'
        or coalesce(e.value->>'t', '') not in ('office','travel','remote','site','repair','escort','heat','rest','sl','ul','al','pl')
  ) then
    raise exception 'Өдрийн мэдээлэл буруу байна.';
  end if;
  if exists (select 1 from jsonb_each(p_days) e where e.key::date < p_period or e.key::date > v_end) then
    raise exception 'Хугацаанаас гадуурх өдөр байна.';
  end if;
  if exists (
    select 1 from jsonb_each(p_days) e
     where coalesce((e.value->>'h')::numeric, 0) not between 0 and 24
        or coalesce((e.value->>'n')::numeric, 0) not between 0 and 24
        or coalesce(e.value->>'in', '00:00') !~ '^([01]\d|2[0-3]):[0-5]\d$'
        or coalesce(e.value->>'out', '00:00') !~ '^([01]\d|2[0-3]):[0-5]\d$'
  ) then
    raise exception 'Цаг 0–24 хооронд, ирсэн/явсан цаг 08:30 хэлбэртэй байна.';
  end if;
  -- Гараар оруулах шөнийн цаг: нэг хуанлийн өдөрт 22:00–24:00 ба 00:00–06:00 = 8 цагаас ихгүй, ажилласан цагаас ихгүй
  if w.night_manual and exists (
    select 1 from jsonb_each(p_days) e
     where coalesce((e.value->>'n')::numeric, 0) > least(8, coalesce((e.value->>'h')::numeric, 0))
  ) then
    raise exception 'Шөнийн цаг нэг өдөрт 8 цагаас, ажилласан цагаас их байж болохгүй.';
  end if;
  if p_set_fund and p_fund is not null and (p_fund < 0 or p_fund > 31) then raise exception 'Фонд хоног буруу байна.'; end if;
  if p_set_sched and v_reason is not null and v_reason not in ('company', 'employee') then raise exception 'Хуваарийн өөрчлөлтийн шалтгаан буруу байна.'; end if;
  if p_set_sched and char_length(coalesce(v_snote, '')) > 500 then raise exception 'Тайлбар 500 тэмдэгтээс хэтэрсэн байна.'; end if;
  if v_reason is null then v_snote := null; end if;

  select * into s from public.ts_sheets where worker_id = p_worker and period_start = p_period for update;
  v_exists := found;
  if v_exists then
    if not (v_hr
            or (s.status in ('draft','returned') and public.ts_can_enter(p_worker))
            or (s.status = 'review' and public.has_role(s.chain[s.step]))) then
      raise exception 'Энэ хүснэгтийг засах эрх танд алга, эсвэл төлөв нь өөрчлөгдсөн байна. Хуудсыг дахин ачаална уу.';
    end if;
  else
    if not w.is_active then raise exception 'Идэвхгүй ажилтан байна.'; end if;
    if not (v_hr or public.ts_can_enter(p_worker)) then raise exception 'Энэ ажилтны цагийг оруулах эрх танд алга.'; end if;
  end if;
  v_old := coalesce(s.days, '{}'::jsonb);

  if v_hr then
    v_days := p_days;
  elsif w.night_manual then
    -- Маршрутгүй ажилтан: засах эрхтэй хүн шөнийн цагийг бичнэ, ирсэн/явсан цагийг зөвхөн хүний нөөц
    select coalesce(jsonb_object_agg(e.key,
             (e.value - 'in' - 'out')
             || jsonb_strip_nulls(jsonb_build_object('in', v_old->e.key->'in', 'out', v_old->e.key->'out'))),
           '{}'::jsonb)
      into v_days
      from jsonb_each(p_days) e;
  else
    select coalesce(jsonb_object_agg(e.key,
             (e.value - 'n' - 'in' - 'out')
             || jsonb_strip_nulls(jsonb_build_object('n', v_old->e.key->'n', 'in', v_old->e.key->'in', 'out', v_old->e.key->'out'))),
           '{}'::jsonb)
      into v_days
      from jsonb_each(p_days) e;
  end if;

  select jsonb_object_agg(k, jsonb_build_array(v_old->k, v_days->k))
    into v_changes
    from (select jsonb_object_keys(v_old) k union select jsonb_object_keys(v_days)) x
   where (v_old->k) is distinct from (v_days->k);
  v_fund_changed := v_hr and p_set_fund and p_fund is distinct from s.fund_days;
  -- Шалтгааныг зөвхөн хүний нөөц тэмдэглэнэ
  v_sched_changed := v_hr and p_set_sched and (v_reason is distinct from s.sched_reason or v_snote is distinct from s.sched_note);

  if v_fund_changed then
    v_notes := v_notes || ('Фонд хоног: ' || coalesce(s.fund_days::text, 'автомат') || ' → ' || coalesce(p_fund::text, 'автомат'));
  end if;
  if v_sched_changed then
    v_notes := v_notes || ('Хуваарийн өөрчлөлт: '
      || case s.sched_reason when 'company' then 'компанийн шийдвэр' when 'employee' then 'ажилтны шалтгаан' else 'өөрчлөөгүй' end
      || ' → '
      || case v_reason when 'company' then 'компанийн шийдвэр' when 'employee' then 'ажилтны шалтгаан' else 'өөрчлөөгүй' end
      || coalesce(' (' || v_snote || ')', ''));
  end if;

  if not v_exists then
    insert into public.ts_sheets (worker_id, period_start, days, fund_days, sched_reason, sched_note)
    values (p_worker, p_period, v_days, case when v_fund_changed then p_fund end,
            case when v_sched_changed then v_reason end, case when v_sched_changed then v_snote end)
    returning * into s;
    insert into public.ts_events (sheet_id, actor, action, note)
    values (s.id, auth.uid(), 'create', nullif(array_to_string(v_notes, E'\n'), ''));
  elsif v_changes is not null or v_fund_changed or v_sched_changed then
    update public.ts_sheets
       set days = v_days,
           fund_days = case when v_fund_changed then p_fund else fund_days end,
           sched_reason = case when v_sched_changed then v_reason else sched_reason end,
           sched_note = case when v_sched_changed then v_snote else sched_note end,
           updated_at = now()
     where id = s.id;
    insert into public.ts_events (sheet_id, actor, action, changes, note)
    values (s.id, auth.uid(), 'edit', v_changes, nullif(array_to_string(v_notes, E'\n'), ''));
  end if;
  return s.id;
end;
$$;

revoke execute on function public.ts_save(uuid, date, jsonb, numeric, boolean, text, text, boolean) from public, anon;
grant execute on function public.ts_save(uuid, date, jsonb, numeric, boolean, text, text, boolean) to authenticated;
