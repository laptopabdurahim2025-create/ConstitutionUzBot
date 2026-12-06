import React from 'react';
import { Card, Select, Switch } from '@/components/ui';
import { useAppStore } from '@/stores/appStore';
import { getTranslations } from '@/locales';
import type { FontSizePreference, LanguageCode, ThemePreference } from '@/types';

export const SettingsPage: React.FC = () => {
  const { preferences, updatePreferences, pushToast } = useAppStore();
  const t = getTranslations(preferences.uiLanguage);

  const save = async (patch: Parameters<typeof updatePreferences>[0]) => {
    await updatePreferences(patch);
    pushToast('success', t.settings.saved);
  };

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold">{t.settings.title}</h1>

      <Card className="space-y-4">
        <Select
          label={t.settings.uiLanguage}
          value={preferences.uiLanguage}
          onChange={(e) => save({ uiLanguage: e.target.value as LanguageCode })}
          options={[
            { value: 'uz', label: 'Oʻzbekcha (Lotin)' },
            { value: 'ru', label: 'Русский' },
            { value: 'en', label: 'English' },
          ]}
        />

        <Select
          label={t.settings.readingLanguage}
          value={preferences.readingLanguage}
          onChange={(e) => save({ readingLanguage: e.target.value as LanguageCode })}
          options={[
            { value: 'uz', label: 'Oʻzbekcha (Rasmiy — lex.uz)' },
            { value: 'ru', label: 'Русский (Официальный — lex.uz)' },
            { value: 'en', label: 'English (constitution.gov.uz)' },
          ]}
        />

        <Select
          label={t.settings.theme}
          value={preferences.theme}
          onChange={(e) => save({ theme: e.target.value as ThemePreference })}
          options={[
            { value: 'system', label: t.settings.themeSystem },
            { value: 'light', label: t.settings.themeLight },
            { value: 'dark', label: t.settings.themeDark },
          ]}
        />

        <Select
          label={t.settings.fontSize}
          value={preferences.fontSize}
          onChange={(e) => save({ fontSize: e.target.value as FontSizePreference })}
          options={[
            { value: 'sm', label: 'SM' },
            { value: 'md', label: 'MD' },
            { value: 'lg', label: 'LG' },
            { value: 'xl', label: 'XL' },
          ]}
        />

        <Select
          label={t.settings.dailyGoal}
          value={String(preferences.dailyGoal)}
          onChange={(e) => save({ dailyGoal: Number(e.target.value) })}
          options={[1, 3, 5, 10, 15].map((n) => ({ value: String(n), label: String(n) }))}
        />

        <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
          <span className="text-sm font-medium">{t.settings.notificationsEnabled}</span>
          <Switch
            checked={preferences.notificationsEnabled}
            onChange={(val) => save({ notificationsEnabled: val })}
            label={t.settings.notificationsEnabled}
          />
        </div>
      </Card>
    </div>
  );
};
