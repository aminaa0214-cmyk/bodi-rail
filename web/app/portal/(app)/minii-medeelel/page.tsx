import { portal } from "@/lib/areas";
import Link from "next/link";
import { saveMyProfile } from "@/app/portal/actions";
import { Checkbox, FileInput, Grid, Input, Panel, Textarea } from "@/components/admin/fields";
import { StaffAvatar } from "@/components/staff/Avatar";
import { ActionForm, SubmitButton } from "@/components/staff/ActionForm";
import { Info, InfoGrid, Notice, PageTitle } from "@/components/staff/ui";
import { loadPayAccounts } from "@/lib/payroll-server";
import { ROLES, fmtDate, fmtDateTime, requireStaff, type StaffProfile } from "@/lib/staff";

export const metadata = { title: "Хувийн мэдээлэл" };

type Props = { searchParams: Promise<{ saved?: string }> };

export default async function MyProfilePage({ searchParams }: Props) {
  const { saved } = await searchParams;
  const { supabase, me } = await requireStaff();
  const [{ data: profile }, accounts] = await Promise.all([
    supabase.from("staff_profiles").select("*").eq("user_id", me.user_id).maybeSingle<StaffProfile>(),
    loadPayAccounts(supabase),
  ]);
  /** Ажилтан данс оруулаагүй үед хүний нөөцийн оруулсан данс руу цалин орно */
  const hrAccount = [...accounts.values()].find((a) => a.user_id === me.user_id && !a.by_self && a.account_no);

  return (
    <div className="flex flex-col gap-6">
      <PageTitle title="Хувийн мэдээлэл" back={portal()} />
      {saved && <Notice>Мэдээлэл хадгалагдлаа.</Notice>}

      <Panel title="Ажлын мэдээлэл">
        <div className="flex flex-wrap items-center gap-5">
          <StaffAvatar name={me.full_name} src={me.photo_url} className="size-20 text-2xl" />
          <div className="flex min-w-0 flex-col">
            <b className="text-xl text-navy">{me.full_name}</b>
            <span className="text-sm text-muted">{me.position || "Ажилтан"}</span>
          </div>
        </div>
        <InfoGrid>
          <Info label="Ажлын и-мэйл (нэвтрэх нэр)">{me.email}</Info>
          <Info label="Хэлтэс, нэгж">{me.department}</Info>
          <Info label="Албан тушаал">{me.position}</Info>
          <Info label="Ажилд орсон огноо">{me.hired_on ? fmtDate(me.hired_on) : null}</Info>
          <Info label="Дотоод системийн үүрэг" full>
            {me.roles.map((r) => ROLES[r]).join(", ")}
          </Info>
        </InfoGrid>
        <p className="text-sm text-muted">Эдгээр мэдээллийг өөрчлөх бол админд хандана уу.</p>
      </Panel>

      <ActionForm action={saveMyProfile} className="gap-6">
        <Panel title="Зураг">
          {me.photo_url && <Checkbox label="Зургийг хасах" name="photo_remove" />}
          <FileInput
            label={me.photo_url ? "Зургийг солих" : "Зураг оруулах"}
            name="photo_file"
            hint="Нүүр төвд байрласан, дөрвөлжин зураг тохиромжтой. JPG, PNG, WEBP."
          />
        </Panel>

        <Panel title="Хувийн мэдээлэл">
          <Grid>
            <Input label="Утас" name="phone" type="tel" autoComplete="tel" defaultValue={profile?.phone} />
            <Input label="Хувийн и-мэйл" name="personal_email" type="email" autoComplete="email" defaultValue={profile?.personal_email} />
            <Input label="Төрсөн огноо" name="birth_date" type="date" defaultValue={profile?.birth_date} />
          </Grid>
          <Textarea label="Гэрийн хаяг" name="address" rows={2} defaultValue={profile?.address} />
          <InfoGrid>
            <Info label="Регистрийн дугаар">{profile?.register_no}</Info>
          </InfoGrid>
          <p className="-mt-2 text-xs text-muted">Регистрийн дугаар буруу бол хүний нөөцөд хандана уу.</p>
        </Panel>

        <Panel title="Цалингийн данс">
          <Grid>
            <Input label="Банк" name="bank_name" defaultValue={profile?.bank_name} hint="Жишээ: Голомт банк" />
            <Input label="Дансны дугаар" name="bank_account" inputMode="numeric" defaultValue={profile?.bank_account} />
          </Grid>
          <p className="-mt-2 text-xs text-muted">
            Цалин энэ дансанд орно.
            {hrAccount
              ? ` Та данс оруулаагүй тул одоогоор хүний нөөцийн оруулсан дансанд орж байна: ${[hrAccount.bank, hrAccount.account_no].filter(Boolean).join(" · ")}.`
              : " Хоосон үлдээвэл хүний нөөц таны дансыг оруулна."}
          </p>
        </Panel>

        <Panel title="Яаралтай үед холбогдох хүн">
          <Grid>
            <Input label="Овог, нэр" name="emergency_name" defaultValue={profile?.emergency_name} />
            <Input label="Таны хэн болох" name="emergency_relation" defaultValue={profile?.emergency_relation} hint="Жишээ: эхнэр, ээж, ах" />
            <Input label="Утас" name="emergency_phone" type="tel" defaultValue={profile?.emergency_phone} />
          </Grid>
        </Panel>

        <div className="flex flex-wrap items-center gap-4">
          <SubmitButton>Хадгалах</SubmitButton>
          <Link href={portal("/nuuts-ug")} className="text-sm font-semibold">
            Нууц үг солих
          </Link>
          {profile?.updated_at && <span className="text-xs text-muted">Сүүлд шинэчилсэн: {fmtDateTime(profile.updated_at)}</span>}
        </div>
      </ActionForm>

      <p className="text-xs text-muted">Хувийн мэдээллийг зөвхөн та болон хүний нөөц харна. Цалингийн дансыг цалин бодоход нягтлан бас харна. Бусад ажилтанд харагдахгүй.</p>
    </div>
  );
}
