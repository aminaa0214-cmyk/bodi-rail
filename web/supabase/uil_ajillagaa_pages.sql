-- Үйл ажиллагааны хэсэг бүр тусдаа хуудастай боллоо (/uil-ajillagaa/<slug>).
-- 1) Картуудын холбоосыг шинэ хуудас руу заана.
-- 2) Нүүрний "Үйл ажиллагаа" картуудыг толгой цэсний дэд цэстэй ижил нэр, дараалалтай болгоно.
-- Кодыг нийлүүлж (deploy) дууссаны дараа Supabase SQL Editor-т ажиллуулна.

-- 1) Хуучин /uil-ajillagaa#хэсэг холбоос → шинэ хуудас
update public.offerings
   set href = case split_part(href, '#', 2)
     when 'cargo'    then '/uil-ajillagaa/teever'
     when 'hudaldaa' then '/uil-ajillagaa/hudaldaa'
     when 'selbeg'   then '/uil-ajillagaa/hudaldaa'
     when 'rent'     then '/uil-ajillagaa/turees'
     when 'repair'   then '/uil-ajillagaa/zasvar'
     when 'consult'  then '/uil-ajillagaa/zovloh'
     else href
   end
 where href like '/uil-ajillagaa#%';

-- 2) Нүүрний картууд: цэсний дараалал
update public.offerings
   set title = 'Хөдлөх бүрэлдэхүүн, сэлбэг худалдаа', sort_order = 20, href = '/uil-ajillagaa/hudaldaa'
 where section = 'home' and title = 'Худалдаа';

update public.offerings
   set title = 'Хөдлөх бүрэлдэхүүн түрээс', sort_order = 30, href = '/uil-ajillagaa/turees'
 where section = 'home' and title = 'Түрээс';

-- "Үйлчилгээ" карт → Илчит тэрэг засвар үйлчилгээ (тээвэр, зөвлөх тусдаа карттай)
update public.offerings
   set title = 'Илчит тэрэг засвар үйлчилгээ', sort_order = 40, href = '/uil-ajillagaa/zasvar',
       body = 'Evolution ТЭ33АС серийн гол замын зүтгүүрийн засвар үйлчилгээ.'
 where section = 'home' and title = 'Үйлчилгээ';

-- Шинэ карт: Зөвлөх үйлчилгээ (зургийг вэб админаас оруулна)
insert into public.offerings (section, sort_order, title, body, details, href, placeholder, is_active)
select 'home', 50, 'Зөвлөх үйлчилгээ',
       'Төмөр замын ачаа тээврийг төлөвлөх, зохион байгуулахад мэргэжлийн зөвлөгөө.',
       '{}', '/uil-ajillagaa/zovloh', 'мэргэжилтнүүд, төлөвлөлт', true
 where not exists (select 1 from public.offerings where section = 'home' and title = 'Зөвлөх үйлчилгээ');

-- Шинэ карт: Төмөр замын тээвэр (зургийг вэб админаас оруулна)
insert into public.offerings (section, sort_order, title, body, details, href, placeholder, is_active)
select 'home', 10, 'Төмөр замын тээвэр',
       'Тавантолгойгоос Гашуунсухайт, Зүүнбаян, Ханги чиглэлд төмөр замын ачаа тээвэр.',
       '{}', '/uil-ajillagaa/teever', 'ачааны галт тэрэг', true
 where not exists (select 1 from public.offerings where section = 'home' and title = 'Төмөр замын тээвэр');

select sort_order, title, href, image_src from public.offerings where section = 'home' order by sort_order;
