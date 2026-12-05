# Бодь Рэйл — Next.js хувилбар

Репогийн root дахь HTML сайтыг Next.js (App Router) + Tailwind CSS + TypeScript руу шилжүүлж буй хувилбар.
Шилжилт дуусах хүртэл хоёулаа зэрэгцэн байна.

## Ажиллуулах

Node.js 20.9 буюу түүнээс дээш хувилбар шаардлагатай.

```bash
cd web
npm install
npm run dev        # http://localhost:3000
npm run typecheck  # TypeScript шалгах
npm run build      # production build
```

## Хуудсууд

| URL | Файл |
|---|---|
| `/` | `app/page.tsx` |
| `/hudaldaa` | `app/hudaldaa/page.tsx` |
| `/uilchilgee` | `app/uilchilgee/page.tsx` |
| `/medee/<slug>` | `app/medee/[slug]/page.tsx`, агуулга нь Supabase-ийн `news` хүснэгт |
| `/hunii-nuuts` | `app/hunii-nuuts/page.tsx`, ажлын байр нь Supabase-ийн `jobs` хүснэгт, хангамж нь `content/jobs.ts`, анкетын талбарууд нь `lib/application.ts` |

## Хавтасны бүтэц

```
app/                 хуудсууд, layout (header + footer), globals.css (өнгө, фонт)
app/actions/         Server Action: маягтыг и-мэйлээр илгээх
components/layout/   SiteHeader, SiteFooter, Hero, PageHero, Brand
components/ui/       Button, Pill, Tag, Chip, Card, Section, SectionHead, Stats ...
components/sections/ Licenses, FleetCarousel, Timeline, PartnerLogos, NewsCard, Split ...
components/forms/    InquiryForm, Field, FormSection
content/             давтагддаг өгөгдөл: холбоо барих, цэс, зөвшөөрөл, хамтрагч, слайд
lib/                 туслах функцууд, Supabase-аас унших (data.ts, supabase.ts), маягтын тохиргоо
public/images/       зургууд
```

- **Өнгө өөрчлөх**: `app/globals.css` доторх `@theme`.
- **Слайд нэмэх**: `content/fleet.ts`.
- **Утас, хаяг өөрчлөх**: `content/site.ts`. Бүх хуудсанд нэг дор өөрчлөгдөнө.

## Админ хуудас (`/admin`)

Мэдээ, ажлын зар, түрээслүүлэх/худалдах хөдлөх бүрэлдэхүүн болон нүүр хуудасны үйлчилгээний картуудыг
`/admin` хуудаснаас нэмж, засаж, нууж, устгана. Хадгалсан өөрчлөлт сайтад шууд гарна.
Зургийг хуудаснаас оруулахад Supabase Storage-ийн `site-images` bucket-д хадгалагдана.

**Админ нэмэх:**
1. Supabase → Authentication → Users → **Add user** → **Create new user** (и-мэйл, нууц үг, *Auto Confirm User*).
2. SQL Editor дээр: `insert into public.admins (user_id, email) select id, email from auth.users where email = 'нэр@bodirail.mn';`

Нэвтэрсэн ч `admins` хүснэгтэд байхгүй хэрэглэгч юу ч засаж чадахгүй (RLS). Аюулгүй байдлын үүднээс
Authentication → Sign In / Providers хэсэгт **Allow new users to sign up**-ийг унтраахыг зөвлөж байна.

Код: `app/admin/` (хуудас, `actions.ts`), `components/admin/`, `lib/admin.ts`, `proxy.ts` (нэвтрэлтийн session).

## Дотоод систем (`/dotood`): ээлжийн амралт, худалдан авалт

Ажилтнууд и-мэйл, нууц үгээр нэвтэрч хүсэлт гаргаж, батлах хүмүүс нь шийдвэрлэдэг хэсэг. Сайтын footer дахь
**Ажилтны нэвтрэх** холбоос, эсвэл шууд `/dotood` хаягаар орно.

