import React, { useEffect, useState } from 'react';
import { Badge, Button, Card, DataTable, Pagination, Skeleton, Tabs } from '@/components/ui';
import { apiClient } from '@/services/api';
import { useAppStore } from '@/stores/appStore';
import { formatLocalizedDate, getTranslations } from '@/locales';

interface AuditRow {
  id: number;
  actorTgId: number;
  actorRole: string;
  action: string;
  targetEntity: string;
  targetId: string | null;
  success: boolean;
  createdAt: string | number;
}

interface ReportRow {
  id: number;
  userId: number;
  articleId: number | null;
  reportType: string;
  message: string;
  status: string;
  createdAt: string | number;
}

export const AdminAuditTab: React.FC = () => {
  const { preferences, pushToast } = useAppStore();
  const t = getTranslations(preferences.uiLanguage);

  const [subTab, setSubTab] = useState<'logs' | 'reports'>('logs');
  const [logs, setLogs] = useState<AuditRow[]>([]);
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  const loadData = async (mode = subTab, p = page) => {
    setLoading(true);
    try {
      if (mode === 'logs') {
        const res = (await apiClient.adminGetAuditLogs({ action: 'logs', page: p, pageSize: 20 })) as {
          items: AuditRow[];
          totalPages: number;
        };
        setLogs(res.items);
        setTotalPages(res.totalPages);
      } else {
        const res = (await apiClient.adminGetAuditLogs({ action: 'reports', page: p, pageSize: 20 })) as {
          items: ReportRow[];
        };
        setReports(res.items);
      }
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : t.common.errorTitle);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData(subTab, 1);
  }, [subTab]);

  const resolveReport = async (reportId: number, status: 'resolved' | 'dismissed') => {
    try {
      await apiClient.adminGetAuditLogs({ action: 'resolve_report', reportId, status });
      pushToast('success', t.settings.saved);
      loadData('reports', page);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : t.common.errorTitle);
    }
  };

  return (
    <div className="space-y-3">
      <Tabs
        tabs={[
          { id: 'logs', label: t.admin.auditLogs, icon: 'Database' },
          { id: 'reports', label: t.admin.userReports, icon: 'AlertTriangle' },
        ]}
        active={subTab}
        onChange={(id) => {
          setSubTab(id as 'logs' | 'reports');
          setPage(1);
        }}
      />

      {loading ? (
        <Skeleton className="h-48" />
      ) : subTab === 'logs' ? (
        <>
          <DataTable
            rows={logs}
            columns={[
              { key: 'action', header: 'Action', render: (r) => <span className="font-mono">{r.action}</span> },
              { key: 'actor', header: 'Actor', render: (r) => `${r.actorTgId} (${r.actorRole})` },
              { key: 'target', header: 'Target', render: (r) => `${r.targetEntity}:${r.targetId || '-'}` },
              {
                key: 'date',
                header: 'Time',
                render: (r) => formatLocalizedDate(r.createdAt, preferences.uiLanguage),
              },
            ]}
          />
          <Pagination
            page={page}
            totalPages={totalPages}
            onPageChange={(p) => {
              setPage(p);
              loadData('logs', p);
            }}
          />
        </>
      ) : (
        <div className="space-y-2.5">
          {reports.map((rep) => (
            <Card key={rep.id} className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Badge variant={rep.status === 'open' ? 'warning' : 'success'}>{rep.status}</Badge>
                <span className="text-[11px] text-[var(--text-muted)]">{rep.reportType}</span>
              </div>
              <p className="text-xs text-[var(--text-primary)]">{rep.message}</p>
              {rep.status === 'open' && (
                <div className="flex gap-2">
                  <Button variant="primary" size="sm" onClick={() => resolveReport(rep.id, 'resolved')}>
                    {t.admin.resolve}
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => resolveReport(rep.id, 'dismissed')}>
                    Dismiss
                  </Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
