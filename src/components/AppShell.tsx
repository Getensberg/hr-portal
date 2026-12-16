"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSession, signOut } from "next-auth/react";
import { useGetMyRequestsQuery, useGetActiveSurveysQuery, useGetLearningQuery } from "@/store/api";
import { PEOPLE_LABEL } from "@/lib/brand";
import { Breadcrumbs } from "./Breadcrumbs";
import { Footer } from "./Footer";
import { SearchDialog } from "./SearchDialog";
import styles from "./AppShell.module.css";

// Значки: тонкие линии, цвет берут от текста
function Icon({ d, size = 18 }: { d: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {d.split("|").map((p, i) => <path key={i} d={p} />)}
    </svg>
  );
}
const IC = {
  home: "M4 4h7v7H4z|M13 4h7v7h-7z|M4 13h7v7H4z|M13 13h7v7h-7z",
  requests: "M6 3h8l4 4v14H6z|M14 3v4h4M9 12h6M9 16h6",
  surveys: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  learning: "M4 19V5a2 2 0 0 1 2-2h14v15H6a2 2 0 0 0-2 2z|M4 19a2 2 0 0 0 2 2h14",
  kb: "M3 7l9-4 9 4-9 4z|M3 12l9 4 9-4M3 17l9 4 9-4",
  org: "M9 4.5a3.5 3.5 0 1 1 0 7a3.5 3.5 0 0 1 0-7z|M3 20v-1a5 5 0 0 1 10 0v1M16 4.5a3.5 3.5 0 0 1 0 7M21 20v-1a5 5 0 0 0-3-4.6",
  onboarding: "M5 21V4h12l-2 4 2 4H5",
  jobs: "M3 7h18v13H3z|M9 7V5h6v2",
  profile: "M12 4a4 4 0 1 1 0 8a4 4 0 0 1 0-8z|M4 21v-1a8 8 0 0 1 16 0v1",
  team: "M7 8a3 3 0 1 1 0 .01|M17 8a3 3 0 1 1 0 .01|M2 20a5 5 0 0 1 10 0M12 20a5 5 0 0 1 10 0",
  admin: "M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z",
  search: "M11 4.5a6.5 6.5 0 1 1 0 13a6.5 6.5 0 0 1 0-13z|M16 16l4.5 4.5",
  menu: "M4 7h16M4 12h16M4 17h16",
  close: "M6 6l12 12M18 6L6 18",
  logout: "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10",
  chevron: "M6 9l6 6 6-6",
};

type NavLink = { href: string; label: string; icon: keyof typeof IC; count?: number; hint?: string };

const ADMIN_GROUPS: { title: string; links: { href: string; label: string }[] }[] = [
  { title: "Люди и контент", links: [
    { href: "/admin/users", label: PEOPLE_LABEL },
    { href: "/admin/org", label: "Оргструктура" },
    { href: "/admin/content", label: "Контент" },
    { href: "/admin/jobs", label: "Вакансии" },
  ] },
  { title: "Обучение", links: [
    { href: "/admin/courses", label: "Курсы" },
    { href: "/admin/tests", label: "Тесты" },
    { href: "/admin/reviews", label: "Проверка" },
    { href: "/admin/learning", label: "Отчёты" },
  ] },
  { title: "Процессы", links: [
    { href: "/admin/requests", label: "Заявки" },
    { href: "/admin/calendar", label: "Календарь" },
    { href: "/admin/surveys", label: "Опросы" },
    { href: "/admin/onboarding", label: "Онбординг" },
  ] },
];

const ROLE_LABELS: Record<string, string> = { EMPLOYEE: "Сотрудник", MANAGER: "Руководитель", HR_ADMIN: "HR" };

