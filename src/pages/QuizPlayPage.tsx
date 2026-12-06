import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppIcon, Badge, Button, Card, EmptyState, ProgressBar } from '@/components/ui';
import { apiClient } from '@/services/api';
import { useAppStore } from '@/stores/appStore';
import { getTranslations, pickLocalized, tInterpolate } from '@/locales';
import { hapticImpact, hapticNotification } from '@/services/telegram';

export const QuizPlayPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    preferences,
    activeQuiz,
    setAnswerForQuestion,
    setActiveQuiz,
    setLastQuizResult,
    pushToast,
    refreshDashboard,
  } = useAppStore();
  const t = getTranslations(preferences.uiLanguage);
  const lang = preferences.uiLanguage;

  const [index, setIndex] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  const timeLimit = activeQuiz?.attempt.timeLimitSeconds || (activeQuiz ? activeQuiz.questions.length * 35 : 300);

  useEffect(() => {
    if (!activeQuiz?.timerEnabled) return;
    const id = setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - activeQuiz.startedAtMs) / 1000));
    }, 1000);
    return () => clearInterval(id);
  }, [activeQuiz?.timerEnabled, activeQuiz?.startedAtMs]);

  if (!activeQuiz || activeQuiz.questions.length === 0) {
    return (
      <EmptyState
        icon="Brain"
        title={t.quiz.title}
        action={
          <Button variant="primary" onClick={() => navigate('/quiz')}>
            {t.quiz.newQuiz}
          </Button>
        }
      />
    );
  }

  const question = activeQuiz.questions[index];
  const selectedId = activeQuiz.answers[question.id];
  const total = activeQuiz.questions.length;
  const remaining = Math.max(0, timeLimit - elapsedSec);
  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;

  const handleSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const answers = Object.entries(activeQuiz.answers).map(([qId, optId]) => ({
        questionId: Number(qId),
        selectedOptionId: Number(optId),
      }));
      const timeSpentSeconds = Math.floor((Date.now() - activeQuiz.startedAtMs) / 1000);
      const res = await apiClient.submitQuiz({
        attemptId: activeQuiz.attempt.id,
        answers,
        timeSpentSeconds,
      });
      hapticNotification(res.attempt.scorePct >= 70 ? 'success' : 'warning');
      setLastQuizResult({ attempt: res.attempt, breakdown: res.breakdown });
      setActiveQuiz(null);
      refreshDashboard();
      navigate('/quiz/results', { replace: true });
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : t.common.errorTitle);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Progress & Timer */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs font-medium">
          <span className="text-[var(--text-secondary)]">
            {tInterpolate(t.quiz.questionOf, { current: index + 1, total })}
          </span>
          <div className="flex items-center gap-2">
            <Badge variant="navy">{question.difficulty.toUpperCase()}</Badge>
            {activeQuiz.timerEnabled && (
              <Badge variant={remaining < 30 ? 'danger' : 'blue'}>
                <AppIcon name="Clock" size="xs" />
                {mins}:{String(secs).padStart(2, '0')}
              </Badge>
            )}
          </div>
        </div>
        <ProgressBar value={index + 1} max={total} color="blue" />
      </div>

      {/* Question Card */}
      <Card className="p-5 space-y-4">
        <h2 className="text-base font-semibold leading-snug text-[var(--text-primary)]">
          {pickLocalized(question as unknown as Record<string, unknown>, 'prompt', lang)}
        </h2>

        <div className="space-y-2.5">
          {question.options.map((opt, oIdx) => {
            const isSelected = selectedId === opt.id;
            const letter = ['A', 'B', 'C', 'D', 'E'][oIdx] || String(oIdx + 1);
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  hapticImpact('light');
                  setAnswerForQuestion(question.id, opt.id);
                }}
                className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-start gap-3 cursor-pointer ${
                  isSelected
                    ? 'border-[#2563EB] bg-[#2563EB]/10 ring-1 ring-[#2563EB]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 hover:border-[var(--border-strong)]'
                }`}
              >
                <span
                  className={`w-6 h-6 rounded-lg text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 ${
                    isSelected ? 'bg-[#2563EB] text-white' : 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                  }`}
                >
                  {letter}
                </span>
                <span className="text-sm text-[var(--text-primary)] leading-snug">
                  {pickLocalized(opt as unknown as Record<string, unknown>, 'text', lang)}
                </span>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Navigation Buttons */}
      <div className="flex items-center justify-between gap-3">
        <Button
          variant="outline"
          icon="ChevronLeft"
          disabled={index === 0}
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
        >
          {t.common.previous}
        </Button>

        {index < total - 1 ? (
          <Button
            variant="primary"
            iconRight="ChevronRight"
            disabled={!selectedId}
            onClick={() => setIndex((i) => Math.min(total - 1, i + 1))}
          >
            {t.quiz.nextQuestion}
          </Button>
        ) : (
          <Button variant="gold" icon="Check" loading={submitting} onClick={handleSubmit}>
            {t.quiz.finishQuiz}
          </Button>
        )}
      </div>
    </div>
  );
};
