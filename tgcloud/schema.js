import { table, integer, text, boolean, json, index, uniqueIndex, sql } from 'sdk/db';

// 1. users
export const users = table(
  'users',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    tgId: integer('tg_id').notNull().unique(),
    username: text('username'),
    firstName: text('first_name').notNull().default(''),
    lastName: text('last_name'),
    photoUrl: text('photo_url'),
    languageCode: text('language_code').default('uz'),
    isPremium: boolean('is_premium').notNull().default(false),
    status: text('status').notNull().default('active'), // 'active' | 'blocked'
    botBlocked: boolean('bot_blocked').notNull().default(false),
    botStarted: boolean('bot_started').notNull().default(false),
    totalPoints: integer('total_points').notNull().default(0),
    articlesReadCount: integer('articles_read_count').notNull().default(0),
    quizzesCompletedCount: integer('quizzes_completed_count').notNull().default(0),
    streakDays: integer('streak_days').notNull().default(0),
    lastStreakDate: text('last_streak_date'), // YYYY-MM-DD
    botState: json('bot_state'), // conversational bot state (e.g. awaiting_search, active_quiz)
    lastActiveAt: integer('last_active_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
    createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
    updatedAt: integer('updated_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
  },
  (t) => ({
    usernameIdx: index('idx_users_username').on(t.username),
    statusIdx: index('idx_users_status').on(t.status),
    pointsIdx: index('idx_users_points').on(t.totalPoints),
    lastActiveIdx: index('idx_users_last_active').on(t.lastActiveAt),
    createdIdx: index('idx_users_created_at').on(t.createdAt),
  }),
);

// 2. user_preferences
export const userPreferences = table(
  'user_preferences',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: integer('user_id').notNull().unique(),
    uiLanguage: text('ui_language').notNull().default('uz'), // 'uz' | 'ru' | 'en'
    readingLanguage: text('reading_language').notNull().default('uz'), // 'uz' | 'ru' | 'en'
    theme: text('theme').notNull().default('system'), // 'system' | 'light' | 'dark'
    fontSize: text('font_size').notNull().default('md'), // 'sm' | 'md' | 'lg' | 'xl'
    dailyGoal: integer('daily_goal').notNull().default(3),
    notificationsEnabled: boolean('notifications_enabled').notNull().default(true),
    updatedAt: integer('updated_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
  },
);

// 3. admins
export const admins = table(
  'admins',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    tgId: integer('tg_id').notNull().unique(),
    roleCode: text('role_code').notNull().default('admin'), // 'owner' | 'super_admin' | 'admin' | 'moderator' | 'content_editor'
    grantedByTgId: integer('granted_by_tg_id'),
    note: text('note'),
    isActive: boolean('is_active').notNull().default(true),
    isProtectedOwner: boolean('is_protected_owner').notNull().default(false),
    createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
    updatedAt: integer('updated_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
  },
  (t) => ({
    roleIdx: index('idx_admins_role').on(t.roleCode, t.isActive),
  }),
);

// 4. admin_roles
export const adminRoles = table('admin_roles', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  rank: integer('rank').notNull().default(0),
  permissions: json('permissions').notNull(),
  description: text('description'),
});

// 5. sections
export const sections = table(
  'sections',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    sectionNumber: integer('section_number').notNull().unique(),
    romanNumeral: text('roman_numeral').notNull(),
    titleUz: text('title_uz').notNull(),
    titleRu: text('title_ru').notNull(),
    titleEn: text('title_en').notNull(),
    descriptionUz: text('description_uz'),
    descriptionRu: text('description_ru'),
    descriptionEn: text('description_en'),
    sortOrder: integer('sort_order').notNull().default(0),
    isPublished: boolean('is_published').notNull().default(true),
    updatedAt: integer('updated_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
  },
  (t) => ({
    sortIdx: index('idx_sections_sort').on(t.sortOrder),
  }),
);

// 6. chapters
export const chapters = table(
  'chapters',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    chapterNumber: integer('chapter_number').notNull().unique(),
    sectionId: integer('section_id').notNull(), // logical link to sections.sectionNumber
    romanNumeral: text('roman_numeral').notNull(),
    titleUz: text('title_uz').notNull(),
    titleRu: text('title_ru').notNull(),
    titleEn: text('title_en').notNull(),
    sortOrder: integer('sort_order').notNull().default(0),
    isPublished: boolean('is_published').notNull().default(true),
    updatedAt: integer('updated_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
  },
  (t) => ({
    secIdx: index('idx_chapters_section').on(t.sectionId, t.sortOrder),
  }),
);

