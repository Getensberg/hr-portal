import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getHRSession } from "@/lib/guards";
import { hit } from "@/lib/rateLimit";
import { parseBody } from "@/lib/validate";
import { presignVideoUpload, s3Configured, videoKey, VIDEO_MAX_BYTES, VIDEO_TYPES, VIDEO_URL_PREFIX, VIDEO_PREFIX } from "@/lib/s3";

const schema = z.object({
  name: z.string().trim().min(1).max(200),
  size: z.number().int().positive(),
});

// HR запрашивает ссылку для загрузки видео урока. Сам файл браузер отправляет прямо в хранилище.
export async function POST(req: NextRequest) {
  const session = await getHRSession();
  if (!session) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  if (!s3Configured()) return NextResponse.json({ error: "Хранилище файлов не настроено" }, { status: 503 });
  if (!hit(`video-upload:${session.user.id}`, 30, 60 * 60 * 1000).ok) {
    return NextResponse.json({ error: "Слишком много загрузок, попробуйте позже" }, { status: 429 });
  }

  const parsed = await parseBody(req, schema);
  if (!parsed.ok) return parsed.response;
  const { name, size } = parsed.data;

  const ext = name.slice(name.lastIndexOf(".") + 1).toLowerCase();
  if (ext === "mov") {
    return NextResponse.json({ error: "Видео в формате MOV многие браузеры не воспроизводят. Сохраните его как MP4 и загрузите снова" }, { status: 400 });
  }
  const contentType = VIDEO_TYPES[ext];
  if (!contentType) return NextResponse.json({ error: "Подходят видео в формате MP4 или WebM" }, { status: 400 });
  if (size > VIDEO_MAX_BYTES) {
    return NextResponse.json({ error: `Видео больше ${Math.round(VIDEO_MAX_BYTES / 1024 / 1024 / 1024 * 10) / 10} ГБ. Сожмите его или разделите на части` }, { status: 400 });
  }

  const key = videoKey(name);
  const uploadUrl = await presignVideoUpload(key, contentType);
  return NextResponse.json({ uploadUrl, contentType, url: `${VIDEO_URL_PREFIX}${key.slice(VIDEO_PREFIX.length)}` });
}
