-- Порталын "Байгууллагын бүтэц" хуудас (/butets) (2026-12-15). Дахин ажиллуулж болно.
-- Энгийн ажилтан RLS-ээр зөвхөн өөрийнхөө цаг бүртгэлийн мөрийг хардаг. Тиймээс энэ функц бүх идэвхтэй ажилтны
-- зөвхөн нэр, албан тушаал, бүлэг, зааварлагч, зураг, худалдан авалтын үүрэгтэй эсэхийг буцаана:
-- регистр, цалин, цаг бүртгэл гарахгүй.
-- Хэлтэс, нэгжид хуваарилах нь web/lib/org.ts-д (албан тушаалаар; худалдан авалтын үүрэгтэй бол Санхүү бүртгэлийн хэлтэст).

drop function if exists public.org_chart();
create function public.org_chart()
returns table (id uuid, full_name text, "position" text, grp text, instructor_id uuid, photo_url text, procurement boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select w.id, w.full_name, w.position, w.grp, w.instructor_id, s.photo_url,
         coalesce('procurement' = any(s.roles), false)
    from public.ts_workers w
    left join public.staff s on s.user_id = w.user_id
   where w.is_active and public.is_staff()
   order by w.sort_order, w.full_name;
$$;

revoke execute on function public.org_chart() from public, anon;
grant execute on function public.org_chart() to authenticated;
