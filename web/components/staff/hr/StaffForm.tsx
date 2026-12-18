import { saveStaff } from "@/app/portal/hr-actions";
import { AdminForm } from "@/components/admin/AdminForm";
import { Checkbox, FileInput, Grid, Input, Panel } from "@/components/admin/fields";
import { departmentOf } from "@/lib/org";
import { ROLES, ROLE_KEYS, type Staff } from "@/lib/staff";

export function StaffForm({ staff, canSetPassword }: { staff?: Staff; canSetPassword: boolean }) {
  const auto = staff ? departmentOf(staff.position, staff.roles.includes("procurement")) : null;
  return (
    <AdminForm action={saveStaff}>
      <input type="hidden" name="user_id" value={staff?.user_id ?? ""} />
      <Panel title="Ажилтны мэдээлэл">
        <Grid>
          <Input label="Овог, нэр" name="full_name" required defaultValue={staff?.full_name} />
          <Input
            label="И-мэйл (нэвтрэх нэр)"
            name="email"
            type="email"
            required
            defaultValue={staff?.email}
            readOnly={!!staff}
            hint={staff ? "И-мэйлийг Supabase → Authentication хэсгээс өөрчилнө" : undefined}
          />
          {staff && auto ? (
            <Input label="Хэлтэс, нэгж" name="department" defaultValue={auto} readOnly hint="Албан тушаалаас автоматаар (Байгууллагын бүтэц). Албан тушаалыг солиход өөрчлөгдөнө." />
          ) : (
            <Input label="Хэлтэс, нэгж" name="department" defaultValue={staff?.department} hint="Бүтцэд байгаа албан тушаалд автоматаар бөглөгдөнө. Бүтцэд байхгүй бол бичнэ." />
          )}
          <Input label="Албан тушаал" name="position" defaultValue={staff?.position} />
          <Input label="Ажилд орсон огноо" name="hired_on" type="date" defaultValue={staff?.hired_on} />
          <Input
            label={staff ? "Шинэ нууц үг" : "Анхны нууц үг"}
            name="password"
            type="text"
            autoComplete="off"
            minLength={8}
            disabled={!canSetPassword}
            hint={
              canSetPassword
                ? staff
                  ? "Хоосон орхивол хуучнаараа үлдэнэ. Ажилтан нэвтэрсний дараа өөрөө сольж болно."
                  : "Ажилтанд өгнө. Нэвтэрсний дараа өөрөө солих боломжтой."
                : "SUPABASE_SECRET_KEY тохируулаагүй тул нэвтрэх бүртгэлийг Supabase → Authentication → Users хэсэгт үүсгэнэ."
            }
          />
        </Grid>
      </Panel>

      <Panel title="Зураг">
        <input type="hidden" name="photo_current" value={staff?.photo_url ?? ""} />
        {staff?.photo_url && (
          <div className="flex flex-col gap-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={staff.photo_url} alt="" className="size-28 rounded-full object-cover" />
            <Checkbox label="Зургийг хасах" name="photo_remove" />
          </div>
        )}
        <FileInput
          label={staff?.photo_url ? "Зургийг солих" : "Зураг"}
          name="photo_file"
          hint="Дотоод системд нэрний өмнө дугуй хэлбэрээр харагдана. Нүүр төвд байрласан, дөрвөлжин зураг тохиромжтой."
        />
      </Panel>

      <Panel title="Үүрэг">
        <p className="text-sm text-muted">Хүсэлт гаргахад үүрэг шаардлагагүй. Зөвхөн батлах, шийдвэрлэх хүмүүст үүрэг өгнө. Нэг хүн хэд хэдэн үүрэгтэй байж болно.</p>
        <div className="flex flex-col gap-1">
          {ROLE_KEYS.map((key) => (
            <label key={key} className="inline-flex min-h-11 cursor-pointer items-center gap-2.5 text-[15px] font-semibold">
              <input type="checkbox" name="roles" value={key} defaultChecked={staff?.roles.includes(key)} className="size-[18px] accent-blue" />
              {ROLES[key]}
            </label>
          ))}
        </div>
      </Panel>

      <Panel>
        <Checkbox label="Идэвхтэй" name="is_active" defaultChecked={staff?.is_active ?? true} hint="Ажлаас гарсан бол унтраана. Нэвтэрч чадахгүй болно." />
      </Panel>
    </AdminForm>
  );
}
