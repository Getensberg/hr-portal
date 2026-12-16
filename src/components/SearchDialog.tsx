"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import styles from "./SearchDialog.module.css";

type Hit = { id: string; title: string; sub?: string; href: string };
type Group = { key: string; title: string; items: Hit[] };

// Разделы портала: находятся сразу, без запроса к серверу. В words — слова, по которым раздел тоже должен находиться
const SECTIONS: (Hit & { words: string; admin?: boolean })[] = [
  { id: "s-home", title: "Главная", href: "/", words: "главная начало дашборд" },
  { id: "s-req", title: "Заявки и календарь", href: "/requests", words: "заявка заявки отпуск отгул командировка справка техника доступ календарь" },
  { id: "s-cal", title: "Календарь отпусков", href: "/requests?view=calendar", words: "календарь отпуск отгул праздники выходные" },
  { id: "s-arch", title: "Архив заявок", href: "/requests?view=archive", words: "архив заявки старые" },
  { id: "s-surv", title: "Опросы", href: "/surveys", words: "опрос опросы пульс ящик предложений идея" },
  { id: "s-learn", title: "Обучение", href: "/learning", words: "обучение курсы курс тесты тест уроки" },
  { id: "s-stats", title: "Моя статистика обучения", href: "/learning?view=stats", words: "статистика прогресс обучение" },
  { id: "s-kb", title: "База знаний", href: "/knowledge-base", words: "база знаний статьи инструкции" },
  { id: "s-news", title: "Новости", href: "/news", words: "новости новость" },
  { id: "s-docs", title: "Документы", href: "/documents", words: "документы регламенты шаблоны файлы" },
  { id: "s-gal", title: "Галерея", href: "/gallery", words: "галерея фото альбомы" },
  { id: "s-org", title: "Оргструктура", href: "/org", words: "оргструктура сотрудники коллеги отделы люди" },
  { id: "s-onb", title: "Онбординг", href: "/onboarding", words: "онбординг адаптация новичок" },
  { id: "s-jobs", title: "Вакансии", href: "/jobs", words: "вакансии рекомендовать друга работа" },
  { id: "s-prof", title: "Профиль", href: "/profile", words: "профиль пароль мои данные телефон" },
  { id: "s-adm", title: "Управление: обзор", href: "/admin", words: "админка управление", admin: true },
  { id: "s-adm-users", title: "Управление: магссорианцы", href: "/admin/users", words: "сотрудники пользователи магссорианцы аккаунты пароль", admin: true },
  { id: "s-adm-req", title: "Управление: заявки", href: "/admin/requests", words: "заявки битрикс", admin: true },
  { id: "s-adm-cal", title: "Управление: календарь", href: "/admin/calendar", words: "календарь отпуска праздники", admin: true },
  { id: "s-adm-content", title: "Управление: контент", href: "/admin/content", words: "новости статьи документы галерея контент", admin: true },
  { id: "s-adm-courses", title: "Управление: курсы", href: "/admin/courses", words: "курсы обучение", admin: true },
  { id: "s-adm-surveys", title: "Управление: опросы", href: "/admin/surveys", words: "опросы результаты", admin: true },
];

export function SearchDialog({ open, onClose, isAdmin }: { open: boolean; onClose: () => void; isAdmin: boolean }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [cursor, setCursor] = useState(0);

  useEffect(() => {
    if (open) {
      setQ("");
      setGroups([]);
      setCursor(0);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  // Запрос к серверу с небольшой задержкой, пока человек печатает
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setGroups([]); setError(""); return; }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal: ctrl.signal });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Поиск не удался");
        setGroups(data.groups ?? []);
        setError("");
      } catch (e) {
        if ((e as Error).name !== "AbortError") setError((e as Error).message);
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [q]);

  const sections = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (!term) return [];
    return SECTIONS.filter((s) => (!s.admin || isAdmin) && (s.title.toLowerCase().includes(term) || s.words.includes(term))).slice(0, 5);
  }, [q, isAdmin]);

  const all: Group[] = [...(sections.length ? [{ key: "sections", title: "Разделы", items: sections }] : []), ...groups];
  const flat = all.flatMap((g) => g.items);
  useEffect(() => { setCursor(0); }, [q, groups.length]);

  function go(href: string) {
    onClose();
    router.push(href);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") onClose();
    else if (e.key === "ArrowDown") { e.preventDefault(); setCursor((c) => Math.min(c + 1, flat.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setCursor((c) => Math.max(c - 1, 0)); }
    else if (e.key === "Enter" && flat[cursor]) { e.preventDefault(); go(flat[cursor].href); }
  }

  if (!open) return null;
  let idx = -1;
  const term = q.trim();

  return (
    <div className={styles.overlay} onMouseDown={onClose}>
      <div className={styles.dialog} role="dialog" aria-modal="true" aria-label="Поиск по порталу" onMouseDown={(e) => e.stopPropagation()} onKeyDown={onKeyDown}>
        <div className={styles.field}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
          <input ref={inputRef} className={styles.input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Разделы, новости, документы, курсы, люди…" aria-label="Что найти" />
          <button type="button" className={styles.esc} onClick={onClose}>Esc</button>
        </div>

        <div className={styles.results}>
          {!term && <p className={styles.hint}>Начните печатать: например «отпуск», «справка» или фамилию коллеги.</p>}
          {term.length === 1 && sections.length === 0 && <p className={styles.hint}>Введите ещё хотя бы одну букву.</p>}
          {error && <p className={styles.error}>{error}</p>}
          {all.map((g) => (
            <div key={g.key} className={styles.group}>
              <div className={styles.groupTitle}>{g.title}</div>
              {g.items.map((it) => {
                idx += 1;
                const i = idx;
                return (
                  <button key={`${g.key}-${it.id}`} type="button" className={`${styles.item} ${i === cursor ? styles.itemOn : ""}`} onMouseEnter={() => setCursor(i)} onClick={() => go(it.href)}>
                    <span className={styles.itemTitle}>{it.title}</span>
                    {it.sub && <span className={styles.itemSub}>{it.sub}</span>}
                  </button>
                );
              })}
            </div>
          ))}
          {term.length >= 2 && !loading && !error && all.length === 0 && <p className={styles.hint}>Ничего не нашлось по запросу «{term}».</p>}
          {loading && all.length === 0 && <p className={styles.hint}>Ищем…</p>}
        </div>

        <div className={styles.footer}><span>↑ ↓ выбрать</span><span>Enter открыть</span><span>Esc закрыть</span></div>
      </div>
    </div>
  );
}
