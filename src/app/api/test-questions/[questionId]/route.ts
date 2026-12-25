import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getHRSession } from "@/lib/guards";
import { parseBody } from "@/lib/validate";
import { questionUpdateSchema } from "@/lib/schemas";
import { bumpTestVersionIfUsed } from "@/lib/learning";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ questionId: string }> }
) {
  const { questionId } = await params;
  const session = await getHRSession();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const question = await prisma.testQuestion.findUnique({
    where: { id: questionId },
    select: { id: true, kind: true, testId: true },
  });
  if (!question) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const parsed = await parseBody(req, questionUpdateSchema);
  if (!parsed.ok) return parsed.response;
  const text = parsed.data.text;

  let options: { text: string; isCorrect: boolean }[] = [];
  if (question.kind === "CHOICE") {
    options = (parsed.data.options ?? []).filter((o) => o.text);
    if (options.length < 2) {
      return NextResponse.json({ error: "Нужно минимум два варианта ответа" }, { status: 400 });
    }
    if (!options.some((o) => o.isCorrect)) {
      return NextResponse.json({ error: "Отметьте хотя бы один верный вариант" }, { status: 400 });
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.testQuestion.update({ where: { id: questionId }, data: { text } });
    if (question.kind === "CHOICE") {
      await tx.testOption.deleteMany({ where: { questionId } });
      await tx.testOption.createMany({
        data: options.map((o, i) => ({ questionId, text: o.text, isCorrect: o.isCorrect, order: i })),
      });
    }
  });

  // Тест уже проходили: новая версия, старые попытки остаются со своими ответами и оценкой
  await bumpTestVersionIfUsed(question.testId);
  return NextResponse.json({ id: questionId, updated: true });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ questionId: string }> }
) {
  const { questionId } = await params;
  const session = await getHRSession();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const question = await prisma.testQuestion.findUnique({
    where: { id: questionId },
    select: { testId: true },
  });
  if (!question) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Ответы на удалённый вопрос не пропадают: в них хранится копия вопроса
  await prisma.testQuestion.delete({ where: { id: questionId } });
  await bumpTestVersionIfUsed(question.testId);
  return NextResponse.json({ id: questionId, deleted: true });
}
