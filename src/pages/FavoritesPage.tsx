import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArticleCard, Button, EmptyState, Skeleton } from '@/components/ui';
import { apiClient } from '@/services/api';
import { useAppStore } from '@/stores/appStore';
import { getTranslations } from '@/locales';
import type { ConstitutionArticle } from '@/types';

export const FavoritesPage: React.FC = () => {
  const navigate = useNavigate();
  const { preferences } = useAppStore();
  const t = getTranslations(preferences.uiLanguage);
  const [items, setItems] = useState<ConstitutionArticle[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient
      .getFavorites(1)
      .then((res) => setItems(res.items))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold text-[var(--text-primary)]">{t.favorites.title}</h1>
      {loading ? (
        <div className="space-y-2.5">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon="Heart"
          title={t.favorites.emptyTitle}
          description={t.favorites.emptyDesc}
          action={
            <Button variant="primary" size="sm" onClick={() => navigate('/constitution')}>
              {t.home.startReading}
            </Button>
          }
        />
      ) : (
        <div className="space-y-2.5">
          {items.map((art) => (
            <ArticleCard
              key={art.articleNumber}
              article={art}
              lang={preferences.readingLanguage}
              onClick={() => navigate(`/article/${art.articleNumber}`)}
            />
          ))}
        </div>
      )}
    </div>
  );
};
