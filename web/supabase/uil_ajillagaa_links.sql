-- Худалдаа, Үйлчилгээ хуудсыг "Үйл ажиллагаа" (/uil-ajillagaa) болгон нэгтгэсний дараа (2026-12-08)
-- нүүр хуудасны "Бидний үйлчилгээ" картуудын "Дэлгэрэнгүй" холбоосыг шинэ хаяг руу солино.
-- Хуучин хаяг redirect-ээр ажилласаар байгаа тул заавал биш. Дахин ажиллуулж болно.

update public.offerings
   set href = case
     when href = '/hudaldaa' then '/uil-ajillagaa#hudaldaa'
     when href like '/hudaldaa#%' then '/uil-ajillagaa#' || split_part(href, '#', 2)
     when href = '/uilchilgee' then '/uil-ajillagaa'
     when href like '/uilchilgee#%' then '/uil-ajillagaa#' || split_part(href, '#', 2)
   end
 where href = '/hudaldaa' or href like '/hudaldaa#%' or href = '/uilchilgee' or href like '/uilchilgee#%';

select section, title, href from public.offerings where href is not null and href <> '' order by section, sort_order;
