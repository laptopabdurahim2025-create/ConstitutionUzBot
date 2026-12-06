import { db } from 'sdk';
import { eq, and, desc } from 'sdk/db';
import { notifications, readingHistory, articles } from '../schema.js';
import { ensureCoreSeeded } from '../lib/seed.js';
import { upsertTelegramUser } from '../lib/users.js';
import { getConstitutionOverview, listFavorites, listSections } from '../lib/articles.js';
import { getUserStatistics } from '../lib/quiz-engine.js';
import { getOwnerBootstrapStatus } from '../lib/permissions.js';

export default async function (_input, ctx) {
  await ensureCoreSeeded();
  const { user, preferences, admin } = await upsertTelegramUser(ctx.initData.user);

  const [overview, stats, sectionsList, recentFavs, unreadNotifs, lastReadRow, bootstrap] = await Promise.all([
    getConstitutionOverview(),
    getUserStatistics(user.id),
    listSections(),
    listFavorites(user.id, { page: 1, pageSize: 4 }),
    db.$count(notifications, and(eq(notifications.userId, user.id), eq(notifications.isRead, false))),
    db
      .select({
        articleId: readingHistory.articleId,
        lastReadAt: readingHistory.lastReadAt,
        articleNumber: articles.articleNumber,
        titleUz: articles.titleUz,
        titleRu: articles.titleRu,
        titleEn: articles.titleEn,
        bodyUz: articles.bodyUz,
        bodyRu: articles.bodyRu,
        bodyEn: articles.bodyEn,
      })
      .from(readingHistory)
      .where(eq(readingHistory.userId, user.id))
      .orderBy(desc(readingHistory.lastReadAt))
      .limit(1)
      .get()
      .then(async (row) => {
        if (!row) return null;
        return row;
      })
      .catch(() => null),
    getOwnerBootstrapStatus(),
  ]);

  // Note: readingHistory query above didn't join articles in query builder cleanly if columns are from another table; let's resolve continueReading safely
  let continueReading = null;
  const hist = await db
    .select()
    .from(readingHistory)
    .where(eq(readingHistory.userId, user.id))
    .orderBy(desc(readingHistory.lastReadAt))
    .limit(1)
    .get();
  if (hist) {
    const art = await db.select().from(articles).where(eq(articles.id, hist.articleId)).get();
    if (art) {
      continueReading = {
        articleNumber: art.articleNumber,
        sectionId: art.sectionId,
        titleUz: art.titleUz,
        titleRu: art.titleRu,
        titleEn: art.titleEn,
        bodyUz: art.bodyUz.slice(0, 180),
        bodyRu: art.bodyRu.slice(0, 180),
        bodyEn: art.bodyEn.slice(0, 180),
        lastReadAt: hist.lastReadAt,
      };
    }
  }
  void lastReadRow;

  return {
    user: {
      id: user.id,
      tgId: user.tgId,
      username: user.username,
      firstName: user.firstName,
      lastName: user.lastName,
      totalPoints: user.totalPoints,
      articlesReadCount: user.articlesReadCount,
      quizzesCompletedCount: user.quizzesCompletedCount,
      streakDays: user.streakDays,
      createdAt: user.createdAt,
    },
    preferences,
    admin: admin
      ? {
          roleCode: admin.roleCode,
          roleName: admin.roleName,
          permissions: admin.permissions,
          isProtectedOwner: admin.isProtectedOwner,
        }
      : null,
    ownerBootstrapped: bootstrap.bootstrapped,
    overview,
    stats,
    sections: sectionsList,
    continueReading,
    recentFavorites: recentFavs.items,
    unreadNotifications: unreadNotifs,
  };
}
