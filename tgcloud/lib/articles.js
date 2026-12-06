import { db, EndpointError } from 'sdk';
import { eq, and, asc, desc, like, or, sql } from 'sdk/db';
import {
  sections,
  chapters,
  articles,
  favorites,
  readingHistory,
  bookmarks,
  appSettings,
  reports,
  users,
} from '../schema.js';
import { normalizeSearchText, parsePagination, assertPositiveInt, assertNonEmptyString } from './validation.js';
import { recordDailyActivity, checkAndUnlockAchievements } from './users.js';

export async function getConstitutionOverview() {
  const preambleRow = await db.select().from(appSettings).where(eq(appSettings.key, 'constitution_preamble')).get();
  const metaRow = await db.select().from(appSettings).where(eq(appSettings.key, 'constitution_metadata')).get();
  const sectionCount = await db.$count(sections, eq(sections.isPublished, true));
  const chapterCount = await db.$count(chapters, eq(chapters.isPublished, true));
  const articleCount = await db.$count(articles, eq(articles.status, 'published'));
  return {
    preamble: preambleRow?.value ?? null,
    metadata: metaRow?.value ?? null,
    counts: {
      sections: sectionCount,
      chapters: chapterCount,
      articles: articleCount,
    },
  };
}

export async function listSections({ includeUnpublished = false } = {}) {
  const rows = includeUnpublished
    ? await db.select().from(sections).orderBy(asc(sections.sortOrder)).all()
    : await db.select().from(sections).where(eq(sections.isPublished, true)).orderBy(asc(sections.sortOrder)).all();

  const chapterRows = await db.select().from(chapters).orderBy(asc(chapters.sortOrder)).all();
  const articleCounts = await db.all(
    sql`SELECT section_id AS sectionId, COUNT(*) AS cnt FROM articles WHERE status = 'published' GROUP BY section_id`,
  );
  const countMap = new Map(articleCounts.map((r) => [Number(r.sectionId), Number(r.cnt)]));

  return rows.map((s) => ({
    ...s,
    chaptersCount: chapterRows.filter((c) => c.sectionId === s.sectionNumber && (includeUnpublished || c.isPublished)).length,
    articlesCount: countMap.get(s.sectionNumber) ?? 0,
  }));
}

export async function listChapters({ sectionNumber = null, includeUnpublished = false } = {}) {
  const conds = [];
  if (!includeUnpublished) conds.push(eq(chapters.isPublished, true));
  if (sectionNumber !== null && sectionNumber !== undefined) {
    conds.push(eq(chapters.sectionId, Number(sectionNumber)));
  }

  const rows =
    conds.length > 0
      ? await db
          .select()
          .from(chapters)
          .where(and(...conds))
          .orderBy(asc(chapters.sortOrder))
          .all()
      : await db.select().from(chapters).orderBy(asc(chapters.sortOrder)).all();

  const counts = await db.all(
    sql`SELECT chapter_id AS chapterId, COUNT(*) AS cnt, MIN(article_number) AS minArt, MAX(article_number) AS maxArt FROM articles WHERE status = 'published' AND chapter_id IS NOT NULL GROUP BY chapter_id`,
  );
  const countMap = new Map(counts.map((r) => [Number(r.chapterId), r]));

  return rows.map((c) => {
    const info = countMap.get(c.chapterNumber);
    return {
      ...c,
      articlesCount: Number(info?.cnt ?? 0),
      firstArticle: info?.minArt ? Number(info.minArt) : null,
      lastArticle: info?.maxArt ? Number(info.maxArt) : null,
    };
  });
}

