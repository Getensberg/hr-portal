import type { Metadata } from "next";
import { Providers } from "./providers";
import { AppShell } from "@/components/AppShell";
import { ScrollToTop } from "@/components/ScrollToTop";
import "./globals.css";

import { Inter, JetBrains_Mono } from "next/font/google";

// Основной шрифт и моноширинный для цифр и подписей
const inter = Inter({ subsets: ["latin", "cyrillic"], weight: ["400", "500", "600"], variable: "--font-inter", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin", "cyrillic"], weight: ["400", "500"], variable: "--font-jb", display: "swap" });

export const metadata: Metadata = {
  title: "HR-портал",
  description: "Внутренний портал для сотрудников компании",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" className={`${inter.variable} ${mono.variable}`}>
      <body>
        <Providers>
          <ScrollToTop />
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}