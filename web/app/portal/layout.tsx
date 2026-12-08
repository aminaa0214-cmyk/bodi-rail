import type { Metadata } from "next";
import { AreaHeader } from "@/components/layout/AreaHeader";
import { portal } from "@/lib/areas";

export const metadata: Metadata = {
  title: { default: "Портал", template: "%s | Бодь Рэйл портал" },
  robots: { index: false, follow: false },
};

/** Портал (portal.bodirail.mn): байгууллагын ажилтнуудын дотоод систем. */
export default function PortalRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-soft">
      <AreaHeader home={portal()} label="Портал" />
      <main>{children}</main>
    </div>
  );
}
