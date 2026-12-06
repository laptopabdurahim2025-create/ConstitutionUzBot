import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { AppLayout } from '@/layouts/AppLayout';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ErrorState, Skeleton } from '@/components/ui';
import { useAppStore } from '@/stores/appStore';
import { getWebApp, initTelegramWebApp } from '@/services/telegram';
import { getTranslations } from '@/locales';

const HomePage = lazy(() => import('@/pages/HomePage').then((m) => ({ default: m.HomePage })));
const ConstitutionPage = lazy(() => import('@/pages/ConstitutionPage').then((m) => ({ default: m.ConstitutionPage })));
const SectionsPage = lazy(() => import('@/pages/SectionsPage').then((m) => ({ default: m.SectionsPage })));
const ChaptersPage = lazy(() => import('@/pages/ChaptersPage').then((m) => ({ default: m.ChaptersPage })));
const ArticleListPage = lazy(() => import('@/pages/ArticleListPage').then((m) => ({ default: m.ArticleListPage })));
const ArticleReaderPage = lazy(() => import('@/pages/ArticleReaderPage').then((m) => ({ default: m.ArticleReaderPage })));
const SearchPage = lazy(() => import('@/pages/SearchPage').then((m) => ({ default: m.SearchPage })));
const FavoritesPage = lazy(() => import('@/pages/FavoritesPage').then((m) => ({ default: m.FavoritesPage })));
const HistoryPage = lazy(() => import('@/pages/HistoryPage').then((m) => ({ default: m.HistoryPage })));
const QuizCategoriesPage = lazy(() => import('@/pages/QuizCategoriesPage').then((m) => ({ default: m.QuizCategoriesPage })));
const QuizPlayPage = lazy(() => import('@/pages/QuizPlayPage').then((m) => ({ default: m.QuizPlayPage })));
const QuizResultsPage = lazy(() => import('@/pages/QuizResultsPage').then((m) => ({ default: m.QuizResultsPage })));
const DailyChallengePage = lazy(() => import('@/pages/DailyChallengePage').then((m) => ({ default: m.DailyChallengePage })));
const AchievementsPage = lazy(() => import('@/pages/AchievementsPage').then((m) => ({ default: m.AchievementsPage })));
const LeaderboardPage = lazy(() => import('@/pages/LeaderboardPage').then((m) => ({ default: m.LeaderboardPage })));
const ProfilePage = lazy(() => import('@/pages/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const NotificationsPage = lazy(() => import('@/pages/NotificationsPage').then((m) => ({ default: m.NotificationsPage })));
const SettingsPage = lazy(() => import('@/pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const AboutPage = lazy(() => import('@/pages/AboutPage').then((m) => ({ default: m.AboutPage })));
const HelpPage = lazy(() => import('@/pages/HelpPage').then((m) => ({ default: m.HelpPage })));
const AdminPage = lazy(() => import('@/pages/AdminPage').then((m) => ({ default: m.AdminPage })));

const PageLoader: React.FC = () => (
  <div className="space-y-3 py-2">
    <Skeleton className="h-24" />
    <Skeleton className="h-32" />
  </div>
);

const DeepLinkHandler: React.FC = () => {
  const navigate = useNavigate();
  useEffect(() => {
    const { startParam } = initTelegramWebApp();
    if (!startParam) return;
    const artMatch = startParam.match(/^art_(\d{1,3})$/);
    if (artMatch) {
      navigate(`/article/${artMatch[1]}`, { replace: true });
    } else if (startParam === 'quiz') {
      navigate('/quiz', { replace: true });
    } else if (startParam === 'daily') {
      navigate('/daily', { replace: true });
    } else if (startParam === 'leaderboard') {
      navigate('/leaderboard', { replace: true });
    } else if (startParam === 'profile') {
      navigate('/profile', { replace: true });
    } else if (startParam === 'constitution') {
      navigate('/constitution', { replace: true });
    } else if (startParam === 'help') {
      navigate('/help', { replace: true });
    } else if (startParam === 'about') {
      navigate('/about', { replace: true });
    }
  }, [navigate]);
  return null;
};

const AppRoutes: React.FC = () => {
  const { initialized, error, preferences, bootstrap, applyTheme } = useAppStore();
  const t = getTranslations(preferences.uiLanguage);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    const wa = getWebApp();
    if (!wa?.onEvent) return;
    const onThemeChanged = () => {
      if (preferences.theme === 'system') {
        applyTheme('system', wa.colorScheme === 'dark' ? 'dark' : 'light');
      }
    };
    wa.onEvent('themeChanged', onThemeChanged);
    return () => {
      try {
        wa.offEvent('themeChanged', onThemeChanged);
      } catch {
        // noop
      }
    };
  }, [preferences.theme, applyTheme]);

  if (initialized && error) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-[var(--bg-canvas)]">
        <ErrorState
          title={t.common.errorTitle}
          message={error}
          retryLabel={t.common.retry}
          onRetry={() => bootstrap()}
        />
      </div>
    );
  }

  return (
    <AppLayout>
      <DeepLinkHandler />
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/constitution" element={<ConstitutionPage />} />
          <Route path="/sections" element={<SectionsPage />} />
          <Route path="/chapters" element={<ChaptersPage />} />
          <Route path="/articles" element={<ArticleListPage />} />
          <Route path="/article/:articleNumber" element={<ArticleReaderPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/favorites" element={<FavoritesPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/quiz" element={<QuizCategoriesPage />} />
          <Route path="/quiz/play" element={<QuizPlayPage />} />
          <Route path="/quiz/results" element={<QuizResultsPage />} />
          <Route path="/daily" element={<DailyChallengePage />} />
          <Route path="/achievements" element={<AchievementsPage />} />
          <Route path="/leaderboard" element={<LeaderboardPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/help" element={<HelpPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </AppLayout>
  );
};

export const App: React.FC = () => (
  <ErrorBoundary>
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </MotionConfig>
  </ErrorBoundary>
);

export default App;