// 7. articles
export const articles = table(
  'articles',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    articleNumber: integer('article_number').notNull().unique(),
    sectionId: integer('section_id').notNull(), // logical link to sections.sectionNumber
    chapterId: integer('chapter_id'), // logical link to chapters.chapterNumber (null for Section VI)
    titleUz: text('title_uz').notNull(),
    titleRu: text('title_ru').notNull(),
    titleEn: text('title_en').notNull(),
    bodyUz: text('body_uz').notNull(),
    bodyRu: text('body_ru').notNull(),
    bodyEn: text('body_en').notNull(),
    searchTextUz: text('search_text_uz').notNull(),
    searchTextRu: text('search_text_ru').notNull(),
    searchTextEn: text('search_text_en').notNull(),
    summaryUz: text('summary_uz'),
    summaryRu: text('summary_ru'),
    summaryEn: text('summary_en'),
    amendmentNote: text('amendment_note'),
    sourceUrl: text('source_url').notNull(),
    sourceVersion: text('source_version').notNull(),
    lastVerifiedAt: text('last_verified_at').notNull(),
    status: text('status').notNull().default('published'), // 'published' | 'draft' | 'archived'
    viewCount: integer('view_count').notNull().default(0),
    favoriteCount: integer('favorite_count').notNull().default(0),
    updatedAt: integer('updated_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
  },
  (t) => ({
    secChapIdx: index('idx_articles_sec_chap').on(t.sectionId, t.chapterId, t.articleNumber),
    statusIdx: index('idx_articles_status').on(t.status, t.articleNumber),
    searchUzIdx: index('idx_articles_search_uz').on(t.searchTextUz),
  }),
);

// 8. article_versions
export const articleVersions = table(
  'article_versions',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    articleId: integer('article_id').notNull(),
    articleNumber: integer('article_number').notNull(),
    versionNumber: integer('version_number').notNull(),
    titleUz: text('title_uz').notNull(),
    bodyUz: text('body_uz').notNull(),
    bodyRu: text('body_ru').notNull(),
    bodyEn: text('body_en').notNull(),
    changeSummary: text('change_summary'),
    editedByTgId: integer('edited_by_tg_id'),
    createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
  },
  (t) => ({
    artVerIdx: uniqueIndex('uidx_article_version').on(t.articleNumber, t.versionNumber),
  }),
);

// 9. favorites
export const favorites = table(
  'favorites',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: integer('user_id').notNull(),
    articleId: integer('article_id').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
  },
  (t) => ({
    userArtUidx: uniqueIndex('uidx_favorites_user_article').on(t.userId, t.articleId),
    userIdx: index('idx_favorites_user').on(t.userId, t.createdAt),
  }),
);

// 10. reading_history
export const readingHistory = table(
  'reading_history',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: integer('user_id').notNull(),
    articleId: integer('article_id').notNull(),
    readCount: integer('read_count').notNull().default(1),
    progressPct: integer('progress_pct').notNull().default(100),
    lastReadAt: integer('last_read_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
  },
  (t) => ({
    userArtUidx: uniqueIndex('uidx_history_user_article').on(t.userId, t.articleId),
    userRecentIdx: index('idx_history_user_recent').on(t.userId, t.lastReadAt),
  }),
);

// 11. bookmarks
export const bookmarks = table(
  'bookmarks',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: integer('user_id').notNull(),
    articleId: integer('article_id').notNull(),
    note: text('note').default(''),
    scrollOffset: integer('scroll_offset').notNull().default(0),
    createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
    updatedAt: integer('updated_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
  },
  (t) => ({
    userArtUidx: uniqueIndex('uidx_bookmarks_user_article').on(t.userId, t.articleId),
    userIdx: index('idx_bookmarks_user').on(t.userId, t.updatedAt),
  }),
);

// 12. quizzes
export const quizzes = table(
  'quizzes',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    slug: text('slug').notNull().unique(),
    category: text('category').notNull().default('general'),
    difficulty: text('difficulty').notNull().default('easy'), // 'easy' | 'medium' | 'hard'
    titleUz: text('title_uz').notNull(),
    titleRu: text('title_ru').notNull(),
    titleEn: text('title_en').notNull(),
    descriptionUz: text('description_uz'),
    descriptionRu: text('description_ru'),
    descriptionEn: text('description_en'),
    questionCount: integer('question_count').notNull().default(10),
    timeLimitSeconds: integer('time_limit_seconds').notNull().default(0),
    isDaily: boolean('is_daily').notNull().default(false),
    isPublished: boolean('is_published').notNull().default(true),
    createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
    updatedAt: integer('updated_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
  },
  (t) => ({
    catDiffIdx: index('idx_quizzes_cat_diff').on(t.category, t.difficulty, t.isPublished),
  }),
);

