"use client";
import Link from "next/link";
import { useSession } from "next-auth/react";
import styles from "./Footer.module.css";

// Реквизиты компании для подвала
const COMPANY = {
  name: "ООО «Мэгссори»",
  phone: "+7 (499) 283 99 01",
  email: "info@magssory.com",
};

const SECTIONS = [
  { href: "/requests", label: "Заявки и календарь" },
  { href: "/surveys", label: "Опросы" },
  { href: "/learning", label: "Обучение" },
  { href: "/knowledge-base", label: "База знаний" },
  { href: "/profile", label: "Профиль" },
];
const MORE = [
  { href: "/news", label: "Новости" },
  { href: "/documents", label: "Документы" },
  { href: "/gallery", label: "Галерея" },
  { href: "/materials", label: "Доп. информация" },
  { href: "/org", label: "Оргструктура" },
  { href: "/onboarding", label: "Онбординг" },
  { href: "/jobs", label: "Вакансии" },
];
// Адреса соцсетей задаются переменными окружения; без адреса ссылка не показывается
const SOCIAL = [
  { href: process.env.NEXT_PUBLIC_SOCIAL_TELEGRAM_URL, label: "Telegram" },
  { href: process.env.NEXT_PUBLIC_SOCIAL_RUTUBE_URL, label: "Rutube" },
  { href: process.env.NEXT_PUBLIC_SOCIAL_VK_URL, label: "ВКонтакте" },
  { href: process.env.NEXT_PUBLIC_SOCIAL_YOUTUBE_URL, label: "YouTube" },
  { href: process.env.NEXT_PUBLIC_SOCIAL_DZEN_URL, label: "Дзен" },
  { href: process.env.NEXT_PUBLIC_SOCIAL_WEBSITE_URL, label: "Сайт компании" },
].filter((s): s is { href: string; label: string } => Boolean(s.href));

export function Footer() {
  const { data: session } = useSession();
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.brandCol}>
          <Link href="/" className={styles.logo}>MAGSSORY</Link>
          <span className={styles.company}>{COMPANY.name}</span>
          <a href={`tel:${COMPANY.phone.replace(/[^\d+]/g, "")}`} className={styles.contact}>{COMPANY.phone}</a>
          <a href={`mailto:${COMPANY.email}`} className={styles.contact}>{COMPANY.email}</a>
        </div>

        {session && (
          <>
            <nav className={styles.col} aria-label="Разделы портала">
              <span className={styles.colTitle}>Разделы</span>
              {SECTIONS.map((l) => <Link key={l.href} href={l.href} className={styles.link}>{l.label}</Link>)}
            </nav>
            <nav className={styles.col} aria-label="Ещё">
              <span className={styles.colTitle}>Ещё</span>
              {MORE.map((l) => <Link key={l.href} href={l.href} className={styles.link}>{l.label}</Link>)}
            </nav>
          </>
        )}

        {SOCIAL.length > 0 && (
          <div className={styles.col}>
            <span className={styles.colTitle}>Мы в сети</span>
            {SOCIAL.map((s) => (
              <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer" className={styles.link}>{s.label}</a>
            ))}
          </div>
        )}
      </div>

      <div className={styles.bottom}>
        <span className={styles.legalLinks}>
          <Link href="/privacy" className={styles.legal}>Политика конфиденциальности</Link>
          <Link href="/consent" className={styles.legal}>Согласие на обработку персональных данных</Link>
        </span>
        <span className={styles.copy}>© {new Date().getFullYear()} Magssory</span>
      </div>
    </footer>
  );
}
