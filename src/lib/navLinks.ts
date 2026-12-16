// Основные разделы: одинаковый набор в шапке и в подвале
export type NavLink = { href: string; label: string };

export const MAIN_LINKS: NavLink[] = [
  { href: "/requests", label: "Заявки и календарь" },
  { href: "/surveys", label: "Опросы" },
  { href: "/learning", label: "Обучение" },
  { href: "/knowledge-base", label: "База знаний" },
  { href: "/profile", label: "Профиль" },
];
