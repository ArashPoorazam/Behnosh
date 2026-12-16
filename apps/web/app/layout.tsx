import type { Metadata } from "next";
import "@fontsource/vazirmatn/400.css";
import "@fontsource/vazirmatn/500.css";
import "@fontsource/vazirmatn/700.css";
import "@fontsource/vazirmatn/900.css";
import "./globals.css";
import { SupportLauncher } from "@/components/support/support-launcher";
export const metadata: Metadata = {
  title: "بهنوش | ۶۰ سال، یک دنیا طعم",
  description:
    "بهنوش؛ ۶۰ سال کیفیت، طعم خاطره و همراهی. با خانوادهٔ برندهای بهنوش و داستان دلستر، از دانهٔ جو تا عطر رازک، آشنا شوید.",
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fa" dir="rtl">
      <body>
        <a className="skip-link" href="#main">
          رفتن به محتوا
        </a>
        {children}
        <SupportLauncher />
      </body>
    </html>
  );
}
