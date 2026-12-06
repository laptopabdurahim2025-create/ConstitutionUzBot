import React, { useEffect, useState } from 'react';
import { AppIcon, Badge, Card, ProgressBar, Skeleton, type IconName } from '@/components/ui';
import { apiClient } from '@/services/api';
import { useAppStore } from '@/stores/appStore';
import { formatLocalizedDate, getTranslations, pickLocalized, tInterpolate } from '@/locales';
import type { AchievementItem } from '@/types';

export const AchievementsPage: React.FC = () => {
  const { preferences } = useAppStore();
  const t = getTranslations(preferences.uiLanguage);
  const lang = preferences.uiLanguage;

  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<AchievementItem[]>([]);
  const [unlockedCount, setUnlockedCount] = useState(0);

  useEffect(() => {
    apiClient
      .getAchievements()
      .then((res) => {
        setItems(res.items);
        setUnlockedCount(res.unlockedCount);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Skeleton className="h-64" />;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-lg font-bold">{t.achievements.title}</h1>
        <p className="text-xs text-[var(--text-muted)]">
          {tInterpolate(t.achievements.progress, { unlocked: unlockedCount, total: items.length })}
        </p>
      </div>

      <ProgressBar value={unlockedCount} max={Math.max(1, items.length)} color="gold" />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {items.map((ach) => (
          <Card key={ach.code} className={`flex items-start gap-3 ${ach.unlocked ? '' : 'opacity-65'}`}>
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                ach.unlocked ? 'bg-[#D4AF62]/20 text-[#9A7422] dark:text-[#D4AF62]' : 'bg-[var(--bg-subtle)] text-[var(--text-muted)]'
              }`}
            >
              <AppIcon name={(ach.iconName as IconName) || 'Award'} size="md" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold truncate">
                  {pickLocalized(ach as unknown as Record<string, unknown>, 'title', lang)}
                </h2>
                <Badge variant={ach.unlocked ? 'gold' : 'neutral'}>+{ach.pointsReward}</Badge>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                {pickLocalized(ach as unknown as Record<string, unknown>, 'description', lang)}
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                {ach.unlocked ? formatLocalizedDate(ach.unlockedAt, lang) : t.achievements.locked}
              </p>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
};
