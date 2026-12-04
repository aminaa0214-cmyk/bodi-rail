import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Дотоод систем",
  robots: { index: false, follow: false },
};

export default function StaffRootLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-[70vh] bg-soft">{children}</div>;
}
