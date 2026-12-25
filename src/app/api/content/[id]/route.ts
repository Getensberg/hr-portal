import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { parseBody } from "@/lib/validate";
import { contentSchema } from "@/lib/schemas";
import { deleteOwnVideo } from "@/lib/s3";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const item = await prisma.contentItem.findUnique({ where: { id } });
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(item);
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "HR_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const parsed = await parseBody(req, contentSchema);
  if (!parsed.ok) return parsed.response;
  const body = parsed.data;

  const before = await prisma.contentItem.findUnique({ where: { id }, select: { videoUrl: true } });
  if (!before) return NextResponse.json({ error: "Not found" }, { status: 404 });

  try {
    const updated = await prisma.contentItem.update({
      where: { id },
      data: {
        title: body.title,
        content: body.content,
        type: body.type,
        category: body.category,
        ...(body.isImportant !== undefined ? { isImportant: body.isImportant } : {}),
        ...(body.fileUrl !== undefined ? { fileUrl: body.fileUrl, fileName: body.fileName } : {}),
        ...(body.imageUrl !== undefined ? { imageUrl: body.imageUrl } : {}),
        ...(body.files !== undefined ? { files: body.files } : {}),
        ...(body.videoUrl !== undefined ? { videoUrl: body.videoUrl } : {}),
      },
    });
    // Видео заменили или убрали: старый загруженный файл больше не нужен
    if (body.videoUrl !== undefined && before.videoUrl !== updated.videoUrl) await deleteOwnVideo(before.videoUrl);
    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "HR_ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const removed = await prisma.contentItem.delete({ where: { id }, select: { videoUrl: true } }).catch(() => null);
  if (!removed) return NextResponse.json({ error: "Not found" }, { status: 404 });
  await deleteOwnVideo(removed.videoUrl);
  return NextResponse.json({ id, deleted: true });
}
