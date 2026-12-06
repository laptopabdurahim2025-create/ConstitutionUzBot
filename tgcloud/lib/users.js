import { db, EndpointError } from 'sdk';
import { eq, desc, sql, and } from 'sdk/db';
import {
  users,
  userPreferences,
  achievements,
  userAchievements,
  dailyActivity,
  favorites,
  quizAttempts,
  notifications,
} from '../schema.js';
import { normalizeLang, todayDateString, yesterdayDateString } from './validation.js';
import { getAdminRecord } from './permissions.js';

export async function upsertTelegramUser(tgUser, { markBotStarted = false, enforceNotBlocked = true } = {}) {
  if (!tgUser || !tgUser.id) {
    throw new EndpointError('Verified Telegram user is required', { code: 'UNAUTHORIZED' });
  }
  const tgId = Number(tgUser.id);
  const suggestedLang = normalizeLang(tgUser.language_code, 'uz');
  const now = new Date();

  const existing = await db.select().from(users).where(eq(users.tgId, tgId)).get();
  let user;
  if (!existing) {
    const [inserted] = await db
      .insert(users)
      .values({
        tgId,
        username: tgUser.username ?? null,
        firstName: tgUser.first_name || 'Foydalanuvchi',
        lastName: tgUser.last_name ?? null,
        photoUrl: tgUser.photo_url ?? null,
        languageCode: suggestedLang,
        isPremium: Boolean(tgUser.is_premium),
        status: 'active',
        botBlocked: false,
        botStarted: markBotStarted,
        lastActiveAt: now,
      })
      .returning()
      .run();
    user = inserted;

    await db
      .insert(userPreferences)
      .values({
        userId: user.id,
        uiLanguage: 'uz',
        readingLanguage: 'uz',
        theme: 'system',
        fontSize: 'md',
        dailyGoal: 3,
        notificationsEnabled: true,
      })
      .onConflictDoNothing({ target: userPreferences.userId })
      .run();
  } else {
    const [updated] = await db
      .update(users)
      .set({
        username: tgUser.username ?? existing.username,
        firstName: tgUser.first_name || existing.firstName,
        lastName: tgUser.last_name ?? existing.lastName,
        photoUrl: tgUser.photo_url !== undefined ? tgUser.photo_url || null : existing.photoUrl,
        languageCode: tgUser.language_code ? suggestedLang : existing.languageCode,
        isPremium: tgUser.is_premium !== undefined ? Boolean(tgUser.is_premium) : existing.isPremium,
        botStarted: markBotStarted ? true : existing.botStarted,
        botBlocked: markBotStarted ? false : existing.botBlocked,
        lastActiveAt: now,
        updatedAt: now,
      })
      .where(eq(users.id, existing.id))
      .returning()
      .run();
    user = updated;
  }

  if (enforceNotBlocked && user.status === 'blocked') {
    throw new EndpointError('Your access to this platform has been restricted by an administrator', {
      code: 'USER_BLOCKED',
    });
  }

  let preferences = await db.select().from(userPreferences).where(eq(userPreferences.userId, user.id)).get();
  if (!preferences) {
    const [createdPref] = await db
      .insert(userPreferences)
      .values({ userId: user.id, uiLanguage: 'uz', readingLanguage: 'uz' })
      .returning()
      .run();
    preferences = createdPref;
  }

  const admin = await getAdminRecord(tgId);
  return { user, preferences, admin };
}

export async function recordDailyActivity(userId, { articlesRead = 0, searchesCount = 0, quizzesCompleted = 0, pointsEarned = 0 }) {
  const today = todayDateString();
  const yesterday = yesterdayDateString();

  await db
    .insert(dailyActivity)
    .values({
      userId,
      activityDate: today,
      articlesRead,
      searchesCount,
      quizzesCompleted,
      pointsEarned,
    })
    .onConflictDoUpdate({
      target: [dailyActivity.userId, dailyActivity.activityDate],
      set: {
        articlesRead: sql`${dailyActivity.articlesRead} + ${articlesRead}`,
        searchesCount: sql`${dailyActivity.searchesCount} + ${searchesCount}`,
        quizzesCompleted: sql`${dailyActivity.quizzesCompleted} + ${quizzesCompleted}`,
        pointsEarned: sql`${dailyActivity.pointsEarned} + ${pointsEarned}`,
      },
    })
    .run();

  const user = await db.select().from(users).where(eq(users.id, userId)).get();
  if (!user) return;

  let nextStreak = user.streakDays || 0;
  if (user.lastStreakDate !== today) {
    nextStreak = user.lastStreakDate === yesterday ? nextStreak + 1 : 1;
  }

  await db
    .update(users)
    .set({
      streakDays: nextStreak,
      lastStreakDate: today,
      totalPoints: sql`${users.totalPoints} + ${pointsEarned}`,
      updatedAt: new Date(),
    })
    .where(eq(users.id, userId))
    .run();
}