// 13. questions
export const questions = table(
  'questions',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    quizId: integer('quiz_id'), // optional category/quiz grouping
    sectionId: integer('section_id'),
    articleNumber: integer('article_number'),
    difficulty: text('difficulty').notNull().default('easy'), // 'easy' | 'medium' | 'hard'
    promptUz: text('prompt_uz').notNull(),
    promptRu: text('prompt_ru').notNull(),
    promptEn: text('prompt_en').notNull(),
    explanationUz: text('explanation_uz').notNull(),
    explanationRu: text('explanation_ru').notNull(),
    explanationEn: text('explanation_en').notNull(),
    sourceArticleRef: text('source_article_ref'),
    isPublished: boolean('is_published').notNull().default(true),
    createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
    updatedAt: integer('updated_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
  },
  (t) => ({
    diffPubIdx: index('idx_questions_diff_pub').on(t.difficulty, t.isPublished),
    secIdx: index('idx_questions_section').on(t.sectionId, t.isPublished),
    quizIdx: index('idx_questions_quiz').on(t.quizId, t.isPublished),
  }),
);

// 14. question_options
export const questionOptions = table(
  'question_options',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    questionId: integer('question_id').notNull(),
    optionIndex: integer('option_index').notNull(),
    textUz: text('text_uz').notNull(),
    textRu: text('text_ru').notNull(),
    textEn: text('text_en').notNull(),
    isCorrect: boolean('is_correct').notNull().default(false),
  },
  (t) => ({
    qIdx: index('idx_q_options_question').on(t.questionId, t.optionIndex),
  }),
);

// 15. quiz_attempts
export const quizAttempts = table(
  'quiz_attempts',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: integer('user_id').notNull(),
    quizId: integer('quiz_id'),
    mode: text('mode').notNull().default('standard'), // 'standard' | 'daily' | 'retry'
    difficulty: text('difficulty').notNull().default('easy'),
    totalQuestions: integer('total_questions').notNull(),
    correctCount: integer('correct_count').notNull().default(0),
    scorePct: integer('score_pct').notNull().default(0),
    pointsEarned: integer('points_earned').notNull().default(0),
    timeSpentSeconds: integer('time_spent_seconds').notNull().default(0),
    questionIds: json('question_ids').notNull(),
    status: text('status').notNull().default('in_progress'), // 'in_progress' | 'completed' | 'abandoned'
    dailyKey: text('daily_key'), // e.g. '2026-12-06' for daily challenge uniqueness
    startedAt: integer('started_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
    completedAt: integer('completed_at', { mode: 'timestamp' }),
  },
  (t) => ({
    userStatusIdx: index('idx_attempts_user_status').on(t.userId, t.status, t.startedAt),
    dailyIdx: index('idx_attempts_daily').on(t.userId, t.mode, t.dailyKey),
  }),
);

// 16. user_answers
export const userAnswers = table(
  'user_answers',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    attemptId: integer('attempt_id').notNull(),
    userId: integer('user_id').notNull(),
    questionId: integer('question_id').notNull(),
    selectedOptionId: integer('selected_option_id').notNull(),
    isCorrect: boolean('is_correct').notNull().default(false),
    answeredAt: integer('answered_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
  },
  (t) => ({
    attemptQUidx: uniqueIndex('uidx_user_answers_attempt_q').on(t.attemptId, t.questionId),
    userIdx: index('idx_user_answers_user').on(t.userId, t.isCorrect),
  }),
);

// 17. achievements
export const achievements = table('achievements', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  code: text('code').notNull().unique(),
  iconName: text('icon_name').notNull().default('Award'),
  titleUz: text('title_uz').notNull(),
  titleRu: text('title_ru').notNull(),
  titleEn: text('title_en').notNull(),
  descriptionUz: text('description_uz').notNull(),
  descriptionRu: text('description_ru').notNull(),
  descriptionEn: text('description_en').notNull(),
  pointsReward: integer('points_reward').notNull().default(25),
  criteriaType: text('criteria_type').notNull(), // 'articles_read' | 'quizzes_completed' | 'perfect_quiz' | 'favorites' | 'streak'
  criteriaValue: integer('criteria_value').notNull().default(1),
});

// 18. user_achievements
export const userAchievements = table(
  'user_achievements',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: integer('user_id').notNull(),
    achievementId: integer('achievement_id').notNull(),
    unlockedAt: integer('unlocked_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
  },
  (t) => ({
    userAchUidx: uniqueIndex('uidx_user_achievements').on(t.userId, t.achievementId),
  }),
);

