import { ComingSoon } from "@/components/staff/ComingSoon";
import { requireStaff } from "@/lib/staff";

export const metadata = { title: "Маршрут" };

export default async function RoutePage() {
  await requireStaff();
  return <ComingSoon title="Маршрут" text="Маршрутын бүртгэл энд хөтлөгдөнө." />;
}
