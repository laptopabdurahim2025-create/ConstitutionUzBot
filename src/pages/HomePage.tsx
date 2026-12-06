import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ResponsiveContainer, AreaChart, Area, Tooltip as ChartTooltip, XAxis } from 'recharts';
import {
  AppIcon,
  Badge,
  Button,
  Card,
  ProgressBar,
  SearchInput,
  Skeleton,
  StatCard,
  UserAvatar,
} from '@/components/ui';
import { useAppStore } from '@/stores/appStore';
import { getTranslations, pickLocalized, tInterpolate } from '@/locales';
import { hapticImpact } from '@/services/telegram';

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { user, preferences, overview, stats, continueReading, loading } = useAppStore();
  const t = getTranslations(preferences.uiLanguage);
  const [quickQuery, setQuickQuery] = useState('');

  const handleQuickSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickQuery.trim();
    if (!q) return;
    if (/^\d{1,3}$/.test(q) && Number(q) >= 1 && Number(q) <= 155) {
      navigate(`/article/${Number(q)}`);
    } else {
      navigate(`/search?q=${encodeURIComponent(q)}`);
    }
  };

  if (loading && !overview) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-28 w-full" />
        <div className="grid grid-cols-3 gap-2.5">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
        <Skeleton className="h-36 w-full" />
      </div>
    );
  }

  const dailyData = (stats?.recentDaily || []).map((d) => ({
    date: d.activityDate.slice(5),
    articles: d.articlesRead,
    points: d.pointsEarned,
  }));

  return (
    <div className="space-y-5">
      {/* Hero Greeting */}
      <Card className="bg-gradient-to-br from-[#102A43] via-[#153657] to-[#1D4ED8] text-white border-none">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <Badge variant="gold">{t.constitution.verifiedEdition}</Badge>
            <h1 className="text-xl font-bold tracking-tight mt-2">
              {tInterpolate(t.home.welcome, { name: user?.firstName || 'Doʻst' })}
            </h1>
            <p className="text-xs text-slate-200/90">{t.home.subtitle}</p>
          </div>
          <div className="shrink-0">
            {user?.photoUrl ? (
              <UserAvatar name={user.firstName} photoUrl={user.photoUrl} size="md" />
            ) : (
              <div className="w-11 h-11 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center">
                <AppIcon name="Scale" size="lg" className="text-[#D4AF62]" />
              </div>
            )}
          </div>
        </div>

        <form onSubmit={handleQuickSearch} className="mt-4">
          <SearchInput
            value={quickQuery}
            onChange={setQuickQuery}
            placeholder={t.home.quickSearchPlaceholder}
            className="text-[var(--text-primary)]"
          />
        </form>
      </Card>

      {/* Constitution Structure Overview */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">{t.home.overviewTitle}</h2>
          <button
            type="button"
            onClick={() => navigate('/constitution')}
            className="text-xs font-medium text-[#2563EB] inline-flex items-center gap-1 cursor-pointer"
          >
            {t.common.viewAll}
            <AppIcon name="ChevronRight" size="xs" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <StatCard
            icon="Library"
            label={t.home.sections}
            value={overview?.counts.sections ?? 6}
            accent="navy"
          />
          <StatCard
            icon="BookMarked"
            label={t.home.chapters}
            value={overview?.counts.chapters ?? 27}
            accent="blue"
          />
          <StatCard
            icon="FileText"
            label={t.home.articles}
            value={overview?.counts.articles ?? 155}
            accent="gold"
          />
        </div>
      </section>

      {/* Reading Progress & Continue Reading */}
      <Card className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">{t.home.readingProgress}</h2>
            <p className="text-xs text-[var(--text-muted)]">
              {tInterpolate(t.home.readOfTotal, {
                read: stats?.articlesReadCount ?? 0,
                total: stats?.totalArticles ?? 155,
              })}
            </p>
          </div>
          <Badge variant="turquoise">{stats?.readingProgressPct ?? 0}%</Badge>
        </div>
        <ProgressBar value={stats?.articlesReadCount ?? 0} max={stats?.totalArticles ?? 155} color="turquoise" />

        <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-[var(--text-muted)] uppercase tracking-wider">
              {continueReading ? t.home.continueReading : t.home.startReading}
            </p>
            <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
              {continueReading
                ? pickLocalized(continueReading as unknown as Record<string, unknown>, 'title', preferences.readingLanguage)
                : '1-modda'}
            </p>
          </div>
          <Button
            variant="primary"
            size="sm"
            iconRight="ArrowRight"
            onClick={() => {
              hapticImpact('light');
              navigate(`/article/${continueReading?.articleNumber ?? 1}`);
            }}
          >
            {t.common.open}
          </Button>
        </div>
      </Card>

      {/* Daily Challenge Card */}
      <Card className="flex items-center justify-between gap-3 border-[#D4AF62]/35">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-[#D4AF62]/20 text-[#9A7422] dark:text-[#D4AF62] flex items-center justify-center shrink-0">
            <AppIcon name="Flame" size="md" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">{t.home.dailyQuiz}</h2>
            <p className="text-xs text-[var(--text-secondary)]">{t.home.dailyQuizDesc}</p>
          </div>
        </div>
        <Button
          variant={stats?.dailyChallengeCompletedToday ? 'outline' : 'gold'}
          size="sm"
          onClick={() => navigate('/daily')}
        >
          {stats?.dailyChallengeCompletedToday ? t.home.dailyCompleted : t.home.startDaily}
        </Button>
      </Card>

      {/* Quick Navigation Grid */}
      <section className="space-y-2.5">
        <h2 className="text-sm font-semibold text-[var(--text-primary)]">{t.home.quickLinks}</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            { to: '/favorites', label: t.home.favorites, icon: 'Heart' as const, count: stats?.favoritesCount ?? 0 },
            { to: '/history', label: t.home.history, icon: 'Clock' as const, count: stats?.articlesReadCount ?? 0 },
            { to: '/leaderboard', label: t.home.leaderboard, icon: 'Trophy' as const, count: stats?.totalPoints ?? 0 },
            {
              to: '/achievements',
              label: t.home.achievements,
              icon: 'Award' as const,
              count: `${stats?.unlockedAchievementsCount ?? 0}/${stats?.totalAchievementsCount ?? 9}`,
            },
          ].map((item) => (
            <Card key={item.to} interactive onClick={() => navigate(item.to)} className="flex items-center gap-2.5 p-3">
              <div className="w-8 h-8 rounded-lg bg-[var(--bg-subtle)] text-[#2563EB] flex items-center justify-center shrink-0">
                <AppIcon name={item.icon} size="sm" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--text-primary)] truncate">{item.label}</p>
                <p className="text-[11px] text-[var(--text-muted)]">{item.count}</p>
              </div>
            </Card>
          ))}
        </div>
      </section>

      {/* Daily Activity Chart */}
      {dailyData.length > 0 && (
        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">{t.home.recentActivity}</h2>
            <Badge variant="blue">
              <AppIcon name="Flame" size="xs" />
              {tInterpolate(t.common.days, { n: stats?.streakDays ?? 0 })}
            </Badge>
          </div>
          <div className="h-36 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dailyData}>
                <defs>
                  <linearGradient id="actGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2563EB" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#2563EB" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="date" tick={{ fontSize: 10 }} stroke="#94A3B8" />
                <ChartTooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                  labelStyle={{ color: 'var(--text-primary)', fontWeight: 600 }}
                />
                <Area type="monotone" dataKey="points" stroke="#2563EB" strokeWidth={2} fill="url(#actGrad)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}
    </div>
  );
};
