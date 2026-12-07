import { getWebApp, isTelegramRuntime, type ServerlessCallError } from './telegram';
import type {
  AchievementItem,
  ConstitutionArticle,
  ConstitutionChapter,
  ConstitutionMetadata,
  ConstitutionSection,
  LeaderboardEntry,
  NotificationItem,
  PreambleData,
  QuizAttempt,
  QuizBreakdownItem,
  QuizCategory,
  QuizQuestionClient,
  UserPreferences,
  UserProfile,
  UserStatistics,
  AdminContext,
} from '@/types';

export class ApiClientError extends Error {
  code: string;
  status: number;
  parameters?: Record<string, unknown>;

  constructor(message: string, code = 'UNKNOWN_ERROR', status = 400, parameters?: Record<string, unknown>) {
    super(message);
    this.name = 'ApiClientError';
    this.code = code;
    this.status = status;
    this.parameters = parameters;
  }
}

export async function callEndpoint<T = unknown>(
  name: string,
  input: Record<string, unknown> = {},
  retries = 1,
): Promise<T> {
  const wa = getWebApp();
  if (!isTelegramRuntime() || !wa?.Serverless?.call) {
    return handleBrowserPreviewFallback<T>(name, input);
  }

  const executeOnce = () =>
    new Promise<T>((resolve, reject) => {
      wa.Serverless.call<T>(name, input, (err: ServerlessCallError | null, result: T) => {
        if (err) {
          const code =
            typeof err.parameters?.code === 'string'
              ? err.parameters.code
              : err.type || 'SERVERLESS_ERROR';
          reject(new ApiClientError(err.message || 'Request failed', code, err.status ?? 400, err.parameters));
          return;
        }
        resolve(result);
      });
    });

  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await executeOnce();
    } catch (err) {
      lastErr = err;
      const status = err instanceof ApiClientError ? err.status : 0;
      if (status >= 400 && status < 500) break; // Do not retry client/auth errors
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 350));
      }
    }
  }
  throw lastErr;
}

// Local Browser Preview Fallback (Read-only Constitution preview when opened outside Telegram; never authorizes admin ops)
const previewState = {
  favorites: new Set<number>([1, 13, 29]),
  readArticles: new Set<number>([1]),
  prefs: {
    uiLanguage: 'uz' as const,
    readingLanguage: 'uz' as const,
    theme: 'system' as const,
    fontSize: 'md' as const,
    dailyGoal: 3,
    notificationsEnabled: true,
  },
};

