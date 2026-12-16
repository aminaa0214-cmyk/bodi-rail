import { ComingSoon } from "@/components/staff/ComingSoon";
import { requireStaff } from "@/lib/staff";

export const metadata = { title: "KPI" };

export default async function KpiPage() {
  await requireStaff();
  return <ComingSoon title="KPI" text="Гүйцэтгэлийн үнэлгээ (KPI) энд харагдана." />;
}
