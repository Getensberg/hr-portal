"use client";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { MAIN_LINKS } from "@/lib/navLinks";
import styles from "./Footer.module.css";

const SOCIAL_LINKS = [
  { href: process.env.NEXT_PUBLIC_SOCIAL_VK_URL || "#", label: "VK" },
  { href: process.env.NEXT_PUBLIC_SOCIAL_TELEGRAM_URL || "#", label: "Telegram" },
  { href: process.env.NEXT_PUBLIC_SOCIAL_INSTAGRAM_URL || "#", label: "Instagram" },
  { href: process.env.NEXT_PUBLIC_SOCIAL_WEBSITE_URL || "#", label: "Сайт компании" },
];

export function Footer() {
  const { data: session } = useSession();
  return (
    <footer className={styles.footer}>
      {session && (
        <nav className={styles.nav} aria-label="Разделы портала">
          {MAIN_LINKS.map((l) => (
            <Link key={l.href} href={l.href}>
              {l.label}
            </Link>
          ))}
        </nav>
      )}
      <div className={styles.links}>
        {SOCIAL_LINKS.map((l) => (
          <a key={l.label} href={l.href} target="_blank" rel="noopener noreferrer">
            {l.label}
          </a>
        ))}
      </div>
      <span className={styles.copy}>© {new Date().getFullYear()} HR-портал</span>
    </footer>
  );
}