async function handleBrowserPreviewFallback<T>(name: string, input: Record<string, unknown>): Promise<T> {
  if (name.startsWith('admin')) {
    throw new ApiClientError(
      'Admin operations require verified Telegram authentication inside @ConstitutionUzBot.',
      'UNAUTHORIZED',
      401,
    );
  }

  const [constMod, quizMod, achMod] = await Promise.all([
    import('@tgdata/constitution.js'),
    import('@tgdata/quizzes.js'),
    import('@tgdata/achievements.js'),
  ]);

  const sections: ConstitutionSection[] = constMod.CONSTITUTION_SECTIONS.map((s) => ({
    id: s.sectionNumber,
    sectionNumber: s.sectionNumber,
    romanNumeral: s.romanNumeral,
    titleUz: s.titleUz,
    titleRu: s.titleRu,
    titleEn: s.titleEn,
    isPublished: true,
    chaptersCount: constMod.CONSTITUTION_CHAPTERS.filter((c) => c.sectionNumber === s.sectionNumber).length,
    articlesCount: constMod.CONSTITUTION_ARTICLES.filter((a) => a.sectionNumber === s.sectionNumber).length,
  }));

  const chapters: ConstitutionChapter[] = constMod.CONSTITUTION_CHAPTERS.map((c) => {
    const arts = constMod.CONSTITUTION_ARTICLES.filter((a) => a.chapterNumber === c.chapterNumber);
    return {
      id: c.chapterNumber,
      chapterNumber: c.chapterNumber,
      sectionId: c.sectionNumber,
      romanNumeral: c.romanNumeral,
      titleUz: c.titleUz,
      titleRu: c.titleRu,
      titleEn: c.titleEn,
      articlesCount: arts.length,
      firstArticle: arts[0]?.articleNumber ?? null,
      lastArticle: arts[arts.length - 1]?.articleNumber ?? null,
      isPublished: true,
    };
  });

  const articles: ConstitutionArticle[] = constMod.CONSTITUTION_ARTICLES.map((a) => ({
    id: a.articleNumber,
    articleNumber: a.articleNumber,
    sectionId: a.sectionNumber,
    chapterId: a.chapterNumber,
    titleUz: a.titleUz,
    titleRu: a.titleRu,
    titleEn: a.titleEn,
    bodyUz: a.bodyUz,
    bodyRu: a.bodyRu,
    bodyEn: a.bodyEn,
    amendmentNote: a.amendmentNote,
    sourceUrl: a.sourceUrl,
    sourceVersion: a.sourceVersion,
    lastVerifiedAt: a.lastVerifiedAt,
    status: 'published',
  }));

  switch (name) {
    case 'getDashboard':
      return {
        user: {
          id: 0,
          tgId: 0,
          username: 'preview',
          firstName: 'Mehmon',
          lastName: null,
          totalPoints: 0,
          articlesReadCount: previewState.readArticles.size,
          quizzesCompletedCount: 0,
          streakDays: 1,
        },
        preferences: previewState.prefs,
        admin: null,
        ownerBootstrapped: true,
        overview: {
          preamble: constMod.CONSTITUTION_PREAMBLE,
          metadata: constMod.CONSTITUTION_METADATA,
          counts: { sections: 6, chapters: 27, articles: 155 },
        },
        stats: {
          totalPoints: 0,
          articlesReadCount: previewState.readArticles.size,
          totalArticles: 155,
          readingProgressPct: Math.round((previewState.readArticles.size / 155) * 100),
          quizzesCompletedCount: 0,
          streakDays: 1,
          favoritesCount: previewState.favorites.size,
          bookmarksCount: 0,
          unlockedAchievementsCount: 1,
          totalAchievementsCount: achMod.ACHIEVEMENTS_DATA.length,
          dailyChallengeCompletedToday: false,
          quizStats: { attempts: 0, avgScore: 0, bestScore: 0, totalCorrect: 0, totalAnswered: 0 },
          recentDaily: [],
        },
        sections,
        continueReading: articles[0],
        recentFavorites: articles.filter((a) => previewState.favorites.has(a.articleNumber)),
        unreadNotifications: 0,
      } as T;

    case 'getSections':
      return {
        sections,
        preamble: constMod.CONSTITUTION_PREAMBLE,
        metadata: constMod.CONSTITUTION_METADATA,
        counts: { sections: 6, chapters: 27, articles: 155 },
      } as T;

    case 'getChapters': {
      const sec = input.sectionNumber ? Number(input.sectionNumber) : null;
      return { chapters: sec ? chapters.filter((c) => c.sectionId === sec) : chapters } as T;
    }

    case 'getArticles': {
      const sec = input.sectionId ? Number(input.sectionId) : null;
      const chap = input.chapterId ? Number(input.chapterId) : null;
      const page = Math.max(1, Number(input.page || 1));
      const pageSize = Math.max(1, Number(input.pageSize || 30));
      const filtered = articles.filter((a) => (!sec || a.sectionId === sec) && (!chap || a.chapterId === chap));
      return {
        items: filtered.slice((page - 1) * pageSize, page * pageSize),
        total: filtered.length,
        page,
        pageSize,
        totalPages: Math.max(1, Math.ceil(filtered.length / pageSize)),
      } as T;
    }

    case 'getArticle': {
      const num = Number(input.articleNumber || 1);
      const art = articles.find((a) => a.articleNumber === num) || articles[0];
      previewState.readArticles.add(art.articleNumber);
      return {
        article: art,
        section: sections.find((s) => s.sectionNumber === art.sectionId) || null,
        chapter: art.chapterId ? chapters.find((c) => c.chapterNumber === art.chapterId) || null : null,
        prevArticleNumber: art.articleNumber > 1 ? art.articleNumber - 1 : null,
        nextArticleNumber: art.articleNumber < 155 ? art.articleNumber + 1 : null,
        isFavorite: previewState.favorites.has(art.articleNumber),
        bookmark: null,
        newlyUnlocked: [],
      } as T;
    }

    case 'searchArticles': {
      const q = String(input.query || '').trim().toLowerCase();
      const sec = input.sectionId ? Number(input.sectionId) : null;
      const page = Math.max(1, Number(input.page || 1));
      const pageSize = Math.max(1, Number(input.pageSize || 20));
      const matched = q
        ? articles.filter(
            (a) =>
              (!sec || a.sectionId === sec) &&
              (String(a.articleNumber) === q ||
                a.bodyUz.toLowerCase().includes(q) ||
                a.bodyRu.toLowerCase().includes(q) ||
                a.bodyEn.toLowerCase().includes(q)),
          )
        : [];
      return {
        items: matched.slice((page - 1) * pageSize, page * pageSize),
        total: matched.length,
        query: String(input.query || ''),
        page,
        pageSize,
        totalPages: Math.max(1, Math.ceil(matched.length / pageSize)),
      } as T;
    }

    case 'toggleFavorite': {
      const num = Number(input.articleNumber);
      if (previewState.favorites.has(num)) previewState.favorites.delete(num);
      else previewState.favorites.add(num);
      return { articleNumber: num, isFavorite: previewState.favorites.has(num), newlyUnlocked: [] } as T;
    }

    case 'getFavorites':
      return {
        items: articles.filter((a) => previewState.favorites.has(a.articleNumber)),
        total: previewState.favorites.size,
        page: 1,
        pageSize: 30,
      } as T;

    case 'getHistory':
      return {
        history: {
          items: articles.filter((a) => previewState.readArticles.has(a.articleNumber)).map((a) => ({ ...a, readCount: 1 })),
          total: previewState.readArticles.size,
          page: 1,
          pageSize: 30,
        },
        bookmarks: { items: [], total: 0, page: 1, pageSize: 50 },
      } as T;

    case 'updatePreferences':
      Object.assign(previewState.prefs, input);
      return { preferences: { ...previewState.prefs } } as T;

    case 'getQuiz': {
      if (input.action === 'start') {
        const count = Number(input.count || 5);
        const pool = [...quizMod.QUESTIONS_DATA]
          .sort(() => Math.random() - 0.5)
          .slice(0, count)
          .map((q) => {
            const qNum = quizMod.QUESTIONS_DATA.indexOf(q) + 1;
            const opts = q.options
              .map((o, oIdx) => ({
                id: qNum * 10 + oIdx,
                optionIndex: oIdx,
                textUz: o.uz,
                textRu: o.ru,
                textEn: o.en,
              }))
              .sort(() => Math.random() - 0.5);
            return {
              id: qNum,
              sectionId: q.sectionId,
              articleNumber: q.articleNumber,
              difficulty: q.difficulty,
              promptUz: q.promptUz,
              promptRu: q.promptRu,
              promptEn: q.promptEn,
              sourceArticleRef: `${q.articleNumber}-modda`,
              options: opts,
            };
          });
        return {
          attempt: {
            id: 1,
            userId: 0,
            quizId: null,
            mode: input.mode || 'standard',
            difficulty: input.difficulty || 'mixed',
            totalQuestions: pool.length,
            correctCount: 0,
            scorePct: 0,
            pointsEarned: 0,
            timeSpentSeconds: 0,
            status: 'in_progress',
            startedAt: Date.now(),
          },
          questions: pool,
          resumed: false,
        } as T;
      }
      return {
        quizzes: quizMod.QUIZZES_DATA.map((qz, i) => ({ id: i + 1, ...qz })),
        totalQuestions: quizMod.QUESTIONS_DATA.length,
        countsByDifficulty: { easy: 15, medium: 15, hard: 15 },
      } as T;
    }

    case 'submitQuiz': {
      const answers = Array.isArray(input.answers) ? (input.answers as Array<{ questionId: number; selectedOptionId: number }>) : [];
      const breakdown = answers.map((ans) => {
        const q = quizMod.QUESTIONS_DATA[ans.questionId - 1];
        const correctIdx = q.options.findIndex((o) => o.correct);
        const correctOptionId = ans.questionId * 10 + correctIdx;
        return {
          questionId: ans.questionId,
          articleNumber: q.articleNumber,
          difficulty: q.difficulty,
          promptUz: q.promptUz,
          promptRu: q.promptRu,
          promptEn: q.promptEn,
          selectedOptionId: ans.selectedOptionId,
          correctOptionId,
          correctOptionTextUz: q.options[correctIdx].uz,
          correctOptionTextRu: q.options[correctIdx].ru,
          correctOptionTextEn: q.options[correctIdx].en,
          isCorrect: ans.selectedOptionId === correctOptionId,
          explanationUz: q.explanationUz,
          explanationRu: q.explanationRu,
          explanationEn: q.explanationEn,
        };
      });
      const correctCount = breakdown.filter((b) => b.isCorrect).length;
      const scorePct = breakdown.length ? Math.round((correctCount / breakdown.length) * 100) : 0;
      return {
        attempt: {
          id: 1,
          userId: 0,
          quizId: null,
          mode: 'standard',
          difficulty: 'mixed',
          totalQuestions: breakdown.length,
          correctCount,
          scorePct,
          pointsEarned: correctCount * 10,
          timeSpentSeconds: Number(input.timeSpentSeconds || 0),
          status: 'completed',
          startedAt: Date.now(),
          completedAt: Date.now(),
        },
        breakdown,
        newlyUnlocked: [],
      } as T;
    }

    case 'getAchievements':
      return {
        items: achMod.ACHIEVEMENTS_DATA.map((a, idx) => ({
          id: idx + 1,
          ...a,
          unlocked: idx === 0,
          unlockedAt: idx === 0 ? Date.now() : null,
        })),
        unlockedCount: 1,
        totalCount: achMod.ACHIEVEMENTS_DATA.length,
      } as T;

    case 'getLeaderboard':
      return { period: input.period || 'all_time', items: [], myRank: null, page: 1, pageSize: 25 } as T;

    case 'getQuizHistory':
      return { items: [], total: 0, page: 1, pageSize: 15 } as T;

    case 'getNotifications':
      return { items: [], total: 0, unread: 0, page: 1, pageSize: 25 } as T;

    case 'getStatistics':
      return handleBrowserPreviewFallback<T>('getDashboard', input).then((d: unknown) => (d as { stats: T }).stats);

    default:
      return {} as T;
  }
}

