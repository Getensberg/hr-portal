import { randomUUID } from "crypto";
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

// Общий доступ к хранилищу S3 (Timeweb Cloud). Ключи берутся из переменных окружения.
let client: S3Client | null = null;
export function s3() {
  if (!client) {
    client = new S3Client({
      region: process.env.S3_REGION || "ru-1",
      endpoint: process.env.S3_ENDPOINT,
      forcePathStyle: true,
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY as string,
        secretAccessKey: process.env.S3_SECRET_KEY as string,
      },
    });
  }
  return client;
}

export const s3Bucket = () => process.env.S3_BUCKET as string;
export const s3Configured = () => Boolean(process.env.S3_BUCKET && process.env.S3_ACCESS_KEY && process.env.S3_SECRET_KEY);

// ---------- Видео уроков ----------

// Видео грузится из браузера прямо в хранилище по временной ссылке, минуя сервер портала
export const VIDEO_PREFIX = "videos/";
export const VIDEO_URL_PREFIX = `/api/files/${VIDEO_PREFIX}`;
export const VIDEO_MAX_BYTES = (Number(process.env.VIDEO_MAX_MB) || 2048) * 1024 * 1024; // по умолчанию 2 ГБ
export const VIDEO_TYPES: Record<string, string> = { mp4: "video/mp4", m4v: "video/mp4", webm: "video/webm" };
export const VIDEO_KEY_RE = /^videos\/[0-9a-f-]{36}-[\w.-]{1,120}$/;

export function videoKey(name: string) {
  const dot = name.lastIndexOf(".");
  const ext = dot > 0 ? name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, "") : "";
  const base = (dot > 0 ? name.slice(0, dot) : name).replace(/[^\w.-]+/g, "_").slice(0, 80) || "video";
  return `${VIDEO_PREFIX}${randomUUID()}-${base}.${ext}`;
}

export const isOwnVideo = (url: string | null | undefined): url is string => Boolean(url && url.startsWith(VIDEO_URL_PREFIX));
export const videoKeyFromUrl = (url: string) => url.slice("/api/files/".length);

// Ссылка на загрузку: действует 2 часа, тип файла зашит в подпись
export function presignVideoUpload(key: string, contentType: string) {
  return getSignedUrl(s3(), new PutObjectCommand({ Bucket: s3Bucket(), Key: key, ContentType: contentType }), { expiresIn: 2 * 60 * 60 });
}

// Ссылка на просмотр: длинная, чтобы перемотка работала весь урок
export function presignVideoView(key: string) {
  return getSignedUrl(s3(), new GetObjectCommand({ Bucket: s3Bucket(), Key: key, ResponseContentDisposition: "inline" }), { expiresIn: 6 * 60 * 60 });
}

// Удаление видео из хранилища: ошибку только пишем в лог, урок от этого не страдает
export async function deleteOwnVideo(url: string | null | undefined) {
  if (!isOwnVideo(url) || !s3Configured()) return;
  const key = videoKeyFromUrl(url);
  if (!VIDEO_KEY_RE.test(key)) return;
  try {
    await s3().send(new DeleteObjectCommand({ Bucket: s3Bucket(), Key: key }));
  } catch (err) {
    console.error("[video] не удалось удалить файл из хранилища:", key, err);
  }
}