export async function createNotification({ userId, type = 'system', titleUz, titleRu, titleEn, bodyUz, bodyRu, bodyEn, payload = null }) {
  await db
    .insert(notifications)
    .values({
      userId,
      type,
      titleUz,
      titleRu,
      titleEn,
      bodyUz,
      bodyRu,
      bodyEn,
      payload,
      isRead: false,
    })
    .run();
}

export async function checkAndUnlockAchievements(userId) {
  const user = await db.select().from(users).where(eq(users.id, userId)).get();
  if (!user) return [];

  const allAchievements = await db.select().from(achievements).all();
  const unlockedRows = await db.select().from(userAchievements).where(eq(userAchievements.userId, userId)).all();
  const unlockedIds = new Set(unlockedRows.map((r) => r.achievementId));

  const favCount = await db.$count(favorites, eq(favorites.userId, userId));
  const perfectCount = await db.$count(
    quizAttempts,
    and(eq(quizAttempts.userId, userId), eq(quizAttempts.status, 'completed'), eq(quizAttempts.scorePct, 100)),
  );

  const newlyUnlocked = [];
  let bonusPoints = 0;

  for (const ach of allAchievements) {
    if (unlockedIds.has(ach.id)) continue;
    let met = false;
    if (ach.criteriaType === 'articles_read') met = user.articlesReadCount >= ach.criteriaValue;
    else if (ach.criteriaType === 'quizzes_completed') met = user.quizzesCompletedCount >= ach.criteriaValue;
    else if (ach.criteriaType === 'perfect_quiz') met = perfectCount >= ach.criteriaValue;
    else if (ach.criteriaType === 'favorites') met = favCount >= ach.criteriaValue;
    else if (ach.criteriaType === 'streak') met = user.streakDays >= ach.criteriaValue;

    if (met) {
      await db
        .insert(userAchievements)
        .values({ userId, achievementId: ach.id })
        .onConflictDoNothing({ target: [userAchievements.userId, userAchievements.achievementId] })
        .run();
      bonusPoints += ach.pointsReward;
      newlyUnlocked.push(ach);

      await createNotification({
        userId,
        type: 'achievement',
        titleUz: `Yangi yutuq: ${ach.titleUz}`,
        titleRu: `Новое достижение: ${ach.titleRu}`,
        titleEn: `New achievement: ${ach.titleEn}`,
        bodyUz: `${ach.descriptionUz} (+${ach.pointsReward} ball)`,
        bodyRu: `${ach.descriptionRu} (+${ach.pointsReward} баллов)`,
        bodyEn: `${ach.descriptionEn} (+${ach.pointsReward} pts)`,
        payload: { achievementCode: ach.code, points: ach.pointsReward },
      });
    }
  }

  if (bonusPoints > 0) {
    await db
      .update(users)
      .set({ totalPoints: sql`${users.totalPoints} + ${bonusPoints}` })
      .where(eq(users.id, userId))
      .run();
  }

  return newlyUnlocked;
}

export async function getUserNotifications(userId, { page = 1, pageSize = 20 } = {}) {
  const offset = (page - 1) * pageSize;
  const items = await db
    .select()
    .from(notifications)
    .where(eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt))
    .limit(pageSize)
    .offset(offset)
    .all();
  const total = await db.$count(notifications, eq(notifications.userId, userId));
  const unread = await db.$count(notifications, and(eq(notifications.userId, userId), eq(notifications.isRead, false)));
  return { items, total, unread, page, pageSize };
}
