-- Вэб админы эрхийг info@bodirail.mn руу шилжүүлнэ (2026-12-08). hr_rights.sql-ийн дараа,
-- info@bodirail.mn нэвтрэх бүртгэлийг (Supabase Authentication) үүсгэсний дараа ажиллуулна.
-- info@ админ болсон тохиолдолд л бусад бүх бүртгэлийн Вэб админы эрхийг хасна. Тэдний порталын
-- үүргүүд (staff.roles, жишээ нь Хүний нөөц) хэвээр үлдэнэ. Дахин ажиллуулж болно.

insert into public.admins (user_id, email)
select id, email from auth.users where lower(email) = 'info@bodirail.mn'
on conflict do nothing;

delete from public.admins
 where user_id <> (select id from auth.users where lower(email) = 'info@bodirail.mn')
   and exists (select 1 from public.admins a join auth.users u on u.id = a.user_id where lower(u.email) = 'info@bodirail.mn');

select u.email as "Вэб админ" from public.admins a join auth.users u on u.id = a.user_id;