export async function listArticles({ sectionId = null, chapterId = null, page = 1, pageSize = 30, includeUnpublished = false } = {}) {
  const pag = parsePagination({ page, pageSize }, { page: 1, pageSize: 30, maxPageSize: 160 });
  const conds = [];
  if (!includeUnpublished) conds.push(eq(articles.status, 'published'));
  if (sectionId) conds.push(eq(articles.sectionId, Number(sectionId)));
  if (chapterId) conds.push(eq(articles.chapterId, Number(chapterId)));

  const whereExpr = conds.length > 0 ? and(...conds) : undefined;
  const items = whereExpr
    ? await db
        .select({
          id: articles.id,
          articleNumber: articles.articleNumber,
          sectionId: articles.sectionId,
          chapterId: articles.chapterId,
          titleUz: articles.titleUz,
          titleRu: articles.titleRu,
          titleEn: articles.titleEn,
          bodyUz: articles.bodyUz,
          bodyRu: articles.bodyRu,
          bodyEn: articles.bodyEn,
          amendmentNote: articles.amendmentNote,
          status: articles.status,
          viewCount: articles.viewCount,
          favoriteCount: articles.favoriteCount,
        })
        .from(articles)
        .where(whereExpr)
        .orderBy(asc(articles.articleNumber))
        .limit(pag.pageSize)
        .offset(pag.offset)
        .all()
    : await db
        .select({
          id: articles.id,
          articleNumber: articles.articleNumber,
          sectionId: articles.sectionId,
          chapterId: articles.chapterId,
          titleUz: articles.titleUz,
          titleRu: articles.titleRu,
          titleEn: articles.titleEn,
          bodyUz: articles.bodyUz,
          bodyRu: articles.bodyRu,
          bodyEn: articles.bodyEn,
          amendmentNote: articles.amendmentNote,
          status: articles.status,
          viewCount: articles.viewCount,
          favoriteCount: articles.favoriteCount,
        })
        .from(articles)
        .orderBy(asc(articles.articleNumber))
        .limit(pag.pageSize)
        .offset(pag.offset)
        .all();

  const total = await db.$count(articles, whereExpr);
  return {
    items,
    total,
    page: pag.page,
    pageSize: pag.pageSize,
    totalPages: Math.max(1, Math.ceil(total / pag.pageSize)),
  };
}

export async function getArticleByNumber(articleNumber, { userId = null, recordRead = true } = {}) {
  const num = assertPositiveInt(articleNumber, 'articleNumber', { min: 1, max: 500 });
  const article = await db.select().from(articles).where(eq(articles.articleNumber, num)).get();
  if (!article || article.status !== 'published') {
    throw new EndpointError('Article not found', { code: 'ARTICLE_NOT_FOUND', articleNumber: num });
  }

  const section = await db.select().from(sections).where(eq(sections.sectionNumber, article.sectionId)).get();
  const chapter = article.chapterId
    ? await db.select().from(chapters).where(eq(chapters.chapterNumber, article.chapterId)).get()
    : null;

  const prevRow = await db
    .select({ articleNumber: articles.articleNumber })
    .from(articles)
    .where(and(eq(articles.status, 'published'), sql`${articles.articleNumber} < ${num}`))
    .orderBy(desc(articles.articleNumber))
    .limit(1)
    .get();

  const nextRow = await db
    .select({ articleNumber: articles.articleNumber })
    .from(articles)
    .where(and(eq(articles.status, 'published'), sql`${articles.articleNumber} > ${num}`))
    .orderBy(asc(articles.articleNumber))
    .limit(1)
    .get();

  let isFavorite = false;
  let bookmark = null;
  let newlyUnlocked = [];

  if (userId) {
    const fav = await db
      .select()
      .from(favorites)
      .where(and(eq(favorites.userId, userId), eq(favorites.articleId, article.id)))
      .get();
    isFavorite = Boolean(fav);

    bookmark =
      (await db
        .select()
        .from(bookmarks)
        .where(and(eq(bookmarks.userId, userId), eq(bookmarks.articleId, article.id)))
        .get()) || null;

    if (recordRead) {
      const prevHist = await db
        .select()
        .from(readingHistory)
        .where(and(eq(readingHistory.userId, userId), eq(readingHistory.articleId, article.id)))
        .get();

      const now = new Date();
      await db
        .insert(readingHistory)
        .values({
          userId,
          articleId: article.id,
          readCount: 1,
          progressPct: 100,
          lastReadAt: now,
        })
        .onConflictDoUpdate({
          target: [readingHistory.userId, readingHistory.articleId],
          set: {
            readCount: sql`${readingHistory.readCount} + 1`,
            lastReadAt: now,
          },
        })
        .run();

      await db
        .update(articles)
        .set({ viewCount: sql`${articles.viewCount} + 1` })
        .where(eq(articles.id, article.id))
        .run();

      if (!prevHist) {
        const distinctRead = await db.$count(readingHistory, eq(readingHistory.userId, userId));
        await db
          .update(users)
          .set({ articlesReadCount: distinctRead })
          .where(eq(users.id, userId))
          .run();
      }

      await recordDailyActivity(userId, { articlesRead: 1, pointsEarned: prevHist ? 0 : 5 });
      newlyUnlocked = await checkAndUnlockAchievements(userId);
    }
  }

  return {
    article,
    section,
    chapter,
    prevArticleNumber: prevRow?.articleNumber ?? null,
    nextArticleNumber: nextRow?.articleNumber ?? null,
    isFavorite,
    bookmark,
    newlyUnlocked,
  };
}

