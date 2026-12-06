import { db } from 'sdk';
import { eq, desc, sql } from 'sdk/db';
import {
  users,
  articles,
  quizzes,
  questions,
  quizAttempts,
  favorites,
  reports,
  contentSources,
  admins,
} from '../schema.js';
import { ensureCoreSeeded } from '../lib/seed.js';
import { upsertTelegramUser } from '../lib/users.js';
import { requireAdminPermission } from '../lib/permissions.js';
import { todayDateString } from '../lib/validation.js';
import { getMiniAppUrl } from '../lib/bot.js';

export default async function (_input, ctx) {
  await ensureCoreSeeded();
  await upsertTelegramUser(ctx.initData.user);
  const admin = await requireAdminPermission(ctx.initData.user.id, 'admin.view');

  const today = todayDateString();
  const todayUnixStart = Math.floor(new Date(`${today}T00:00:00.000Z`).getTime() / 1000);
  const sevenDaysAgoUnix = Math.floor(Date.now() / 1000) - 7 * 86400;

  const [
    totalUsers,
    newUsersTodayRow,
    activeUsers7dRow,
    dailyActiveRow,
    totalArticles,
    totalQuizzes,
    totalQuestions,
    totalQuizAttempts,
    totalFavorites,
    openReports,
    totalAdmins,
    recentUsers,
    dailySeries,
    contentSource,
    miniAppUrl,
  ] = await Promise.all([
    db.$count(users),
    db.get(sql`SELECT COUNT(*) AS cnt FROM users WHERE created_at >= ${todayUnixStart}`),
    db.get(sql`SELECT COUNT(*) AS cnt FROM users WHERE last_active_at >= ${sevenDaysAgoUnix}`),
    db.get(sql`SELECT COUNT(DISTINCT user_id) AS cnt FROM daily_activity WHERE activity_date = ${today}`),
    db.$count(articles, eq(articles.status, 'published')),
    db.$count(quizzes),
    db.$count(questions),
    db.$count(quizAttempts, eq(quizAttempts.status, 'completed')),
    db.$count(favorites),
    db.$count(reports, eq(reports.status, 'open')),
    db.$count(admins, eq(admins.isActive, true)),
    db
      .select({
        id: users.id,
        tgId: users.tgId,
        username: users.username,
        firstName: users.firstName,
        photoUrl: users.photoUrl,
        status: users.status,
        totalPoints: users.totalPoints,
        articlesReadCount: users.articlesReadCount,
        quizzesCompletedCount: users.quizzesCompletedCount,
        createdAt: users.createdAt,
        lastActiveAt: users.lastActiveAt,
      })
      .from(users)
      .orderBy(desc(users.createdAt))
      .limit(8)
      .all(),
    db.all(
      sql`SELECT activity_date AS date, COUNT(DISTINCT user_id) AS dau, COALESCE(SUM(articles_read), 0) AS articlesRead, COALESCE(SUM(quizzes_completed), 0) AS quizzesCompleted
          FROM daily_activity
          GROUP BY activity_date
          ORDER BY activity_date DESC
          LIMIT 14`,
    ),
    db.select().from(contentSources).where(eq(contentSources.code, 'constitution_uz_official')).get(),
    getMiniAppUrl(),
  ]);

  return {
    admin: {
      roleCode: admin.roleCode,
      roleName: admin.roleName,
      permissions: admin.permissions,
    },
    metrics: {
      totalUsers,
      newUsersToday: Number(newUsersTodayRow?.cnt ?? 0),
      activeUsers7d: Number(activeUsers7dRow?.cnt ?? 0),
      dailyActiveUsers: Number(dailyActiveRow?.cnt ?? 0),
      totalArticles,
      totalQuizzes,
      totalQuestions,
      totalQuizAttempts,
      totalFavorites,
      openReports,
      totalAdmins,
    },
    recentUsers,
    dailySeries: dailySeries.reverse(),
    contentSource,
    miniAppUrl,
  };
}
