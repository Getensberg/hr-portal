"use client";
import { useRef, useState } from "react";
import { Button } from "./Button";
import styles from "./VideoField.module.css";

const MAX_BYTES = 2 * 1024 * 1024 * 1024; // 2 ГБ, как на сервере по умолчанию
const isOwn = (v: string) => v.startsWith("/api/files/videos/");
const fileNameOf = (v: string) => decodeURIComponent(v.split("/").pop() ?? "").replace(/^[0-9a-f-]{36}-/, "");

type Props = { value: string; onChange: (v: string) => void; onBusyChange?: (busy: boolean) => void };

// Видео урока: ссылка на YouTube, Rutube или VK либо свой файл, который грузится прямо в хранилище
export function VideoField({ value, onChange, onBusyChange }: Props) {
  const [mode, setMode] = useState<"link" | "file">(isOwn(value) ? "file" : "link");
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState("");
  const xhrRef = useRef<XMLHttpRequest | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  function busy(b: boolean) { onBusyChange?.(b); }

  async function upload(file: File) {
    setError("");
    const ext = file.name.slice(file.name.lastIndexOf(".") + 1).toLowerCase();
    if (ext === "mov") return setError("Видео в формате MOV многие браузеры не воспроизводят. Сохраните его как MP4 и загрузите снова.");
    if (!["mp4", "m4v", "webm"].includes(ext)) return setError("Подходят видео в формате MP4 или WebM.");
    if (file.size > MAX_BYTES) return setError("Видео больше 2 ГБ. Сожмите его или разделите на части.");

    busy(true);
    setProgress(0);
    try {
      const res = await fetch("/api/upload/video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: file.name, size: file.size }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Не удалось начать загрузку");

      // Сам файл идёт прямо в хранилище; через XHR, чтобы показывать проценты
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhrRef.current = xhr;
        xhr.open("PUT", data.uploadUrl);
        xhr.setRequestHeader("Content-Type", data.contentType);
        xhr.upload.onprogress = (e) => { if (e.lengthComputable) setProgress(Math.round((e.loaded / e.total) * 100)); };
        xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Хранилище ответило ошибкой (${xhr.status})`)));
        xhr.onerror = () => reject(new Error("Не удалось загрузить видео. Проверьте интернет; если повторяется — нужна настройка хранилища (CORS)"));
        xhr.onabort = () => reject(new Error("Загрузка отменена"));
        xhr.send(file);
      });
      onChange(data.url);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      xhrRef.current = null;
      setProgress(null);
      busy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className={styles.wrap}>
      <div className={styles.switch} role="tablist" aria-label="Видео урока">
        <button type="button" role="tab" aria-selected={mode === "link"} className={`${styles.tab} ${mode === "link" ? styles.tabOn : ""}`} onClick={() => setMode("link")} disabled={progress !== null}>Ссылка на видео</button>
        <button type="button" role="tab" aria-selected={mode === "file"} className={`${styles.tab} ${mode === "file" ? styles.tabOn : ""}`} onClick={() => setMode("file")} disabled={progress !== null}>Загрузить файл</button>
      </div>

      {mode === "link" && (
        <input
          className="input"
          value={isOwn(value) ? "" : value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={isOwn(value) ? "Сейчас загружено своё видео; ссылка заменит его" : "Ссылка на видео: YouTube, Rutube или VK Видео"}
        />
      )}

      {mode === "file" && (
        <div className={styles.fileBox}>
          {isOwn(value) && progress === null && (
            <div className={styles.current}>
              <video className={styles.preview} src={value} controls preload="metadata" />
              <div className={styles.currentRow}>
                <span className={styles.name} title={fileNameOf(value)}>{fileNameOf(value)}</span>
                <span className={styles.actions}>
                  <Button type="button" size="sm" variant="secondary" onClick={() => inputRef.current?.click()}>Заменить</Button>
                  <Button type="button" size="sm" variant="danger" onClick={() => onChange("")}>Убрать</Button>
                </span>
              </div>
            </div>
          )}

          {!isOwn(value) && progress === null && (
            <button type="button" className={styles.drop} onClick={() => inputRef.current?.click()}>
              <span className={styles.dropTitle}>Выбрать видео</span>
              <span className={styles.dropHint}>MP4 или WebM, до 2 ГБ</span>
            </button>
          )}

          {progress !== null && (
            <div className={styles.progressBox}>
              <div className={styles.progressHead}><span>Загружаем видео…</span><span className={styles.pct}>{progress}%</span></div>
              <div className={styles.track}><div className={styles.fill} style={{ width: `${progress}%` }} /></div>
              <Button type="button" size="sm" variant="secondary" onClick={() => xhrRef.current?.abort()}>Отменить</Button>
            </div>
          )}

          <input ref={inputRef} type="file" accept="video/mp4,video/webm,.mp4,.m4v,.webm" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f); }} />
        </div>
      )}

      {error && <p className={styles.error}>{error}</p>}
      {mode === "file" && <p className={styles.hint}>Видео с iPhone лучше сохранять в MP4: формат MOV в Chrome и на Windows часто не воспроизводится. Видео сохранится в уроке после нажатия «Сохранить урок».</p>}
    </div>
  );
}

