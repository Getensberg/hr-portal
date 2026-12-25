"use client";
import { useState } from "react";
import {
  useGetAdminTestQuery,
  useUpdateTestMutation,
  useDeleteTestMutation,
  useAddQuestionMutation,
  useDeleteQuestionMutation,
  useGrantTestAccessMutation,
  useRevokeTestAccessMutation,
  useGetUsersQuery,
  type TestDetail,
} from "@/store/api";
import { Button } from "./Button";
import { QuestionEditForm } from "./QuestionEditForm";
import { Select } from "./Select";
import styles from "./TestEditor.module.css";


function AccessBlock({ test }: { test: TestDetail }) {
  const { data: users } = useGetUsersQuery();
  const [grant] = useGrantTestAccessMutation();
  const [revoke] = useRevokeTestAccessMutation();
  const [userId, setUserId] = useState("");
  const [department, setDepartment] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const grantedIds = new Set(test.access.map((a) => a.user.id));
  const available = (users ?? []).filter((u) => !grantedIds.has(u.id));
  const departments = Array.from(
    new Set((users ?? []).map((u) => u.department).filter((d): d is string => Boolean(d)))
  ).sort();

  async function grantUser() {
    if (!userId) return;
    setError("");
    setMessage("");
    try {
      await grant({ testId: test.id, userIds: [userId] }).unwrap();
      setUserId("");
      setMessage("Доступ выдан");
    } catch (err: any) {
      setError(err?.data?.error || `Не удалось выдать доступ (код ${err?.status ?? "?"})`);
    }
  }

  async function grantDepartment() {
    if (!department) return;
    setError("");
    setMessage("");
    try {
      const res = await grant({ testId: test.id, department }).unwrap();
      setMessage(res.granted > 0 ? `Новых доступов: ${res.granted}` : "У всех сотрудников отдела доступ уже был");
    } catch (err: any) {
      setError(err?.data?.error || `Не удалось выдать доступ (код ${err?.status ?? "?"})`);
    }
  }

  return (
    <>
      <h3 className={styles.subtitle}>Доступ</h3>
      <p className={styles.hint}>Тест виден только тем, кому выдан доступ.</p>
      <div className={styles.form} style={{ marginTop: 12 }}>
        <div className={styles.formRow}>
          <Select value={userId} onChange={setUserId} placeholder="Выбрать сотрудника" ariaLabel="Сотрудник" options={available.map((u) => ({ value: u.id, label: u.fullName }))} />
          <div><Button type="button" variant="secondary" onClick={grantUser}>Выдать доступ</Button></div>
        </div>
        <div className={styles.formRow}>
          <Select value={department} onChange={setDepartment} placeholder="Выбрать отдел" ariaLabel="Отдел" options={departments.map((d) => ({ value: d, label: d }))} />
          <div><Button type="button" variant="secondary" onClick={grantDepartment}>Выдать всему отделу</Button></div>
        </div>
        {message && <p className={styles.ok}>{message}</p>}
        {error && <p className={styles.error}>{error}</p>}
      </div>

      {test.access.map((a) => (
        <div key={a.id} className={styles.row}>
          <span className="text-s">{a.user.fullName}{a.user.department ? ` · ${a.user.department}` : ""}</span>
          <Button size="sm" variant="danger" onClick={() => revoke({ testId: test.id, userId: a.user.id })}>Отозвать</Button>
        </div>
      ))}
      {test.access.length === 0 && <p className="text-s">Доступ пока никому не выдан</p>}
    </>
  );
}

