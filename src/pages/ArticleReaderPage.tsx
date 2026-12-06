import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Badge,
  Button,
  Card,
  ErrorState,
  IconButton,
  Input,
  Modal,
  SearchInput,
  Select,
  Skeleton,
} from '@/components/ui';
import { apiClient } from '@/services/api';
import { useAppStore } from '@/stores/appStore';
import { formatLocalizedDate, getTranslations, pickLocalized, tInterpolate } from '@/locales';
import { hapticImpact, hapticNotification, shareArticleViaTelegram } from '@/services/telegram';
import type { ConstitutionArticle, ConstitutionChapter, ConstitutionSection, FontSizePreference } from '@/types';

const FONT_SIZE_CLS: Record<FontSizePreference, string> = {
  sm: 'text-sm leading-relaxed',
  md: 'text-base leading-relaxed',
  lg: 'text-lg leading-relaxed',
  xl: 'text-xl leading-loose',
};

export const ArticleReaderPage: React.FC = () => {
  const { articleNumber } = useParams();
  const navigate = useNavigate();
  const num = Number(articleNumber || 1);
  const { preferences, updatePreferences, pushToast, refreshDashboard } = useAppStore();
  const t = getTranslations(preferences.uiLanguage);
  const lang = preferences.readingLanguage;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [article, setArticle] = useState<ConstitutionArticle | null>(null);
  const [section, setSection] = useState<ConstitutionSection | null>(null);
  const [chapter, setChapter] = useState<ConstitutionChapter | null>(null);
  const [prevNum, setPrevNum] = useState<number | null>(null);
  const [nextNum, setNextNum] = useState<number | null>(null);
  const [isFavorite, setIsFavorite] = useState(false);
  const [bookmarkNote, setBookmarkNote] = useState('');
  const [isBookmarked, setIsBookmarked] = useState(false);

  const [inArticleQuery, setInArticleQuery] = useState('');
  const [showInSearch, setShowInSearch] = useState(false);
  const [showBookmarkModal, setShowBookmarkModal] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportType, setReportType] = useState('typo');
  const [reportMsg, setReportMsg] = useState('');
  const [submittingReport, setSubmittingReport] = useState(false);

  const loadArticle = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.getArticle(num, true);
      setArticle(res.article);
      setSection(res.section);
      setChapter(res.chapter);
      setPrevNum(res.prevArticleNumber);
      setNextNum(res.nextArticleNumber);
      setIsFavorite(res.isFavorite);
      setIsBookmarked(Boolean(res.bookmark));
      setBookmarkNote(res.bookmark?.note || '');
      if (res.newlyUnlocked?.length) {
        hapticNotification('success');
        pushToast('success', `${t.achievements.unlocked}: ${pickLocalized(res.newlyUnlocked[0] as unknown as Record<string, unknown>, 'title', preferences.uiLanguage)}`);
      }
      refreshDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorTitle);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadArticle();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [num]);

  const title = pickLocalized(article as unknown as Record<string, unknown>, 'title', lang);
  const body = pickLocalized(article as unknown as Record<string, unknown>, 'body', lang);
  const paragraphs = useMemo(() => body.split(/\n{2,}/).filter(Boolean), [body]);
  const readMinutes = Math.max(1, Math.ceil(body.split(/\s+/).length / 180));

  const matchCount = useMemo(() => {
    if (!inArticleQuery.trim()) return 0;
    const q = inArticleQuery.trim().toLowerCase();
    return body.toLowerCase().split(q).length - 1;
  }, [body, inArticleQuery]);

  const handleFavorite = async () => {
    hapticImpact('light');
    try {
      const res = await apiClient.toggleFavorite(num);
      setIsFavorite(res.isFavorite);
      pushToast('success', res.isFavorite ? t.favorites.added : t.favorites.removed);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : t.common.errorTitle);
    }
  };

  const handleSaveBookmark = async () => {
    try {
      const res = await apiClient.toggleBookmark(num, { note: bookmarkNote, remove: false });
      setIsBookmarked(res.isBookmarked);
      setShowBookmarkModal(false);
      pushToast('success', t.settings.saved);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : t.common.errorTitle);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(`${title}\n\n${body}\n\n(${t.brand.officialSource})`);
      hapticNotification('success');
      pushToast('success', t.common.copied);
    } catch {
      pushToast('error', t.common.errorTitle);
    }
  };

  const handleSendReport = async () => {
    if (reportMsg.trim().length < 5) return;
    setSubmittingReport(true);
    try {
      await apiClient.submitReport({ articleNumber: num, reportType, message: reportMsg.trim() });
      setShowReportModal(false);
      setReportMsg('');
      pushToast('success', t.reader.reportSent);
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : t.common.errorTitle);
    } finally {
      setSubmittingReport(false);
    }
  };

  const cycleFontSize = (dir: -1 | 1) => {
    const order: FontSizePreference[] = ['sm', 'md', 'lg', 'xl'];
    const idx = order.indexOf(preferences.fontSize);
    const next = order[Math.max(0, Math.min(order.length - 1, idx + dir))];
    updatePreferences({ fontSize: next });
  };

  const highlightText = (text: string) => {
    const q = inArticleQuery.trim();
    if (!q) return text;
    const regex = new RegExp(`(${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'gi');
    const parts = text.split(regex);
    return parts.map((part, i) =>
      i % 2 === 1 ? (
        <mark key={i} className="bg-[#D4AF62]/45 text-inherit rounded px-0.5">
          {part}
        </mark>
      ) : (
        part
      ),
    );
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (error || !article) {
    return <ErrorState title={t.common.errorTitle} message={error || t.common.noData} retryLabel={t.common.retry} onRetry={loadArticle} />;
  }

  return (
    <div className="space-y-4">
      {/* Header & Hierarchy */}
      <Card className="space-y-3">
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge variant="navy">{title}</Badge>
              {article.amendmentNote && <Badge variant="gold">{t.reader.amendmentBadge}</Badge>}
              <span className="text-xs text-[var(--text-muted)]">
                {tInterpolate(t.constitution.readTime, { n: readMinutes })}
              </span>
            </div>
            {section && (
              <p className="text-xs font-medium text-[var(--text-secondary)]">
                {pickLocalized(section as unknown as Record<string, unknown>, 'title', lang)}
              </p>
            )}
            {chapter && (
              <p className="text-xs text-[var(--text-muted)]">
                {pickLocalized(chapter as unknown as Record<string, unknown>, 'title', lang)}
              </p>
            )}
          </div>

          <div className="inline-flex rounded-xl bg-[var(--bg-subtle)] p-1 gap-1">
            {(['uz', 'ru', 'en'] as const).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => updatePreferences({ readingLanguage: code })}
                className={`px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                  lang === code ? 'bg-[var(--bg-surface)] text-[#2563EB] shadow-sm' : 'text-[var(--text-secondary)]'
                }`}
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        {/* Action Toolbar */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)] flex-wrap">
          <div className="flex items-center gap-1.5">
            <IconButton
              icon="Heart"
              label={isFavorite ? t.reader.removeFavorite : t.reader.addFavorite}
              active={isFavorite}
              onClick={handleFavorite}
            />
            <IconButton
              icon="Bookmark"
              label={t.reader.addBookmark}
              active={isBookmarked}
              onClick={() => setShowBookmarkModal(true)}
            />
            <IconButton icon="Copy" label={t.common.copy} onClick={handleCopy} />
            <IconButton
              icon="Share2"
              label={t.common.share}
              onClick={() => shareArticleViaTelegram(num, title, body)}
            />
            <IconButton
              icon="Search"
              label={t.reader.searchInArticle}
              active={showInSearch}
              onClick={() => setShowInSearch((s) => !s)}
            />
          </div>

          <div className="flex items-center gap-1">
            <IconButton icon="Minus" label="Decrease font size" size="sm" onClick={() => cycleFontSize(-1)} />
            <span className="text-xs font-semibold px-1.5 uppercase text-[var(--text-secondary)]">
              {preferences.fontSize}
            </span>
            <IconButton icon="Plus" label="Increase font size" size="sm" onClick={() => cycleFontSize(1)} />
          </div>
        </div>

        {showInSearch && (
          <div className="pt-2 space-y-1.5">
            <SearchInput
              value={inArticleQuery}
              onChange={setInArticleQuery}
              placeholder={t.reader.searchInArticle}
            />
            {inArticleQuery.trim() && (
              <p className="text-xs text-[var(--text-muted)]">
                {tInterpolate(t.reader.matchesFound, { n: matchCount })}
              </p>
            )}
          </div>
        )}
      </Card>

      {/* Complete Official Legal Text (Never Truncated) */}
      <Card className="p-5 sm:p-6 space-y-4">
        <h1 className="text-xl font-bold text-[#102A43] dark:text-white border-b border-[var(--border-subtle)] pb-3">
          {title}
        </h1>
        <div className={`space-y-4 text-[var(--text-primary)] ${FONT_SIZE_CLS[preferences.fontSize]}`}>
          {paragraphs.map((p, idx) => (
            <p key={idx} className="whitespace-pre-wrap">
              {highlightText(p)}
            </p>
          ))}
        </div>

        {/* Source Attribution */}
        <div className="pt-4 mt-4 border-t border-[var(--border-subtle)] space-y-1.5 text-xs text-[var(--text-muted)]">
          {article.amendmentNote && (
            <p className="text-[#9A7422] dark:text-[#D4AF62] font-medium">{article.amendmentNote}</p>
          )}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span>
              {t.reader.sourceAttribution}: {article.sourceUrl || 'https://lex.uz/docs/-6445145'} (
              {formatLocalizedDate(article.lastVerifiedAt, preferences.uiLanguage)})
            </span>
            <button
              type="button"
              onClick={() => setShowReportModal(true)}
              className="text-[#2563EB] hover:underline font-medium cursor-pointer"
            >
              {t.reader.reportIssue}
            </button>
          </div>
        </div>
      </Card>

      {/* Previous / Next Navigation */}
      <div className="grid grid-cols-2 gap-3">
        <Button
          variant="outline"
          icon="ChevronLeft"
          disabled={!prevNum}
          onClick={() => prevNum && navigate(`/article/${prevNum}`)}
        >
          {prevNum ? `${prevNum}` : t.reader.previousArticle}
        </Button>
        <Button
          variant="primary"
          iconRight="ChevronRight"
          disabled={!nextNum}
          onClick={() => nextNum && navigate(`/article/${nextNum}`)}
        >
          {nextNum ? `${nextNum}` : t.reader.nextArticle}
        </Button>
      </div>

      {/* Bookmark Modal */}
      <Modal open={showBookmarkModal} onClose={() => setShowBookmarkModal(false)} title={t.reader.editBookmark}>
        <div className="space-y-4">
          <Input
            label={t.reader.addBookmark}
            value={bookmarkNote}
            onChange={(e) => setBookmarkNote(e.target.value)}
            placeholder={t.reader.bookmarkNotePlaceholder}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setShowBookmarkModal(false)}>
              {t.common.cancel}
            </Button>
            <Button variant="primary" size="sm" onClick={handleSaveBookmark}>
              {t.common.save}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Report Issue Modal */}
      <Modal open={showReportModal} onClose={() => setShowReportModal(false)} title={t.reader.reportIssue}>
        <div className="space-y-4">
          <Select
            label="Type"
            value={reportType}
            onChange={(e) => setReportType(e.target.value)}
            options={[
              { value: 'typo', label: 'Typo / Formatting' },
              { value: 'translation', label: 'Translation question' },
              { value: 'other', label: 'Other' },
            ]}
          />
          <textarea
            rows={4}
            value={reportMsg}
            onChange={(e) => setReportMsg(e.target.value)}
            placeholder={t.reader.reportPlaceholder}
            className="w-full p-3 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[#2563EB]"
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setShowReportModal(false)}>
              {t.common.cancel}
            </Button>
            <Button variant="primary" size="sm" loading={submittingReport} onClick={handleSendReport}>
              {t.common.save}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
