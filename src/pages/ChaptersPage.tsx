import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AppIcon, Badge, Card, Skeleton } from '@/components/ui';
import { apiClient } from '@/services/api';
import { useAppStore } from '@/stores/appStore';
import { getTranslations, pickLocalized, tInterpolate } from '@/locales';
import type { ConstitutionChapter } from '@/types';

export const ChaptersPage: React.FC = () => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const sectionParam = params.get('section') ? Number(params.get('section')) : undefined;
  const { preferences } = useAppStore();
  const t = getTranslations(preferences.uiLanguage);
  const lang = preferences.readingLanguage;

  const [chapters, setChapters] = useState<ConstitutionChapter[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiClient
      .getChapters(sectionParam)
      .then((res) => setChapters(res.chapters))
      .finally(() => setLoading(false));
  }, [sectionParam]);

  if (loading) {
    return (
      <div className="space-y-2.5">
        <Skeleton className="h-16" />
        <Skeleton className="h-16" />
        <Skeleton className="h-16" />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold text-[var(--text-primary)]">{t.constitution.chaptersTitle}</h1>
        <Badge variant="blue">{tInterpolate(t.common.chaptersCount, { n: chapters.length })}</Badge>
      </div>

      {chapters.map((ch) => (
        <Card
          key={ch.chapterNumber}
          interactive
          onClick={() => navigate(`/articles?chapter=${ch.chapterNumber}`)}
          className="flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#2563EB]/12 text-[#2563EB] font-bold text-xs flex items-center justify-center shrink-0">
              {ch.romanNumeral}
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-[var(--text-primary)] truncate">
                {pickLocalized(ch as unknown as Record<string, unknown>, 'title', lang)}
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                {ch.firstArticle && ch.lastArticle
                  ? `${ch.firstArticle}–${ch.lastArticle} (${tInterpolate(t.common.articlesCount, { n: ch.articlesCount ?? 0 })})`
                  : tInterpolate(t.common.articlesCount, { n: ch.articlesCount ?? 0 })}
              </p>
            </div>
          </div>
          <AppIcon name="ChevronRight" size="md" className="text-[var(--text-muted)]" />
        </Card>
      ))}
    </div>
  );
};
