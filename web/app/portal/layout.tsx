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
    <div className="min-h-screen bg-soft print:bg-white">
      <div className="print:hidden">
        <AreaHeader home={portal()} label="Портал" wide />
      </div>
      <main>{children}</main>
    </div>
  );
}
