import { ComingSoon } from "@/components/staff/ComingSoon";
import { requireStaff } from "@/lib/staff";

export const metadata = { title: "Чөлөө" };

export default async function LeaveOfAbsencePage() {
  await requireStaff();
  return <ComingSoon title="Чөлөө" text="Чөлөөний хүсэлт гаргах, явцыг нь харах хэсэг." />;
}
