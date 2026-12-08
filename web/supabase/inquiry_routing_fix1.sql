-- inquiry_routing.sql-ийн засвар (2026-12-08): шинэ хүсэлт ирэхэд хариуцагчид порталын мэдэгдэл үүсгэдэггүй байсан.
-- BEFORE, AFTER хоёр trigger хоёулаа tg_op = 'INSERT' тул tg_when-ээр ялгана. Дахин ажиллуулж болно.
create or replace function public.inquiries_route_trg()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_when = 'BEFORE' then
    new.assigned_role := public.inquiry_route(new.kind, new.answers);
    new.assigned_to := null;
    new.assigned_at := case when new.assigned_role is not null then now() end;
    return new;
  end if;
  perform public.inquiry_notify(new.id);
  return null;
end $$;
