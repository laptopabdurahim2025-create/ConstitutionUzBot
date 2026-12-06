import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArticleCard, Badge, Pagination, Skeleton } from '@/components/ui';
import { apiClient } from '@/services/api';
import { useAppStore } from '@/stores/appStore';
import { getTranslations, tInterpolate } from '@/locales';
import type { ConstitutionArticle } from '@/types';

export const ArticleListPage: React.FC = () => {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const sectionId = params.get('section') ? Number(params.get('section')) : undefined;
  const chapterId = params.get('chapter') ? Number(params.get('chapter')) : undefined;
  const page = Math.max(1, Number(params.get('page') || 1));

  const { preferences } = useAppStore();
  const t = getTranslations(preferences.uiLanguage);

  const [items, setItems] = useState<ConstitutionArticle[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiClient
      .getArticles({ sectionId, chapterId, page, pageSize: 25 })
      .then((res) => {
        setItems(res.items);
        setTotal(res.total);
        setTotalPages(res.totalPages);
      })
      .finally(() => setLoading(false));
  }, [sectionId, chapterId, page]);

  const setPage = (next: number) => {
    const p = new URLSearchParams(params);
    p.set('page', String(next));
    setParams(p);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h1 className="text-lg font-bold text-[var(--text-primary)]">{t.constitution.articlesTitle}</h1>
        <Badge variant="gold">{tInterpolate(t.common.articlesCount, { n: total })}</Badge>
      </div>

      {loading ? (
        <div className="space-y-2.5">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      ) : (
        <>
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
          <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
        </>
      )}
    </div>
  );
};
