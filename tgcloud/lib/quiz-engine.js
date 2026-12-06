import { db, EndpointError } from 'sdk';
import { eq, and, desc, inArray, sql } from 'sdk/db';
import {
  quizzes,
  questions,
  questionOptions,
  quizAttempts,
  userAnswers,
  users,
  dailyActivity,
  achievements,
  userAchievements,
  favorites,
  bookmarks,
} from '../schema.js';
import { QUIZ_COUNTS, QUIZ_DIFFICULTIES, parsePagination, todayDateString } from './validation.js';
import { recordDailyActivity, checkAndUnlockAchievements } from './users.js';

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export async function getQuizCatalog() {
  const list = await db.select().from(quizzes).where(eq(quizzes.isPublished, true)).all();
  const totalQuestions = await db.$count(questions, eq(questions.isPublished, true));
  const countsByDiff = await db.all(
    sql`SELECT difficulty, COUNT(*) AS cnt FROM questions WHERE is_published = 1 GROUP BY difficulty`,
  );
  return {
    quizzes: list,
    totalQuestions,
    countsByDifficulty: Object.fromEntries(countsByDiff.map((r) => [r.difficulty, Number(r.cnt)])),
  };
}

export async function loadQuestionsForClient(questionIds) {
  if (!questionIds || questionIds.length === 0) return [];
  const qRows = await db.select().from(questions).where(inArray(questions.id, questionIds)).all();
  const optRows = await db.select().from(questionOptions).where(inArray(questionOptions.questionId, questionIds)).all();

  const optsByQ = new Map();
  for (const o of optRows) {
    if (!optsByQ.has(o.questionId)) optsByQ.set(o.questionId, []);
    // NEVER leak isCorrect to the client before submission!
    optsByQ.get(o.questionId).push({
      id: o.id,
      optionIndex: o.optionIndex,
      textUz: o.textUz,
      textRu: o.textRu,
      textEn: o.textEn,
    });
  }

  const qMap = new Map(qRows.map((q) => [q.id, q]));
  return questionIds
    .map((id) => {
      const q = qMap.get(id);
      if (!q) return null;
      return {
        id: q.id,
        sectionId: q.sectionId,
        articleNumber: q.articleNumber,
        difficulty: q.difficulty,
        promptUz: q.promptUz,
        promptRu: q.promptRu,
        promptEn: q.promptEn,
        sourceArticleRef: q.sourceArticleRef,
        options: (optsByQ.get(q.id) || []).sort((a, b) => a.optionIndex - b.optionIndex),
      };
    })
    .filter(Boolean);
}

