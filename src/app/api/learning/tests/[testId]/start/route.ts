import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { loadTestForUser, isTestAccessible, getBlockReason, BLOCK_MESSAGES, closeExpiredStart } from "@/lib/learning";

// Старт теста с таймером: время считает сервер, поэтому перезагрузка страницы его не сбрасывает
export async function POST(req: NextRequest, { params }: { params: Promise<{ testId: string }> }) {
  const { testId } = await params;
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const userId = session.user.id;

  const test = await loadTestForUser(testId, userId);
  if (!test || !isTestAccessible(test)) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (!test.timeLimitMinutes) return NextResponse.json({ error: "У этого теста нет таймера" }, { status: 400 });

  // Незаконченная попытка: если время ещё идёт — продолжаем её, если вышло — засчитываем как несданную
  const open = await closeExpiredStart(testId, userId, test.version);
  if (open) return NextResponse.json({ startedAt: open.startedAt, expiresAt: open.expiresAt, now: new Date() });

  const previous = await prisma.testAttempt.findMany({ where: { testId, userId }, select: { status: true, passed: true } });
  const block = getBlockReason(test.questions.length, test.maxAttempts, previous);
  if (block) return NextResponse.json({ error: BLOCK_MESSAGES[block] }, { status: 409 });

  const now = new Date();
  const created = await prisma.testStart.create({
    data: { testId, userId, startedAt: now, expiresAt: new Date(now.getTime() + test.timeLimitMinutes * 60 * 1000) },
  });
  return NextResponse.json({ startedAt: created.startedAt, expiresAt: created.expiresAt, now }, { status: 201 });
}
