import { portal } from "@/lib/areas";
import { redirect } from "next/navigation";

/** Дашбоард хэсгийн эхний хуудас */
export default function DashboardPage() {
  redirect(portal("/dashboard/hunii-noots"));
}