export interface DashboardResponse {
  user: UserProfile;
  preferences: UserPreferences;
  admin: AdminContext | null;
  ownerBootstrapped: boolean;
  overview: {
    preamble: PreambleData;
    metadata: ConstitutionMetadata;
    counts: { sections: number; chapters: number; articles: number };
  };
  stats: UserStatistics;
  sections: ConstitutionSection[];
  continueReading: ConstitutionArticle | null;
  recentFavorites: ConstitutionArticle[];
  unreadNotifications: number;
}

export const apiClient = {
  getDashboard: () => callEndpoint<DashboardResponse>('getDashboard'),
  getSections: () =>
    callEndpoint<{
      sections: ConstitutionSection[];
      preamble: PreambleData;
      metadata: ConstitutionMetadata;
      counts: { sections: number; chapters: number; articles: number };
    }>('getSections'),
  getChapters: (sectionNumber?: number) =>
    callEndpoint<{ chapters: ConstitutionChapter[] }>('getChapters', sectionNumber ? { sectionNumber } : {}),
  getArticles: (params: { sectionId?: number; chapterId?: number; page?: number; pageSize?: number }) =>
    callEndpoint<{
      items: ConstitutionArticle[];
      total: number;
      page: number;
      pageSize: number;
      totalPages: number;
    }>('getArticles', params),
  getArticle: (articleNumber: number, recordRead = true) =>
    callEndpoint<{
      article: ConstitutionArticle;
      section: ConstitutionSection | null;
      chapter: ConstitutionChapter | null;
      prevArticleNumber: number | null;
      nextArticleNumber: number | null;
      isFavorite: boolean;
      bookmark: { id: number; note: string; scrollOffset: number } | null;
      newlyUnlocked: AchievementItem[];
    }>('getArticle', { articleNumber, recordRead }),
  searchArticles: (params: { query: string; sectionId?: number | null; page?: number; pageSize?: number }) =>
    callEndpoint<{
      items: ConstitutionArticle[];
      total: number;
      query: string;
      page: number;
      pageSize: number;
      totalPages: number;
    }>('searchArticles', params),
  toggleFavorite: (articleNumber: number) =>
    callEndpoint<{ articleNumber: number; isFavorite: boolean; newlyUnlocked: AchievementItem[] }>('toggleFavorite', {
      articleNumber,
    }),
  getFavorites: (page = 1) =>
    callEndpoint<{ items: ConstitutionArticle[]; total: number; page: number }>('getFavorites', { page }),
  getHistory: (page = 1) =>
    callEndpoint<{
      history: { items: Array<ConstitutionArticle & { readCount: number; lastReadAt: string | number }>; total: number };
      bookmarks: { items: Array<ConstitutionArticle & { note: string; scrollOffset: number }>; total: number };
    }>('getHistory', { page }),
  toggleBookmark: (articleNumber: number, payload: { note?: string; scrollOffset?: number; remove?: boolean }) =>
    callEndpoint<{ articleNumber: number; isBookmarked: boolean; bookmark: { note: string } | null }>('toggleBookmark', {
      articleNumber,
      ...payload,
    }),
  getProfile: () =>
    callEndpoint<{
      user: UserProfile;
      preferences: UserPreferences;
      admin: AdminContext | null;
      ownerBootstrapped: boolean;
      stats: UserStatistics;
    }>('getProfile'),
  updatePreferences: (prefs: Partial<UserPreferences>) =>
    callEndpoint<{ preferences: UserPreferences }>('updatePreferences', prefs as Record<string, unknown>),
  getQuizCatalog: () =>
    callEndpoint<{ quizzes: QuizCategory[]; totalQuestions: number; countsByDifficulty: Record<string, number> }>(
      'getQuiz',
      { action: 'catalog' },
    ),
  startQuiz: (params: { quizId?: number | null; difficulty?: string; count?: number; mode?: string; retryAttemptId?: number }) =>
    callEndpoint<{ attempt: QuizAttempt; questions: QuizQuestionClient[]; resumed: boolean }>('getQuiz', {
      action: 'start',
      ...params,
    }),
  submitQuiz: (params: {
    attemptId: number;
    answers: Array<{ questionId: number; selectedOptionId: number }>;
    timeSpentSeconds: number;
  }) =>
    callEndpoint<{ attempt: QuizAttempt; breakdown: QuizBreakdownItem[]; newlyUnlocked: AchievementItem[] }>(
      'submitQuiz',
      params,
    ),
  getQuizHistory: (page = 1) =>
    callEndpoint<{ items: QuizAttempt[]; total: number }>('getQuizHistory', { page }),
  getLeaderboard: (period: 'all_time' | 'weekly' | 'daily' = 'all_time', page = 1) =>
    callEndpoint<{
      period: string;
      items: LeaderboardEntry[];
      myRank: { rank: number; points: number; articlesReadCount: number; quizzesCompletedCount: number } | null;
    }>('getLeaderboard', { period, page }),
  getAchievements: () =>
    callEndpoint<{ items: AchievementItem[]; unlockedCount: number; totalCount: number }>('getAchievements'),
  getNotifications: (action: 'list' | 'mark_read' = 'list', notificationId?: number) =>
    callEndpoint<{ items: NotificationItem[]; total: number; unread: number }>('getNotifications', {
      action,
      notificationId,
    }),
  submitReport: (params: { articleNumber?: number; questionId?: number; reportType: string; message: string }) =>
    callEndpoint('submitReport', params),

  // Admin endpoints (always enforced server-side)
  adminGetOverview: () => callEndpoint<Record<string, unknown>>('adminGetOverview'),
  adminGetUsers: (params: Record<string, unknown>) => callEndpoint<Record<string, unknown>>('adminGetUsers', params),
  adminUpdateUser: (params: Record<string, unknown>) => callEndpoint<Record<string, unknown>>('adminUpdateUser', params),
  adminManageContent: (params: Record<string, unknown>) =>
    callEndpoint<Record<string, unknown>>('adminManageContent', params),
  adminBroadcast: (params: Record<string, unknown>) => callEndpoint<Record<string, unknown>>('adminBroadcast', params),
  adminGetAuditLogs: (params: Record<string, unknown>) =>
    callEndpoint<Record<string, unknown>>('adminGetAuditLogs', params),
};