export async function startQuizAttempt(
  userId,
  { quizId = null, difficulty = 'mixed', count = 10, mode = 'standard', retryAttemptId = null } = {},
) {
  const safeMode = ['standard', 'daily', 'retry'].includes(mode) ? mode : 'standard';
  const safeDiff = QUIZ_DIFFICULTIES.includes(difficulty) ? difficulty : 'mixed';
  const requestedCount = QUIZ_COUNTS.includes(Number(count)) ? Number(count) : safeMode === 'daily' ? 5 : 10;

  // Daily challenge: one completed attempt per day; resume if in_progress
  let dailyKey = null;
  if (safeMode === 'daily') {
    dailyKey = todayDateString();
    const existingDaily = await db
      .select()
      .from(quizAttempts)
      .where(and(eq(quizAttempts.userId, userId), eq(quizAttempts.mode, 'daily'), eq(quizAttempts.dailyKey, dailyKey)))
      .get();

    if (existingDaily) {
      if (existingDaily.status === 'completed') {
        throw new EndpointError('You have already completed today’s Daily Challenge', {
          code: 'DAILY_ALREADY_COMPLETED',
          attemptId: existingDaily.id,
        });
      }
      const resumedQuestions = await loadQuestionsForClient(existingDaily.questionIds);
      return { attempt: existingDaily, questions: resumedQuestions, resumed: true };
    }
  }

  let selectedIds;

  if (safeMode === 'retry' && retryAttemptId) {
    const prevAttempt = await db
      .select()
      .from(quizAttempts)
      .where(and(eq(quizAttempts.id, Number(retryAttemptId)), eq(quizAttempts.userId, userId)))
      .get();
    if (!prevAttempt) {
      throw new EndpointError('Previous attempt not found', { code: 'ATTEMPT_NOT_FOUND' });
    }
    const wrongRows = await db
      .select({ questionId: userAnswers.questionId })
      .from(userAnswers)
      .where(and(eq(userAnswers.attemptId, prevAttempt.id), eq(userAnswers.isCorrect, false)))
      .all();
    selectedIds = wrongRows.map((r) => r.questionId);
    if (selectedIds.length === 0) {
      throw new EndpointError('No incorrect questions to retry from that attempt', { code: 'NO_INCORRECT_QUESTIONS' });
    }
  } else {
    const allPublished = await db.select().from(questions).where(eq(questions.isPublished, true)).all();
    if (allPublished.length === 0) {
      throw new EndpointError('No quiz questions available', { code: 'NO_QUESTIONS' });
    }

    let primaryPool = allPublished;
    if (quizId) {
      const byQuiz = allPublished.filter((q) => q.quizId === Number(quizId));
      if (byQuiz.length > 0) primaryPool = byQuiz;
    }
    if (safeDiff !== 'mixed' && safeMode !== 'daily') {
      const byDiff = primaryPool.filter((q) => q.difficulty === safeDiff);
      if (byDiff.length > 0) primaryPool = byDiff;
    }

    const picked = shuffleArray(primaryPool).slice(0, requestedCount);
    const pickedSet = new Set(picked.map((q) => q.id));

    // Top up if the requested size (e.g. 20 or 30) exceeds a single category/difficulty bucket
    if (picked.length < requestedCount) {
      const remaining = shuffleArray(allPublished.filter((q) => !pickedSet.has(q.id)));
      picked.push(...remaining.slice(0, requestedCount - picked.length));
    }

    selectedIds = picked.map((q) => q.id);
  }

  let timeLimitSeconds = 0;
  if (quizId) {
    const qz = await db.select().from(quizzes).where(eq(quizzes.id, Number(quizId))).get();
    if (qz) timeLimitSeconds = qz.timeLimitSeconds;
  } else if (safeMode === 'daily') {
    timeLimitSeconds = 180;
  }

  const [attempt] = await db
    .insert(quizAttempts)
    .values({
      userId,
      quizId: quizId ? Number(quizId) : null,
      mode: safeMode,
      difficulty: safeDiff,
      totalQuestions: selectedIds.length,
      questionIds: selectedIds,
      status: 'in_progress',
      dailyKey,
    })
    .returning()
    .run();

  const clientQuestions = await loadQuestionsForClient(selectedIds);
  return {
    attempt: { ...attempt, timeLimitSeconds },
    questions: clientQuestions,
    resumed: false,
  };
}

export async function answerSingleQuestion(userId, { attemptId, questionId, selectedOptionId }) {
  const attempt = await db
    .select()
    .from(quizAttempts)
    .where(and(eq(quizAttempts.id, Number(attemptId)), eq(quizAttempts.userId, userId)))
    .get();
  if (!attempt) throw new EndpointError('Quiz attempt not found', { code: 'ATTEMPT_NOT_FOUND' });
  if (attempt.status !== 'in_progress') {
    throw new EndpointError('Quiz attempt already completed', { code: 'ATTEMPT_ALREADY_SUBMITTED' });
  }
  if (!attempt.questionIds.includes(Number(questionId))) {
    throw new EndpointError('Question does not belong to this attempt', { code: 'INVALID_QUESTION' });
  }

  const existingAnswer = await db
    .select()
    .from(userAnswers)
    .where(and(eq(userAnswers.attemptId, attempt.id), eq(userAnswers.questionId, Number(questionId))))
    .get();
  if (existingAnswer) {
    throw new EndpointError('Question already answered for this attempt', { code: 'DUPLICATE_ANSWER' });
  }

  const option = await db
    .select()
    .from(questionOptions)
    .where(and(eq(questionOptions.id, Number(selectedOptionId)), eq(questionOptions.questionId, Number(questionId))))
    .get();
  if (!option) {
    throw new EndpointError('Selected option is invalid for this question', { code: 'INVALID_OPTION' });
  }

  await db
    .insert(userAnswers)
    .values({
      attemptId: attempt.id,
      userId,
      questionId: Number(questionId),
      selectedOptionId: option.id,
      isCorrect: Boolean(option.isCorrect),
    })
    .run();

  const qRow = await db.select().from(questions).where(eq(questions.id, Number(questionId))).get();
  const correctOpt = await db
    .select()
    .from(questionOptions)
    .where(and(eq(questionOptions.questionId, Number(questionId)), eq(questionOptions.isCorrect, true)))
    .get();

  return {
    questionId: Number(questionId),
    selectedOptionId: option.id,
    isCorrect: Boolean(option.isCorrect),
    correctOptionId: correctOpt?.id ?? null,
    explanationUz: qRow?.explanationUz ?? '',
    explanationRu: qRow?.explanationRu ?? '',
    explanationEn: qRow?.explanationEn ?? '',
    articleNumber: qRow?.articleNumber ?? null,
  };
}

