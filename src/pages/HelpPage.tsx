import React from 'react';
import { AppIcon, Card } from '@/components/ui';
import { useAppStore } from '@/stores/appStore';
import { getTranslations } from '@/locales';

export const HelpPage: React.FC = () => {
  const { preferences } = useAppStore();
  const t = getTranslations(preferences.uiLanguage);

  const faqs = [
    { q: t.help.faq1Q, a: t.help.faq1A },
    { q: t.help.faq2Q, a: t.help.faq2A },
    { q: t.help.faq3Q, a: t.help.faq3A },
  ];

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold">{t.help.title}</h1>
      <div className="space-y-3">
        {faqs.map((item, idx) => (
          <Card key={idx} className="space-y-2">
            <div className="flex items-start gap-2.5">
              <AppIcon name="CircleHelp" size="md" className="text-[#2563EB] mt-0.5" />
              <h2 className="text-sm font-semibold">{item.q}</h2>
            </div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed pl-7">{item.a}</p>
          </Card>
        ))}
      </div>
    </div>
  );
};
