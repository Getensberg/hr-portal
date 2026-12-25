import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getHRSession } from "@/lib/guards";
import { computeScore } from "@/lib/learning";
import { parseBody } from "@/lib/validate";
import { reviewSchema } from "@/lib/schemas";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ attemptId: string }> }
) {
  const { attemptId } = await params;
  const session = await getHRSession();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const attempt = await prisma.testAttempt.findUnique({
    where: { id: attemptId },
    include: {
      user: { select: { fullName: true, department: true } },
      test: { select: { title: true, course: { select: { title: true } } } },
      answers: true,
    },
  });
  if (!attempt) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Вопросы и варианты берём из копии, сохранённой в ответе: так видно ровно то, на что отвечал сотрудник
  const answers = [...attempt.answers]
    .sort((a, b) => a.questionOrder - b.questionOrder)
    .map((a) => {
      const selectedIds: string[] = Array.isArray(a.selectedOptionIds) ? (a.selectedOptionIds as string[]) : [];
      const options = (Array.isArray(a.optionsSnapshot) ? a.optionsSnapshot : []) as { id: string; text: string; isCorrect: boolean }[];
      return {
        id: a.id,
        text: a.questionText,
        kind: a.questionKind ?? (a.textAnswer !== null ? "OPEN" : "CHOICE"),
        selectedTexts: options.filter((o) => selectedIds.includes(o.id)).map((o) => o.text),
        correctTexts: options.filter((o) => o.isCorrect).map((o) => o.text),
        isCorrect: a.isCorrect,
        textAnswer: a.textAnswer,
      };
    });

  return NextResponse.json({
    id: attempt.id,
    status: attempt.status,
    submittedAt: attempt.submittedAt,
    user: attempt.user,
    test: { title: attempt.test.title, courseTitle: attempt.test.course?.title ?? null },
    answers,
  });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ attemptId: string }> }
) {
  const { attemptId } = await params;
  const session = await getHRSession();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const attempt = await prisma.testAttempt.findUnique({
    where: { id: attemptId },
    select: {
      status: true,
      test: { select: { passingScore: true } },
      answers: { select: { id: true, isCorrect: true, questionKind: true, textAnswer: true } },
    },
  });
  if (!attempt) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (attempt.status !== "IN_REVIEW") {
    return NextResponse.json({ error: "Эта попытка уже проверена" }, { status: 409 });
  }

  const parsed = await parseBody(req, reviewSchema);
  if (!parsed.ok) return parsed.response;
  const verdicts = parsed.data.verdicts;

  let correct = 0;
  const updates = [];
  for (const a of attempt.answers) {
    // Свободный ответ без оценки (пустые по таймеру уже оценены как неверные)
    if ((a.questionKind ?? (a.textAnswer !== null ? "OPEN" : "CHOICE")) === "OPEN" && a.isCorrect === null) {
      const v = verdicts[a.id];
      if (typeof v !== "boolean") {
        return NextResponse.json({ error: "Оцените все свободные ответы" }, { status: 400 });
      }
      if (v) correct++;
      updates.push(prisma.testAnswer.update({ where: { id: a.id }, data: { isCorrect: v } }));
    } else if (a.isCorrect) {
      correct++;
    }
  }

  const score = computeScore(correct, attempt.answers.length);
  const passed = score >= attempt.test.passingScore;

  await prisma.$transaction([
    ...updates,
    prisma.testAttempt.update({ where: { id: attemptId }, data: { status: "GRADED", score, passed } }),
  ]);

  return NextResponse.json({ passed, score });
}