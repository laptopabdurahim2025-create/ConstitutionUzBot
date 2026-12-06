import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArticleCard, Badge, EmptyState, Pagination, SearchInput, Select, Skeleton } from '@/components/ui';
import { apiClient } from '@/services/api';
import { useAppStore } from '@/stores/appStore';
import { getTranslations, pickLocalized, tInterpolate } from '@/locales';
import type { ConstitutionArticle } from '@/types';

const SUGGESTED_TOPICS = ['15', '29', 'taʼlim', 'sud', 'Prezident', 'saylov', 'mulk', 'oila', 'ekologiya'];

export const SearchPage: React.FC = () => {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { preferences, sections, searchHistory, addSearchHistory, clearSearchHistory } = useAppStore();
  const t = getTranslations(preferences.uiLanguage);

  const [query, setQuery] = useState(params.get('q') || '');
  const [sectionFilter, setSectionFilter] = useState<string>('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<ConstitutionArticle[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [searched, setSearched] = useState(false);

  const runSearch = async (qStr: string, secIdStr: string, targetPage: number) => {
    const clean = qStr.trim();
    if (!clean) {
      setItems([]);
      setTotal(0);
      setSearched(false);
      return;
    }
    setLoading(true);
    setSearched(true);
    addSearchHistory(clean);
    try {
      const res = await apiClient.searchArticles({
        query: clean,
        sectionId: secIdStr ? Number(secIdStr) : null,
        page: targetPage,
        pageSize: 15,
      });
      setItems(res.items);
      setTotal(res.total);
      setTotalPages(res.totalPages);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const initialQ = params.get('q') || '';
    if (initialQ) {
      setQuery(initialQ);
      runSearch(initialQ, sectionFilter, 1);
    }
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setParams(query.trim() ? { q: query.trim() } : {});
    runSearch(query, sectionFilter, 1);
  };

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold text-[var(--text-primary)]">{t.search.title}</h1>

      <form onSubmit={handleSubmit} className="space-y-2.5">
        <SearchInput
          value={query}
          onChange={(v) => setQuery(v)}
          onClear={() => {
            setItems([]);
            setSearched(false);
            setParams({});
          }}
          placeholder={t.search.placeholder}
        />
        <Select
          value={sectionFilter}
          onChange={(e) => {
            setSectionFilter(e.target.value);
            setPage(1);
            if (query.trim()) runSearch(query, e.target.value, 1);
          }}
          options={[
            { value: '', label: `${t.search.filterSection}: ${t.common.all}` },
            ...sections.map((s) => ({
              value: String(s.sectionNumber),
              label: pickLocalized(s as unknown as Record<string, unknown>, 'title', preferences.readingLanguage),
            })),
          ]}
        />
      </form>

      {!searched && (
        <div className="space-y-4">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[var(--text-secondary)]">{t.search.suggestions}</p>
            <div className="flex flex-wrap gap-2">
              {SUGGESTED_TOPICS.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  onClick={() => {
                    setQuery(topic);
                    setPage(1);
                    setParams({ q: topic });
                    runSearch(topic, sectionFilter, 1);
                  }}
                  className="cursor-pointer"
                >
                  <Badge variant="blue">{topic}</Badge>
                </button>
              ))}
            </div>
          </div>

          {searchHistory.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-[var(--text-secondary)]">{t.search.recentSearches}</p>
                <button
                  type="button"
                  onClick={clearSearchHistory}
                  className="text-xs text-rose-500 hover:underline cursor-pointer"
                >
                  {t.search.clearHistory}
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {searchHistory.map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => {
                      setQuery(h);
                      setPage(1);
                      runSearch(h, sectionFilter, 1);
                    }}
                    className="cursor-pointer"
                  >
                    <Badge variant="neutral">{h}</Badge>
                  </button>
                ))}
              </div>
            </div>
          )}

          <EmptyState icon="Search" title={t.search.emptyTitle} description={t.search.emptyDesc} />
        </div>
      )}

      {loading && (
        <div className="space-y-2.5">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      )}

      {searched && !loading && (
        <div className="space-y-3">
          <p className="text-xs font-medium text-[var(--text-muted)]">
            {tInterpolate(t.search.resultsCount, { n: total })}
          </p>

          {items.length === 0 ? (
            <EmptyState icon="Search" title={t.search.noResultsTitle} description={t.search.noResultsDesc} />
          ) : (
            <>
              <div className="space-y-2.5">
                {items.map((art) => (
                  <ArticleCard
                    key={art.articleNumber}
                    article={art}
                    lang={preferences.readingLanguage}
                    highlight={query}
                    onClick={() => navigate(`/article/${art.articleNumber}`)}
                  />
                ))}
              </div>
              <Pagination
                page={page}
                totalPages={totalPages}
                onPageChange={(next) => {
                  setPage(next);
                  runSearch(query, sectionFilter, next);
                }}
              />
            </>
          )}
        </div>
      )}
    </div>
  );
};
