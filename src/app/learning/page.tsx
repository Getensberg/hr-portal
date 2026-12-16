"use client";
import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useGetLearningQuery } from "@/store/api";
import { PageShell } from "@/components/PageShell";
import { Button } from "@/components/Button";
import { Select } from "@/components/Select";
import { ProgressBar } from "@/components/ProgressBar";
import { StatusPill, testStatusKey, type StatusKey } from "@/components/LearningStatus";
import styles from "./learning.module.css";
import tabStyles from "@/app/requests/requests.module.css";

const PAGE_SIZE = 4;

type Group = "new" | "started" | "done";

const STATUS_OPTIONS = [
  { value: "", label: "Любой статус" },
  { value: "IN_PROGRESS", label: "В процессе" },
  { value: "NOT_STARTED", label: "Не начато" },
  { value: "DONE", label: "Пройдено" },
  { value: "FAILED", label: "Не сдано" },
  { value: "IN_REVIEW", label: "На проверке" },
];

interface Item {
  key: string;
  kind: "course" | "test";
  id: string;
  title: string;
  description: string | null;
  category: string | null;
  status: StatusKey;
  group: Group;
  href: string;
  meta: string;
  percent: number | null;
}

function groupOf(status: StatusKey): Group {
  if (status === "NOT_STARTED") return "new";
  if (status === "DONE") return "done";
  return "started";
}

