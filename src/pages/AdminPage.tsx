import React, { useEffect, useState } from 'react';
import { Badge, ErrorState, Skeleton, Tabs } from '@/components/ui';
import { AdminOverviewTab } from '@/components/admin/AdminOverviewTab';
import { AdminUsersTab } from '@/components/admin/AdminUsersTab';
import { AdminContentTab } from '@/components/admin/AdminContentTab';
import { AdminBroadcastTab } from '@/components/admin/AdminBroadcastTab';
import { AdminAuditTab } from '@/components/admin/AdminAuditTab';
import { apiClient } from '@/services/api';
import { useAppStore } from '@/stores/appStore';
import { getTranslations } from '@/locales';

export const AdminPage: React.FC = () => {
  const { preferences, admin } = useAppStore();
  const t = getTranslations(preferences.uiLanguage);

  const [tab, setTab] = useState<'overview' | 'users' | 'content' | 'broadcast' | 'audit'>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [overviewData, setOverviewData] = useState<Record<string, unknown> | null>(null);

  const loadOverview = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.adminGetOverview();
      setOverviewData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unauthorized');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (admin) {
      loadOverview();
    } else {
      setLoading(false);
    }
  }, [admin]);

  if (!admin) {
    return (
      <ErrorState
        title="403 — Access Restricted"
        message="Administrator privileges verified via Telegram initData are required to access this panel."
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <h1 className="text-lg font-bold">{t.admin.title}</h1>
        <Badge variant="gold">{admin.roleName}</Badge>
      </div>

      <Tabs
        tabs={[
          { id: 'overview', label: t.admin.tabOverview, icon: 'ChartNoAxesCombined' },
          ...(admin.permissions.includes('users.view') ? [{ id: 'users', label: t.admin.tabUsers, icon: 'Users' as const }] : []),
          ...(admin.permissions.includes('content.view') ? [{ id: 'content', label: t.admin.tabContent, icon: 'FileText' as const }] : []),
          ...(admin.permissions.includes('broadcast.send') ? [{ id: 'broadcast', label: t.admin.tabBroadcast, icon: 'Send' as const }] : []),
          ...(admin.permissions.includes('audit.view') || admin.permissions.includes('reports.manage')
            ? [{ id: 'audit', label: t.admin.tabAudit, icon: 'Database' as const }]
            : []),
        ]}
        active={tab}
        onChange={(id) => setTab(id as typeof tab)}
      />

      {tab === 'overview' && (
        loading ? (
          <Skeleton className="h-64" />
        ) : error || !overviewData ? (
          <ErrorState title={t.common.errorTitle} message={error || t.common.noData} retryLabel={t.common.retry} onRetry={loadOverview} />
        ) : (
          <AdminOverviewTab data={overviewData as unknown as Parameters<typeof AdminOverviewTab>[0]['data']} onRefresh={loadOverview} />
        )
      )}

      {tab === 'users' && <AdminUsersTab />}
      {tab === 'content' && <AdminContentTab />}
      {tab === 'broadcast' && <AdminBroadcastTab />}
      {tab === 'audit' && <AdminAuditTab />}
    </div>
  );
};
