import React, { useState } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, Tooltip } from 'recharts';
import { AppIcon, Badge, Button, Card, DataTable, Input, StatCard, UserAvatar } from '@/components/ui';
import { apiClient } from '@/services/api';
import { openUserTelegramProfileWithFallback } from '@/lib/adminProfileLink';
import { useAppStore } from '@/stores/appStore';
import { formatLocalizedDate, getTranslations } from '@/locales';

interface OverviewData {
  metrics: {
    totalUsers: number;
    newUsersToday: number;
    activeUsers7d: number;
    dailyActiveUsers: number;
    totalArticles: number;
    totalQuizzes: number;
    totalQuestions: number;
    totalQuizAttempts: number;
    totalFavorites: number;
    openReports: number;
  };
  recentUsers: Array<{
    id: number;
    tgId: number;
    username: string | null;
    firstName: string;
    photoUrl?: string | null;
    status: string;
    totalPoints: number;
    createdAt: string | number;
  }>;
  dailySeries: Array<{ date: string; dau: number; articlesRead: number; quizzesCompleted: number }>;
  contentSource?: { version: string; articleCount: number; checksum: string; status: string } | null;
  miniAppUrl?: string | null;
}

export const AdminOverviewTab: React.FC<{ data: OverviewData; onRefresh: () => void }> = ({ data, onRefresh }) => {
  const { preferences, admin, pushToast } = useAppStore();
  const t = getTranslations(preferences.uiLanguage);
  const [miniAppUrl, setMiniAppUrl] = useState(data.miniAppUrl || '');
  const [savingUrl, setSavingUrl] = useState(false);

  const canManageSettings = admin?.permissions.includes('settings.manage');

  const saveMiniAppUrl = async () => {
    setSavingUrl(true);
    try {
      await apiClient.adminManageContent({ entity: 'setting', action: 'set_mini_app_url', url: miniAppUrl.trim() });
      pushToast('success', t.settings.saved);
      onRefresh();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : t.common.errorTitle);
    } finally {
      setSavingUrl(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <StatCard icon="Users" label={t.admin.totalUsers} value={data.metrics.totalUsers} accent="navy" />
        <StatCard icon="User" label={t.admin.newToday} value={data.metrics.newUsersToday} accent="turquoise" />
        <StatCard icon="Activity" label={t.admin.dau} value={data.metrics.dailyActiveUsers} accent="blue" />
        <StatCard icon="Brain" label={t.admin.totalAttempts} value={data.metrics.totalQuizAttempts} accent="gold" />
        <StatCard icon="FileText" label={t.home.articles} value={data.metrics.totalArticles} accent="blue" />
        <StatCard icon="Heart" label={t.admin.totalFavorites} value={data.metrics.totalFavorites} accent="gold" />
        <StatCard icon="Users" label={t.admin.active7d} value={data.metrics.activeUsers7d} accent="turquoise" />
        <StatCard icon="AlertTriangle" label={t.admin.openReports} value={data.metrics.openReports} accent="navy" />
      </div>

      {data.dailySeries.length > 0 && (
        <Card className="space-y-3">
          <h2 className="text-sm font-semibold">{t.home.recentActivity}</h2>
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.dailySeries.map((d) => ({ ...d, label: d.date.slice(5) }))}>
                <XAxis dataKey="label" tick={{ fontSize: 10 }} stroke="#94A3B8" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                  labelStyle={{ color: 'var(--text-primary)', fontWeight: 600 }}
                />
                <Bar dataKey="dau" name="DAU" fill="#37BFC0" radius={[4, 4, 0, 0]} />
                <Bar dataKey="articlesRead" name="Articles" fill="#2563EB" radius={[4, 4, 0, 0]} />
                <Bar dataKey="quizzesCompleted" name="Quizzes" fill="#D4AF62" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {data.contentSource && (
        <Card className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">Constitution Dataset</h2>
            <Badge variant="success">{data.contentSource.status.toUpperCase()}</Badge>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">{data.contentSource.version}</p>
          <p className="text-[11px] font-mono text-[var(--text-muted)] break-all">
            Articles: {data.contentSource.articleCount} | SHA-256: {data.contentSource.checksum.slice(0, 24)}...
          </p>
        </Card>
      )}

      {canManageSettings && (
        <Card className="space-y-3">
          <h2 className="text-sm font-semibold">Telegram Mini App URL (Bot Inline Launchers)</h2>
          <div className="flex gap-2">
            <div className="flex-1">
              <Input
                value={miniAppUrl}
                onChange={(e) => setMiniAppUrl(e.target.value)}
                placeholder="https://app12345.tgcloud.ai"
              />
            </div>
            <Button variant="primary" loading={savingUrl} onClick={saveMiniAppUrl}>
              {t.common.save}
            </Button>
          </div>
        </Card>
      )}

      <Card className="space-y-3">
        <h2 className="text-sm font-semibold">Recent Registrations</h2>
        <DataTable
          rows={data.recentUsers}
          onRowClick={(u) => openUserTelegramProfileWithFallback({ tgId: u.tgId, username: u.username }, pushToast, t)}
          columns={[
            {
              key: 'name',
              header: 'User',
              render: (u) => (
                <div className="flex items-center gap-2">
                  <UserAvatar name={u.firstName} photoUrl={u.photoUrl} size="sm" />
                  <span className="font-medium text-[#2563EB] inline-flex items-center gap-1">
                    {`${u.firstName}${u.username ? ` (@${u.username})` : ''}`}
                    <AppIcon name="ExternalLink" size="xs" />
                  </span>
                </div>
              ),
            },
            { key: 'tgId', header: 'TG ID', render: (u) => <span className="font-mono">{u.tgId}</span> },
            {
              key: 'status',
              header: 'Status',
              render: (u) => <Badge variant={u.status === 'active' ? 'success' : 'danger'}>{u.status}</Badge>,
            },
            { key: 'date', header: 'Joined', render: (u) => formatLocalizedDate(u.createdAt, preferences.uiLanguage) },
          ]}
        />
      </Card>
    </div>
  );
};
