import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppIcon, Badge, Button, Card, EmptyState, StatCard } from '@/components/ui';
import { apiClient } from '@/services/api';
import { useAppStore } from '@/stores/appStore';
import { getTranslations, pickLocalized, tInterpolate } from '@/locales';

export const QuizResultsPage: React.FC = () => {
  const navigate = useNavigate();
  const { preferences, lastQuizResult, setActiveQuiz, pushToast } = useAppStore();
  const t = getTranslations(preferences.uiLanguage);
  const lang = preferences.uiLanguage;
  const [retrying, setRetrying] = useState(false);

  if (!lastQuizResult) {
    return (
      <EmptyState
        icon="Trophy"
        title={t.quiz.resultsTitle}
        action={
          <Button variant="primary" onClick={() => navigate('/quiz')}>
            {t.quiz.newQuiz}
          </Button>
        }
      />
    );
  }

  const { attempt, breakdown } = lastQuizResult;
  const incorrectCount = breakdown.filter((b) => !b.isCorrect).length;

  const handleRetryIncorrect = async () => {
    setRetrying(true);
    try {
      const started = await apiClient.startQuiz({ mode: 'retry', retryAttemptId: attempt.id });
      setActiveQuiz({
        attempt: started.attempt,
        questions: started.questions,
        answers: {},
        startedAtMs: Date.now(),
        timerEnabled: false,
      });
      navigate('/quiz/play');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : t.common.errorTitle);
    } finally {
      setRetrying(false);
    }
  };

  return (
    <div className="space-y-5">
      <Card className="bg-gradient-to-br from-[#102A43] to-[#2563EB] text-white border-none text-center py-6 space-y-2">
        <div className="w-12 h-12 rounded-2xl bg-white/10 mx-auto flex items-center justify-center text-[#D4AF62]">
          <AppIcon name="Trophy" size="lg" />
        </div>
        <h1 className="text-xl font-bold">{t.quiz.resultsTitle}</h1>
        <p className="text-3xl font-extrabold text-[#D4AF62]">{attempt.scorePct}%</p>
        <p className="text-xs text-slate-200">
          {attempt.correctCount} / {attempt.totalQuestions} {t.quiz.correctAnswers}
        </p>
      </Card>

      <div className="grid grid-cols-3 gap-2.5">
        <StatCard icon="Check" label={t.quiz.accuracy} value={`${attempt.scorePct}%`} accent="turquoise" />
        <StatCard icon="Sparkles" label={t.quiz.pointsEarned} value={`+${attempt.pointsEarned}`} accent="gold" />
        <StatCard
          icon="Clock"
          label={t.quiz.timeSpent}
          value={tInterpolate(t.common.seconds, { n: attempt.timeSpentSeconds })}
          accent="blue"
        />
      </div>

      <div className="flex gap-2.5 flex-wrap">
        {incorrectCount > 0 && (
          <Button variant="gold" icon="RefreshCw" loading={retrying} onClick={handleRetryIncorrect} className="flex-1">
            {t.quiz.retryIncorrect} ({incorrectCount})
          </Button>
        )}
        <Button variant="primary" icon="Brain" onClick={() => navigate('/quiz')} className="flex-1">
          {t.quiz.newQuiz}
        </Button>
      </div>

      {/* Breakdown with Explanations */}
      <div className="space-y-3">
        {breakdown.map((item, idx) => (
          <Card key={item.questionId} className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <Badge variant={item.isCorrect ? 'success' : 'danger'}>
                {idx + 1}. {item.isCorrect ? 'OK' : 'X'}
              </Badge>
              {item.articleNumber && (
                <button
                  type="button"
                  onClick={() => navigate(`/article/${item.articleNumber}`)}
                  className="text-xs font-semibold text-[#2563EB] hover:underline cursor-pointer"
                >
                  {tInterpolate(t.quiz.sourceArticle, { n: item.articleNumber })}
                </button>
              )}
            </div>
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              {pickLocalized(item as unknown as Record<string, unknown>, 'prompt', lang)}
            </p>
            {!item.isCorrect && (
              <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                {pickLocalized(item as unknown as Record<string, unknown>, 'correctOptionText', lang)}
              </p>
            )}
            <p className="text-xs text-[var(--text-secondary)] bg-[var(--bg-subtle)] p-2.5 rounded-xl">
              <strong className="block text-[11px] uppercase text-[var(--text-muted)] mb-0.5">{t.quiz.explanation}</strong>
              {pickLocalized(item as unknown as Record<string, unknown>, 'explanation', lang)}
            </p>
          </Card>
        ))}
      </div>
    </div>
  );
};
