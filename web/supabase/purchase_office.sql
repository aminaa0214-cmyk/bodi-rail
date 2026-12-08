-- Оффисын хангамжийн хүсэлтийн урсгал (2026-12-07).
--   Худалдан авалт (purchase): Ахлах инженер хянана → Худалдан авалтын ажилтан үнийн санал → Захирал → Худалдан авалтын ажилтан хүлээн авна
--   Оффисын хангамж (office):  Хүний нөөц хянана → Захирал → Хүний нөөц хүлээн авна (үнийн саналын шат алга)
-- Дахин ажиллуулж болно.

create or replace function public.purchase_act(p_id uuid, p_action text, p_note text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  r public.purchase_requests;
  v_new text;
  v_note text := nullif(trim(p_note), '');
  v_office boolean;
  v_reviewer boolean;
  v_buyer boolean;
begin
  select * into r from public.purchase_requests where id = p_id for update;
  if not found then raise exception 'Хүсэлт олдсонгүй.'; end if;
  v_office := r.type = 'office';
  v_reviewer := public.has_role(case when v_office then 'hr' else 'senior' end);
  v_buyer := public.has_role(case when v_office then 'hr' else 'procurement' end);

  if p_action = 'approve' and r.status = 'review' and v_reviewer then v_new := case when v_office then 'ceo' else 'sourcing' end;
  elsif p_action = 'return' and r.status = 'review' and v_reviewer then v_new := 'returned';
  elsif p_action = 'reject' and ((r.status = 'review' and v_reviewer) or (r.status = 'ceo' and public.has_role('ceo'))) then v_new := 'rejected';
  elsif p_action = 'to_ceo' and not v_office and r.status = 'sourcing' and public.has_role('procurement') then
    if r.selected_quote is null or not exists (select 1 from jsonb_array_elements(r.quotes) q where q->>'id' = r.selected_quote) then
      raise exception 'Үнийн саналаас нэг нийлүүлэгчийг сонгоно уу.';
    end if;
    v_new := 'ceo';
  elsif p_action = 'ceo_ok' and r.status = 'ceo' and public.has_role('ceo') then v_new := 'ordered';
  elsif p_action = 'ceo_back' and r.status = 'ceo' and public.has_role('ceo') then v_new := case when v_office then 'review' else 'sourcing' end;
  elsif p_action = 'received' and r.status = 'ordered' and v_buyer then v_new := 'done';
  elsif p_action = 'cancel' and r.status in ('review','returned') and r.created_by = auth.uid() then v_new := 'cancelled';
  else
    raise exception 'Энэ үйлдлийг хийх эрх танд алга, эсвэл хүсэлтийн төлөв өөрчлөгдсөн байна. Хуудсыг дахин ачаална уу.';
  end if;

  if p_action in ('return','reject','ceo_back') and v_note is null then
    raise exception 'Шалтгааныг тайлбар хэсэгт бичнэ үү.';
  end if;

  update public.purchase_requests
     set status = v_new, updated_at = now(),
         reason = case when p_action = 'to_ceo' then v_note else reason end,
         -- Явцын аль шат дээр татгалзсан (lib/purchase.ts FLOW.steps-ийн индекс)
         rejected_step = case when v_new = 'rejected' then (case when r.status = 'review' then 1 when v_office then 2 else 3 end) else rejected_step end
   where id = p_id;
  insert into public.purchase_events (request_id, actor, action, note) values (p_id, auth.uid(), p_action, v_note);
end $$;

-- Хүний нөөц оффисын хангамжийн бүх хүсэлтийг харна
drop policy if exists purchase_select on public.purchase_requests;
create policy purchase_select on public.purchase_requests for select to authenticated using (
  created_by = (select auth.uid())
  or (select public.has_role('senior'))
  or (select public.has_role('procurement'))
  or (select public.has_role('ceo'))
  or (type = 'office' and (select public.has_role('hr')))
  or (select public.is_admin())
);
