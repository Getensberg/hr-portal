"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useGetContentQuery } from "@/store/api";
import { PageShell } from "@/components/PageShell";
import { splitFiles } from "@/lib/materials";
import styles from "./materials.module.css";

const ALL = "";

function plural(n: number, one: string, few: string, many: string) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return few;
  return many;
}

// Дополнительная информация: видео, фото и файлы для изучения, сгруппированные по темам
export default function MaterialsPage() {
  const { data: items, isLoading } = useGetContentQuery({ type: "EXTRA_MATERIAL" });
  const [search, setSearch] = useState("");
  const [topic, setTopic] = useState(ALL);

  const topics = useMemo(
    () => Array.from(new Set((items ?? []).map((i) => i.category).filter((c): c is string => Boolean(c)))).sort((a, b) => a.localeCompare(b, "ru")),
    [items]
  );

  const q = search.trim().toLowerCase();
  const visible = (items ?? []).filter(
    (i) =>
      (!topic || i.category === topic) &&
      (!q || i.title.toLowerCase().includes(q) || i.content.toLowerCase().includes(q) || (i.files ?? []).some((f) => f.name.toLowerCase().includes(q)))
  );

  return (
    <PageShell title="Дополнительная информация" wide>
      <p className={styles.lead}>Видео, фото и файлы для самостоятельного изучения.</p>

      <div className={styles.controls}>
        <input className="input" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Поиск по названию, описанию и файлам" aria-label="Поиск" />
      </div>
      {topics.length > 0 && (
        <div className={styles.topics} role="tablist" aria-label="Темы">
          <button type="button" role="tab" aria-selected={!topic} className={`${styles.topic} ${!topic ? styles.topicOn : ""}`} onClick={() => setTopic(ALL)}>Все темы</button>
          {topics.map((t) => (
            <button key={t} type="button" role="tab" aria-selected={topic === t} className={`${styles.topic} ${topic === t ? styles.topicOn : ""}`} onClick={() => setTopic(t)}>{t}</button>
          ))}
        </div>
      )}

      {isLoading && <p className="text-s">Загрузка...</p>}

      <div className={styles.grid}>
        {visible.map((m) => {
          const { photos, docs } = splitFiles(m.files);
          const cover = m.imageUrl || photos[0]?.url;
          return (
            <Link key={m.id} href={`/materials/${m.id}`} className={styles.card}>
              <span className={styles.cover}>
                {cover ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={cover} alt="" />
                ) : (
                  <span className={styles.coverIcon} aria-hidden="true">
                    <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><rect x="3.5" y="4.5" width="17" height="15" rx="3" /><path d="m10 9.5 4.5 2.5-4.5 2.5z" /></svg>
                  </span>
                )}
                {m.videoUrl && <span className={styles.play} aria-label="Есть видео">▶</span>}
              </span>
              <span className={styles.body}>
                {m.category && <span className={styles.topicTag}>{m.category}</span>}
                <span className={styles.title}>{m.title}</span>
                {m.content && <span className={styles.desc}>{m.content}</span>}
                <span className={styles.badges}>
                  {m.videoUrl && <span className={styles.badge}>видео</span>}
                  {photos.length > 0 && <span className={styles.badge}>{photos.length} фото</span>}
                  {docs.length > 0 && <span className={styles.badge}>{docs.length} {plural(docs.length, "файл", "файла", "файлов")}</span>}
                </span>
              </span>
            </Link>
          );
        })}
      </div>

      {!isLoading && visible.length === 0 && (
        <p className={styles.empty}>{(items ?? []).length === 0 ? "Здесь пока ничего нет" : "По выбранным условиям ничего не найдено"}</p>
      )}
    </PageShell>
  );
}
