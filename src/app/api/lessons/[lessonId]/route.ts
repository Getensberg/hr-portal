import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getHRSession } from "@/lib/guards";
import { parseBody } from "@/lib/validate";
import { lessonUpdateSchema } from "@/lib/schemas";
import { deleteOwnVideo } from "@/lib/s3";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ lessonId: string }> }
) {
  const { lessonId } = await params;
  const session = await getHRSession();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const parsed = await parseBody(req, lessonUpdateSchema);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;

  const before = await prisma.lesson.findUnique({ where: { id: lessonId }, select: { videoUrl: true } });
  if (!before) return NextResponse.json({ error: "Not found" }, { status: 404 });

  try {
    const updated = await prisma.lesson.update({
      where: { id: lessonId },
      data: {
        title: body.title,
        content: body.content,
        videoUrl: body.videoUrl,
        files: body.files,
      },
    });
    // Видео заменили или убрали: старый файл больше не нужен
    if (body.videoUrl !== undefined && before.videoUrl !== updated.videoUrl) await deleteOwnVideo(before.videoUrl);
    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ lessonId: string }> }
) {
  const { lessonId } = await params;
  const session = await getHRSession();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  try {
    const removed = await prisma.lesson.delete({ where: { id: lessonId }, select: { videoUrl: true } });
    await deleteOwnVideo(removed.videoUrl);
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.json({ id: lessonId, deleted: true });
}