export async function submitQuizAttempt(userId, { attemptId, answers = [], timeSpentSeconds = 0 } = {}) {
  const attempt = await db
    .select()
    .from(quizAttempts)
    .where(and(eq(quizAttempts.id, Number(attemptId)), eq(quizAttempts.userId, userId)))
    .get();

  if (!attempt) {
    throw new EndpointError('Quiz attempt not found', { code: 'ATTEMPT_NOT_FOUND' });
  }
  if (attempt.status !== 'in_progress') {
    throw new EndpointError('This quiz attempt has already been finalized and scored', {
      code: 'ATTEMPT_ALREADY_SUBMITTED',
    });
  }

  const questionIds = Array.isArray(attempt.questionIds) ? attempt.questionIds : [];
  const qRows = await db.select().from(questions).where(inArray(questions.id, questionIds)).all();
  const optRows = await db.select().from(questionOptions).where(inArray(questionOptions.questionId, questionIds)).all();

  const qMap = new Map(qRows.map((q) => [q.id, q]));
  const optById = new Map(optRows.map((o) => [o.id, o]));
  const correctOptByQ = new Map();
  for (const o of optRows) {
    if (o.isCorrect) correctOptByQ.set(o.questionId, o);
  }

  // Record any batch answers that weren't already answered step-by-step
  const answerMap = new Map();
  for (const a of Array.isArray(answers) ? answers : []) {
    const qid = Number(a?.questionId);
    const oid = Number(a?.selectedOptionId);
    if (questionIds.includes(qid) && !answerMap.has(qid)) {
      answerMap.set(qid, oid);
    }
  }

  const existingSaved = await db.select().from(userAnswers).where(eq(userAnswers.attemptId, attempt.id)).all();
  const savedByQ = new Map(existingSaved.map((s) => [s.questionId, s]));

  for (const qid of questionIds) {
    if (savedByQ.has(qid)) continue;
    const oid = answerMap.get(qid);
    if (!oid) continue;
    const opt = optById.get(oid);
    if (!opt || opt.questionId !== qid) {
      throw new EndpointError(`Invalid option ${oid} for question ${qid}`, { code: 'INVALID_OPTION' });
    }
    const [insertedAns] = await db
      .insert(userAnswers)
      .values({
        attemptId: attempt.id,
        userId,
        questionId: qid,
        selectedOptionId: opt.id,
        isCorrect: Boolean(opt.isCorrect),
      })
      .onConflictDoNothing({ target: [userAnswers.attemptId, userAnswers.questionId] })
      .returning()
      .run();
    if (insertedAns) savedByQ.set(qid, insertedAns);
  }

  const breakdown = [];
  let correctCount = 0;

  for (const qid of questionIds) {
    const q = qMap.get(qid);
    const saved = savedByQ.get(qid);
    const correctOpt = correctOptByQ.get(qid);
    const isCorrect = Boolean(saved?.isCorrect);
    if (isCorrect) correctCount += 1;
    breakdown.push({
      questionId: qid,
      articleNumber: q?.articleNumber ?? null,
      difficulty: q?.difficulty ?? 'medium',
      promptUz: q?.promptUz ?? '',
      promptRu: q?.promptRu ?? '',
      promptEn: q?.promptEn ?? '',
      selectedOptionId: saved?.selectedOptionId ?? null,
      correctOptionId: correctOpt?.id ?? null,
      correctOptionTextUz: correctOpt?.textUz ?? '',
      correctOptionTextRu: correctOpt?.textRu ?? '',
      correctOptionTextEn: correctOpt?.textEn ?? '',
      isCorrect,
      explanationUz: q?.explanationUz ?? '',
      explanationRu: q?.explanationRu ?? '',
      explanationEn: q?.explanationEn ?? '',
    });
  }

  const totalQuestions = questionIds.length || 1;
  const scorePct = Math.round((correctCount / totalQuestions) * 100);
  const diffMultiplier = attempt.difficulty === 'hard' ? 15 : attempt.difficulty === 'medium' ? 12 : 10;
  const dailyBonus = attempt.mode === 'daily' ? 20 : 0;
  const perfectBonus = scorePct === 100 ? 25 : 0;
  const pointsEarned = correctCount * diffMultiplier + dailyBonus + perfectBonus;
  const safeDuration = Math.max(0, Math.min(7200, Number(timeSpentSeconds) || 0));

  const [finalAttempt] = await db
    .update(quizAttempts)
    .set({
      correctCount,
      scorePct,
      pointsEarned,
      timeSpentSeconds: safeDuration,
      status: 'completed',
      completedAt: new Date(),
    })
    .where(and(eq(quizAttempts.id, attempt.id), eq(quizAttempts.status, 'in_progress')))
    .returning()
    .run();

  if (!finalAttempt) {
    throw new EndpointError('Concurrent quiz submission detected', { code: 'ATTEMPT_ALREADY_SUBMITTED' });
  }

  await db
    .update(users)
    .set({ quizzesCompletedCount: sql`${users.quizzesCompletedCount} + 1` })
    .where(eq(users.id, userId))
    .run();

  await recordDailyActivity(userId, { quizzesCompleted: 1, pointsEarned });
  const newlyUnlocked = await checkAndUnlockAchievements(userId);

  return {
    attempt: finalAttempt,
    breakdown,
    newlyUnlocked,
  };
}

