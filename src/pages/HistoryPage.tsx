import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArticleCard, EmptyState, Skeleton, Tabs } from '@/components/ui';
import { apiClient } from '@/services/api';
import { useAppStore } from '@/stores/appStore';
import { getTranslations, tInterpolate } from '@/locales';
import type { ConstitutionArticle } from '@/types';

export const HistoryPage: React.FC = () => {
  const navigate = useNavigate();
  const { preferences } = useAppStore();
  const t = getTranslations(preferences.uiLanguage);

  const [tab, setTab] = useState<'history' | 'bookmarks'>('history');
  const [loading, setLoading] = useState(true);
  const [history, setHistory] = useState<Array<ConstitutionArticle & { readCount: number }>>([]);
  const [bookmarks, setBookmarks] = useState<Array<ConstitutionArticle & { note: string }>>([]);

  useEffect(() => {
    apiClient
      .getHistory(1)
      .then((res) => {
        setHistory(res.history.items);
        setBookmarks(res.bookmarks.items);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold text-[var(--text-primary)]">{t.history.title}</h1>

      <Tabs
        tabs={[
          { id: 'history', label: t.history.tabHistory, icon: 'Clock' },
          { id: 'bookmarks', label: t.history.tabBookmarks, icon: 'Bookmark' },
        ]}
        active={tab}
        onChange={(id) => setTab(id as 'history' | 'bookmarks')}
      />

      {loading ? (
        <div className="space-y-2.5">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      ) : tab === 'history' ? (
        history.length === 0 ? (
          <EmptyState icon="Clock" title={t.history.emptyHistory} />
        ) : (
          <div className="space-y-2.5">
            {history.map((art) => (
              <ArticleCard
                key={art.articleNumber}
                article={art}
                lang={preferences.readingLanguage}
                badgeText={tInterpolate(t.history.readCount, { n: art.readCount || 1 })}
                onClick={() => navigate(`/article/${art.articleNumber}`)}
              />
            ))}
          </div>
        )
      ) : bookmarks.length === 0 ? (
        <EmptyState icon="Bookmark" title={t.history.emptyBookmarks} />
      ) : (
        <div className="space-y-2.5">
          {bookmarks.map((bm) => (
            <ArticleCard
              key={bm.articleNumber}
              article={bm}
              lang={preferences.readingLanguage}
              badgeText={bm.note ? bm.note.slice(0, 28) : undefined}
              onClick={() => navigate(`/article/${bm.articleNumber}`)}
            />
          ))}
        </div>
      )}
    </div>
  );
};
