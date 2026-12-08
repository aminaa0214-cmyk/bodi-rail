import { Empty, PageTitle } from "@/components/staff/ui";
import { requireStaff } from "@/lib/staff";

export const metadata = { title: "Цалингийн хуудас" };

/** Сар бүрийн цалингийн хуудас. Цалин бодох хэсэг (payroll) бэлэн болмогц энд жагсаана. */
export default async function PayslipPage() {
  await requireStaff();
  return (
    <div className="flex flex-col gap-6">
      <PageTitle title="Цалингийн хуудас" />
      <Empty>Цалин бодох хэсэг бэлэн болмогц сар бүрийн цалингийн хуудас тань энд гарна.</Empty>
    </div>
  );
}
