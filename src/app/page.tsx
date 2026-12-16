"use client";
import { useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  useGetContentQuery,
  useGetMyRequestsQuery,
  useGetLearningQuery,
  useGetActiveSurveysQuery,
  type SurveyItem,
} from "@/store/api";
import { FileTypeIcon } from "@/components/FileTypeIcon";
import { Modal } from "@/components/Modal";
import { useIsMobile } from "@/lib/useIsMobile";
import buttonStyles from "@/components/Button.module.css";
import { NewRequestButton } from "@/components/NewRequestButton";
import styles from "./home.module.css";

const COURSE_COLORS = ["#1E9E5E", "#3D6FD9", "#D99410"];
const TAG_COLORS = ["#3D6FD9", "#1E9E5E", "#7D5BDB", "#D99410"];

function plural(n: number, one: string, few: string, many: string) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return few;
  return many;
}

const NO_FOLDER = "Без категории";

function IconFolder() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3.5 7a2 2 0 0 1 2-2H10l2 2.5h6.5a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V7Z" />
    </svg>
  );
}

function formatDay(iso: string) {
  return new Date(iso).toLocaleDateString("ru-RU", { day: "numeric", month: "long" });
}

function IconDoc() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 3h8l4 4v14H6z" />
      <path d="M14 3v4h4M9 12h6M9 16h6" />
    </svg>
  );
}
function IconBook() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 19V5a2 2 0 0 1 2-2h14v15H6a2 2 0 0 0-2 2z" />
      <path d="M4 19a2 2 0 0 0 2 2h14" />
    </svg>
  );
}
function IconChart() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
    </svg>
  );
}

// Строки опросов: точка, название, подпись и кнопка
function SurveyRows({ items }: { items: SurveyItem[] }) {
  return (
    <div className={styles.surveyList}>
      {items.map((s) => {
        const done = Boolean(s.completed);
        const sub = s.isSuggestionBox ? "идея или замечание" : `${s.isAnonymous ? "анонимно" : "опрос"} · вопросов: ${s.questions.length}`;
        return (
          <Link key={s.id} href="/surveys" className={`${styles.surveyRow} ${done ? styles.surveyDone : ""}`}>
            <span className={styles.surveyDot} style={{ background: s.isSuggestionBox ? "#7D5BDB" : "#D64C86" }} />
            <span className={styles.surveyBody}>
              <span className={styles.surveyTitle}>{s.title}</span>
              <span className={styles.surveyText}>{sub}</span>
            </span>
            <span className={styles.surveyCta}>{done ? "Пройден" : s.isSuggestionBox ? "Написать" : "Пройти"}</span>
          </Link>
        );
      })}
    </div>
  );
}