export async function searchArticles({ query, sectionId = null, page = 1, pageSize = 20, userId = null } = {}) {
  const pag = parsePagination({ page, pageSize }, { page: 1, pageSize: 20, maxPageSize: 50 });
  const raw = String(query || '').trim();
  if (!raw) {
    return { items: [], total: 0, page: pag.page, pageSize: pag.pageSize, totalPages: 1 };
  }

  if (userId && pag.page === 1) {
    await recordDailyActivity(userId, { searchesCount: 1 });
  }

  const normalized = normalizeSearchText(raw);
  const numMatch = raw.match(/^\d{1,3}$/);
  const exactNum = numMatch ? Number(numMatch[0]) : null;
  const pattern = `%${normalized}%`;

  const conds = [eq(articles.status, 'published')];
  if (sectionId) conds.push(eq(articles.sectionId, Number(sectionId)));

  const textCond = or(
    like(articles.searchTextUz, pattern),
    like(articles.searchTextRu, pattern),
    like(articles.searchTextEn, pattern),
    ...(exactNum ? [eq(articles.articleNumber, exactNum)] : []),
  );
  conds.push(textCond);

  const whereExpr = and(...conds);
  const items = await db
    .select({
      id: articles.id,
      articleNumber: articles.articleNumber,
      sectionId: articles.sectionId,
      chapterId: articles.chapterId,
      titleUz: articles.titleUz,
      titleRu: articles.titleRu,
      titleEn: articles.titleEn,
      bodyUz: articles.bodyUz,
      bodyRu: articles.bodyRu,
      bodyEn: articles.bodyEn,
      amendmentNote: articles.amendmentNote,
    })
    .from(articles)
    .where(whereExpr)
    .orderBy(
      exactNum
        ? sql`CASE WHEN ${articles.articleNumber} = ${exactNum} THEN 0 ELSE 1 END, ${articles.articleNumber} ASC`
        : asc(articles.articleNumber),
    )
    .limit(pag.pageSize)
    .offset(pag.offset)
    .all();

  const total = await db.$count(articles, whereExpr);
  return {
    items,
    total,
    query: raw,
    page: pag.page,
    pageSize: pag.pageSize,
    totalPages: Math.max(1, Math.ceil(total / pag.pageSize)),
  };
}

export async function toggleFavorite(userId, articleNumber) {
  const num = assertPositiveInt(articleNumber, 'articleNumber', { min: 1, max: 500 });
  const article = await db.select().from(articles).where(eq(articles.articleNumber, num)).get();
  if (!article) {
    throw new EndpointError('Article not found', { code: 'ARTICLE_NOT_FOUND' });
  }

  const existing = await db
    .select()
    .from(favorites)
    .where(and(eq(favorites.userId, userId), eq(favorites.articleId, article.id)))
    .get();

  let isFavorite;
  if (existing) {
    await db.delete(favorites).where(eq(favorites.id, existing.id)).run();
    await db
      .update(articles)
      .set({ favoriteCount: sql`MAX(0, ${articles.favoriteCount} - 1)` })
      .where(eq(articles.id, article.id))
      .run();
    isFavorite = false;
  } else {
    await db.insert(favorites).values({ userId, articleId: article.id }).run();
    await db
      .update(articles)
      .set({ favoriteCount: sql`${articles.favoriteCount} + 1` })
      .where(eq(articles.id, article.id))
      .run();
    isFavorite = true;
  }

  const newlyUnlocked = isFavorite ? await checkAndUnlockAchievements(userId) : [];
  return { articleNumber: num, isFavorite, newlyUnlocked };
}

export async function listFavorites(userId, paginationInput = {}) {
  const pag = parsePagination(paginationInput, { page: 1, pageSize: 20, maxPageSize: 100 });
  const rows = await db.all(
    sql`SELECT f.id AS favoriteId, f.created_at AS favoritedAt, a.id, a.article_number AS articleNumber, a.section_id AS sectionId, a.chapter_id AS chapterId, a.title_uz AS titleUz, a.title_ru AS titleRu, a.title_en AS titleEn, a.body_uz AS bodyUz, a.body_ru AS bodyRu, a.body_en AS bodyEn
        FROM favorites f
        JOIN articles a ON a.id = f.article_id
        WHERE f.user_id = ${userId} AND a.status = 'published'
        ORDER BY f.created_at DESC
        LIMIT ${pag.pageSize} OFFSET ${pag.offset}`,
  );
  const total = await db.$count(favorites, eq(favorites.userId, userId));
  return { items: rows, total, page: pag.page, pageSize: pag.pageSize };
}

