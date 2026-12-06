import { create } from 'zustand';
import { apiClient } from '@/services/api';
import { getTelegramUserHint, getWebApp, initTelegramWebApp, isTelegramRuntime } from '@/services/telegram';
import type {
  AdminContext,
  ConstitutionArticle,
  ConstitutionMetadata,
  ConstitutionSection,
  FontSizePreference,
  LanguageCode,
  PreambleData,
  QuizAttempt,
  QuizBreakdownItem,
  QuizQuestionClient,
  ThemePreference,
  UserPreferences,
  UserProfile,
  UserStatistics,
} from '@/types';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

export interface ActiveQuizSession {
  attempt: QuizAttempt;
  questions: QuizQuestionClient[];
  answers: Record<number, number>;
  startedAtMs: number;
  timerEnabled: boolean;
}

export interface LastQuizResult {
  attempt: QuizAttempt;
  breakdown: QuizBreakdownItem[];
}

interface AppState {
  initialized: boolean;
  loading: boolean;
  error: string | null;
  isTelegram: boolean;
  resolvedTheme: 'light' | 'dark';
  user: UserProfile | null;
  preferences: UserPreferences;
  admin: AdminContext | null;
  ownerBootstrapped: boolean;
  overview: {
    preamble: PreambleData;
    metadata: ConstitutionMetadata;
    counts: { sections: number; chapters: number; articles: number };
  } | null;
  stats: UserStatistics | null;
  sections: ConstitutionSection[];
  continueReading: ConstitutionArticle | null;
  recentFavorites: ConstitutionArticle[];
  unreadNotifications: number;
  searchHistory: string[];
  activeQuiz: ActiveQuizSession | null;
  lastQuizResult: LastQuizResult | null;
  toasts: ToastMessage[];

  bootstrap: () => Promise<void>;
  refreshDashboard: () => Promise<void>;
  updatePreferences: (patch: Partial<UserPreferences>) => Promise<void>;
  applyTheme: (themePref: ThemePreference, tgScheme?: 'light' | 'dark') => void;
  addSearchHistory: (query: string) => void;
  clearSearchHistory: () => void;
  setActiveQuiz: (session: ActiveQuizSession | null) => void;
  setAnswerForQuestion: (questionId: number, optionId: number) => void;
  setLastQuizResult: (res: LastQuizResult | null) => void;
  pushToast: (type: ToastMessage['type'], message: string) => void;
  removeToast: (id: string) => void;
}

const DEFAULT_PREFS: UserPreferences = {
  uiLanguage: 'uz',
  readingLanguage: 'uz',
  theme: 'system',
  fontSize: 'md',
  dailyGoal: 3,
  notificationsEnabled: true,
};

function loadSavedSearchHistory(): string[] {
  try {
    const raw = localStorage.getItem('constitution_uz_search_history');
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 10) : [];
  } catch {
    return [];
  }
}

