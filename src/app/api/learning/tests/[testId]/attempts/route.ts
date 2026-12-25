import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  loadTestForUser,
  isTestAccessible,
  getBlockReason,
  gradeChoice,
  computeScore,
  BLOCK_MESSAGES,
  startIsExpired,
} from "@/lib/learning";
import { parseBody } from "@/lib/validate";
import { attemptSchema } from "@/lib/schemas";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ testId: string }> }
) {
  const { testId } = await params;
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = session.user.id;

  const test = await loadTestForUser(testId, userId);
  if (!test || !isTestAccessible(test)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const previous = await prisma.testAttempt.findMany({
    where: { testId, userId },
    select: { status: true, passed: true },
  });
  const block = getBlockReason(test.questions.length, test.maxAttempts, previous);
  if (block) return NextResponse.json({ error: BLOCK_MESSAGES[block] }, { status: 409 });

  // Таймер: попытку нужно было начать; если время вышло, засчитываем то, что успели ответить
  const start = test.timeLimitMinutes
    ? await prisma.testStart.findUnique({ where: { testId_userId: { testId, userId } } })
    : null;
  if (test.timeLimitMinutes && !start) {
    return NextResponse.json({ error: "Сначала начните тест: у него есть ограничение по времени" }, { status: 409 });
  }
  const now = new Date();
  const timeUp = Boolean(start && now.getTime() >= start.expiresAt.getTime() - 5000);
  const tooLate = Boolean(start && startIsExpired(start, now));

  const parsed = await parseBody(req, attemptSchema);
  if (!parsed.ok) return parsed.response;
  const byQuestion = new Map(parsed.data.answers.map((a) => [a.questionId, a]));

  // Ответ хранит копию вопроса: если вопрос потом изменят или удалят, попытка останется понятной в отчётах и проверке
  type Row = {
    questionId: string;
    selectedOptionIds?: string[];
    textAnswer?: string;
    isCorrect: boolean | null;
    questionText: string;
    questionKind: "CHOICE" | "OPEN";
    questionOrder: number;
    optionsSnapshot?: { id: string; text: string; isCorrect: boolean }[];
  };
  const rows: Row[] = [];
  let correctCount = 0;
  let hasOpen = false;

  for (const q of test.questions) {
    const a = byQuestion.get(q.id);

    const snap = { questionText: q.text, questionKind: q.kind, questionOrder: q.order };
    if (q.kind === "CHOICE") {
      const validIds = new Set(q.options.map((o) => o.id));
      const selected: string[] = Array.isArray(a?.selectedOptionIds)
        ? a.selectedOptionIds.filter((id: unknown): id is string => typeof id === "string" && validIds.has(id))
        : [];
      if (selected.length === 0 && !timeUp) {
        return NextResponse.json({ error: "Ответьте на все вопросы" }, { status: 400 });
      }
      const correctIds = q.options.filter((o) => o.isCorrect).map((o) => o.id);
      const ok = !tooLate && selected.length > 0 && gradeChoice(selected, correctIds);
      if (ok) correctCount++;
      rows.push({
        questionId: q.id,
        selectedOptionIds: selected,
        isCorrect: ok,
        ...snap,
        optionsSnapshot: q.options.map((o) => ({ id: o.id, text: o.text, isCorrect: o.isCorrect })),
      });
    } else {
      const text = tooLate ? "" : String(a?.textAnswer ?? "").trim();
      if (!text && !timeUp) return NextResponse.json({ error: "Ответьте на все вопросы" }, { status: 400 });
      // Пустой ответ по истечении времени сразу считается неверным, на проверку HR уходит только то, что написали
      if (text) hasOpen = true;
      rows.push({ questionId: q.id, textAnswer: text.slice(0, 5000), isCorrect: text ? null : false, ...snap });
    }
  }

  const score = computeScore(correctCount, test.questions.length);
  const passed = score >= test.passingScore;

  const created = await prisma.$transaction(async (tx) => {
    const attempt = await tx.testAttempt.create({
      data: {
        testId,
        userId,
        status: hasOpen ? "IN_REVIEW" : "GRADED",
        ...(hasOpen ? {} : { score, passed }),
        testVersion: test.version,
        startedAt: start?.startedAt ?? null,
        timedOut: timeUp,
        answers: { create: rows },
      },
      select: { id: true, status: true, passed: true, timedOut: true },
    });
    if (start) await tx.testStart.delete({ where: { id: start.id } });
    return attempt;
  });

  return NextResponse.json(created, { status: 201 });
}