export async function getUserQuizHistory(userId, paginationInput = {}) {
  const pag = parsePagination(paginationInput, { page: 1, pageSize: 15, maxPageSize: 50 });
  const items = await db
    .select()
    .from(quizAttempts)
    .where(and(eq(quizAttempts.userId, userId), eq(quizAttempts.status, 'completed')))
    .orderBy(desc(quizAttempts.completedAt))
    .limit(pag.pageSize)
    .offset(pag.offset)
    .all();
  const total = await db.$count(
    quizAttempts,
    and(eq(quizAttempts.userId, userId), eq(quizAttempts.status, 'completed')),
  );
  return { items, total, page: pag.page, pageSize: pag.pageSize };
}

export async function getLeaderboard({ period = 'all_time', page = 1, pageSize = 25, currentUserId = null } = {}) {
  const pag = parsePagination({ page, pageSize }, { page: 1, pageSize: 25, maxPageSize: 100 });

  let rows;
  if (period === 'daily' || period === 'weekly') {
    const daysBack = period === 'daily' ? 0 : 6;
    const cutoff = new Date(Date.now() - daysBack * 86_400_000).toISOString().slice(0, 10);
    rows = await db.all(
      sql`SELECT u.id AS userId, u.first_name AS firstName, u.username, u.photo_url AS photoUrl, u.articles_read_count AS articlesReadCount, u.quizzes_completed_count AS quizzesCompletedCount, u.streak_days AS streakDays,
          COALESCE(SUM(da.points_earned), 0) AS points
          FROM users u
          LEFT JOIN daily_activity da ON da.user_id = u.id AND da.activity_date >= ${cutoff}
          WHERE u.status = 'active'
          GROUP BY u.id
          HAVING points > 0
          ORDER BY points DESC, u.quizzes_completed_count DESC, u.id ASC
          LIMIT ${pag.pageSize} OFFSET ${pag.offset}`,
    );
  } else {
    rows = await db.all(
      sql`SELECT u.id AS userId, u.first_name AS firstName, u.username, u.photo_url AS photoUrl, u.articles_read_count AS articlesReadCount, u.quizzes_completed_count AS quizzesCompletedCount, u.streak_days AS streakDays,
          u.total_points AS points
          FROM users u
          WHERE u.status = 'active'
          ORDER BY u.total_points DESC, u.quizzes_completed_count DESC, u.articles_read_count DESC, u.id ASC
          LIMIT ${pag.pageSize} OFFSET ${pag.offset}`,
    );
  }

  const ranked = rows.map((r, idx) => ({
    rank: pag.offset + idx + 1,
    userId: Number(r.userId),
    firstName: r.firstName,
    username: r.username,
    photoUrl: r.photoUrl || null,
    points: Number(r.points || 0),
    articlesReadCount: Number(r.articlesReadCount || 0),
    quizzesCompletedCount: Number(r.quizzesCompletedCount || 0),
    streakDays: Number(r.streakDays || 0),
    isMe: currentUserId ? Number(r.userId) === Number(currentUserId) : false,
  }));

  let myRank = null;
  if (currentUserId) {
    const me = await db.select().from(users).where(eq(users.id, currentUserId)).get();
    if (me) {
      const above = await db.get(
        sql`SELECT COUNT(*) AS cnt FROM users WHERE status = 'active' AND total_points > ${me.totalPoints}`,
      );
      myRank = {
        rank: Number(above?.cnt ?? 0) + 1,
        points: me.totalPoints,
        articlesReadCount: me.articlesReadCount,
        quizzesCompletedCount: me.quizzesCompletedCount,
        streakDays: me.streakDays,
      };
    }
  }

  return { period, items: ranked, myRank, page: pag.page, pageSize: pag.pageSize };
}

