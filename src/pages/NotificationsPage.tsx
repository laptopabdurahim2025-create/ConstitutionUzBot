import React, { useEffect, useState } from 'react';
import { Badge, Button, Card, EmptyState, Skeleton } from '@/components/ui';
import { apiClient } from '@/services/api';
import { useAppStore } from '@/stores/appStore';
import { formatLocalizedDate, getTranslations, pickLocalized } from '@/locales';
import type { NotificationItem } from '@/types';

export const NotificationsPage: React.FC = () => {
  const { preferences, refreshDashboard } = useAppStore();
  const t = getTranslations(preferences.uiLanguage);
  const lang = preferences.uiLanguage;

  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<NotificationItem[]>([]);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiClient.getNotifications('list');
      setItems(res.items);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const markAllRead = async () => {
    const res = await apiClient.getNotifications('mark_read');
    setItems(res.items);
    refreshDashboard();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-lg font-bold">{t.notifications.title}</h1>
        {items.some((n) => !n.isRead) && (
          <Button variant="outline" size="sm" icon="Check" onClick={markAllRead}>
            {t.notifications.markAllRead}
          </Button>
        )}
      </div>

      {loading ? (
        <Skeleton className="h-40" />
      ) : items.length === 0 ? (
        <EmptyState icon="Bell" title={t.notifications.empty} />
      ) : (
        <div className="space-y-2.5">
          {items.map((n) => (
            <Card key={n.id} className={!n.isRead ? 'border-[#2563EB]/40' : ''}>
              <div className="flex items-start justify-between gap-2 mb-1">
                <h2 className="text-sm font-semibold">
                  {pickLocalized(n as unknown as Record<string, unknown>, 'title', lang)}
                </h2>
                {!n.isRead && <Badge variant="blue">New</Badge>}
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                {pickLocalized(n as unknown as Record<string, unknown>, 'body', lang)}
              </p>
              <p className="text-[11px] text-[var(--text-muted)] mt-2">{formatLocalizedDate(n.createdAt, lang)}</p>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
