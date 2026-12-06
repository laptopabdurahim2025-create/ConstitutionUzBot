import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppIcon, Badge, Button, Card, Modal, Skeleton } from '@/components/ui';
import { apiClient } from '@/services/api';
import { useAppStore } from '@/stores/appStore';
import { getTranslations, pickLocalized, tInterpolate } from '@/locales';
import type { ConstitutionMetadata, ConstitutionSection, PreambleData } from '@/types';

export const ConstitutionPage: React.FC = () => {
  const navigate = useNavigate();
  const { preferences, updatePreferences } = useAppStore();
  const t = getTranslations(preferences.uiLanguage);
  const lang = preferences.readingLanguage;

  const [loading, setLoading] = useState(true);
  const [sections, setSections] = useState<ConstitutionSection[]>([]);
  const [preamble, setPreamble] = useState<PreambleData | null>(null);
  const [metadata, setMetadata] = useState<ConstitutionMetadata | null>(null);
  const [showPreamble, setShowPreamble] = useState(false);

  useEffect(() => {
    apiClient
      .getSections()
      .then((res) => {
        setSections(res.sections);
        setPreamble(res.preamble);
        setMetadata(res.metadata);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-24" />
        <Skeleton className="h-20" />
        <Skeleton className="h-20" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h1 className="text-lg font-bold text-[var(--text-primary)]">{t.constitution.title}</h1>
          <p className="text-xs text-[var(--text-muted)]">{t.constitution.verifiedEdition}</p>
        </div>

        {/* Reading language quick selector */}
        <div className="inline-flex rounded-xl bg-[var(--bg-subtle)] p-1 gap-1">
          {(['uz', 'ru', 'en'] as const).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => updatePreferences({ readingLanguage: code })}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                lang === code ? 'bg-[var(--bg-surface)] text-[#2563EB] shadow-sm' : 'text-[var(--text-secondary)]'
              }`}
            >
              {code.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Preamble + All Articles quick actions */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Card interactive onClick={() => setShowPreamble(true)} className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#D4AF62]/20 text-[#9A7422] dark:text-[#D4AF62] flex items-center justify-center">
              <AppIcon name="ScrollText" size="md" />
            </div>
            <div>
              <h2 className="text-sm font-semibold">{t.constitution.preamble}</h2>
              <p className="text-xs text-[var(--text-muted)]">MUQADDIMA</p>
            </div>
          </div>
          <AppIcon name="ChevronRight" size="md" className="text-[var(--text-muted)]" />
        </Card>

        <Card interactive onClick={() => navigate('/articles')} className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#2563EB]/12 text-[#2563EB] flex items-center justify-center">
              <AppIcon name="FileText" size="md" />
            </div>
            <div>
              <h2 className="text-sm font-semibold">{t.constitution.allArticles}</h2>
              <p className="text-xs text-[var(--text-muted)]">{tInterpolate(t.common.articlesCount, { n: 155 })}</p>
            </div>
          </div>
          <AppIcon name="ChevronRight" size="md" className="text-[var(--text-muted)]" />
        </Card>
      </div>

      {/* 6 Sections */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--text-primary)]">{t.constitution.sectionsTitle}</h2>
          <Button variant="ghost" size="sm" onClick={() => navigate('/chapters')}>
            {t.constitution.chaptersTitle} (27)
          </Button>
        </div>

        {sections.map((sec) => (
          <Card
            key={sec.sectionNumber}
            interactive
            onClick={() =>
              sec.sectionNumber === 6
                ? navigate(`/articles?section=${sec.sectionNumber}`)
                : navigate(`/chapters?section=${sec.sectionNumber}`)
            }
            className="flex items-start justify-between gap-3"
          >
            <div className="flex items-start gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#102A43] text-[#D4AF62] font-bold text-sm flex items-center justify-center shrink-0">
                {sec.romanNumeral}
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-[var(--text-primary)] leading-snug">
                  {pickLocalized(sec as unknown as Record<string, unknown>, 'title', lang)}
                </h3>
                <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                  {sec.chaptersCount ? (
                    <Badge variant="navy">{tInterpolate(t.common.chaptersCount, { n: sec.chaptersCount })}</Badge>
                  ) : (
                    <Badge variant="gold">{t.constitution.noChaptersNote}</Badge>
                  )}
                  <Badge variant="blue">{tInterpolate(t.common.articlesCount, { n: sec.articlesCount ?? 0 })}</Badge>
                </div>
              </div>
            </div>
            <AppIcon name="ChevronRight" size="md" className="text-[var(--text-muted)] mt-1" />
          </Card>
        ))}
      </div>

      {metadata && (
        <p className="text-[11px] text-[var(--text-muted)] text-center pt-2">
          {metadata.sourceVersion} — {metadata.sourceUrlUz}
        </p>
      )}

      <Modal open={showPreamble} onClose={() => setShowPreamble(false)} title={t.constitution.preambleTitle}>
        <div className="space-y-3 text-sm leading-relaxed text-[var(--text-primary)]">
          {(pickLocalized(preamble as unknown as Record<string, unknown>, 'body', lang) || '')
            .split(/\n{2,}/)
            .map((p, idx) => (
              <p key={idx}>{p}</p>
            ))}
        </div>
      </Modal>
    </div>
  );
};
