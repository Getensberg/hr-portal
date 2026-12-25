// «Дополнительная информация»: файлы материала делим на фото и остальные файлы
export type MaterialFile = { url: string; name: string };

const IMAGE_EXT = new Set(["jpg", "jpeg", "png", "gif", "webp"]);

export const isImageFile = (f: MaterialFile) => IMAGE_EXT.has((f.name.split(".").pop() ?? "").toLowerCase());
export const isOwnVideo = (url?: string | null) => Boolean(url && url.startsWith("/api/files/videos/"));

export function splitFiles(files?: MaterialFile[] | null) {
  const list = files ?? [];
  return { photos: list.filter(isImageFile), docs: list.filter((f) => !isImageFile(f)) };
}
