"use client";

import { signInStaff } from "@/app/dotood/actions";
import { Input } from "@/components/admin/fields";
import { ActionForm, SubmitButton } from "@/components/staff/ActionForm";

export function StaffLoginForm() {
  return (
    <ActionForm action={signInStaff} className="rounded-card border border-ph bg-white p-6">
      <Input label="И-мэйл" name="email" type="email" required autoComplete="username" />
      <Input label="Нууц үг" name="password" type="password" required autoComplete="current-password" />
      <div>
        <SubmitButton>Нэвтрэх</SubmitButton>
      </div>
    </ActionForm>
  );
}