export async function getUserStatistics(userId) {
  const user = await db.select().from(users).where(eq(users.id, userId)).get();
  if (!user) throw new EndpointError('User not found', { code: 'USER_NOT_FOUND' });

  const favCount = await db.$count(favorites, eq(favorites.userId, userId));
  const bookmarkCount = await db.$count(bookmarks, eq(bookmarks.userId, userId));
  const unlockedCount = await db.$count(userAchievements, eq(userAchievements.userId, userId));
  const totalAchievements = await db.$count(achievements);

  const quizStats = await db.get(
    sql`SELECT COUNT(*) AS attempts, COALESCE(AVG(score_pct), 0) AS avgScore, COALESCE(MAX(score_pct), 0) AS bestScore, COALESCE(SUM(correct_count), 0) AS totalCorrect, COALESCE(SUM(total_questions), 0) AS totalAnswered
        FROM quiz_attempts WHERE user_id = ${userId} AND status = 'completed'`,
  );

  const recentDaily = await db
    .select()
    .from(dailyActivity)
    .where(eq(dailyActivity.userId, userId))
    .orderBy(desc(dailyActivity.activityDate))
    .limit(14)
    .all();

  const todayKey = todayDateString();
  const dailyDoneToday = await db
    .select()
    .from(quizAttempts)
    .where(
      and(
        eq(quizAttempts.userId, userId),
        eq(quizAttempts.mode, 'daily'),
        eq(quizAttempts.dailyKey, todayKey),
        eq(quizAttempts.status, 'completed'),
      ),
    )
    .get();

  return {
    totalPoints: user.totalPoints,
    articlesReadCount: user.articlesReadCount,
    totalArticles: 155,
    readingProgressPct: Math.min(100, Math.round((user.articlesReadCount / 155) * 100)),
    quizzesCompletedCount: user.quizzesCompletedCount,
    streakDays: user.streakDays,
    favoritesCount: favCount,
    bookmarksCount: bookmarkCount,
    unlockedAchievementsCount: unlockedCount,
    totalAchievementsCount: totalAchievements,
    dailyChallengeCompletedToday: Boolean(dailyDoneToday),
    quizStats: {
      attempts: Number(quizStats?.attempts ?? 0),
      avgScore: Math.round(Number(quizStats?.avgScore ?? 0)),
      bestScore: Number(quizStats?.bestScore ?? 0),
      totalCorrect: Number(quizStats?.totalCorrect ?? 0),
      totalAnswered: Number(quizStats?.totalAnswered ?? 0),
    },
    recentDaily: recentDaily.reverse(),
  };
}