export const useAppStore = create<AppState>((set, get) => ({
  initialized: false,
  loading: true,
  error: null,
  isTelegram: isTelegramRuntime(),
  resolvedTheme: 'light',
  user: null,
  preferences: DEFAULT_PREFS,
  admin: null,
  ownerBootstrapped: true,
  overview: null,
  stats: null,
  sections: [],
  continueReading: null,
  recentFavorites: [],
  unreadNotifications: 0,
  searchHistory: loadSavedSearchHistory(),
  activeQuiz: null,
  lastQuizResult: null,
  toasts: [],

  applyTheme: (themePref, tgScheme) => {
    const fallbackScheme = tgScheme || initTelegramWebApp().colorScheme;
    const resolved = themePref === 'system' ? fallbackScheme : themePref;
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', resolved === 'dark');
    }
    try {
      const wa = getWebApp();
      wa?.setHeaderColor?.(resolved === 'dark' ? '#0F2236' : '#FFFFFF');
      wa?.setBackgroundColor?.(resolved === 'dark' ? '#081523' : '#F8FAFC');
    } catch {
      // ignore if unsupported by host client
    }
    set({ resolvedTheme: resolved });
  },

  bootstrap: async () => {
    const tgInfo = initTelegramWebApp();
    const tgHint = getTelegramUserHint();
    const currentUser = get().user;
    set({
      loading: !get().initialized,
      error: null,
      isTelegram: isTelegramRuntime(),
      ...(tgHint && !currentUser
        ? {
            user: {
              id: 0,
              tgId: tgHint.id,
              username: tgHint.username ?? null,
              firstName: tgHint.first_name,
              lastName: tgHint.last_name ?? null,
              photoUrl: tgHint.photo_url ?? null,
              totalPoints: 0,
              articlesReadCount: 0,
              quizzesCompletedCount: 0,
              streakDays: 0,
            },
          }
        : {}),
    });
    try {
      const dash = await apiClient.getDashboard();
      set({
        initialized: true,
        loading: false,
        user: {
          ...dash.user,
          photoUrl: dash.user.photoUrl ?? tgHint?.photo_url ?? null,
        },
        preferences: dash.preferences || DEFAULT_PREFS,
        admin: dash.admin,
        ownerBootstrapped: dash.ownerBootstrapped,
        overview: dash.overview,
        stats: dash.stats,
        sections: dash.sections,
        continueReading: dash.continueReading,
        recentFavorites: dash.recentFavorites,
        unreadNotifications: dash.unreadNotifications,
      });
      get().applyTheme((dash.preferences?.theme as ThemePreference) || 'system', tgInfo.colorScheme);
    } catch (err) {
      set({
        initialized: true,
        loading: false,
        error: err instanceof Error ? err.message : 'Failed to initialize application',
      });
    }
  },

  refreshDashboard: async () => {
    try {
      const dash = await apiClient.getDashboard();
      set({
        user: dash.user,
        preferences: dash.preferences || get().preferences,
        admin: dash.admin,
        stats: dash.stats,
        continueReading: dash.continueReading,
        recentFavorites: dash.recentFavorites,
        unreadNotifications: dash.unreadNotifications,
      });
    } catch {
      // silent refresh error
    }
  },

  updatePreferences: async (patch) => {
    const prev = get().preferences;
    const optimistic = { ...prev, ...patch };
    set({ preferences: optimistic });
    if (patch.theme) {
      get().applyTheme(patch.theme);
    }
    try {
      const res = await apiClient.updatePreferences(patch);
      set({ preferences: res.preferences });
    } catch (err) {
      set({ preferences: prev });
      get().pushToast('error', err instanceof Error ? err.message : 'Failed to save settings');
    }
  },

  addSearchHistory: (query) => {
    const clean = query.trim();
    if (!clean) return;
    const next = [clean, ...get().searchHistory.filter((q) => q !== clean)].slice(0, 10);
    set({ searchHistory: next });
    try {
      localStorage.setItem('constitution_uz_search_history', JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  },

  clearSearchHistory: () => {
    set({ searchHistory: [] });
    try {
      localStorage.removeItem('constitution_uz_search_history');
    } catch {
      // ignore
    }
  },

  setActiveQuiz: (session) => set({ activeQuiz: session }),

  setAnswerForQuestion: (questionId, optionId) =>
    set((state) => {
      if (!state.activeQuiz) return state;
      return {
        activeQuiz: {
          ...state.activeQuiz,
          answers: { ...state.activeQuiz.answers, [questionId]: optionId },
        },
      };
    }),

  setLastQuizResult: (res) => set({ lastQuizResult: res }),

  pushToast: (type, message) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    set((state) => ({ toasts: [...state.toasts, { id, type, message }] }));
    setTimeout(() => {
      get().removeToast(id);
    }, 3500);
  },

  removeToast: (id) =>
    set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
}));

export type { LanguageCode, FontSizePreference };
