import type { Metadata } from "next";
import { AreaHeader } from "@/components/layout/AreaHeader";
import { admin } from "@/lib/areas";

export const metadata: Metadata = {
  title: { default: "Вэб админ", template: "%s | Вэб админ" },
  robots: { index: false, follow: false },
};

/** Вэб админ (admin.bodirail.mn): вэбсайтын агуулга засах хэсэг. */
export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-soft">
      <AreaHeader home={admin()} label="Вэб админ" />
      <main>{children}</main>
    </div>
  );
}
