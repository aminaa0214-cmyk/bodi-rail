import { portal } from "@/lib/areas";
import { changePassword } from "@/app/portal/actions";
import { Input, Panel } from "@/components/admin/fields";
import { ActionForm, SubmitButton } from "@/components/staff/ActionForm";
import { PageTitle } from "@/components/staff/ui";

export default function ChangePasswordPage() {
  return (
    <div className="flex max-w-[520px] flex-col gap-6">
      <PageTitle title="Нууц үг солих" back={portal()} />
      <Panel>
        <ActionForm action={changePassword}>
          <Input label="Шинэ нууц үг" name="password" type="password" required minLength={8} autoComplete="new-password" hint="Дор хаяж 8 тэмдэгт" />
          <Input label="Шинэ нууц үгээ давтах" name="confirm" type="password" required minLength={8} autoComplete="new-password" />
          <div>
            <SubmitButton>Нууц үг солих</SubmitButton>
          </div>
        </ActionForm>
      </Panel>
    </div>
  );
}
