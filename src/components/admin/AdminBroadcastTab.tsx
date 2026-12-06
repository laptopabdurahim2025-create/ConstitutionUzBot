import React, { useEffect, useState } from 'react';
import { Badge, Button, Card, Dialog, Input, Select } from '@/components/ui';
import { apiClient } from '@/services/api';
import { useAppStore } from '@/stores/appStore';
import { formatLocalizedDate, getTranslations } from '@/locales';

interface AnnouncementItem {
  id: number;
  title: string;
  audience: string;
  status: string;
  totalTargets: number;
  successCount: number;
  failureCount: number;
  createdAt: string | number;
}

export const AdminBroadcastTab: React.FC = () => {
  const { preferences, pushToast } = useAppStore();
  const t = getTranslations(preferences.uiLanguage);

  const [title, setTitle] = useState('');
  const [messageHtml, setMessageHtml] = useState('');
  const [audience, setAudience] = useState('all');
  const [previewCount, setPreviewCount] = useState<number | null>(null);
  const [history, setHistory] = useState<AnnouncementItem[]>([]);
  const [sending, setSending] = useState(false);
  const [confirmSend, setConfirmSend] = useState(false);

  const loadHistory = async () => {
    try {
      const res = (await apiClient.adminBroadcast({ action: 'history' })) as { items: AnnouncementItem[] };
      setHistory(res.items);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const handlePreview = async () => {
    try {
      const res = (await apiClient.adminBroadcast({ action: 'preview', audience })) as { targetCount: number };
      setPreviewCount(res.targetCount);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : t.common.errorTitle);
    }
  };

  const handleSendTest = async () => {
    setSending(true);
    try {
      await apiClient.adminBroadcast({ action: 'test', title, messageHtml, audience });
      pushToast('success', 'Test message sent to your Telegram');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : t.common.errorTitle);
    } finally {
      setSending(false);
    }
  };

  const handleSendAll = async () => {
    setSending(true);
    try {
      const res = (await apiClient.adminBroadcast({ action: 'send', title, messageHtml, audience })) as {
        announcement: AnnouncementItem;
      };
      setConfirmSend(false);
      setTitle('');
      setMessageHtml('');
      pushToast('success', `Sent: ${res.announcement.successCount} / ${res.announcement.totalTargets}`);
      loadHistory();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : t.common.errorTitle);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <Input label={t.admin.broadcastTitle} value={title} onChange={(e) => setTitle(e.target.value)} />
        <div className="space-y-1">
          <label className="text-xs font-medium text-[var(--text-secondary)]">{t.admin.broadcastBody}</label>
          <textarea
            rows={5}
            value={messageHtml}
            onChange={(e) => setMessageHtml(e.target.value)}
            className="w-full p-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-sm"
          />
        </div>
        <Select
          label={t.admin.broadcastAudience}
          value={audience}
          onChange={(e) => {
            setAudience(e.target.value);
            setPreviewCount(null);
          }}
          options={[
            { value: 'all', label: t.admin.audienceAll },
            { value: 'active_7d', label: t.admin.audienceActive7d },
            { value: 'admins', label: t.admin.audienceAdmins },
          ]}
        />

        <div className="flex items-center gap-2 flex-wrap pt-1">
          <Button variant="outline" size="sm" onClick={handlePreview}>
            {t.admin.previewTargets}
          </Button>
          <Button variant="secondary" size="sm" loading={sending} onClick={handleSendTest}>
            {t.admin.sendTest}
          </Button>
          <Button variant="primary" size="sm" icon="Send" loading={sending} onClick={() => setConfirmSend(true)}>
            {t.admin.sendBroadcast}
          </Button>
          {previewCount !== null && <Badge variant="blue">Targets: {previewCount}</Badge>}
        </div>
      </Card>

      <div className="space-y-2">
        <h2 className="text-sm font-semibold">Delivery History</h2>
        {history.map((item) => (
          <Card key={item.id} className="flex items-center justify-between py-3">
            <div>
              <p className="text-sm font-semibold">{item.title}</p>
              <p className="text-xs text-[var(--text-muted)]">
                {item.audience} · {formatLocalizedDate(item.createdAt, preferences.uiLanguage)}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="success">OK: {item.successCount}</Badge>
              {item.failureCount > 0 && <Badge variant="danger">Err: {item.failureCount}</Badge>}
            </div>
          </Card>
        ))}
      </div>

      <Dialog
        open={confirmSend}
        onClose={() => setConfirmSend(false)}
        onConfirm={handleSendAll}
        title={t.admin.sendBroadcast}
        description={`Deliver this announcement to selected audience (${audience})?`}
        confirmLabel={t.common.confirm}
        cancelLabel={t.common.cancel}
        loading={sending}
      />
    </div>
  );
};
