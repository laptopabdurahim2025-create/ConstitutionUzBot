import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppIcon, Badge, Button, Card } from '@/components/ui';
import { apiClient } from '@/services/api';
import { useAppStore } from '@/stores/appStore';
import { getTranslations, tInterpolate } from '@/locales';

export const DailyChallengePage: React.FC = () => {
  const navigate = useNavigate();
  const { preferences, stats, setActiveQuiz, pushToast } = useAppStore();
  const t = getTranslations(preferences.uiLanguage);
  const [starting, setStarting] = useState(false);

  const startDaily = async () => {
    setStarting(true);
    try {
      const started = await apiClient.startQuiz({ mode: 'daily', count: 5 });
      setActiveQuiz({
        attempt: started.attempt,
        questions: started.questions,
        answers: {},
        startedAtMs: Date.now(),
        timerEnabled: true,
      });
      navigate('/quiz/play');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : t.common.errorTitle);
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-bold text-[var(--text-primary)]">{t.quiz.dailyTitle}</h1>
      <Card className="p-6 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-[#D4AF62]/20 text-[#9A7422] dark:text-[#D4AF62] mx-auto flex items-center justify-center">
          <AppIcon name="Flame" size={32} />
        </div>
        <div className="space-y-1">
          <Badge variant="gold">+20 BONUS</Badge>
          <h2 className="text-base font-bold mt-2">{t.home.dailyQuiz}</h2>
          <p className="text-xs text-[var(--text-secondary)] max-w-xs mx-auto">{t.home.dailyQuizDesc}</p>
        </div>

        <div className="text-xs text-[var(--text-muted)]">
          {tInterpolate(t.common.days, { n: stats?.streakDays ?? 0 })}
        </div>

        {stats?.dailyChallengeCompletedToday ? (
          <div className="space-y-3">
            <Badge variant="success">{t.home.dailyCompleted}</Badge>
            <div>
              <Button variant="outline" onClick={() => navigate('/quiz')}>
                {t.quiz.newQuiz}
              </Button>
            </div>
          </div>
        ) : (
          <Button variant="gold" size="lg" icon="Brain" loading={starting} onClick={startDaily} className="w-full">
            {t.home.startDaily}
          </Button>
        )}
      </Card>
    </div>
  );
};
