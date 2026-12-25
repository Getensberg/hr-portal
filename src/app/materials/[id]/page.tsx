"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useGetContentByIdQuery } from "@/store/api";
import { PageShell } from "@/components/PageShell";
import { FileTypeIcon } from "@/components/FileTypeIcon";
import { getVideoEmbedUrl } from "@/lib/video";
import { splitFiles, isOwnVideo } from "@/lib/materials";
import styles from "../materials.module.css";

// Один материал: текст, видео, фото (с просмотром во весь экран) и файлы
export default function MaterialPage() {
  const { id } = useParams<{ id: string }>();
  const { data: m, isLoading } = useGetContentByIdQuery(id, { skip: !id });
  const [open, setOpen] = useState<number | null>(null);

  const { photos, docs } = splitFiles(m?.files);

  useEffect(() => {
    if (open === null) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(null);
      if (e.key === "ArrowRight") setOpen((i) => (i === null ? i : (i + 1) % photos.length));
      if (e.key === "ArrowLeft") setOpen((i) => (i === null ? i : (i - 1 + photos.length) % photos.length));
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, photos.length]);

  if (isLoading) return <p className="text-s">Загрузка...</p>;
  if (!m || m.type !== "EXTRA_MATERIAL") {
    return (
      <PageShell title="Материал не найден">
        <Link href="/materials">← Ко всем материалам</Link>
      </PageShell>
    );
  }

  const embed = m.videoUrl && !isOwnVideo(m.videoUrl) ? getVideoEmbedUrl(m.videoUrl) : null;

  return (
    <PageShell title={m.title}>
      <div className={styles.detail}>
        <Link href="/materials" className={styles.back}>← Ко всем материалам</Link>
        <div className={styles.detailMeta}>
          {m.category && <span className={styles.topicTag}>{m.category}</span>}
          <span>{new Date(m.createdAt).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" })}</span>
        </div>

        {m.videoUrl && (
          isOwnVideo(m.videoUrl) ? (
            <div className={styles.video}><video src={m.videoUrl} controls preload="metadata" playsInline controlsList="nodownload" /></div>
          ) : embed ? (
            <div className={styles.video}><iframe src={embed} title={m.title} allowFullScreen /></div>
          ) : (
            <a className={styles.videoLink} href={m.videoUrl} target="_blank" rel="noopener noreferrer">▶ Открыть видео</a>
          )
        )}

        {m.content && <p className={styles.text}>{m.content}</p>}

        {photos.length > 0 && (
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>Фото</h2>
            <div className={styles.photos}>
              {photos.map((p, i) => (
                <button key={p.url} type="button" className={styles.photo} onClick={() => setOpen(i)} aria-label={`Открыть фото ${i + 1}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.url} alt="" loading="lazy" />
                </button>
              ))}
            </div>
          </section>
        )}

        {docs.length > 0 && (
          <section className={styles.section}>
            <h2 className={styles.sectionTitle}>Файлы</h2>
            <div className={styles.files}>
              {docs.map((f) => (
                <a key={f.url} href={f.url} target="_blank" rel="noopener noreferrer" className={styles.file} title={f.name}>
                  <FileTypeIcon name={f.name} />
                  <span className={styles.fileName}>{f.name}</span>
                  <span className={styles.open}>Открыть</span>
                </a>
              ))}
            </div>
          </section>
        )}
      </div>

      {open !== null && photos[open] && (
        <div className={styles.lightbox} role="dialog" aria-modal="true" aria-label="Просмотр фото" onClick={() => setOpen(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={photos[open].url} alt="" onClick={(e) => e.stopPropagation()} />
          {photos.length > 1 && (
            <>
              <button type="button" className={`${styles.lbNav} ${styles.lbPrev}`} aria-label="Предыдущее фото" onClick={(e) => { e.stopPropagation(); setOpen((open - 1 + photos.length) % photos.length); }}>‹</button>
              <button type="button" className={`${styles.lbNav} ${styles.lbNext}`} aria-label="Следующее фото" onClick={(e) => { e.stopPropagation(); setOpen((open + 1) % photos.length); }}>›</button>
            </>
          )}
          <button type="button" className={styles.lbClose} aria-label="Закрыть" onClick={() => setOpen(null)}>×</button>
          <span className={styles.lbCount}>{open + 1} / {photos.length}</span>
        </div>
      )}
    </PageShell>
  );
}