| URL | Юу |
|---|---|
| `/dotood` | Нүүр: шинэ хүсэлт гаргах, миний шийдвэр хүлээж буй хүсэлтүүд |
| `/dotood/hudaldan-avalt` | Худалдан авалт (ХА) ба оффисын хангамжийн (ОХ) хүсэлт |
| `/dotood/amralt` | Ээлжийн амралт олгохыг хүссэн өргөдөл (дотоод журмын 3-р хавсралт) |
| `/dotood/minii-medeelel` | Миний мэдээлэл: ажлын мэдээллийг харах, зураг, утас, хаяг, яаралтай үед холбогдох хүнийг өөрөө засах (толгой хэсгийн нэр дээр дарж орно) |
| `/dotood/nuuts-ug` | Ажилтан нууц үгээ солих |
| `/admin/staff` | Админ: ажилтан нэмэх, үүрэг томилох, идэвхгүй болгох, нууц үг шинэчлэх |

**Худалдан авалтын явц:** Инженер хүсэлт гаргана → Ахлах инженер батална (эсвэл засварт буцаана, татгалзана) →
Худалдан авалтын ажилтан нийлүүлэгчдийн үнийн санал оруулж нэгийг сонгоно → Гүйцэтгэх захирал батална →
Захиалга → Худалдан авалтын ажилтан "Хүлээн авсан" гэж хаана. Хүсэлт бүр ХА-2026-0001 гэх мэт дугаартай, түүхтэй.

**Ээлжийн амралт:** Ажилтан өргөдөл гаргана → "Ээлжийн амралт батлах" үүрэгтэй хүн зөвшөөрнө эсвэл татгалзана.

**Үүрэг** (`staff.roles`): `senior` ахлах инженер, `procurement` худалдан авалтын ажилтан, `ceo` гүйцэтгэх захирал,
`hr` ээлжийн амралт батлах. Хүсэлт гаргахад үүрэг хэрэггүй. Эрхийг өгөгдлийн сан (RLS, `purchase_*`, `leave_*`
функцууд) шалгадаг тул хуудсыг тойроод ч өөр шатны шийдвэр гаргах боломжгүй.

**Ажилтан нэмэх:**
1. `.env.local` болон Vercel дээр `SUPABASE_SECRET_KEY`-г нэмнэ (Supabase → Project Settings → API Keys → Secret keys).
   Нууц түлхүүр тул GitHub-д бүү оруул.
2. `/admin/staff` → **Ажилтан нэмэх**: нэр, и-мэйл, анхны нууц үг, үүрэг. Ажилтанд и-мэйл, нууц үгийг нь хэлж өгнө.

Түлхүүр тохируулаагүй бол эхлээд Supabase → Authentication → Users → Add user (Auto Confirm User) хэсэгт
хэрэглэгч үүсгээд, дараа нь `/admin/staff` хэсэгт ижил и-мэйлээр нэмнэ.

| Хүснэгт | Юу |
|---|---|
| `staff` | Ажилтан, үүрэг. `is_active` = false бол нэвтэрч чадахгүй. `photo_url` нь Storage → `site-images/staff/` дахь зураг |
| `staff_profiles` | Ажилтны өөрөө засдаг хувийн мэдээлэл. Зөвхөн тухайн ажилтан болон админ харна. SQL: `supabase/staff_profiles.sql` |
| `leave_requests` | Ээлжийн амралтын өргөдөл |
| `purchase_requests` | Худалдан авалтын хүсэлт. `items`, `quotes` нь JSON |
| `purchase_events` | Худалдан авалтын хүсэлтийн түүх |

Код: `app/dotood/` (хуудас, `actions.ts`), `components/staff/`, `lib/staff.ts`, `lib/purchase.ts`, `lib/leave.ts`,
`app/admin/staff-actions.ts`, `components/admin/StaffForm.tsx`.

Цагаан сар жил бүр өөр өдөр тул амралтын ажлын өдрийн тооцоонд ороогүй. Шаардлагатай бол `lib/leave.ts` дахь
`HOLIDAYS`-д тухайн жилийн өдрүүдийг нэмнэ.

## Supabase: агуулга ба анкет

Ажлын зар, мэдээ, бүтээгдэхүүн/үйлчилгээний картууд Supabase-аас уншигдана (`lib/data.ts`).
`/admin` хуудаснаас эсвэл Supabase dashboard → Table Editor дээр засна. Dashboard дээр засвал сайтад **1 минутын дотор** гарна.

