import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "بصمة — استوديو معالجة البث",
  description:
    "أضف رابط البث، والذكاء الاصطناعي يستخرج المسار، وFFmpeg يغيّر البصمات الثلاث ويولّد رابط M3U8 خاص بكل عملية للـ OBS.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Tajawal:wght@300;400;500;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-dvh bg-ink text-[#e8eef2] antialiased">
        <div className="page-shell flex min-h-dvh flex-col">
          <SiteHeader />
          {children}
        </div>
      </body>
    </html>
  );
}
