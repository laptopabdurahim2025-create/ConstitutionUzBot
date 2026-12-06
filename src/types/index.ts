export type LanguageCode = 'uz' | 'ru' | 'en';
export type ThemePreference = 'system' | 'light' | 'dark';
export type FontSizePreference = 'sm' | 'md' | 'lg' | 'xl';
export type QuizDifficulty = 'easy' | 'medium' | 'hard' | 'mixed';
export type AdminRoleCode = 'owner' | 'super_admin' | 'admin' | 'moderator' | 'content_editor';

export interface UserProfile {
  id: number;
  tgId: number;
  username: string | null;
  firstName: string;
  lastName: string | null;
  photoUrl?: string | null;
  status?: 'active' | 'blocked';
  totalPoints: number;
  articlesReadCount: number;
  quizzesCompletedCount: number;
  streakDays: number;
  createdAt?: string | number;
}

export interface UserPreferences {
  id?: number;
  userId?: number;
  uiLanguage: LanguageCode;
  readingLanguage: LanguageCode;
  theme: ThemePreference;
  fontSize: FontSizePreference;
  dailyGoal: number;
  notificationsEnabled: boolean;
}

export interface AdminContext {
  roleCode: AdminRoleCode;
  roleName: string;
  permissions: string[];
  isProtectedOwner?: boolean;
}

export interface ConstitutionSection {
  id: number;
  sectionNumber: number;
  romanNumeral: string;
  titleUz: string;
  titleRu: string;
  titleEn: string;
  descriptionUz?: string | null;
  descriptionRu?: string | null;
  descriptionEn?: string | null;
  chaptersCount?: number;
  articlesCount?: number;
  isPublished: boolean;
}

export interface ConstitutionChapter {
  id: number;
  chapterNumber: number;
  sectionId: number;
  romanNumeral: string;
  titleUz: string;
  titleRu: string;
  titleEn: string;
  articlesCount?: number;
  firstArticle?: number | null;
  lastArticle?: number | null;
  isPublished: boolean;
}

export interface ConstitutionArticle {
  id: number;
  articleNumber: number;
  sectionId: number;
  chapterId: number | null;
  titleUz: string;
  titleRu: string;
  titleEn: string;
  bodyUz: string;
  bodyRu: string;
  bodyEn: string;
  amendmentNote?: string | null;
  sourceUrl?: string;
  sourceVersion?: string;
  lastVerifiedAt?: string;
  status?: 'published' | 'draft' | 'archived';
  viewCount?: number;
  favoriteCount?: number;
}

export interface PreambleData {
  titleUz: string;
  titleRu: string;
  titleEn: string;
  bodyUz: string;
  bodyRu: string;
  bodyEn: string;
}

export interface ConstitutionMetadata {
  sourceUrlUz: string;
  sourceUrlRu: string;
  sourceUrlEn: string;
  sourceVersion: string;
  editionDate: string;
  lastVerifiedAt: string;
  articleCount: number;
  sectionCount: number;
  chapterCount: number;
  checksum?: string;
}

export interface UserStatistics {
  totalPoints: number;
  articlesReadCount: number;
  totalArticles: number;
  readingProgressPct: number;
  quizzesCompletedCount: number;
  streakDays: number;
  favoritesCount: number;
  bookmarksCount: number;
  unlockedAchievementsCount: number;
  totalAchievementsCount: number;
  dailyChallengeCompletedToday: boolean;
  quizStats: {
    attempts: number;
    avgScore: number;
    bestScore: number;
    totalCorrect: number;
    totalAnswered: number;
  };
  recentDaily: Array<{
    activityDate: string;
    articlesRead: number;
    searchesCount: number;
    quizzesCompleted: number;
    pointsEarned: number;
  }>;
}

export interface QuizCategory {
  id: number;
  slug: string;
  category: string;
  difficulty: 'easy' | 'medium' | 'hard';
  titleUz: string;
  titleRu: string;
  titleEn: string;
  descriptionUz?: string;
  descriptionRu?: string;
  descriptionEn?: string;
  questionCount: number;
  timeLimitSeconds: number;
  isDaily: boolean;
}

export interface QuizOptionClient {
  id: number;
  optionIndex: number;
  textUz: string;
  textRu: string;
  textEn: string;
}

export interface QuizQuestionClient {
  id: number;
  sectionId: number | null;
  articleNumber: number | null;
  difficulty: 'easy' | 'medium' | 'hard';
  promptUz: string;
  promptRu: string;
  promptEn: string;
  sourceArticleRef: string | null;
  options: QuizOptionClient[];
}

export interface QuizAttempt {
  id: number;
  userId: number;
  quizId: number | null;
  mode: 'standard' | 'daily' | 'retry';
  difficulty: string;
  totalQuestions: number;
  correctCount: number;
  scorePct: number;
  pointsEarned: number;
  timeSpentSeconds: number;
  status: 'in_progress' | 'completed' | 'abandoned';
  startedAt: string | number;
  completedAt?: string | number | null;
  timeLimitSeconds?: number;
}

export interface QuizBreakdownItem {
  questionId: number;
  articleNumber: number | null;
  difficulty: string;
  promptUz: string;
  promptRu: string;
  promptEn: string;
  selectedOptionId: number | null;
  correctOptionId: number | null;
  correctOptionTextUz: string;
  correctOptionTextRu: string;
  correctOptionTextEn: string;
  isCorrect: boolean;
  explanationUz: string;
  explanationRu: string;
  explanationEn: string;
}

export interface AchievementItem {
  id: number;
  code: string;
  iconName: string;
  titleUz: string;
  titleRu: string;
  titleEn: string;
  descriptionUz: string;
  descriptionRu: string;
  descriptionEn: string;
  pointsReward: number;
  criteriaType: string;
  criteriaValue: number;
  unlocked: boolean;
  unlockedAt: string | number | null;
}

export interface LeaderboardEntry {
  rank: number;
  userId: number;
  firstName: string;
  username: string | null;
  photoUrl?: string | null;
  points: number;
  articlesReadCount: number;
  quizzesCompletedCount: number;
  streakDays: number;
  isMe: boolean;
}

export interface NotificationItem {
  id: number;
  type: string;
  titleUz: string;
  titleRu: string;
  titleEn: string;
  bodyUz: string;
  bodyRu: string;
  bodyEn: string;
  isRead: boolean;
  createdAt: string | number;
}