// 19. daily_activity
export const dailyActivity = table(
  'daily_activity',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: integer('user_id').notNull(),
    activityDate: text('activity_date').notNull(), // YYYY-MM-DD
    articlesRead: integer('articles_read').notNull().default(0),
    searchesCount: integer('searches_count').notNull().default(0),
    quizzesCompleted: integer('quizzes_completed').notNull().default(0),
    pointsEarned: integer('points_earned').notNull().default(0),
  },
  (t) => ({
    userDateUidx: uniqueIndex('uidx_daily_activity_user_date').on(t.userId, t.activityDate),
    dateIdx: index('idx_daily_activity_date').on(t.activityDate),
  }),
);

// 20. leaderboard_snapshots
export const leaderboardSnapshots = table(
  'leaderboard_snapshots',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    period: text('period').notNull(), // 'all_time' | 'weekly' | 'daily'
    userId: integer('user_id').notNull(),
    rank: integer('rank').notNull(),
    score: integer('score').notNull().default(0),
    accuracyPct: integer('accuracy_pct').notNull().default(0),
    capturedAt: integer('captured_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
  },
  (t) => ({
    periodRankIdx: index('idx_lb_period_rank').on(t.period, t.rank),
  }),
);

// 21. notifications
export const notifications = table(
  'notifications',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: integer('user_id').notNull(),
    type: text('type').notNull().default('system'), // 'system' | 'achievement' | 'announcement' | 'quiz'
    titleUz: text('title_uz').notNull(),
    titleRu: text('title_ru').notNull(),
    titleEn: text('title_en').notNull(),
    bodyUz: text('body_uz').notNull(),
    bodyRu: text('body_ru').notNull(),
    bodyEn: text('body_en').notNull(),
    payload: json('payload'),
    isRead: boolean('is_read').notNull().default(false),
    createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
  },
  (t) => ({
    userReadIdx: index('idx_notifications_user_read').on(t.userId, t.isRead, t.createdAt),
  }),
);

// 22. announcements
export const announcements = table(
  'announcements',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    createdByTgId: integer('created_by_tg_id').notNull(),
    title: text('title').notNull(),
    messageHtml: text('message_html').notNull(),
    audience: text('audience').notNull().default('all'), // 'all' | 'active_7d' | 'admins'
    status: text('status').notNull().default('draft'), // 'draft' | 'sent' | 'partial' | 'failed'
    totalTargets: integer('total_targets').notNull().default(0),
    successCount: integer('success_count').notNull().default(0),
    failureCount: integer('failure_count').notNull().default(0),
    errorSummary: json('error_summary'),
    sentAt: integer('sent_at', { mode: 'timestamp' }),
    createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
  },
  (t) => ({
    createdIdx: index('idx_announcements_created').on(t.createdAt),
  }),
);

// 23. audit_logs
export const auditLogs = table(
  'audit_logs',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    actorTgId: integer('actor_tg_id').notNull(),
    actorRole: text('actor_role').notNull(),
    action: text('action').notNull(),
    targetEntity: text('target_entity').notNull(),
    targetId: text('target_id'),
    metadata: json('metadata'),
    success: boolean('success').notNull().default(true),
    errorMessage: text('error_message'),
    createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
  },
  (t) => ({
    createdIdx: index('idx_audit_logs_created').on(t.createdAt),
    actorIdx: index('idx_audit_logs_actor').on(t.actorTgId, t.createdAt),
  }),
);

// 24. app_settings
export const appSettings = table('app_settings', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  key: text('key').notNull().unique(),
  value: json('value').notNull(),
  description: text('description'),
  updatedByTgId: integer('updated_by_tg_id'),
  updatedAt: integer('updated_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
});

// 25. reports
export const reports = table(
  'reports',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    userId: integer('user_id').notNull(),
    articleId: integer('article_id'),
    questionId: integer('question_id'),
    reportType: text('report_type').notNull().default('typo'), // 'typo' | 'translation' | 'quiz_error' | 'other'
    message: text('message').notNull(),
    status: text('status').notNull().default('open'), // 'open' | 'reviewed' | 'resolved' | 'dismissed'
    resolutionNote: text('resolution_note'),
    reviewedByTgId: integer('reviewed_by_tg_id'),
    createdAt: integer('created_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
    updatedAt: integer('updated_at', { mode: 'timestamp' }).default(sql`(unixepoch())`),
  },
  (t) => ({
    statusIdx: index('idx_reports_status').on(t.status, t.createdAt),
  }),
);

// 26. content_sources
export const contentSources = table('content_sources', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  url: text('url').notNull(),
  version: text('version').notNull(),
  editionDate: text('edition_date').notNull(),
  articleCount: integer('article_count').notNull().default(0),
  sectionCount: integer('section_count').notNull().default(0),
  chapterCount: integer('chapter_count').notNull().default(0),
  checksum: text('checksum').notNull(),
  lastVerifiedAt: text('last_verified_at').notNull(),
  status: text('status').notNull().default('verified'),
  report: json('report'),
});
