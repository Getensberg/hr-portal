"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useGetActiveSurveysQuery, useSubmitSurveyMutation } from "@/store/api";
import type { SurveyItem } from "@/store/api";
import { PageShell } from "@/components/PageShell";
import { Button } from "@/components/Button";
import { ProgressBar } from "@/components/ProgressBar";
import { Select } from "@/components/Select";
import styles from "./surveys.module.css";
import cat from "@/app/learning/learning.module.css";
import { getErrorMessage } from "@/lib/errors";
import { FormError } from "@/components/FormError";

type Answers = Record<string, Record<string, string>>;

function plural(n: number, one: string, few: string, many: string) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return few;
  return many;
}

function SurveysContent() {
  const idParam = useSearchParams().get("id");
  const { data: surveys, isLoading } = useGetActiveSurveysQuery();
  const [submitSurvey, { isLoading: sending }] = useSubmitSurveyMutation();
  const [error, setError] = useState<{ id: string; message: string } | null>(null);
  const [answers, setAnswers] = useState<Answers>({});
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(idParam);
  useEffect(() => { if (idParam) setActiveId(idParam); }, [idParam]);
  const [kind, setKind] = useState<"all" | "survey" | "box">("all");
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");

  // Открыли опрос — показываем его с начала страницы
  useEffect(() => {
    if (activeId) window.scrollTo({ top: 0, behavior: "smooth" });
  }, [activeId]);

  function setAnswer(surveyId: string, questionId: string, value: string) {
    setAnswers((prev) => ({ ...prev, [surveyId]: { ...prev[surveyId], [questionId]: value } }));
  }

  async function handleSubmit(s: SurveyItem) {
    const surveyAnswers = s.questions.map((q) => ({ questionId: q.id, value: answers[s.id]?.[q.id] ?? "" }));
    setError(null);
    setSendingId(s.id);
    try {
      await submitSurvey({ id: s.id, answers: surveyAnswers }).unwrap();
    } catch (err) {
      setError({ id: s.id, message: getErrorMessage(err, "Не удалось отправить ответы") });
    } finally {
      setSendingId(null);
    }
  }

  if (isLoading) return <p className="text-s">Загрузка...</p>;

  const list = surveys ?? [];
  const active = list.find((x) => x.id === activeId) ?? null; // null — показываем «Все опросы»

  function answeredCount(sv: SurveyItem) {
    const a = answers[sv.id] ?? {};
    return sv.questions.filter((q) => (a[q.id] ?? "").trim() !== "").length;
  }

  function renderSurvey(s: SurveyItem) {
    const a = answers[s.id] ?? {};
    const answered = answeredCount(s);
    const percent = s.questions.length ? Math.round((answered / s.questions.length) * 100) : 0;
    const chips = (
      <div className={styles.chips}>
        {s.isAnonymous && <span className={`${styles.chip} ${styles.chipMint}`}>Анонимно</span>}
        {s.isSuggestionBox && <span className={`${styles.chip} ${styles.chipPeach}`}>Ящик предложений</span>}
        <span className={`${styles.chip} ${styles.chipLilac}`}>
          {s.questions.length} {plural(s.questions.length, "вопрос", "вопроса", "вопросов")}
        </span>
      </div>
    );

    if (s.completed) {
      return (
        <section className={`${styles.card} ${styles.cardDone}`}>
          <div className={styles.bigCheck}>✓</div>
          <h2 className={styles.title}>{s.title}</h2>
          <p className={styles.doneText}>Спасибо, вы уже прошли этот опрос.</p>
          {chips}
        </section>
      );
    }

    return (
      <section className={styles.card}>
        <div className={styles.head}>
          <h2 className={styles.title}>{s.title}</h2>
          {chips}
          <div className={styles.progress}>
            <ProgressBar percent={percent} />
            <span className={styles.progressText}>Отвечено {answered} из {s.questions.length}</span>
          </div>
        </div>

            <ol className={styles.questions}>
              {s.questions.map((q, idx) => (
                <li key={q.id} className={styles.question}>
                  <div className={styles.qText}>
                    <span className={styles.qNum}>{idx + 1}</span>
                    <span>{q.text}</span>
                  </div>

                  {q.type === "SCALE_1_5" && (
                    <div>
                      <div className={styles.scale} role="radiogroup" aria-label={q.text}>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            role="radio"
                            aria-checked={a[q.id] === String(n)}
                            className={`${styles.scaleBtn} ${a[q.id] === String(n) ? styles.on : ""}`}
                            onClick={() => setAnswer(s.id, q.id, String(n))}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                      <div className={styles.scaleHint}><span>Совсем нет</span><span>Полностью да</span></div>
                    </div>
                  )}

                  {q.type === "YES_NO" && (
                    <div className={styles.yesNo} role="radiogroup" aria-label={q.text}>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={a[q.id] === "yes"}
                        className={`${styles.yn} ${a[q.id] === "yes" ? styles.on : ""}`}
                        onClick={() => setAnswer(s.id, q.id, "yes")}
                      >
                        Да
                      </button>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={a[q.id] === "no"}
                        className={`${styles.yn} ${a[q.id] === "no" ? styles.on : ""}`}
                        onClick={() => setAnswer(s.id, q.id, "no")}
                      >
                        Нет
                      </button>
                    </div>
                  )}

                  {q.type === "TEXT" && (
                    <textarea
                      className="textarea"
                      rows={3}
                      placeholder="Ваш ответ"
                      value={a[q.id] ?? ""}
                      onChange={(e) => setAnswer(s.id, q.id, e.target.value)}
                    />
                  )}
                </li>
              ))}
            </ol>

            <FormError message={error?.id === s.id ? error.message : null} />
        <div className={styles.actions}>
          <Button onClick={() => handleSubmit(s)} disabled={sending && sendingId === s.id}>
            {sending && sendingId === s.id ? "Отправляем..." : "Отправить ответы"}
          </Button>
        </div>
      </section>
    );
  }

  const q = search.trim().toLowerCase();
  const stateOf = (sv: SurveyItem) => (sv.completed ? "done" : answeredCount(sv) > 0 ? "started" : "new");
  const filtered = list.filter(
    (sv) =>
      (kind === "all" || (kind === "box" ? sv.isSuggestionBox : !sv.isSuggestionBox)) &&
      (!status || stateOf(sv) === status) &&
      (!q || sv.title.toLowerCase().includes(q))
  );

  return (
    <PageShell title="Опросы">
      {list.length === 0 ? (
        <div className={styles.empty}>
          <div className={styles.emptyIcon}>✓</div>
          <div className={styles.emptyTitle}>Сейчас нет активных опросов</div>
          <div className={styles.emptyText}>Когда появится новый опрос, он будет здесь.</div>
        </div>
      ) : active ? (
        <div className={styles.opened}>
          <button type="button" className={styles.backLink} onClick={() => setActiveId(null)}>‹ Все опросы</button>
          {renderSurvey(active)}
        </div>
      ) : (
        <>
          <div className={cat.filters}>
            <input className={`input ${cat.search}`} aria-label="Поиск" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Поиск по названию" />
            <Select
              className={cat.select}
              size="sm"
              value={status}
              onChange={setStatus}
              ariaLabel="Статус"
              options={[
                { value: "", label: "Любой статус" },
                { value: "new", label: "Новые" },
                { value: "started", label: "Начатые" },
                { value: "done", label: "Пройденные" },
              ]}
            />
          </div>
          <div className={cat.kindTabs}>
            {([["all", "Все"], ["survey", "Опросы"], ["box", "Ящик предложений"]] as const).map(([value, label]) => (
              <Button key={value} size="sm" variant={kind === value ? "primary" : "secondary"} onClick={() => setKind(value)}>
                {label}
              </Button>
            ))}
          </div>

          <div className={cat.grid}>
            {filtered.map((sv) => {
              const n = answeredCount(sv);
              return (
                <button key={sv.id} type="button" className={`${cat.card} ${styles.catCard}`} onClick={() => setActiveId(sv.id)}>
                  <span className={cat.cardTop}>
                    <span className={cat.kind}>{sv.isSuggestionBox ? "Ящик предложений" : "Опрос"}</span>
                    {sv.isAnonymous && <span className={cat.category}>анонимно</span>}
                  </span>
                  <span className={cat.cardTitle}>{sv.title}</span>
                  <span className={cat.cardBottom}>
                    {!sv.completed && n > 0 && <ProgressBar percent={Math.round((n / sv.questions.length) * 100)} />}
                    <span className={cat.cardFooter}>
                      <span className={cat.cardMeta}>{sv.questions.length} {plural(sv.questions.length, "вопрос", "вопроса", "вопросов")}</span>
                      <span className={`${styles.allStatus} ${sv.completed ? styles.allStatusDone : ""}`}>
                        {sv.completed ? "Пройден" : n > 0 ? `Отвечено ${n} из ${sv.questions.length}` : sv.isSuggestionBox ? "Написать" : "Пройти"}
                      </span>
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          {filtered.length === 0 && <p className={cat.empty}>По выбранным фильтрам ничего не найдено</p>}
        </>
      )}
    </PageShell>
  );
}

export default function SurveysPage() {
  return (
    <Suspense fallback={null}>
      <SurveysContent />
    </Suspense>
  );
}
