-- Өмнөх саруудын цалинг Excel-ээс оруулахад бэлтгэнэ. payroll.sql-ийн дараа ажиллуулна. Дахин ажиллуулахад аюулгүй.
--
-- pay_months.source: portal = порталаар бодсон; excel = Tsalin.xlsm-ээс бэлэн дүнгээр оруулсан.
-- Excel-ээс оруулсан сарт цаг бүртгэл байхгүй тул засварт нээж дахин бодвол дүн арилна. Иймд засварт нээхийг хаана.

alter table public.pay_months add column if not exists source text not null default 'portal';
alter table public.pay_months drop constraint if exists pay_months_source_check;
alter table public.pay_months add constraint pay_months_source_check check (source in ('portal', 'excel'));
comment on column public.pay_months.source is 'portal = порталаар бодсон; excel = Excel-ээс бэлэн дүнгээр оруулсан (засварт нээхгүй)';

-- pay_act: payroll.sql-ийнхтэй ижил, зөвхөн Excel-ээс оруулсан сарыг засварт нээхгүй.
create or replace function public.pay_act(p_month date, p_action text, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  m public.pay_months;
  v_note text := nullif(trim(p_note), '');
  v_label text := to_char(p_month, 'YYYY') || ' оны ' || extract(month from p_month)::int || '-р сар';
begin
  if p_action not in ('submit','approve','return','reopen') then raise exception 'Үйлдэл буруу байна.'; end if;
  if p_action in ('return','reopen') and v_note is null then raise exception 'Шалтгааныг тайлбар хэсэгт бичнэ үү.'; end if;
  select * into m from public.pay_months where month = p_month for update;
  if not found then raise exception 'Сар олдсонгүй.'; end if;

  if p_action = 'submit' then
    if m.status <> 'draft' or not public.pay_editor() then raise exception 'Илгээх эрх алга, эсвэл аль хэдийн илгээгдсэн байна.'; end if;
    if not exists (select 1 from public.pay_items where month = p_month and result is not null) then
      raise exception 'Бодсон цалин алга. Эхлээд "Дахин бодох" товчийг дарна уу.';
    end if;
    update public.pay_months set status = 'review', submitted_at = now(), submitted_by = auth.uid(), note = v_note where month = p_month;
    insert into public.notifications (user_id, kind, ref, title, body, link)
    select s.user_id, 'payroll', p_month::text || ':' || now()::text, v_label || 'ын цалин батлуулахаар ирлээ', v_note,
           '/tsalin-bodolt/' || p_month::text
      from public.staff s where s.is_active and 'ceo' = any(s.roles)
    on conflict (user_id, kind, ref) do nothing;

  elsif p_action in ('approve','return') then
    if m.status <> 'review' or not public.has_role('ceo') then raise exception 'Зөвхөн Гүйцэтгэх захирал илгээгдсэн цалинг шийдвэрлэнэ.'; end if;
    if p_action = 'approve' then
      update public.pay_months set status = 'approved', approved_at = now(), approved_by = auth.uid() where month = p_month;
      -- Ажилтан бүрт: цалингийн хуудас гарлаа
      insert into public.notifications (user_id, kind, ref, title, link)
      select w.user_id, 'payslip', p_month::text, v_label || 'ын цалингийн хуудас гарлаа', '/tsalin/' || p_month::text
        from public.pay_items i join public.ts_workers w on w.id = i.worker_id
       where i.month = p_month and w.user_id is not null
      on conflict (user_id, kind, ref) do nothing;
    else
      update public.pay_months set status = 'draft', submitted_at = null where month = p_month;
    end if;
    insert into public.notifications (user_id, kind, ref, title, body, link)
    select s.user_id, 'payroll', p_month::text || ':' || now()::text,
           v_label || 'ын цалин ' || case p_action when 'approve' then 'батлагдлаа' else 'буцаагдлаа' end, v_note,
           '/tsalin-bodolt/' || p_month::text
      from public.staff s where s.is_active and s.roles && array['accountant','hr']
    on conflict (user_id, kind, ref) do nothing;

  else -- reopen
    if m.status <> 'approved' or not public.pay_editor() then raise exception 'Зөвхөн батлагдсан цалинг засварт нээнэ.'; end if;
    if m.source = 'excel' then raise exception 'Excel-ээс оруулсан сарыг засварт нээхгүй.'; end if;
    update public.pay_months set status = 'draft', submitted_at = null, approved_at = null, approved_by = null where month = p_month;
  end if;

  insert into public.pay_events (month, actor, action, note) values (p_month, auth.uid(), p_action, v_note);
end;
$$;

revoke execute on function public.pay_act(date, text, text) from public, anon;
grant execute on function public.pay_act(date, text, text) to authenticated;
