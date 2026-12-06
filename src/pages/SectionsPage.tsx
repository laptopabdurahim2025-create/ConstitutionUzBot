import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArticleCard, Badge, Card, Skeleton } from '@/components/ui';
import { apiClient } from '@/services/api';
import { useAppStore } from '@/stores/appStore';
import { getTranslations, pickLocalized, tInterpolate } from '@/locales';
import type { ConstitutionSection } from '@/types';

export const SectionsPage: React.FC = () => {
  const navigate = useNavigate();
  const { preferences } = useAppStore();
  const t = getTranslations(preferences.uiLanguage);
  const lang = preferences.readingLanguage;
  const [sections, setSections] = useState<ConstitutionSection[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient
      .getSections()
      .then((res) => setSections(res.sections))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Skeleton className="h-48" />;

  return (
    <div className="space-y-3">
      <h1 className="text-lg font-bold text-[var(--text-primary)]">{t.constitution.sectionsTitle}</h1>
      {sections.map((sec) => (
        <Card
          key={sec.sectionNumber}
          interactive
          onClick={() =>
            sec.sectionNumber === 6
              ? navigate(`/articles?section=${sec.sectionNumber}`)
              : navigate(`/chapters?section=${sec.sectionNumber}`)
          }
          className="flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#102A43] text-[#D4AF62] font-bold text-sm flex items-center justify-center shrink-0">
              {sec.romanNumeral}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold">{pickLocalized(sec as unknown as Record<string, unknown>, 'title', lang)}</p>
              <div className="flex gap-2 mt-1">
                <Badge variant="blue">{tInterpolate(t.common.articlesCount, { n: sec.articlesCount ?? 0 })}</Badge>
              </div>
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
};
void ArticleCard;
