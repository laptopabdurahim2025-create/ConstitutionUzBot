import React, { useEffect, useState } from 'react';
import { Badge, Card, EmptyState, Skeleton, Tabs, UserAvatar } from '@/components/ui';
import { apiClient } from '@/services/api';
import { useAppStore } from '@/stores/appStore';
import { getTranslations, tInterpolate } from '@/locales';
import type { LeaderboardEntry } from '@/types';

export const LeaderboardPage: React.FC = () => {
  const { preferences } = useAppStore();
  const t = getTranslations(preferences.uiLanguage);

  const [period, setPeriod] = useState<'all_time' | 'weekly' | 'daily'>('all_time');
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<LeaderboardEntry[]>([]);
  const [myRank, setMyRank] = useState<{ rank: number; points: number } | null>(null);

  useEffect(() => {
    setLoading(true);
    apiClient
      .getLeaderboard(period)
      .then((res) => {
        setItems(res.items);
        setMyRank(res.myRank);
      })
      .finally(() => setLoading(false));
  }, [period]);

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold">{t.leaderboard.title}</h1>

      <Tabs
        tabs={[
          { id: 'all_time', label: t.leaderboard.allTime, icon: 'Trophy' },
          { id: 'weekly', label: t.leaderboard.weekly, icon: 'Calendar' },
          { id: 'daily', label: t.leaderboard.daily, icon: 'Flame' },
        ]}
        active={period}
        onChange={(id) => setPeriod(id as 'all_time' | 'weekly' | 'daily')}
      />

      {myRank && (
        <Card className="flex items-center justify-between bg-[#102A43] text-white border-none">
          <span className="text-xs font-medium text-slate-200">{t.leaderboard.yourRank}</span>
          <div className="flex items-center gap-2">
            <Badge variant="gold">#{myRank.rank}</Badge>
            <span className="text-sm font-bold">{tInterpolate(t.common.points, { n: myRank.points })}</span>
          </div>
        </Card>
      )}

      {loading ? (
        <div className="space-y-2">
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
          <Skeleton className="h-16" />
        </div>
      ) : items.length === 0 ? (
        <EmptyState icon="Trophy" title={t.leaderboard.empty} />
      ) : (
        <div className="space-y-2">
          {items.map((row) => (
            <Card
              key={row.userId}
              className={`flex items-center justify-between gap-3 py-3 ${row.isMe ? 'ring-2 ring-[#2563EB]' : ''}`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-7 text-center text-sm font-bold text-[#102A43] dark:text-[#D4AF62]">
                  #{row.rank}
                </span>
                <UserAvatar name={row.firstName} photoUrl={row.photoUrl} size="sm" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold truncate">{row.firstName}</p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {row.articlesReadCount} modda · {row.quizzesCompletedCount} test
                  </p>
                </div>
              </div>
              <Badge variant={row.rank <= 3 ? 'gold' : 'blue'}>{tInterpolate(t.common.points, { n: row.points })}</Badge>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};