export async function toggleBookmark(userId, articleNumber, { note = '', scrollOffset = 0, remove = false } = {}) {
  const num = assertPositiveInt(articleNumber, 'articleNumber', { min: 1, max: 500 });
  const article = await db.select().from(articles).where(eq(articles.articleNumber, num)).get();
  if (!article) throw new EndpointError('Article not found', { code: 'ARTICLE_NOT_FOUND' });

  const existing = await db
    .select()
    .from(bookmarks)
    .where(and(eq(bookmarks.userId, userId), eq(bookmarks.articleId, article.id)))
    .get();

  if (remove || (existing && note === '' && scrollOffset === 0)) {
    if (existing) await db.delete(bookmarks).where(eq(bookmarks.id, existing.id)).run();
    return { articleNumber: num, isBookmarked: false, bookmark: null };
  }

  const safeNote = typeof note === 'string' ? note.slice(0, 1000) : '';
  const safeOffset = Math.max(0, Math.min(100_000, Number(scrollOffset) || 0));
  const now = new Date();

  const [saved] = await db
    .insert(bookmarks)
    .values({ userId, articleId: article.id, note: safeNote, scrollOffset: safeOffset, updatedAt: now })
    .onConflictDoUpdate({
      target: [bookmarks.userId, bookmarks.articleId],
      set: { note: safeNote, scrollOffset: safeOffset, updatedAt: now },
    })
    .returning()
    .run();

  return { articleNumber: num, isBookmarked: true, bookmark: saved };
}

export async function listBookmarks(userId, paginationInput = {}) {
  const pag = parsePagination(paginationInput, { page: 1, pageSize: 20, maxPageSize: 100 });
  const rows = await db.all(
    sql`SELECT b.id AS bookmarkId, b.note, b.scroll_offset AS scrollOffset, b.updated_at AS updatedAt, a.article_number AS articleNumber, a.section_id AS sectionId, a.chapter_id AS chapterId, a.title_uz AS titleUz, a.title_ru AS titleRu, a.title_en AS titleEn, a.body_uz AS bodyUz, a.body_ru AS bodyRu, a.body_en AS bodyEn
        FROM bookmarks b
        JOIN articles a ON a.id = b.article_id
        WHERE b.user_id = ${userId} AND a.status = 'published'
        ORDER BY b.updated_at DESC
        LIMIT ${pag.pageSize} OFFSET ${pag.offset}`,
  );
  const total = await db.$count(bookmarks, eq(bookmarks.userId, userId));
  return { items: rows, total, page: pag.page, pageSize: pag.pageSize };
}

export async function listReadingHistory(userId, paginationInput = {}) {
  const pag = parsePagination(paginationInput, { page: 1, pageSize: 20, maxPageSize: 100 });
  const rows = await db.all(
    sql`SELECT h.read_count AS readCount, h.progress_pct AS progressPct, h.last_read_at AS lastReadAt, a.article_number AS articleNumber, a.section_id AS sectionId, a.chapter_id AS chapterId, a.title_uz AS titleUz, a.title_ru AS titleRu, a.title_en AS titleEn, a.body_uz AS bodyUz, a.body_ru AS bodyRu, a.body_en AS bodyEn
        FROM reading_history h
        JOIN articles a ON a.id = h.article_id
        WHERE h.user_id = ${userId} AND a.status = 'published'
        ORDER BY h.last_read_at DESC
        LIMIT ${pag.pageSize} OFFSET ${pag.offset}`,
  );
  const total = await db.$count(readingHistory, eq(readingHistory.userId, userId));
  return { items: rows, total, page: pag.page, pageSize: pag.pageSize };
}

export async function submitReport(userId, { articleNumber = null, questionId = null, reportType = 'typo', message }) {
  const cleanMsg = assertNonEmptyString(message, 'message', { min: 5, max: 2000 });
  const allowedTypes = ['typo', 'translation', 'quiz_error', 'other'];
  const safeType = allowedTypes.includes(reportType) ? reportType : 'other';
  let articleId = null;
  if (articleNumber) {
    const art = await db.select().from(articles).where(eq(articles.articleNumber, Number(articleNumber))).get();
    if (art) articleId = art.id;
  }
  const [inserted] = await db
    .insert(reports)
    .values({
      userId,
      articleId,
      questionId: questionId ? Number(questionId) : null,
      reportType: safeType,
      message: cleanMsg,
      status: 'open',
    })
    .returning()
    .run();
  return inserted;
}
