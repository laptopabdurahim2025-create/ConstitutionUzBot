import React, { useState } from 'react';
import { AppIcon, type IconName } from './AppIcon';
import { Button } from './primitives';
import { useAppStore } from '@/stores/appStore';

// ---------------- TABS ----------------
export const Tabs: React.FC<{
  tabs: Array<{ id: string; label: string; icon?: IconName }>;
  active: string;
  onChange: (id: string) => void;
}> = ({ tabs, active, onChange }) => (
  <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-subtle)] overflow-x-auto">
    {tabs.map((tab) => {
      const isActive = tab.id === active;
      return (
        <button
          key={tab.id}
          type="button"
          onClick={() => onChange(tab.id)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
            isActive
              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          {tab.icon && <AppIcon name={tab.icon} size="xs" />}
          {tab.label}
        </button>
      );
    })}
  </div>
);

// ---------------- MODAL & DIALOG & DRAWER ----------------
export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, children }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[50] flex items-center justify-center p-4 bg-black/50 backdrop-blur-[2px]">
      <div className="w-full max-w-md rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-[var(--shadow-elevated)] overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-subtle)]">
          <h3 className="text-base font-semibold text-[var(--text-primary)]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <AppIcon name="X" size="sm" />
          </button>
        </div>
        <div className="p-4 max-h-[75vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};

export const Dialog: React.FC<{
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  loading?: boolean;
}> = ({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  loading = false,
}) => (
  <Modal open={open} onClose={onClose} title={title}>
    <p className="text-sm text-[var(--text-secondary)] mb-5">{description}</p>
    <div className="flex justify-end gap-2">
      <Button variant="outline" size="sm" onClick={onClose} disabled={loading}>
        {cancelLabel}
      </Button>
      <Button variant={danger ? 'danger' : 'primary'} size="sm" onClick={onConfirm} loading={loading}>
        {confirmLabel}
      </Button>
    </div>
  </Modal>
);

export const Drawer: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, children }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[40] flex items-end justify-center bg-black/45">
      <div className="w-full max-w-lg rounded-t-2xl bg-[var(--bg-surface)] border-t border-[var(--border-subtle)] shadow-[var(--shadow-elevated)] p-4 safe-bottom max-h-[85vh] overflow-y-auto">
        <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-600 mx-auto mb-3" />
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-base font-semibold">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="p-1.5 rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <AppIcon name="X" size="sm" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};

// ---------------- DROPDOWN & TOOLTIP ----------------
export const Dropdown: React.FC<{
  trigger: React.ReactNode;
  items: Array<{ label: string; icon?: IconName; onClick: () => void; danger?: boolean }>;
}> = ({ trigger, items }) => {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative inline-block">
      <div onClick={() => setOpen((o) => !o)}>{trigger}</div>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute right-0 mt-1.5 z-40 min-w-[180px] rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] shadow-[var(--shadow-elevated)] py-1">
            {items.map((it) => (
              <button
                key={it.label}
                type="button"
                onClick={() => {
                  setOpen(false);
                  it.onClick();
                }}
                className={`w-full flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-left hover:bg-[var(--bg-subtle)] cursor-pointer ${
                  it.danger ? 'text-rose-600' : 'text-[var(--text-primary)]'
                }`}
              >
                {it.icon && <AppIcon name={it.icon} size="xs" />}
                {it.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
};

export const Tooltip: React.FC<{ text: string; children: React.ReactNode }> = ({ text, children }) => (
  <span className="relative group inline-flex items-center">
    {children}
    <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 px-2 py-1 rounded-md bg-[#102A43] text-white text-[11px] whitespace-nowrap shadow z-50">
      {text}
    </span>
  </span>
);

// ---------------- EMPTY, ERROR, TOAST, PAGINATION ----------------
export const EmptyState: React.FC<{
  icon?: IconName;
  title: string;
  description?: string;
  action?: React.ReactNode;
}> = ({ icon = 'BookOpen', title, description, action }) => (
  <div className="flex flex-col items-center justify-center text-center py-10 px-4 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)]/50">
    <div className="w-12 h-12 rounded-2xl bg-[var(--bg-subtle)] flex items-center justify-center text-[#2563EB] mb-3">
      <AppIcon name={icon} size="lg" />
    </div>
    <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-1">{title}</h3>
    {description && <p className="text-xs text-[var(--text-muted)] max-w-xs mb-4">{description}</p>}
    {action}
  </div>
);

export const ErrorState: React.FC<{
  title: string;
  message: string;
  retryLabel?: string;
  onRetry?: () => void;
}> = ({ title, message, retryLabel = 'Retry', onRetry }) => (
  <div className="flex flex-col items-center justify-center text-center py-10 px-4 rounded-2xl border border-rose-500/20 bg-rose-500/5">
    <div className="w-12 h-12 rounded-2xl bg-rose-500/15 flex items-center justify-center text-rose-500 mb-3">
      <AppIcon name="AlertTriangle" size="lg" />
    </div>
    <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-1">{title}</h3>
    <p className="text-xs text-[var(--text-secondary)] max-w-xs mb-4">{message}</p>
    {onRetry && (
      <Button variant="outline" size="sm" icon="RefreshCw" onClick={onRetry}>
        {retryLabel}
      </Button>
    )}
  </div>
);

export const Pagination: React.FC<{
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}> = ({ page, totalPages, onPageChange }) => {
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between gap-2 pt-2">
      <Button
        variant="outline"
        size="sm"
        icon="ChevronLeft"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
      >
        {page > 1 ? String(page - 1) : '—'}
      </Button>
      <span className="text-xs font-medium text-[var(--text-secondary)]">
        {page} / {totalPages}
      </span>
      <Button
        variant="outline"
        size="sm"
        iconRight="ChevronRight"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
      >
        {page < totalPages ? String(page + 1) : '—'}
      </Button>
    </div>
  );
};

export const ToastContainer: React.FC = () => {
  const toasts = useAppStore((s) => s.toasts);
  const removeToast = useAppStore((s) => s.removeToast);
  if (!toasts.length) return null;
  return (
    <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[60] flex flex-col gap-2 w-[92%] max-w-sm pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-medium shadow-[var(--shadow-elevated)] border ${
            t.type === 'error'
              ? 'bg-rose-600 text-white border-rose-500'
              : t.type === 'success'
                ? 'bg-[#102A43] text-white border-[#D4AF62]/50'
                : 'bg-[var(--bg-surface)] text-[var(--text-primary)] border-[var(--border-strong)]'
          }`}
        >
          <span>{t.message}</span>
          <button type="button" onClick={() => removeToast(t.id)} aria-label="Dismiss" className="opacity-70 hover:opacity-100 cursor-pointer">
            <AppIcon name="X" size="xs" />
          </button>
        </div>
      ))}
    </div>
  );
};