| Хүснэгт | Юу | Тайлбар |
|---|---|---|
| `jobs` | Хүний нөөц хуудасны ажлын зар, анкетын "Албан тушаал" сонголт | `requires_driver_license`, `requires_rail_documents` нь анкетын заавал талбарыг тодорхойлно |
| `offerings` | Картууд | `section`: `home` = нүүр хуудасны "Бидний үйлчилгээ", `sale` = Худалдаа, `rental` = Түрээс. `body`-д мөр шилжүүлж бичиж болно, `details` нь жагсаалт |
| `news` | Мэдээ | `slug` нь `/medee/<slug>` хаяг. Зургийг `public/images/news/<slug>/` хавтсанд хийгээд `cover`, `gallery`-д замыг нь бичнэ |
| `inquiries` | Маягтаар ирсэн хүсэлт | `kind`: `service` = түрээс, үйлчилгээ, `quote` = худалдаа, `order` = тээврийн захиалга. `emailed` = и-мэйлээр очсон эсэх. Админ → Хүсэлт |
| `applications` | Ирсэн анкет | Хавсралт нь Storage → `applications` bucket-ийн `<id>/` хавтсанд. `status`: new / reviewed / rejected / hired |

- `sort_order` бага нь эхэнд харагдана. `is_active` (мэдээнд `is_published`) = false бол сайтаас нуугдана.
- Орчны хувьсагч: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (`.env.example`). Vercel дээр мөн нэмнэ.
- Publishable key нь RLS-ээр зөвхөн нийтийн агуулгыг унших, анкет нэмэхийг зөвшөөрнө. Анкетыг уншиж чадахгүй тул
  ирсэн анкетыг зөвхөн Supabase dashboard-оос харна.

## Маягт → и-мэйл

Гурван маягт (үнийн санал, тээврийн захиалга, үйлчилгээний хүсэлт) нь `app/actions/send-inquiry.ts` Server Action-аар
[Resend](https://resend.com) ашиглан `info@bodirail.mn` руу илгээгдэнэ.

1. resend.com дээр бүртгүүлж API key авна.
2. Resend → Domains хэсэгт `bodirail.mn`-ийг нэмж, өгсөн DNS бичлэгүүдийг домэйндээ оруулж баталгаажуулна.
3. Vercel → Project → Settings → Environment Variables хэсэгт `.env.example`-д байгаа хувьсагчдыг нэмнэ.
   Компьютер дээрээ туршихдаа `.env.example`-ийг `.env.local` нэрээр хуулж бөглөнө.

`RESEND_API_KEY` тохируулаагүй үед `npm run dev` горимд и-мэйл илгээхгүй, агуулгыг нь терминалд хэвлэнэ.

## Онлайн анкет → Supabase + и-мэйл

Хүний нөөц хуудасны анкет `app/actions/send-application.ts`-аар Supabase-ийн `applications` хүснэгт, `applications`
bucket-д хадгалагдаж, мөн хавсралт файлуудтай нь `HR_TO_EMAIL` (хоосон бол `CONTACT_TO_EMAIL`) хаяг руу илгээгдэнэ.
Аль нэг нь амжилттай болбол анкетыг хүлээн авсанд тооцно.

- **Ажлын байр нэмэх, засах**: Supabase → `jobs` хүснэгт. Анкетын "Албан тушаал" сонголт автоматаар шинэчлэгдэнэ.
- **Анкетын талбар нэмэх, хасах**: `lib/application.ts`. Маягт болон и-мэйл хоёулаа эндээс бүрдэнэ.
- **Заавал хавсаргах файл**: цээж зураг, диплом, мэргэжлийн үнэмлэх. `jobs.requires_rail_documents` = true ажлын
  байранд иргэний үнэмлэх, ажил байдлын тодорхойлолт мөн заавал. `requires_driver_license` = true бол жолооны
  үнэмлэхний ангилал заавал.
- **Файлын хэмжээ**: Vercel нэг хүсэлтэд 4.5 MB-аас ихийг хүлээж авдаггүй тул хавсралтын нийт хэмжээ 4 MB.
  Зургийг хөтөч дээр илгээхээс өмнө автоматаар шахна. PDF шахагдахгүй.

## Vercel дээр байршуулах

Vercel дээр project үүсгэхдээ **Root Directory**-г `web` гэж тохируулна.

## Англи хэл

Одоохондоо зөвхөн монгол хэлтэй. Англи хэл нэмэх алхмуудыг `lib/i18n.ts` дотор тайлбарласан.
