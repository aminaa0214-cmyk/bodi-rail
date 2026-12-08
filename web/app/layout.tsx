import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { site } from "@/content/site";
import { defaultLocale } from "@/lib/i18n";
import "./globals.css";

// Монгол кирилл (Ө, Ү) нь cyrillic-ext дотор байдаг
const inter = Inter({
  subsets: ["latin", "cyrillic", "cyrillic-ext"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: site.title, template: `%s | ${site.name}` },
  description: site.description,
  openGraph: { siteName: site.name, locale: "mn_MN", type: "website" },
};

/**
 * Бүх хэсгийн нийтлэг бүрхүүл (html, фонт). Харагдац нь хэсэг бүрийн өөрийн layout-д:
 * app/(site) — нийтийн сайт, app/portal — Портал, app/admin — Вэб админ.
 */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={defaultLocale} className={inter.variable}>
      <body className="font-sans">{children}</body>
    </html>
  );
}