function LearningContent() {
  const view = useSearchParams().get("view") === "stats" ? "stats" : "catalog";
  const { data, isLoading } = useGetLearningQuery(undefined, { refetchOnMountOrArgChange: true });
  const [kind, setKind] = useState<"all" | "course" | "test">("all");
  const [group, setGroup] = useState("");
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const [shownCount, setShownCount] = useState(PAGE_SIZE); // телефон: сколько карточек каталога показано

  useEffect(() => {
    setShownCount(PAGE_SIZE);
  }, [kind, group, category, search]);

  const courses = data?.courses ?? [];
  const tests = data?.tests ?? [];
  const attempts = data?.attempts ?? [];

  const courseItems: Item[] = courses.map((c) => {
    const status: StatusKey =
      c.state === "COMPLETED" ? "DONE" : c.state === "IN_PROGRESS" ? "IN_PROGRESS" : "NOT_STARTED";
    const steps = c.lessonsTotal + c.testsTotal;
    return {
      key: `course-${c.id}`,
      kind: "course",
      id: c.id,
      title: c.title,
      description: c.description,
      category: c.category,
      status,
      group: groupOf(status),
      href: `/learning/courses/${c.id}`,
      meta: `Уроков: ${c.lessonsTotal}${c.testsTotal > 0 ? ` · Тестов: ${c.testsTotal}` : ""}`,
      percent: steps > 0 ? Math.round(((c.lessonsDone + c.testsPassed) / steps) * 100) : 0,
    };
  });

  const testItems: Item[] = tests.map((t) => {
    const status = testStatusKey(t.state);
    return {
      key: `test-${t.id}`,
      kind: "test",
      id: t.id,
      title: t.title,
      description: t.description,
      category: t.category,
      status,
      group: groupOf(status),
      href: `/learning/tests/${t.id}`,
      meta: `Вопросов: ${t.questionsCount} · Попыток: ${t.attemptsUsed} из ${t.maxAttempts}`,
      percent: null,
    };
  });

  const items = [...courseItems, ...testItems];
  const categories = Array.from(
    new Set(items.map((i) => i.category).filter((c): c is string => Boolean(c)))
  ).sort();

  const q = search.trim().toLowerCase();
  const filtered = items.filter(
    (i) =>
      (kind === "all" || i.kind === kind) &&
      (!group || i.status === group) &&
      (!category || i.category === category) &&
      (!q || i.title.toLowerCase().includes(q) || (i.description ?? "").toLowerCase().includes(q))
  );

  const inProgress = courseItems.filter((i) => i.status === "IN_PROGRESS");
  // Статистика по курсам
  const courseTotal = courseItems.length;
  const coursesDone = courseItems.filter((i) => i.status === "DONE").length;
  const coursesNew = courseItems.filter((i) => i.status === "NOT_STARTED").length;
  const coursePercent = courseTotal ? Math.round((coursesDone / courseTotal) * 100) : 0;
  // Статистика по тестам: сдано, осталось, не сдано, на проверке
  const testTotal = testItems.length;
  const testPassed = testItems.filter((t) => t.status === "DONE").length;
  const testRemaining = testItems.filter((t) => t.status === "NOT_STARTED").length;
  const testFailed = testItems.filter((t) => t.status === "FAILED").length;
  const testReview = testItems.filter((t) => t.status === "IN_REVIEW").length;
  const testPercent = testTotal ? Math.round((testPassed / testTotal) * 100) : 0;

  if (isLoading) return <p className="text-s">Загрузка...</p>;

  return (
    <PageShell title="Обучение">
      {/* Каталог и статистика — переключатель, как в заявках */}
      <div className={tabStyles.tabs} role="tablist">
        <Link href="/learning" role="tab" aria-selected={view === "catalog"} className={`${tabStyles.tab} ${view === "catalog" ? tabStyles.tabActive : ""}`} scroll={false}>
          Каталог
        </Link>
        <Link href="/learning?view=stats" role="tab" aria-selected={view === "stats"} className={`${tabStyles.tab} ${view === "stats" ? tabStyles.tabActive : ""}`} scroll={false}>
          Статистика
        </Link>
      </div>

      {view === "stats" && (
      <section className={styles.myStats}>
        <div className={`${styles.myStatsCard} ${styles.statsFull}`}>
          <div className={styles.statCol}>
            <div className={styles.statHead}>
              <span className={styles.statName}>Курсы</span>
              <span className={styles.statPercent}>{coursePercent}%</span>
            </div>
            <div className={styles.statSub}>Пройдено {coursesDone} из {courseTotal}</div>
            <ProgressBar percent={coursePercent} />
            <div className={styles.pills}>
              <span className={`${styles.pill} ${styles.pillLilac}`}>В процессе: {inProgress.length}</span>
              <span className={`${styles.pill} ${styles.pillMint}`}>Пройдено: {coursesDone}</span>
              <span className={`${styles.pill} ${styles.pillGray}`}>Не начато: {coursesNew}</span>
            </div>
          </div>
          <div className={styles.statDivider} aria-hidden="true" />
          <div className={styles.statCol}>
            <div className={styles.statHead}>
              <span className={styles.statName}>Тесты</span>
              <span className={styles.statPercent}>{testPercent}%</span>
            </div>
            <div className={styles.statSub}>Сдано {testPassed} из {testTotal}</div>
            <ProgressBar percent={testPercent} />
            <div className={styles.pills}>
              <span className={`${styles.pill} ${styles.pillMint}`}>Сдано: {testPassed}</span>
              <span className={`${styles.pill} ${styles.pillSky}`}>Осталось: {testRemaining}</span>
              <span className={`${styles.pill} ${styles.pillRose}`}>Не сдано: {testFailed}</span>
              <span className={`${styles.pill} ${styles.pillSand}`}>На проверке: {testReview}</span>
            </div>
          </div>
        </div>

        {inProgress.length > 0 && (
          <div className={styles.inProgress}>
            <h2 className={styles.inProgressTitle}>Сейчас прохожу</h2>
            {inProgress.map((i) => (
              <Link key={i.key} href={i.href} className={styles.inProgressRow}>
                <span className={styles.inProgressHead}><span>{i.title}</span><span className={styles.inProgressPct}>{i.percent ?? 0}%</span></span>
                <ProgressBar percent={i.percent ?? 0} />
                <span className={styles.inProgressMeta}>{i.meta}</span>
              </Link>
            ))}
          </div>
        )}
      </section>
      )}

      {view === "catalog" && (<>
      <div className={styles.filters}>
        <input className={`input ${styles.search}`} aria-label="Поиск" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Поиск по названию и описанию" />
        <Select className={styles.select} size="sm" value={category} onChange={setCategory} ariaLabel="Направление" options={[{ value: "", label: "Все направления" }, ...categories.map((c) => ({ value: c, label: c }))]} />
        <Select className={styles.select} size="sm" value={group} onChange={setGroup} ariaLabel="Статус" options={STATUS_OPTIONS} />
      </div>
      <div className={styles.kindTabs}>
        {([["all", "Все"], ["course", "Курсы"], ["test", "Тесты"]] as const).map(([value, label]) => (
          <Button key={value} size="sm" variant={kind === value ? "primary" : "secondary"} onClick={() => setKind(value)}>
            {label}
          </Button>
        ))}
      </div>

      <div className={styles.grid}>
        {filtered.map((i, idx) => (
          <Link key={i.key} href={i.href} className={`${styles.card} ${idx >= shownCount ? styles.cardHiddenMobile : ""}`}>
            <div className={styles.cardTop}>
              <span className={styles.kind}>{i.kind === "course" ? "Курс" : "Тест"}</span>
              {i.category && <span className={styles.category}>{i.category}</span>}
            </div>
            <div className={styles.cardTitle}>{i.title}</div>
            {i.description && <p className={styles.cardDesc}>{i.description}</p>}
            <div className={styles.cardBottom}>
              {i.percent !== null && i.status !== "NOT_STARTED" && <ProgressBar percent={i.percent} />}
              <div className={styles.cardFooter}>
                <span className={styles.cardMeta}>{i.meta}</span>
                <StatusPill status={i.status} kind={i.kind} />
              </div>
            </div>
          </Link>
        ))}
      </div>
      {filtered.length > PAGE_SIZE && (
        <div className={styles.moreRow}>
          {shownCount < filtered.length ? (
            <Button variant="secondary" onClick={() => setShownCount((c) => c + PAGE_SIZE)}>
              Показать ещё {Math.min(PAGE_SIZE, filtered.length - shownCount)}
            </Button>
          ) : (
            <Button variant="secondary" onClick={() => setShownCount(PAGE_SIZE)}>Свернуть</Button>
          )}
        </div>
      )}
      {filtered.length === 0 && (
        <p className={styles.empty}>
          {items.length === 0 ? "Пока нет доступных курсов и тестов" : "По выбранным фильтрам ничего не найдено"}
        </p>
      )}
      </>)}
    </PageShell>
  );
}

export default function LearningPage() {
  return (
    <Suspense fallback={null}>
      <LearningContent />
    </Suspense>
  );
}