import React, { useState } from 'react';
import { AppIcon, type IconName } from './AppIcon';
import { Badge, Card } from './primitives';
import { pickLocalized } from '@/locales';
import type { ConstitutionArticle, LanguageCode, QuizCategory } from '@/types';

// ---------------- STAT CARD ----------------
export const StatCard: React.FC<{
  icon: IconName;
  label: string;
  value: string | number;
  accent?: 'blue' | 'gold' | 'turquoise' | 'navy';
  sub?: string;
}> = ({ icon, label, value, accent = 'blue', sub }) => {
  const accentCls: Record<string, string> = {
    blue: 'bg-[#2563EB]/10 text-[#2563EB]',
    gold: 'bg-[#D4AF62]/20 text-[#9A7422] dark:text-[#D4AF62]',
    turquoise: 'bg-[#37BFC0]/15 text-[#178283] dark:text-[#37BFC0]',
    navy: 'bg-[#102A43]/10 text-[#102A43] dark:bg-slate-700 dark:text-slate-100',
  };
  return (
    <Card className="flex items-start gap-3">
      <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${accentCls[accent]}`}>
        <AppIcon name={icon} size="md" />
      </div>
      <div className="min-w-0">
        <p className="text-xs text-[var(--text-muted)] truncate">{label}</p>
        <p className="text-lg font-bold text-[var(--text-primary)] leading-tight mt-0.5">{value}</p>
        {sub && <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">{sub}</p>}
      </div>
    </Card>
  );
};

// ---------------- ARTICLE CARD ----------------
export const ArticleCard: React.FC<{
  article: ConstitutionArticle;
  lang: LanguageCode;
  onClick: () => void;
  highlight?: string;
  badgeText?: string;
}> = ({ article, lang, onClick, highlight, badgeText }) => {
  const title = pickLocalized(article as unknown as Record<string, unknown>, 'title', lang);
  const body = pickLocalized(article as unknown as Record<string, unknown>, 'body', lang);
  const excerpt = body.replace(/\s+/g, ' ').slice(0, 145);

  const renderExcerpt = () => {
    if (!highlight || highlight.trim().length < 2) return `${excerpt}...`;
    const q = highlight.trim();
    const idx = excerpt.toLowerCase().indexOf(q.toLowerCase());
    if (idx === -1) return `${excerpt}...`;
    return (
      <>
        {excerpt.slice(0, idx)}
        <mark className="bg-[#D4AF62]/35 text-inherit rounded px-0.5">{excerpt.slice(idx, idx + q.length)}</mark>
        {excerpt.slice(idx + q.length)}...
      </>
    );
  };

  return (
    <Card interactive onClick={onClick} className="flex items-start justify-between gap-3">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 mb-1 flex-wrap">
          <Badge variant="blue">{title}</Badge>
          {article.amendmentNote && <Badge variant="gold">2026</Badge>}
          {badgeText && <Badge variant="turquoise">{badgeText}</Badge>}
        </div>
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed line-clamp-2">{renderExcerpt()}</p>
      </div>
      <AppIcon name="ChevronRight" size="md" className="text-[var(--text-muted)] mt-1" />
    </Card>
  );
};

// ---------------- QUIZ CARD ----------------
export const QuizCard: React.FC<{
  quiz: QuizCategory;
  lang: LanguageCode;
  onStart: () => void;
  startLabel: string;
}> = ({ quiz, lang, onStart, startLabel }) => {
  const title = pickLocalized(quiz as unknown as Record<string, unknown>, 'title', lang);
  const desc = pickLocalized(quiz as unknown as Record<string, unknown>, 'description', lang);
  const diffBadge = quiz.difficulty === 'hard' ? 'danger' : quiz.difficulty === 'medium' ? 'warning' : 'success';

  return (
    <Card interactive onClick={onStart} className="flex flex-col justify-between gap-3">
      <div>
        <div className="flex items-center justify-between gap-2 mb-2">
          <Badge variant={diffBadge}>{quiz.difficulty.toUpperCase()}</Badge>
          <span className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)]">
            <AppIcon name="Clock" size="xs" />
            {Math.round(quiz.timeLimitSeconds / 60)}m
          </span>
        </div>
        <h3 className="text-sm font-semibold text-[var(--text-primary)] mb-1">{title}</h3>
        <p className="text-xs text-[var(--text-secondary)] line-clamp-2">{desc}</p>
      </div>
      <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)] text-xs font-medium text-[#2563EB]">
        <span>{startLabel}</span>
        <AppIcon name="ArrowRight" size="sm" />
      </div>
    </Card>
  );
};

// ---------------- USER AVATAR ----------------
export const UserAvatar: React.FC<{
  name: string;
  photoUrl?: string | null;
  size?: 'sm' | 'md' | 'lg';
}> = ({ name, photoUrl, size = 'md' }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const initials = (name || 'U')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
  const sizeCls = size === 'sm' ? 'w-8 h-8 text-xs' : size === 'lg' ? 'w-14 h-14 text-lg' : 'w-10 h-10 text-sm';

  if (photoUrl && !imgFailed) {
    return (
      <img
        src={photoUrl}
        alt={name}
        onError={() => setImgFailed(true)}
        className={`${sizeCls} rounded-full object-cover shrink-0 ring-2 ring-[#D4AF62]/50 bg-[#102A43]`}
      />
    );
  }

  return (
    <div
      className={`${sizeCls} rounded-full bg-gradient-to-br from-[#102A43] to-[#2563EB] text-white font-semibold flex items-center justify-center shrink-0 ring-2 ring-[#D4AF62]/40`}
    >
      {initials || 'U'}
    </div>
  );
};

// ---------------- DATA TABLE ----------------
export interface ColumnDef<T> {
  key: string;
  header: string;
  render: (row: T) => React.ReactNode;
}

export function DataTable<T>({
  rows,
  columns,
  emptyLabel = 'No records',
  onRowClick,
}: {
  rows: T[];
  columns: ColumnDef<T>[];
  emptyLabel?: string;
  onRowClick?: (row: T) => void;
}) {
  if (!rows.length) {
    return <p className="text-xs text-[var(--text-muted)] py-6 text-center">{emptyLabel}</p>;
  }
  return (
    <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
      <table className="w-full text-left border-collapse text-xs">
        <thead>
          <tr className="border-b border-[var(--border-subtle)] bg-[var(--bg-subtle)]/70">
            {columns.map((c) => (
              <th key={c.key} className="px-3 py-2.5 font-semibold text-[var(--text-secondary)] whitespace-nowrap">
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, idx) => (
            <tr
              key={idx}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={`border-b last:border-b-0 border-[var(--border-subtle)] ${
                onRowClick ? 'hover:bg-[var(--bg-subtle)]/50 cursor-pointer' : ''
              }`}
            >
              {columns.map((c) => (
                <td key={c.key} className="px-3 py-2.5 text-[var(--text-primary)]">
                  {c.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
