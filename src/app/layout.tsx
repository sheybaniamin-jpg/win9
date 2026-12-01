import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "پادشاهی‌ها: سلطنت بر جهان",
  description:
    "بازی استراتژی بزرگ روی نقشهٔ واقعی جهان: ۲۳۲ کشور، بیش از ۱۵۰۰ استان، اقتصاد، سیاست، دیپلماسی و جنگ.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fa" dir="rtl">
      <body>{children}</body>
    </html>
  );
}
