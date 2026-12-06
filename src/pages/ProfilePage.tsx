import React from 'react';
import { useNavigate } from 'react-router-dom';
import { AppIcon, Badge, Card, StatCard, UserAvatar, type IconName } from '@/components/ui';
import { useAppStore } from '@/stores/appStore';
import { formatLocalizedDate, getTranslations } from '@/locales';

export const ProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const { user, stats, admin, preferences, unreadNotifications } = useAppStore();
  const t = getTranslations(preferences.uiLanguage);

  const menuLinks: Array<{ to: string; label: string; icon: IconName; badge?: string | number }> = [
    { to: '/favorites', label: t.home.favorites, icon: 'Heart', badge: stats?.favoritesCount ?? 0 },
    { to: '/history', label: t.home.history, icon: 'Clock', badge: stats?.articlesReadCount ?? 0 },
    { to: '/achievements', label: t.home.achievements, icon: 'Award', badge: `${stats?.unlockedAchievementsCount ?? 0}/${stats?.totalAchievementsCount ?? 9}` },
    { to: '/leaderboard', label: t.home.leaderboard, icon: 'Trophy' },
    { to: '/notifications', label: t.profile.notifications, icon: 'Bell', badge: unreadNotifications || undefined },
    { to: '/settings', label: t.profile.settings, icon: 'Settings' },
    { to: '/help', label: t.profile.help, icon: 'CircleHelp' },
    { to: '/about', label: t.profile.about, icon: 'Info' },
  ];

  return (
    <div className="space-y-4">
      <Card className="flex items-center gap-4">
        <UserAvatar name={user?.firstName || 'User'} photoUrl={user?.photoUrl} size="lg" />
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-base font-bold truncate">
              {user?.firstName} {user?.lastName || ''}
            </h1>
            {admin && <Badge variant="gold">{admin.roleName}</Badge>}
          </div>
          {user?.username && <p className="text-xs text-[var(--text-muted)]">@{user.username}</p>}
          <p className="text-[11px] text-[var(--text-muted)]">
            {t.profile.telegramId}: {user?.tgId || '—'} · {t.profile.memberSince}:{' '}
            {formatLocalizedDate(user?.createdAt, preferences.uiLanguage)}
          </p>
        </div>
      </Card>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <StatCard icon="Sparkles" label="Points" value={stats?.totalPoints ?? 0} accent="gold" />
        <StatCard icon="BookOpen" label={t.home.articles} value={`${stats?.articlesReadCount ?? 0}/155`} accent="blue" />
        <StatCard icon="Brain" label={t.nav.quiz} value={stats?.quizzesCompletedCount ?? 0} accent="turquoise" />
        <StatCard icon="Flame" label="Streak" value={stats?.streakDays ?? 0} accent="navy" />
      </div>

      {admin && (
        <Card
          interactive
          onClick={() => navigate('/admin')}
          className="flex items-center justify-between bg-[#102A43] text-white border-[#D4AF62]/40"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#D4AF62]/20 text-[#D4AF62] flex items-center justify-center">
              <AppIcon name="Shield" size="md" />
            </div>
            <div>
              <p className="text-sm font-semibold">{t.profile.adminPanel}</p>
              <p className="text-xs text-slate-300">{admin.roleName}</p>
            </div>
          </div>
          <AppIcon name="ChevronRight" size="md" />
        </Card>
      )}

      <Card padded={false} className="divide-y divide-[var(--border-subtle)] overflow-hidden">
        {menuLinks.map((item) => (
          <button
            key={item.to}
            type="button"
            onClick={() => navigate(item.to)}
            className="w-full flex items-center justify-between px-4 py-3.5 text-left hover:bg-[var(--bg-subtle)]/60 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-3">
              <AppIcon name={item.icon} size="md" className="text-[#2563EB]" />
              <span className="text-sm font-medium text-[var(--text-primary)]">{item.label}</span>
            </div>
            <div className="flex items-center gap-2">
              {item.badge !== undefined && <Badge variant="neutral">{item.badge}</Badge>}
              <AppIcon name="ChevronRight" size="sm" className="text-[var(--text-muted)]" />
            </div>
          </button>
        ))}
      </Card>
    </div>
  );
};
