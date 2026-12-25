"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import styles from "./SearchBox.module.css";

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
  { id: "s-mat", title: "Дополнительная информация", href: "/materials", words: "дополнительная информация видео фото файлы материалы изучение" },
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

// Строка поиска с выпадающими результатами (без отдельного окна)
export function SearchBox({ isAdmin, autoFocus = false, onNavigate, className }: { isAdmin: boolean; autoFocus?: boolean; onNavigate?: () => void; className?: string }) {
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState("");
  const [focused, setFocused] = useState(false);
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [cursor, setCursor] = useState(0);
  const fieldRef = useRef<HTMLLabelElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  useEffect(() => { if (autoFocus) inputRef.current?.focus(); }, [autoFocus]);

  // Клик мимо строки и результатов закрывает список
  useEffect(() => {
    function onDown(e: MouseEvent) {
      const t = e.target as Node;
      if (rootRef.current?.contains(t) || listRef.current?.contains(t)) return;
      setFocused(false);
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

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
    setFocused(false);
    setQ("");
    inputRef.current?.blur();
    onNavigate?.();
    if (/^https?:\/\//.test(href)) window.open(href, "_blank", "noopener,noreferrer");
    else router.push(href);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") { setFocused(false); inputRef.current?.blur(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setCursor((c) => Math.min(c + 1, flat.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setCursor((c) => Math.max(c - 1, 0)); }
    else if (e.key === "Enter" && flat[cursor]) { e.preventDefault(); go(flat[cursor].href); }
  }

  const term = q.trim();
  const showList = focused && term.length > 0;

  // Список рисуем поверх страницы (fixed), чтобы его не обрезала боковая панель с прокруткой
  useEffect(() => {
    if (!showList) return;
    function place() {
      const r = fieldRef.current?.getBoundingClientRect();
      if (!r) return;
      const width = Math.min(460, window.innerWidth - 32);
      setPos({ top: r.bottom + 6, left: Math.max(16, Math.min(r.left, window.innerWidth - width - 16)) });
    }
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => { window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); };
  }, [showList]);
  let idx = -1;

  return (
    <div ref={rootRef} className={`${styles.box} ${className ?? ""}`} onKeyDown={onKeyDown}>
      <label ref={fieldRef} className={styles.field}>
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
        <input
          ref={inputRef}
          className={styles.input}
          value={q}
          onChange={(e) => { setQ(e.target.value); setFocused(true); }}
          onFocus={() => setFocused(true)}
          placeholder="Поиск по порталу"
          aria-label="Поиск по порталу"
          role="combobox"
          aria-expanded={showList}
        />
        {q && <button type="button" className={styles.clear} aria-label="Очистить" onClick={() => { setQ(""); inputRef.current?.focus(); }}>×</button>}
      </label>

      {/* Список выносим в body: у боковой панели есть размытие и прокрутка, внутри неё он бы обрезался */}
      {showList && pos && createPortal(
        <div ref={listRef} className={styles.dropdown} role="listbox" onKeyDown={onKeyDown} style={{ top: pos.top, left: pos.left }}>
          {term.length === 1 && sections.length === 0 && <p className={styles.hint}>Введите ещё хотя бы одну букву.</p>}
          {error && <p className={styles.error}>{error}</p>}
          {all.map((g) => (
            <div key={g.key} className={styles.group}>
              <div className={styles.groupTitle}>{g.title}</div>
              {g.items.map((it) => {
                idx += 1;
                const i = idx;
                return (
                  <button key={`${g.key}-${it.id}`} type="button" role="option" aria-selected={i === cursor} className={`${styles.item} ${i === cursor ? styles.itemOn : ""}`} onMouseEnter={() => setCursor(i)} onClick={() => go(it.href)}>
                    <span className={styles.itemTitle}>{it.title}</span>
                    {it.sub && <span className={styles.itemSub}>{it.sub}</span>}
                  </button>
                );
              })}
            </div>
          ))}
          {term.length >= 2 && !loading && !error && all.length === 0 && <p className={styles.hint}>Ничего не нашлось по запросу «{term}».</p>}
          {loading && all.length === 0 && <p className={styles.hint}>Ищем…</p>}
        </div>,
        document.body
      )}
    </div>
  );
}
