import React, { useEffect, useState } from 'react';
import {
  AppIcon,
  Badge,
  Button,
  DataTable,
  Dialog,
  IconButton,
  Input,
  Modal,
  Pagination,
  SearchInput,
  Select,
  Skeleton,
  UserAvatar,
} from '@/components/ui';
import { apiClient } from '@/services/api';
import { openTelegramUserProfile } from '@/services/telegram';
import { useAppStore } from '@/stores/appStore';
import { formatLocalizedDate, getTranslations } from '@/locales';

interface AdminUserRow {
  id: number;
  tgId: number;
  username: string | null;
  firstName: string;
  lastName: string | null;
  photoUrl?: string | null;
  status: 'active' | 'blocked';
  totalPoints: number;
  articlesReadCount: number;
  quizzesCompletedCount: number;
  favoritesCount: number;
  createdAt: string | number;
  lastActiveAt: string | number;
  adminRole: { roleCode: string; isProtectedOwner: boolean } | null;
}

export const AdminUsersTab: React.FC = () => {
  const { preferences, admin, pushToast } = useAppStore();
  const t = getTranslations(preferences.uiLanguage);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [items, setItems] = useState<AdminUserRow[]>([]);
  const [roles, setRoles] = useState<Array<{ code: string; name: string }>>([]);
  const [loading, setLoading] = useState(true);

  const [selected, setSelected] = useState<AdminUserRow | null>(null);
  const [detailData, setDetailData] = useState<Record<string, unknown> | null>(null);
  const [roleSelection, setRoleSelection] = useState('');
  const [confirmBlockUser, setConfirmBlockUser] = useState<AdminUserRow | null>(null);
  const [directMsgTitle, setDirectMsgTitle] = useState('');
  const [directMsgBody, setDirectMsgBody] = useState('');
  const [mutating, setMutating] = useState(false);

  const loadUsers = async (p = page, q = search, st = statusFilter) => {
    setLoading(true);
    try {
      const res = (await apiClient.adminGetUsers({ page: p, pageSize: 15, search: q, status: st })) as {
        items: AdminUserRow[];
        totalPages: number;
        roles: Array<{ code: string; name: string }>;
      };
      setItems(res.items);
      setTotalPages(res.totalPages);
      setRoles(res.roles);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : t.common.errorTitle);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers(1, '', '');
  }, []);

  const openUserDetail = async (u: AdminUserRow) => {
    setSelected(u);
    setRoleSelection(u.adminRole?.roleCode || '');
    try {
      const detail = (await apiClient.adminGetUsers({ action: 'detail', userId: u.id })) as Record<string, unknown> & {
        user?: { photoUrl?: string | null };
      };
      setDetailData(detail);
      if (detail?.user?.photoUrl) {
        setSelected((prev) => (prev ? { ...prev, photoUrl: detail.user?.photoUrl ?? prev.photoUrl } : prev));
        setItems((prev) =>
          prev.map((row) => (row.id === u.id ? { ...row, photoUrl: detail.user?.photoUrl ?? row.photoUrl } : row)),
        );
      }
    } catch {
      setDetailData(null);
    }
  };

  const handleToggleBlock = async (u: AdminUserRow) => {
    setMutating(true);
    try {
      await apiClient.adminUpdateUser({
        action: 'set_status',
        targetTgId: u.tgId,
        status: u.status === 'active' ? 'blocked' : 'active',
      });
      setConfirmBlockUser(null);
      setSelected(null);
      pushToast('success', t.settings.saved);
      loadUsers(page, search, statusFilter);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : t.common.errorTitle);
    } finally {
      setMutating(false);
    }
  };

  const handleAssignRole = async () => {
    if (!selected) return;
    setMutating(true);
    try {
      await apiClient.adminUpdateUser({
        action: 'set_role',
        targetTgId: selected.tgId,
        roleCode: roleSelection || null,
      });
      setSelected(null);
      pushToast('success', t.settings.saved);
      loadUsers(page, search, statusFilter);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : t.common.errorTitle);
    } finally {
      setMutating(false);
    }
  };

  const canBlock = admin?.permissions.includes('users.block');
  const canAssignRoles = admin?.permissions.includes('users.roles');
  const canBroadcast = admin?.permissions.includes('broadcast.send');

  const handleSendDirect = async () => {
    if (!selected || !directMsgBody.trim()) return;
    setMutating(true);
    try {
      const res = (await apiClient.adminBroadcast({
        action: 'send',
        audience: 'single',
        targetTgId: selected.tgId,
        title: directMsgTitle.trim() || 'Constitution UZ',
        messageHtml: directMsgBody.trim(),
      })) as { announcement: { successCount: number; failureCount: number } };
      setDirectMsgTitle('');
      setDirectMsgBody('');
      if (res.announcement.successCount > 0) {
        pushToast('success', 'Message delivered');
      } else {
        pushToast('error', 'Failed to deliver message');
      }
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : t.common.errorTitle);
    } finally {
      setMutating(false);
    }
  };

  const handleOpenTelegramProfile = async (tgId: number, username?: string | null) => {
    const mode = openTelegramUserProfile(tgId, username);
    if (mode === 'tg_scheme' && !username) {
      // Also quietly send clickable tg://user mention link to admin's bot chat as guaranteed fallback
      try {
        await apiClient.adminUpdateUser({ action: 'send_profile_link', targetTgId: tgId });
        pushToast('info', t.admin.profileLinkFallback);
      } catch {
        // ignore if bot chat unavailable
      }
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="flex-1">
          <SearchInput
            value={search}
            onChange={(val) => {
              setSearch(val);
              setPage(1);
              loadUsers(1, val, statusFilter);
            }}
            placeholder={t.admin.searchUsersPlaceholder}
          />
        </div>
        <Select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
            loadUsers(1, search, e.target.value);
          }}
          options={[
            { value: '', label: t.common.all },
            { value: 'active', label: 'Active' },
            { value: 'blocked', label: 'Blocked' },
          ]}
        />
      </div>

      {loading ? (
        <Skeleton className="h-52" />
      ) : (
        <>
          <DataTable
            rows={items}
            onRowClick={openUserDetail}
            columns={[
              {
                key: 'user',
                header: 'User',
                render: (u) => (
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenTelegramProfile(u.tgId, u.username);
                      }}
                      className="flex items-center gap-2.5 text-left group cursor-pointer"
                      title={t.admin.openTelegramProfile}
                    >
                      <UserAvatar name={u.firstName} photoUrl={u.photoUrl} size="sm" />
                      <div>
                        <p className="font-semibold text-[#2563EB] group-hover:underline inline-flex items-center gap-1">
                          {u.firstName}
                          <AppIcon name="ExternalLink" size="xs" />
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          {u.username ? `@${u.username}` : t.admin.noUsername} · {u.tgId}
                        </p>
                      </div>
                    </button>
                  </div>
                ),
              },
              {
                key: 'activity',
                header: 'Stats',
                render: (u) => (
                  <span className="text-[11px]">
                    {u.articlesReadCount} art · {u.quizzesCompletedCount} quiz · {u.favoritesCount} fav
                  </span>
                ),
              },
              {
                key: 'role',
                header: 'Role',
                render: (u) =>
                  u.adminRole ? (
                    <Badge variant="gold">
                      {u.adminRole.isProtectedOwner ? t.admin.protectedOwner : u.adminRole.roleCode}
                    </Badge>
                  ) : (
                    <Badge variant="neutral">User</Badge>
                  ),
              },
              {
                key: 'status',
                header: 'Status',
                render: (u) => (
                  <div className="flex items-center gap-1.5">
                    <Badge variant={u.status === 'active' ? 'success' : 'danger'}>{u.status}</Badge>
                    <IconButton
                      icon="ExternalLink"
                      label={t.admin.openTelegramProfile}
                      size="sm"
                      variant="ghost"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenTelegramProfile(u.tgId, u.username);
                      }}
                    />
                  </div>
                ),
              },
            ]}
          />
          <Pagination
            page={page}
            totalPages={totalPages}
            onPageChange={(p) => {
              setPage(p);
              loadUsers(p, search, statusFilter);
            }}
          />
        </>
      )}

      {/* User Detail Modal */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `${selected.firstName} (${selected.tgId})` : ''}
      >
        {selected && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => handleOpenTelegramProfile(selected.tgId, selected.username)}
                className="flex items-center gap-3 min-w-0 text-left group cursor-pointer"
              >
                <UserAvatar name={selected.firstName} photoUrl={selected.photoUrl} size="lg" />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#2563EB] group-hover:underline truncate inline-flex items-center gap-1">
                    {selected.firstName} {selected.lastName || ''}
                    <AppIcon name="ExternalLink" size="xs" />
                  </p>
                  <p className="text-xs text-[var(--text-muted)]">
                    {selected.username ? `@${selected.username}` : t.admin.noUsername} · ID: {selected.tgId}
                  </p>
                </div>
              </button>
              <Button
                variant="outline"
                size="sm"
                icon="ExternalLink"
                onClick={() => handleOpenTelegramProfile(selected.tgId, selected.username)}
              >
                Telegram
              </Button>
            </div>

            <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-[var(--bg-subtle)]">
              <div>
                <span className="text-[var(--text-muted)]">Joined:</span>{' '}
                <strong>{formatLocalizedDate(selected.createdAt, preferences.uiLanguage)}</strong>
              </div>
              <div>
                <span className="text-[var(--text-muted)]">Last active:</span>{' '}
                <strong>{formatLocalizedDate(selected.lastActiveAt, preferences.uiLanguage)}</strong>
              </div>
              <div>
                <span className="text-[var(--text-muted)]">Points:</span> <strong>{selected.totalPoints}</strong>
              </div>
              <div>
                <span className="text-[var(--text-muted)]">Favorites:</span> <strong>{selected.favoritesCount}</strong>
              </div>
            </div>

            {detailData && Array.isArray(detailData.recentAttempts) && (
              <div>
                <p className="font-semibold mb-1">Recent Quizzes: {(detailData.recentAttempts as unknown[]).length}</p>
              </div>
            )}

            {canAssignRoles && !selected.adminRole?.isProtectedOwner && (
              <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                <Select
                  label={t.admin.assignRole}
                  value={roleSelection}
                  onChange={(e) => setRoleSelection(e.target.value)}
                  options={[
                    { value: '', label: 'Standard User (No Admin Role)' },
                    ...roles.map((r) => ({ value: r.code, label: r.name })),
                  ]}
                />
                <Button variant="primary" size="sm" loading={mutating} onClick={handleAssignRole}>
                  {t.common.save}
                </Button>
              </div>
            )}

            {canBroadcast && (
              <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
                <p className="font-semibold text-[var(--text-primary)]">{t.admin.sendDirectMessage}</p>
                <Input
                  value={directMsgTitle}
                  onChange={(e) => setDirectMsgTitle(e.target.value)}
                  placeholder={t.admin.broadcastTitle}
                />
                <textarea
                  rows={3}
                  value={directMsgBody}
                  onChange={(e) => setDirectMsgBody(e.target.value)}
                  placeholder={t.admin.broadcastBody}
                  className="w-full p-2.5 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[#2563EB]"
                />
                <Button
                  variant="primary"
                  size="sm"
                  icon="Send"
                  disabled={directMsgBody.trim().length < 2}
                  loading={mutating}
                  onClick={handleSendDirect}
                >
                  {t.admin.sendDirectMessage}
                </Button>
              </div>
            )}

            {canBlock && !selected.adminRole?.isProtectedOwner && (
              <div className="pt-2 border-t border-[var(--border-subtle)] flex justify-end">
                <Button
                  variant={selected.status === 'active' ? 'danger' : 'primary'}
                  size="sm"
                  onClick={() => setConfirmBlockUser(selected)}
                >
                  {selected.status === 'active' ? t.admin.blockUser : t.admin.unblockUser}
                </Button>
              </div>
            )}
          </div>
        )}
      </Modal>

      <Dialog
        open={Boolean(confirmBlockUser)}
        onClose={() => setConfirmBlockUser(null)}
        onConfirm={() => confirmBlockUser && handleToggleBlock(confirmBlockUser)}
        title={confirmBlockUser?.status === 'active' ? t.admin.blockUser : t.admin.unblockUser}
        description={t.admin.confirmBlock}
        confirmLabel={t.common.confirm}
        cancelLabel={t.common.cancel}
        danger={confirmBlockUser?.status === 'active'}
        loading={mutating}
      />
    </div>
  );
};
