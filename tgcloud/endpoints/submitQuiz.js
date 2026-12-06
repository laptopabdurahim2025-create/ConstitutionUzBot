import { ensureCoreSeeded } from '../lib/seed.js';
import { upsertTelegramUser } from '../lib/users.js';
import { answerSingleQuestion, submitQuizAttempt } from '../lib/quiz-engine.js';

export default async function (input, ctx) {
  await ensureCoreSeeded();
  const { user } = await upsertTelegramUser(ctx.initData.user);

  if (input?.action === 'answer') {
    return answerSingleQuestion(user.id, {
      attemptId: input?.attemptId,
      questionId: input?.questionId,
      selectedOptionId: input?.selectedOptionId,
    });
  }

  return submitQuizAttempt(user.id, {
    attemptId: input?.attemptId,
    answers: input?.answers ?? [],
    timeSpentSeconds: input?.timeSpentSeconds ?? 0,
  });
}
