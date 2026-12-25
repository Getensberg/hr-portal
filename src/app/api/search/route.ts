import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { courseAccessWhere, standaloneTestAccessWhere } from "@/lib/learning";
import { hit } from "@/lib/rateLimit";
import { REQUEST_TYPE_LABELS, REQUEST_STATUS_LABELS } from "@/lib/requestTypes";
import { summarizePayload } from "@/lib/requestForms";
import type { RequestType } from "@/generated/prisma/client";

// Поиск по порталу: только то, что человек и так может открыть
export type SearchHit = { id: string; title: string; sub?: string; href: string };
export type SearchGroup = { key: string; title: string; items: SearchHit[] };

const LIMIT = 6;
const CONTENT_GROUPS = [
  { type: "NEWS_POST", key: "news", title: "Новости" },
  { type: "KNOWLEDGE_ARTICLE", key: "articles", title: "База знаний" },
  { type: "POLICY_DOCUMENT", key: "docs", title: "Документы" },
  { type: "GALLERY_ALBUM", key: "gallery", title: "Галерея" },
  { type: "EXTRA_MATERIAL", key: "materials", title: "Дополнительная информация" },
] as const;

const day = (d: Date) => d.toLocaleDateString("ru-RU", { day: "numeric", month: "short" });

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!hit(`search:${session.user.id}`, 120, 60 * 1000).ok) {
    return NextResponse.json({ error: "Слишком много запросов, подождите немного" }, { status: 429 });
  }

  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 100);
  if (q.length < 2) return NextResponse.json({ groups: [] });
  const has = { contains: q, mode: "insensitive" as const };
  const userId = session.user.id;
  const now = new Date();
  // У заявок нет названия: ищем по типу («отпуск», «справка») и по комментарию
  const ql = q.toLowerCase();
  const reqTypes = Object.entries(REQUEST_TYPE_LABELS).filter(([, label]) => label.toLowerCase().includes(ql)).map(([t]) => t as RequestType);

  const [content, courses, tests, surveys, people, requests] = await Promise.all([
    prisma.contentItem.findMany({
      where: { OR: [{ title: has }, { content: has }, { category: has }, { fileName: has }] },
      orderBy: [{ isImportant: "desc" }, { createdAt: "desc" }],
      take: 40,
      select: { id: true, title: true, type: true, category: true, createdAt: true, fileName: true, fileUrl: true },
    }),
    prisma.course.findMany({
      where: { AND: [courseAccessWhere(userId), { OR: [{ title: has }, { description: has }, { category: has }] }] },
      take: LIMIT,
      select: { id: true, title: true, category: true },
    }),
    prisma.test.findMany({
      where: { AND: [standaloneTestAccessWhere(userId), { OR: [{ title: has }, { description: has }, { category: has }] }] },
      take: LIMIT,
      select: { id: true, title: true, category: true },
    }),
    prisma.pulseSurvey.findMany({
      where: { startDate: { lte: now }, AND: [{ OR: [{ endDate: null }, { endDate: { gte: now } }] }, { title: has }] },
      take: LIMIT,
      select: { id: true, title: true, isSuggestionBox: true },
    }),
    prisma.orgPerson.findMany({
      where: { OR: [{ fullName: has }, { position: has }, { department: has }] },
      orderBy: { fullName: "asc" },
      take: LIMIT,
      select: { id: true, fullName: true, position: true, department: true },
    }),
    prisma.request.findMany({
      where: { userId, OR: [...(reqTypes.length ? [{ type: { in: reqTypes } }] : []), { note: has }] },
      orderBy: { requestedAt: "desc" },
      take: LIMIT,
      select: { id: true, type: true, status: true, archivedAt: true, payload: true, requestedAt: true },
    }),
  ]);

  const groups: SearchGroup[] = [];
  for (const g of CONTENT_GROUPS) {
    const items = content
      .filter((c) => c.type === g.type)
      .slice(0, LIMIT)
      .map((c) => ({
        id: c.id,
        title: c.title,
        sub: [c.category, g.type === "POLICY_DOCUMENT" ? c.fileName : day(c.createdAt)].filter(Boolean).join(" · "),
        href: g.type === "POLICY_DOCUMENT" ? `/documents?doc=${c.id}` : g.type === "GALLERY_ALBUM" ? (c.fileUrl || "/gallery") : g.type === "EXTRA_MATERIAL" ? `/materials/${c.id}` : `/news/${c.id}`,
      }));
    if (items.length) groups.push({ key: g.key, title: g.title, items });
  }
  const learning = [
    ...courses.map((c) => ({ id: c.id, title: c.title, sub: ["курс", c.category].filter(Boolean).join(" · "), href: `/learning/courses/${c.id}` })),
    ...tests.map((t) => ({ id: t.id, title: t.title, sub: ["тест", t.category].filter(Boolean).join(" · "), href: `/learning/tests/${t.id}` })),
  ];
  if (learning.length) groups.push({ key: "learning", title: "Обучение", items: learning });
  if (surveys.length)
    groups.push({ key: "surveys", title: "Опросы", items: surveys.map((s) => ({ id: s.id, title: s.title, sub: s.isSuggestionBox ? "ящик предложений" : "опрос", href: `/surveys?id=${s.id}` })) });
  if (people.length)
    groups.push({ key: "people", title: "Люди", items: people.map((p) => ({ id: p.id, title: p.fullName, sub: [p.position, p.department].filter(Boolean).join(" · "), href: `/org?person=${p.id}` })) });
  if (requests.length)
    groups.push({
      key: "requests",
      title: "Мои заявки",
      items: requests.map((r) => ({
        id: r.id,
        title: [REQUEST_TYPE_LABELS[r.type], summarizePayload(r.type, r.payload as Record<string, unknown> | null)].filter(Boolean).join(" — "),
        sub: [day(r.requestedAt), r.archivedAt ? "в архиве" : REQUEST_STATUS_LABELS[r.status]].filter(Boolean).join(" · "),
        href: r.archivedAt ? "/requests?view=archive" : `/requests?status=${r.status}`,
      })),
    });

  return NextResponse.json({ groups });
}
