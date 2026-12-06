import { ensureCoreSeeded } from '../lib/seed.js';
import { upsertTelegramUser } from '../lib/users.js';
import { getLeaderboard } from '../lib/quiz-engine.js';

export default async function (input, ctx) {
  await ensureCoreSeeded();
  const { user } = await upsertTelegramUser(ctx.initData.user);
  const period = ['all_time', 'weekly', 'daily'].includes(input?.period) ? input.period : 'all_time';
  return getLeaderboard({
    period,
    page: input?.page ?? 1,
    pageSize: input?.pageSize ?? 25,
    currentUserId: user.id,
  });
}