function initials(name?: string | null) {
  if (!name) return "?";
  return name.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("");
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { data: session, status } = useSession();
  const pathname = usePathname();
  const [drawer, setDrawer] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const skip = !session;
  const { data: requests } = useGetMyRequestsQuery(undefined, { skip });
  const { data: surveys } = useGetActiveSurveysQuery(undefined, { skip });
  const { data: learning } = useGetLearningQuery(undefined, { skip });

  useEffect(() => { setDrawer(false); }, [pathname]);
  useEffect(() => { if (pathname.startsWith("/admin")) setAdminOpen(true); }, [pathname]);
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setDrawer(false);
      // Ctrl+K (или Cmd+K на Mac) открывает поиск
      if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K" || e.key === "л" || e.key === "Л")) {
        e.preventDefault();
        setDrawer(false);
        setSearchOpen(true);
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  // Пока шторка открыта, страница под ней не прокручивается
  useEffect(() => {
    document.body.style.overflow = drawer ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [drawer]);

  // Вход, установка пароля и загрузка: без меню
  if (status === "loading" || !session) {
    return (
      <>
        {children}
      </>
    );
  }

  const role = session.user.role;
  const live = (requests ?? []).filter((r) => !r.archivedAt);
  const pending = live.filter((r) => r.status === "PENDING").length;
  const inWork = live.filter((r) => r.status === "IN_PROGRESS").length;
  const done = live.filter((r) => r.status === "DONE").length;
  const surveysLeft = (surveys ?? []).filter((s) => !s.completed).length;
  // Обучение: всё, что ещё не пройдено — курсы в процессе и новые, тесты без зачёта
  const courses = learning?.courses ?? [];
  const learnWork = courses.filter((c) => c.state === "IN_PROGRESS").length;
  const learnNew = courses.filter((c) => c.state !== "IN_PROGRESS" && c.state !== "COMPLETED").length
    + (learning?.tests ?? []).filter((t) => t.state !== "PASSED" && t.state !== "IN_REVIEW").length;
  const learnLeft = learnWork + learnNew;
  const learnHint = `В процессе: ${learnWork} · не начато: ${learnNew}`;

  const main: NavLink[] = [
    { href: "/", label: "Главная", icon: "home" },
    { href: "/requests", label: "Заявки и календарь", icon: "requests", count: pending + inWork },
    { href: "/surveys", label: "Опросы", icon: "surveys", count: surveysLeft },
    { href: "/learning", label: "Обучение", icon: "learning", count: learnLeft, hint: learnHint },
    { href: "/knowledge-base", label: "База знаний", icon: "kb" },
    { href: "/profile", label: "Профиль", icon: "profile" },
  ];
  const more: NavLink[] = [
    ...(role === "MANAGER" ? [{ href: "/manager", label: "Моя команда", icon: "team" as const }] : []),
    { href: "/onboarding", label: "Онбординг", icon: "onboarding" },
    { href: "/jobs", label: "Вакансии", icon: "jobs" },
    { href: "/org", label: "Оргструктура", icon: "org" },
  ];
  const bottom: NavLink[] = [
    { href: "/requests", label: "Заявки", icon: "requests", count: pending + inWork },
    { href: "/surveys", label: "Опросы", icon: "surveys", count: surveysLeft },
    { href: "/learning", label: "Обучение", icon: "learning", count: learnLeft },
    { href: "/knowledge-base", label: "База", icon: "kb" },
    { href: "/profile", label: "Профиль", icon: "profile" },
  ];

  const isActive = (href: string) => (href === "/" || href === "/admin" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`));

  const item = (l: NavLink) => (
    <Link key={l.href} href={l.href} className={`${styles.item} ${isActive(l.href) ? styles.itemActive : ""}`} aria-current={isActive(l.href) ? "page" : undefined}>
      <Icon d={IC[l.icon]} />
      <span className={styles.itemLabel}>{l.label}</span>
      {l.count ? <span className={styles.count} title={l.hint}>{l.count}</span> : null}
    </Link>
  );

  const panel = (
    <>
      <div className={styles.brandRow}>
        <Link href="/" className={styles.brand}><span className={styles.brandMark}>M</span>Magssory</Link>
        <button type="button" className={`${styles.iconBtn} ${styles.closeBtn}`} aria-label="Закрыть меню" onClick={() => setDrawer(false)}>
          <Icon d={IC.close} />
        </button>
      </div>

      <div className={styles.block}>
        <button type="button" className={styles.search} onClick={() => { setDrawer(false); setSearchOpen(true); }}>
          <Icon d={IC.search} size={17} />
          <span>Поиск по порталу</span>
          <span className={styles.kbd}>Ctrl K</span>
        </button>
      </div>

      <nav className={styles.block} aria-label="Разделы">
        <span className={styles.label}>Разделы</span>
        {main.map(item)}
      </nav>

      <nav className={styles.block} aria-label="Ещё">
        <span className={styles.label}>Ещё</span>
        {more.map(item)}
        {role === "HR_ADMIN" && (
          <>
            <button type="button" className={`${styles.item} ${pathname.startsWith("/admin") ? styles.itemActive : ""}`} aria-expanded={adminOpen} onClick={() => setAdminOpen((v) => !v)}>
              <Icon d={IC.admin} />
              <span className={styles.itemLabel}>Управление</span>
              <span className={`${styles.chev} ${adminOpen ? styles.chevOpen : ""}`}><Icon d={IC.chevron} size={15} /></span>
            </button>
            {adminOpen && (
              <div className={styles.sub}>
                <Link href="/admin" className={`${styles.subItem} ${isActive("/admin") ? styles.subActive : ""}`}>Обзор</Link>
                {ADMIN_GROUPS.map((g) => (
                  <div key={g.title} className={styles.subGroup}>
                    <span className={styles.subTitle}>{g.title}</span>
                    {g.links.map((l) => (
                      <Link key={l.href} href={l.href} className={`${styles.subItem} ${isActive(l.href) ? styles.subActive : ""}`}>{l.label}</Link>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </nav>

      <div className={styles.block}>
        <span className={styles.label}>Мои заявки</span>
        <Link href="/requests?status=PENDING" className={styles.status}><span className={styles.dot} style={{ background: "var(--status-pending)" }} />На рассмотрении<span className={styles.statusN}>{pending}</span></Link>
        <Link href="/requests?status=IN_PROGRESS" className={styles.status}><span className={styles.dot} style={{ background: "var(--status-work)" }} />В работе<span className={styles.statusN}>{inWork}</span></Link>
        <Link href="/requests?status=DONE" className={styles.status}><span className={styles.dot} style={{ background: "var(--status-done)" }} />Готово<span className={styles.statusN}>{done}</span></Link>
      </div>

      <div className={styles.user}>
        <span className={styles.avatar}>{initials(session.user.name)}</span>
        <span className={styles.userText}>
          <span className={styles.userName}>{session.user.name}</span>
          <span className={styles.userRole}>{ROLE_LABELS[role] ?? role}</span>
        </span>
        <button type="button" className={styles.iconBtn} aria-label="Выйти" title="Выйти" onClick={() => signOut({ callbackUrl: "/login" })}>
          <Icon d={IC.logout} size={16} />
        </button>
      </div>
    </>
  );

  return (
    <div className={styles.shell}>
      <aside className={`${styles.side} ${drawer ? styles.sideOpen : ""}`} aria-label="Меню">
        {panel}
      </aside>
      {drawer && <div className={styles.backdrop} onClick={() => setDrawer(false)} aria-hidden="true" />}

      <div className={styles.content}>
        <header className={styles.topbar}>
          <button type="button" className={styles.iconBtn} aria-label="Открыть меню" aria-expanded={drawer} onClick={() => setDrawer(true)}>
            <Icon d={IC.menu} size={20} />
          </button>
          <Link href="/" className={styles.brand}><span className={styles.brandMark}>M</span>Magssory</Link>
          <span className={styles.spacer} />
          <button type="button" className={styles.iconBtn} aria-label="Поиск" onClick={() => setSearchOpen(true)}>
            <Icon d={IC.search} size={18} />
          </button>
          <Link href="/profile" className={styles.avatar} aria-label="Профиль">{initials(session.user.name)}</Link>
        </header>

        <Breadcrumbs />
        <div className={styles.page}>{children}</div>
        <Footer />
      </div>

      <SearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} isAdmin={role === "HR_ADMIN"} />

      <nav className={styles.bottom} aria-label="Быстрые разделы">
        {bottom.map((l) => (
          <Link key={l.href} href={l.href} className={`${styles.bItem} ${isActive(l.href) ? styles.bActive : ""}`}>
            <span className={styles.bIcon}>
              <Icon d={IC[l.icon]} size={20} />
              {l.count ? <span className={styles.bBadge}>{l.count}</span> : null}
            </span>
            {l.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
