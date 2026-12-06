import { ensureCoreSeeded } from '../lib/seed.js';
import { upsertTelegramUser } from '../lib/users.js';
import { getQuizCatalog, startQuizAttempt } from '../lib/quiz-engine.js';

export default async function (input, ctx) {
  await ensureCoreSeeded();
  const { user } = await upsertTelegramUser(ctx.initData.user);
  const action = input?.action || 'catalog';

  if (action === 'start') {
    return startQuizAttempt(user.id, {
      quizId: input?.quizId ?? null,
      difficulty: input?.difficulty ?? 'mixed',
      count: input?.count ?? 10,
      mode: input?.mode ?? 'standard',
      retryAttemptId: input?.retryAttemptId ?? null,
    });
  }

  return getQuizCatalog();
}
