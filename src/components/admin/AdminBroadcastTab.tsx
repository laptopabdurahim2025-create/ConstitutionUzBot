import React, { useEffect, useState } from 'react';
import { AppIcon, Badge, Button, Card, Dialog, Input, SearchInput, Select, UserAvatar } from '@/components/ui';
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

interface UserCandidate {
  id: number;
  tgId: number;
  username: string | null;
  firstName: string;
  lastName: string | null;
  photoUrl?: string | null;
  status: string;
  botBlocked: boolean;
}

export const AdminBroadcastTab: React.FC = () => {
  const { preferences, pushToast } = useAppStore();
  const t = getTranslations(preferences.uiLanguage);

  const [title, setTitle] = useState('');
  const [messageHtml, setMessageHtml] = useState('');
  const [audience, setAudience] = useState<'all' | 'active_7d' | 'admins' | 'single'>('all');
  const [userSearch, setUserSearch] = useState('');
  const [userResults, setUserResults] = useState<UserCandidate[]>([]);
  const [selectedUser, setSelectedUser] = useState<UserCandidate | null>(null);
  const [manualTgId, setManualTgId] = useState('');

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

  useEffect(() => {
    if (audience !== 'single') return;
    let active = true;
    apiClient
      .adminGetUsers({ page: 1, pageSize: 8, search: userSearch.trim() })
      .then((res) => {
        if (active) setUserResults((res as { items: UserCandidate[] }).items || []);
      })
      .catch(() => {
        if (active) setUserResults([]);
      });
    return () => {
      active = false;
    };
  }, [audience, userSearch]);

  const effectiveTargetTgId = selectedUser?.tgId || (manualTgId.trim() ? Number(manualTgId.trim()) : null);

  const handlePreview = async () => {
    try {
      const res = (await apiClient.adminBroadcast({
        action: 'preview',
        audience,
        ...(audience === 'single' ? { targetTgId: effectiveTargetTgId } : {}),
      })) as { targetCount: number };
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
      const res = (await apiClient.adminBroadcast({
        action: 'send',
        title,
        messageHtml,
        audience,
        ...(audience === 'single' ? { targetTgId: effectiveTargetTgId } : {}),
      })) as {
        announcement: AnnouncementItem;
      };
      setConfirmSend(false);
      setTitle('');
      setMessageHtml('');
      setPreviewCount(null);
      pushToast('success', `Sent: ${res.announcement.successCount} / ${res.announcement.totalTargets}`);
      loadHistory();
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : t.common.errorTitle);
    } finally {
      setSending(false);
    }
  };

  const canSend =
    title.trim().length > 0 &&
    messageHtml.trim().length >= 2 &&
    (audience !== 'single' || Boolean(effectiveTargetTgId));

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
            className="w-full p-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[#2563EB]"
          />
        </div>
        <Select
          label={t.admin.broadcastAudience}
          value={audience}
          onChange={(e) => {
            setAudience(e.target.value as typeof audience);
            setPreviewCount(null);
          }}
          options={[
            { value: 'all', label: t.admin.audienceAll },
            { value: 'active_7d', label: t.admin.audienceActive7d },
            { value: 'admins', label: t.admin.audienceAdmins },
            { value: 'single', label: t.admin.audienceSingle },
          ]}
        />

        {audience === 'single' && (
          <div className="space-y-2.5 p-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)]">
            {selectedUser ? (
              <div className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[var(--bg-surface)] border border-[#2563EB]/40">
                <div className="flex items-center gap-2.5 min-w-0">
                  <UserAvatar name={selectedUser.firstName} photoUrl={selectedUser.photoUrl} size="sm" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                      {t.admin.selectedRecipient}: {selectedUser.firstName} {selectedUser.lastName || ''}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {selectedUser.username ? `@${selectedUser.username} · ` : ''}ID: {selectedUser.tgId}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedUser(null);
                    setPreviewCount(null);
                  }}
                  aria-label="Clear recipient"
                  className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                >
                  <AppIcon name="X" size="sm" />
                </button>
              </div>
            ) : (
              <>
                <SearchInput
                  value={userSearch}
                  onChange={setUserSearch}
                  placeholder={t.admin.selectUserPlaceholder}
                />
                {userResults.length > 0 && (
                  <div className="max-h-44 overflow-y-auto divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                    {userResults.map((u) => (
                      <button
                        key={u.tgId}
                        type="button"
                        onClick={() => {
                          setSelectedUser(u);
                          setManualTgId(String(u.tgId));
                          setPreviewCount(null);
                        }}
                        className="w-full px-3 py-2 text-left hover:bg-[var(--bg-subtle)] flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <UserAvatar name={u.firstName} photoUrl={u.photoUrl} size="sm" />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                              {u.firstName} {u.lastName || ''}
                            </p>
                            <p className="text-[11px] text-[var(--text-muted)]">
                              {u.username ? `@${u.username} · ` : ''}ID: {u.tgId}
                            </p>
                          </div>
                        </div>
                        <Badge variant={u.status === 'active' && !u.botBlocked ? 'success' : 'danger'}>
                          {u.botBlocked ? 'Blocked bot' : u.status}
                        </Badge>
                      </button>
                    ))}
                  </div>
                )}
                <Input
                  label="Telegram ID"
                  type="number"
                  value={manualTgId}
                  onChange={(e) => {
                    setManualTgId(e.target.value);
                    setPreviewCount(null);
                  }}
                  placeholder="1323217434"
                />
              </>
            )}
          </div>
        )}

        <div className="flex items-center gap-2 flex-wrap pt-1">
          <Button variant="outline" size="sm" onClick={handlePreview}>
            {t.admin.previewTargets}
          </Button>
          <Button variant="secondary" size="sm" loading={sending} onClick={handleSendTest}>
            {t.admin.sendTest}
          </Button>
          <Button
            variant="primary"
            size="sm"
            icon="Send"
            disabled={!canSend}
            loading={sending}
            onClick={() => setConfirmSend(true)}
          >
            {t.admin.sendBroadcast}
          </Button>
          {previewCount !== null && <Badge variant="blue">Targets: {previewCount}</Badge>}
        </div>
      </Card>

      <div className="space-y-2">
        <h2 className="text-sm font-semibold">Delivery History</h2>
        {history.map((item) => (
          <Card key={item.id} className="flex items-center justify-between py-3">
            <div className="min-w-0">
              <p className="text-sm font-semibold truncate">{item.title}</p>
              <p className="text-xs text-[var(--text-muted)]">
                {item.audience} · {formatLocalizedDate(item.createdAt, preferences.uiLanguage)}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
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
        description={
          audience === 'single'
            ? `Send this message directly to Telegram ID ${effectiveTargetTgId}?`
            : `Deliver this announcement to selected audience (${audience})?`
        }
        confirmLabel={t.common.confirm}
        cancelLabel={t.common.cancel}
        loading={sending}
      />
    </div>
  );
};
