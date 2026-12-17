export function getVideoEmbedUrl(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.replace(/^www\./, "");
  const idPattern = /^[\w-]{6,20}$/;

  if (host === "youtu.be") {
    const id = url.pathname.slice(1);
    return idPattern.test(id) ? `https://www.youtube.com/embed/${id}` : null;
  }
  if (host === "youtube.com" || host === "m.youtube.com") {
    if (url.pathname === "/watch") {
      const id = url.searchParams.get("v");
      return id && idPattern.test(id) ? `https://www.youtube.com/embed/${id}` : null;
    }
    const m = url.pathname.match(/^\/(?:embed|shorts)\/([\w-]{6,20})/);
    if (m) return `https://www.youtube.com/embed/${m[1]}`;
  }
  // VK Видео: vk.com/video-123_456, vkvideo.ru/video-123_456 или уже готовая ссылка для встраивания
  if (host === "vk.com" || host === "m.vk.com" || host === "vkvideo.ru" || host === "m.vkvideo.ru") {
    if (url.pathname === "/video_ext.php") {
      const oid = url.searchParams.get("oid");
      const id = url.searchParams.get("id");
      if (oid && id && /^-?\d+$/.test(oid) && /^\d+$/.test(id)) {
        const hash = url.searchParams.get("hash");
        return `https://vk.com/video_ext.php?oid=${oid}&id=${id}${hash && /^\w+$/.test(hash) ? `&hash=${hash}` : ""}`;
      }
    }
    const m = url.pathname.match(/^\/video(-?\d+)_(\d+)/) ?? (url.searchParams.get("z") ?? "").match(/^video(-?\d+)_(\d+)/);
    if (m) return `https://vk.com/video_ext.php?oid=${m[1]}&id=${m[2]}`;
  }
  if (host === "rutube.ru") {
    const m = url.pathname.match(/^\/(?:video|play\/embed)\/([a-f0-9]{16,40})/i);
    if (m) return `https://rutube.ru/play/embed/${m[1]}`;
  }
  return null;
}