function TestForm({ test, onDeleted }: { test: TestDetail; onDeleted?: () => void }) {
  const standalone = test.courseId === null;
  const [updateTest] = useUpdateTestMutation();
  const [deleteTest] = useDeleteTestMutation();
  const [addQuestion] = useAddQuestionMutation();
  const [deleteQuestion] = useDeleteQuestionMutation();

  const [title, setTitle] = useState(test.title);
  const [description, setDescription] = useState(test.description ?? "");
  const [category, setCategory] = useState(test.category ?? "");
  const [accessMode, setAccessMode] = useState<"OPEN" | "RESTRICTED">(test.accessMode);
  const [passingScore, setPassingScore] = useState(test.passingScore);
  const [maxAttempts, setMaxAttempts] = useState(test.maxAttempts);
  // Таймер: пусто — без ограничения по времени
  const [timeLimit, setTimeLimit] = useState(test.timeLimitMinutes ? String(test.timeLimitMinutes) : "");
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  const [qText, setQText] = useState("");
  const [kind, setKind] = useState<"CHOICE" | "OPEN">("CHOICE");
  const [options, setOptions] = useState([
    { text: "", isCorrect: false },
    { text: "", isCorrect: false },
  ]);
  const [qError, setQError] = useState("");
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);

  const attempts = test.attemptsCount;

  async function saveSettings() {
    try {
      await updateTest({
        id: test.id,
        title,
        description,
        passingScore,
        maxAttempts,
        timeLimitMinutes: timeLimit.trim() ? Number(timeLimit) : null,
        ...(standalone ? { category, accessMode } : {}),
      }).unwrap();
      setMessage({ text: "Сохранено", error: false });
    } catch (err: any) {
      setMessage({ text: err?.data?.error || "Не удалось сохранить", error: true });
    }
  }

  async function toggleStatus() {
    try {
      await updateTest({ id: test.id, status: test.status === "PUBLISHED" ? "DRAFT" : "PUBLISHED" }).unwrap();
      setMessage(null);
    } catch (err: any) {
      setMessage({ text: err?.data?.error || "Не удалось изменить статус", error: true });
    }
  }

  async function handleDeleteTest() {
    if (!confirm(`Удалить тест «${test.title}» вместе со всеми вопросами?`)) return;
    try {
      await deleteTest(test.id).unwrap();
      onDeleted?.();
    } catch (err: any) {
      setMessage({ text: err?.data?.error || "Не удалось удалить тест", error: true });
    }
  }

  function updateOption(i: number, patch: Partial<{ text: string; isCorrect: boolean }>) {
    setOptions((prev) => prev.map((o, idx) => (idx === i ? { ...o, ...patch } : o)));
  }

  async function submitQuestion(e: React.FormEvent) {
    e.preventDefault();
    setQError("");
    try {
      await addQuestion({ testId: test.id, text: qText, kind, options }).unwrap();
      setQText("");
      setOptions([{ text: "", isCorrect: false }, { text: "", isCorrect: false }]);
    } catch (err: any) {
      setQError(err?.data?.error || "Не удалось добавить вопрос");
    }
  }

  async function handleDeleteQuestion(id: string) {
    if (!confirm(attempts > 0 ? "Удалить этот вопрос? Ответы на него в прошлых попытках сохранятся." : "Удалить этот вопрос?")) return;
    try {
      await deleteQuestion(id).unwrap();
    } catch (err: any) {
      setQError(err?.data?.error || "Не удалось удалить вопрос");
    }
  }

  return (
    <div className={styles.block}>
      {standalone && (
        <div className={styles.statusRow}>
          <span className={`${styles.badge} ${test.status === "PUBLISHED" ? styles.published : styles.draft}`}>
            {test.status === "PUBLISHED" ? "Опубликован" : "Черновик"}
          </span>
          <Button size="sm" variant={test.status === "PUBLISHED" ? "secondary" : "primary"} onClick={toggleStatus}>
            {test.status === "PUBLISHED" ? "Снять с публикации" : "Опубликовать"}
          </Button>
        </div>
      )}

      {attempts > 0 && (
        <p className={styles.notice}>
          Тест уже проходили (попыток: {attempts}). Вопросы можно менять: у теста появится новая версия{test.version > 1 ? ` (сейчас версия ${test.version})` : ""}.
          Прошлые попытки сохранят свои ответы и оценку, а цифры в отчёте будут считаться по новой версии отдельно.
        </p>
      )}

      <div className={styles.form}>
        <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Название теста" />
        <textarea className="textarea" value={description} onChange={(e) => setDescription(e.target.value)} rows={2} placeholder="Описание (необязательно)" />
        {standalone && (
          <div className={styles.formRow}>
            <input className="input" value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Направление" />
            <Select
              value={accessMode}
              onChange={(v) => setAccessMode(v as "OPEN" | "RESTRICTED")}
              ariaLabel="Доступ"
              options={[
                { value: "OPEN", label: "Открыт всем сотрудникам" },
                { value: "RESTRICTED", label: "Доступ выдаёт HR" },
              ]}
            />
          </div>
        )}
        <div className={styles.formRow}>
          <div className={styles.numberField}>
            <label className="text-xs">Проходной балл, %</label>
            <input className="input" type="number" min={1} max={100} value={passingScore} onChange={(e) => setPassingScore(Number(e.target.value))} />
          </div>
          <div className={styles.numberField}>
            <label className="text-xs">Максимум попыток</label>
            <input className="input" type="number" min={1} max={20} value={maxAttempts} onChange={(e) => setMaxAttempts(Number(e.target.value))} />
          </div>
          <div className={styles.numberField}>
            <label className="text-xs">Время на тест, мин</label>
            <input className="input" type="number" min={1} max={600} value={timeLimit} onChange={(e) => setTimeLimit(e.target.value)} placeholder="Без ограничения" />
          </div>
        </div>
        <p className={styles.hint}>
          Если указать время, вопросы откроются после кнопки «Начать тест» и пойдёт отсчёт. Когда время выйдет, ответы отправятся сами и засчитается то, что успели.
          Брошенная на середине попытка с истёкшим временем считается несданной.
        </p>
        {!standalone && <p className={styles.hint}>Видимость и доступ к этому тесту определяет курс.</p>}
        {message && <p className={message.error ? styles.error : styles.ok}>{message.text}</p>}
        <div className={styles.actions}>
          <Button type="button" variant="secondary" onClick={saveSettings}>Сохранить настройки</Button>
          <Button type="button" size="sm" variant="danger" onClick={handleDeleteTest}>Удалить тест</Button>
        </div>
      </div>

      <h3 className={styles.subtitle}>Вопросы</h3>
      {test.questions.map((q, i) =>
        editingQuestionId === q.id ? (
          <QuestionEditForm
            key={q.id}
            question={q}
            onDone={() => setEditingQuestionId(null)}
          />
        ) : (
          <div key={q.id} className={styles.question}>
            <div className={styles.questionHead}>
              <span className="text-s">
                <strong>{i + 1}. {q.text}</strong>{" "}
                <span className="text-xs">{q.kind === "OPEN" ? "· свободный ответ, проверяет HR" : "· выбор ответа"}</span>
              </span>
              <div className={styles.actions}>
                <Button size="sm" variant="secondary" onClick={() => setEditingQuestionId(q.id)}>Изменить</Button>
                <Button size="sm" variant="danger" onClick={() => handleDeleteQuestion(q.id)}>Удалить</Button>
              </div>
            </div>
            {q.kind === "CHOICE" && (
              <ul className={styles.options}>
                {q.options.map((o) => (
                  <li key={o.id} className={o.isCorrect ? styles.correct : ""}>
                    <span className={styles.optMark}>{o.isCorrect ? "✓" : ""}</span>{o.text}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )
      )}
      {test.questions.length === 0 && <p className="text-s">Вопросов пока нет</p>}

      {(
        <>
          <h3 className={styles.subtitle}>Новый вопрос</h3>
          <form onSubmit={submitQuestion} className={styles.form}>
            <textarea className="textarea" value={qText} onChange={(e) => setQText(e.target.value)} rows={2} placeholder="Текст вопроса" />
            <Select
              value={kind}
              onChange={(v) => setKind(v as "CHOICE" | "OPEN")}
              ariaLabel="Тип вопроса"
              options={[
                { value: "CHOICE", label: "Выбор ответа (проверяется автоматически)" },
                { value: "OPEN", label: "Свободный ответ (проверяет HR)" },
              ]}
            />

            {kind === "CHOICE" && (
              <>
                {options.map((o, i) => (
                  <div key={i} className={styles.optionRow}>
                    <input className="input" value={o.text} onChange={(e) => updateOption(i, { text: e.target.value })} placeholder={`Вариант ${i + 1}`} />
                    <label className={styles.check}>
                      <input type="checkbox" checked={o.isCorrect} onChange={(e) => updateOption(i, { isCorrect: e.target.checked })} />
                      верный
                    </label>
                    {options.length > 2 && (
                      <Button type="button" size="sm" variant="secondary" onClick={() => setOptions((prev) => prev.filter((_, idx) => idx !== i))}>
                        ×
                      </Button>
                    )}
                  </div>
                ))}
                <div>
                  <Button type="button" size="sm" variant="secondary" onClick={() => setOptions((prev) => [...prev, { text: "", isCorrect: false }])}>
                    + Добавить вариант
                  </Button>
                </div>
                <p className={styles.hint}>Верных ответов может быть несколько. Вопрос засчитывается, только если выбраны ровно все верные.</p>
              </>
            )}

            {qError && <p className={styles.error}>{qError}</p>}
            <div><Button type="submit">Добавить вопрос</Button></div>
          </form>
        </>
      )}

      {standalone && test.accessMode === "RESTRICTED" && <AccessBlock test={test} />}
    </div>
  );
}

export function TestEditor({ testId, onDeleted }: { testId: string; onDeleted?: () => void }) {
  const { data: test, isLoading } = useGetAdminTestQuery(testId);
  if (isLoading) return <p className="text-s">Загрузка...</p>;
  if (!test) return <p className="text-s">Тест не найден</p>;
  return <TestForm key={test.id} test={test} onDeleted={onDeleted} />;
}