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

  const [overview, stats, sectionsList, recentFavs, unreadNotifs, hist, bootstrap] = await Promise.all([
    getConstitutionOverview(),
    getUserStatistics(user.id),
    listSections(),
    listFavorites(user.id, { page: 1, pageSize: 4 }),
    db.$count(notifications, and(eq(notifications.userId, user.id), eq(notifications.isRead, false))),
    db
      .select()
      .from(readingHistory)
      .where(eq(readingHistory.userId, user.id))
      .orderBy(desc(readingHistory.lastReadAt))
      .limit(1)
      .get(),
    getOwnerBootstrapStatus(),
  ]);

  let continueReading = null;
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

  return {
    user: {
      id: user.id,
      tgId: user.tgId,
      username: user.username,
      firstName: user.firstName,
      lastName: user.lastName,
      photoUrl: user.photoUrl ?? ctx.initData.user?.photo_url ?? null,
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