export default function HomePage() {
  const { data: session } = useSession();
  const skip = !session;

  const { data: news } = useGetContentQuery({ types: ["NEWS_POST", "KNOWLEDGE_ARTICLE"], limit: 6 }, { skip });
  const { data: requests } = useGetMyRequestsQuery(undefined, { skip });
  const { data: learning } = useGetLearningQuery(undefined, { skip });
  const { data: surveys } = useGetActiveSurveysQuery(undefined, { skip });

  // Вкладки блока: новости, документы, галерея. Документы и альбомы грузим, только когда вкладку открыли
  const [tab, setTab] = useState<"news" | "docs" | "gallery">("news");
  const { data: docs } = useGetContentQuery({ type: "POLICY_DOCUMENT", limit: 200 }, { skip: skip || tab !== "docs" });
  const [openFolder, setOpenFolder] = useState<string | null>(null);
  const [folderPage, setFolderPage] = useState(0);
  const isMobile = useIsMobile();
  const { data: albums } = useGetContentQuery({ type: "GALLERY_ALBUM", limit: 6 }, { skip: skip || tab !== "gallery" });

  if (!session) {
    return (
      <div className={styles.guest}>
        <h1 className={styles.title}>Magssory</h1>
        <p className={styles.date}>Войдите, чтобы продолжить.</p>
        <Link href="/login" className={`${buttonStyles.btn} ${buttonStyles.primary}`}>Войти</Link>
      </div>
    );
  }

  const firstName = session.user.name?.split(" ")[0] ?? "";
  const today = new Date().toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long" });

  const live = (requests ?? []).filter((r) => !r.archivedAt);
  const reqPending = live.filter((r) => r.status === "PENDING").length;
  const reqWork = live.filter((r) => r.status === "IN_PROGRESS").length;
  const activeRequests = reqPending + reqWork;
  const pendingSurveys = (surveys ?? []).filter((x) => !x.completed).length;

  // Документы по папкам (категориям); «Без категории» в конце
  const folderMap: Record<string, typeof docs> = {};
  (docs ?? []).forEach((d) => {
    const key = d.category || NO_FOLDER;
    (folderMap[key] ??= []).push(d);
  });
  const folders = Object.entries(folderMap).sort(([a], [b]) => (a === NO_FOLDER ? 1 : b === NO_FOLDER ? -1 : a.localeCompare(b, "ru"))) as [string, NonNullable<typeof docs>][];
  const folderPageSize = isMobile ? 4 : 6;
  const folderPages = Math.max(1, Math.ceil(folders.length / folderPageSize));
  const currentFolderPage = Math.min(folderPage, folderPages - 1);
  const shownFolders = folders.slice(currentFolderPage * folderPageSize, (currentFolderPage + 1) * folderPageSize);
  const folderDocs = openFolder ? (folderMap[openFolder] ?? []) : [];

  const courses = learning?.courses ?? [];
  const inProgress = courses.filter((c) => c.state === "IN_PROGRESS").length;
  const myCourses = [...courses]
    .filter((c) => c.state !== "COMPLETED")
    .sort((a, b) => Number(b.state === "IN_PROGRESS") - Number(a.state === "IN_PROGRESS"))
    .slice(0, 3)
    .map((c) => {
      const total = c.lessonsTotal + c.testsTotal;
      const done = c.lessonsDone + c.testsPassed;
      return { id: c.id, title: c.title, percent: total > 0 ? Math.round((done / total) * 100) : 0, sub: `пройдено ${done} из ${total}` };
    });

  const featured = news?.[0];
  const rest = (news ?? []).slice(1, 5);
  const latestSurveys = (surveys ?? []).slice(0, 2);
  const tagOf = (item: NonNullable<typeof news>[number]) => (item.category || (item.type === "NEWS_POST" ? "новости" : "статья")).toLowerCase();

  return (
    <div className={styles.page}>
      <div className={styles.head}>
        <div className={styles.headText}>
          <span className={styles.date}>{today}</span>
          <h1 className={styles.title}>Привет, {firstName}</h1>
        </div>
        <NewRequestButton className={`${buttonStyles.btn} ${buttonStyles.primary} ${styles.headCta}`}>+ Создать заявку</NewRequestButton>
      </div>

      <div className={styles.tiles}>
        <Link href="/requests" className={styles.tile}>
          <span className={styles.tileTop}><span className={styles.tileIcon}><IconDoc /></span><span className={styles.tileName}>Заявки</span></span>
          <span className={styles.tileNum}>{String(activeRequests).padStart(2, "0")}</span>
          <span className={styles.tileSub}>
            {activeRequests > 0 ? (<><span style={{ color: "var(--status-pending)" }}>{reqPending} на рассмотрении</span> · {reqWork} в работе</>) : "справки, техника, доступы"}
          </span>
        </Link>
        <Link href="/surveys" className={styles.tile}>
          <span className={styles.tileTop}><span className={styles.tileIcon}><IconChart /></span><span className={styles.tileName}>Опросы</span></span>
          <span className={styles.tileNum}>{String(pendingSurveys).padStart(2, "0")}</span>
          <span className={styles.tileSub}>{pendingSurveys > 0 ? <span style={{ color: "#D64C86" }}>ждут ответа</span> : "всё пройдено"}</span>
        </Link>
        <Link href="/learning" className={styles.tile}>
          <span className={styles.tileTop}><span className={styles.tileIcon}><IconBook /></span><span className={styles.tileName}>Обучение</span></span>
          <span className={styles.tileNum}>{String(inProgress).padStart(2, "0")}</span>
          <span className={styles.tileSub}>{inProgress > 0 ? <span style={{ color: "var(--status-work)" }}>{plural(inProgress, "курс", "курса", "курсов")} в процессе</span> : "курсы и тесты"}</span>
        </Link>
      </div>

      <div className={styles.columns}>
        <section className={`${styles.card} ${styles.newsCard}`}>
          <div className={styles.cardHead}>
            <div className={styles.tabs} role="tablist">
              {([["news", "Новости"], ["docs", "Документы"], ["gallery", "Галерея"]] as const).map(([key, label]) => (
                <button key={key} type="button" role="tab" aria-selected={tab === key} className={`${styles.tab} ${tab === key ? styles.tabActive : ""}`} onClick={() => setTab(key)}>
                  {label}
                </button>
              ))}
            </div>
            <Link href={tab === "docs" ? "/documents" : tab === "gallery" ? "/gallery" : "/news"} className={styles.more}>
              {tab === "docs" ? "Все документы" : tab === "gallery" ? "Вся галерея" : "Все новости"} →
            </Link>
          </div>

          {tab === "news" && (
            <>
              {featured ? (
                <Link href={`/news/${featured.id}`} className={styles.featured}>
                  {featured.imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={featured.imageUrl} alt="" className={styles.featuredImg} />
                  )}
                  <span className={styles.featuredBody}>
                    <span className={styles.meta}>
                      {featured.isImportant && <span className={styles.important}>● важное</span>}
                      <span>{tagOf(featured)} · {formatDay(featured.createdAt)}</span>
                    </span>
                    <span className={styles.featuredTitle}>{featured.title}</span>
                    {featured.content && <span className={styles.featuredText}>{featured.content}</span>}
                  </span>
                </Link>
              ) : (
                <div className={styles.empty}>Пока нет новостей</div>
              )}
              {rest.map((item, i) => (
                <Link key={item.id} href={`/news/${item.id}`} className={styles.newsRow}>
                  <span className={styles.newsTitle}>{item.title}</span>
                  <span className={styles.tag} style={{ color: item.isImportant ? "#D64C86" : TAG_COLORS[i % TAG_COLORS.length] }}>{item.isImportant ? "важное" : tagOf(item)}</span>
                  <span className={styles.newsDate}>{formatDay(item.createdAt)}</span>
                </Link>
              ))}
            </>
          )}

          {tab === "docs" && (
            <div className={styles.tabBody}>
              <div className={styles.folderGrid}>
                {shownFolders.map(([name, items]) => (
                  <button key={name} type="button" className={styles.folderCard} onClick={() => setOpenFolder(name)}>
                    <span className={styles.folderIcon}><IconFolder /></span>
                    <span className={styles.folderBody}>
                      <span className={styles.folderName}>{name}</span>
                      <span className={styles.folderCount}>{items.length} {plural(items.length, "документ", "документа", "документов")}</span>
                    </span>
                  </button>
                ))}
                {docs && folders.length === 0 && <div className={styles.empty}>Пока нет документов</div>}
              </div>
              {folderPages > 1 && (
                <div className={styles.pager}>
                  <button type="button" className={styles.pagerBtn} onClick={() => setFolderPage(currentFolderPage - 1)} disabled={currentFolderPage === 0} aria-label="Предыдущая страница">‹</button>
                  <span className={styles.pagerInfo}>{currentFolderPage + 1} из {folderPages}</span>
                  <button type="button" className={styles.pagerBtn} onClick={() => setFolderPage(currentFolderPage + 1)} disabled={currentFolderPage >= folderPages - 1} aria-label="Следующая страница">›</button>
                </div>
              )}
            </div>
          )}

          {tab === "gallery" && (
            <div className={styles.tabBody}>
              <div className={styles.albumGrid}>
                {(albums ?? []).map((a) => (
                  <a key={a.id} href={a.fileUrl ?? "/gallery"} target="_blank" rel="noopener noreferrer" className={styles.albumCard}>
                    {a.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={a.imageUrl} alt="" className={styles.albumThumb} />
                    ) : (
                      <span className={styles.albumThumb} />
                    )}
                    <span className={styles.albumTitle}>{a.title}</span>
                  </a>
                ))}
                {albums && albums.length === 0 && <div className={styles.empty}>Пока нет альбомов</div>}
              </div>
            </div>
          )}
        </section>

        <aside className={styles.side}>
          <section className={styles.card}>
            <div className={styles.cardHeadPlain}>
              <h2 className={styles.cardTitle}>Мои курсы</h2>
              <Link href="/learning" className={styles.more}>Все</Link>
            </div>
            <div className={styles.courses}>
              {myCourses.length === 0 ? (
                <p className={styles.emptyText}>Пока нет курсов в процессе. <Link href="/learning" className={styles.more}>Открыть обучение</Link></p>
              ) : (
                myCourses.map((c, i) => (
                  <Link key={c.id} href={`/learning/courses/${c.id}`} className={styles.course}>
                    <span className={styles.courseHead}><span>{c.title}</span><span className={styles.mono}>{c.percent}%</span></span>
                    <span className={styles.track}><span className={styles.fill} style={{ width: `${c.percent}%`, background: COURSE_COLORS[i % COURSE_COLORS.length], boxShadow: `0 0 8px ${COURSE_COLORS[i % COURSE_COLORS.length]}66` }} /></span>
                    <span className={styles.courseSub}>{c.sub}</span>
                  </Link>
                ))
              )}
            </div>
          </section>

          {latestSurveys.length > 0 && (
            <section className={styles.card}>
              <div className={styles.cardHeadPlain}>
                <h2 className={styles.cardTitle}>Опросы</h2>
                <Link href="/surveys" className={styles.more}>Все</Link>
              </div>
              <SurveyRows items={latestSurveys} />
            </section>
          )}
        </aside>
      </div>

      <Modal open={openFolder !== null} onClose={() => setOpenFolder(null)} title={openFolder ?? ""}>
        <div className={styles.docList}>
          {folderDocs.flatMap((d) => {
            const files = d.files?.length ? d.files : d.fileUrl ? [{ url: d.fileUrl, name: d.fileName || d.title }] : [];
            return files.map((f, i) => (
              <a key={`${d.id}-${i}`} href={f.url} target="_blank" rel="noopener noreferrer" className={styles.docRow} title={f.name}>
                <FileTypeIcon name={f.name} />
                <span className={styles.docBody}>
                  <span className={styles.docTitle}>{d.title}</span>
                  <span className={styles.docMeta}>{f.name}</span>
                </span>
              </a>
            ));
          })}
          {folderDocs.length === 0 && <p className="text-s">В папке пока нет документов</p>}
        </div>
      </Modal>
    </div>
  );
}
