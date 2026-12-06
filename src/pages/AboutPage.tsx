import React from 'react';
import { BrandLogo } from '@/components/BrandLogo';
import { AppIcon, Badge, Card } from '@/components/ui';
import { useAppStore } from '@/stores/appStore';
import { getTranslations } from '@/locales';

export const AboutPage: React.FC = () => {
  const { preferences, overview } = useAppStore();
  const t = getTranslations(preferences.uiLanguage);

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold">{t.about.title}</h1>

      <Card className="p-6 text-center space-y-4">
        <div className="flex justify-center">
          <BrandLogo variant="horizontal" size="lg" />
        </div>
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{t.about.description}</p>
        <div className="flex items-center justify-center gap-2 flex-wrap">
          <Badge variant="navy">{t.about.ownerLabel}: Abduraxmonov Abdurahim</Badge>
          <Badge variant="gold">{t.about.botLabel}: @ConstitutionUzBot</Badge>
        </div>
      </Card>

      <Card className="space-y-3">
        <h2 className="text-sm font-semibold">{t.about.sourcesTitle}</h2>
        <div className="space-y-2 text-xs text-[var(--text-secondary)]">
          <div className="flex items-center justify-between gap-2">
            <span>Oʻzbekcha (Lotin — lex.uz)</span>
            <a href="https://lex.uz/docs/-6445145" target="_blank" rel="noreferrer" className="text-[#2563EB] inline-flex items-center gap-1">
              lex.uz/docs/-6445145 <AppIcon name="ExternalLink" size="xs" />
            </a>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span>Русский (lex.uz)</span>
            <a href="https://lex.uz/docs/6445147" target="_blank" rel="noreferrer" className="text-[#2563EB] inline-flex items-center gap-1">
              lex.uz/docs/6445147 <AppIcon name="ExternalLink" size="xs" />
            </a>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span>English (constitution.gov.uz)</span>
            <a href="https://constitution.gov.uz/en" target="_blank" rel="noreferrer" className="text-[#2563EB] inline-flex items-center gap-1">
              constitution.gov.uz/en <AppIcon name="ExternalLink" size="xs" />
            </a>
          </div>
        </div>
        {overview?.metadata && (
          <p className="text-[11px] text-[var(--text-muted)] pt-2 border-t border-[var(--border-subtle)]">
            {overview.metadata.sourceVersion}
          </p>
        )}
      </Card>
    </div>
  );
};
