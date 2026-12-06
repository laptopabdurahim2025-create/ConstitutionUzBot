import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppIcon, Badge, Button, Card, QuizCard, Skeleton, Switch } from '@/components/ui';
import { apiClient } from '@/services/api';
import { useAppStore } from '@/stores/appStore';
import { formatLocalizedDate, getTranslations } from '@/locales';
import { hapticImpact } from '@/services/telegram';
import type { QuizAttempt, QuizCategory, QuizDifficulty } from '@/types';

export const QuizCategoriesPage: React.FC = () => {
  const navigate = useNavigate();
  const { preferences, setActiveQuiz, pushToast } = useAppStore();
  const t = getTranslations(preferences.uiLanguage);

  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [quizzes, setQuizzes] = useState<QuizCategory[]>([]);
  const [history, setHistory] = useState<QuizAttempt[]>([]);
  const [difficulty, setDifficulty] = useState<QuizDifficulty>('medium');
  const [count, setCount] = useState<number>(10);
  const [timerEnabled, setTimerEnabled] = useState(true);

  useEffect(() => {
    Promise.all([apiClient.getQuizCatalog(), apiClient.getQuizHistory(1)])
      .then(([cat, hist]) => {
        setQuizzes(cat.quizzes.filter((q) => !q.isDaily));
        setHistory(hist.items);
      })
      .finally(() => setLoading(false));
  }, []);

  const launchQuiz = async (opts: { quizId?: number; diff?: QuizDifficulty; cnt?: number; mode?: string }) => {
    setStarting(true);
    hapticImpact('medium');
    try {
      const started = await apiClient.startQuiz({
        quizId: opts.quizId ?? null,
        difficulty: opts.diff ?? difficulty,
        count: opts.cnt ?? count,
        mode: opts.mode ?? 'standard',
      });
      setActiveQuiz({
        attempt: started.attempt,
        questions: started.questions,
        answers: {},
        startedAtMs: Date.now(),
        timerEnabled,
      });
      navigate('/quiz/play');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : t.common.errorTitle);
    } finally {
      setStarting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-44" />
        <Skeleton className="h-28" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-lg font-bold text-[var(--text-primary)]">{t.quiz.title}</h1>
        <p className="text-xs text-[var(--text-muted)]">{t.quiz.subtitle}</p>
      </div>

      {/* Custom Quiz Builder */}
      <Card className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold">{t.quiz.customQuiz}</h2>
          <Button variant="gold" size="sm" icon="Flame" onClick={() => navigate('/daily')}>
            {t.quiz.dailyTitle}
          </Button>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-[var(--text-secondary)]">{t.quiz.difficulty}</p>
          <div className="grid grid-cols-4 gap-2">
            {(['easy', 'medium', 'hard', 'mixed'] as const).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDifficulty(d)}
                className={`py-2 px-2 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                  difficulty === d
                    ? 'bg-[#2563EB] text-white border-[#2563EB]'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-primary)] border-transparent'
                }`}
              >
                {t.quiz[d]}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-[var(--text-secondary)]">{t.quiz.questionCount}</p>
          <div className="grid grid-cols-4 gap-2">
            {[5, 10, 20, 30].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCount(c)}
                className={`py-2 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                  count === c
                    ? 'bg-[#102A43] text-[#D4AF62] border-[#102A43]'
                    : 'bg-[var(--bg-subtle)] text-[var(--text-primary)] border-transparent'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between pt-1">
          <span className="text-xs font-medium text-[var(--text-secondary)]">{t.quiz.timerToggle}</span>
          <Switch checked={timerEnabled} onChange={setTimerEnabled} label={t.quiz.timerToggle} />
        </div>

        <Button
          variant="primary"
          size="lg"
          icon="Brain"
          className="w-full"
          loading={starting}
          onClick={() => launchQuiz({})}
        >
          {t.quiz.startQuiz}
        </Button>
      </Card>

      {/* Topic Categories */}
      <section className="space-y-2.5">
        <h2 className="text-sm font-semibold">{t.quiz.categories}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {quizzes.map((qz) => (
            <QuizCard
              key={qz.id}
              quiz={qz}
              lang={preferences.uiLanguage}
              startLabel={t.quiz.startQuiz}
              onStart={() => launchQuiz({ quizId: qz.id, diff: qz.difficulty, cnt: qz.questionCount })}
            />
          ))}
        </div>
      </section>

      {/* Personal Quiz History */}
      {history.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-sm font-semibold">{t.quiz.historyTitle}</h2>
          <div className="space-y-2">
            {history.slice(0, 6).map((att) => (
              <Card key={att.id} className="flex items-center justify-between gap-3 py-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[var(--bg-subtle)] text-[#2563EB] flex items-center justify-center">
                    <AppIcon name="Trophy" size="sm" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold">
                      {att.correctCount}/{att.totalQuestions} ({att.scorePct}%)
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {formatLocalizedDate(att.completedAt, preferences.uiLanguage)} · {att.difficulty}
                    </p>
                  </div>
                </div>
                <Badge variant="gold">+{att.pointsEarned}</Badge>
              </Card>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
