import { ensureCoreSeeded } from '../lib/seed.js';
import { upsertTelegramUser } from '../lib/users.js';
import { getUserStatistics } from '../lib/quiz-engine.js';

export default async function (_input, ctx) {
  await ensureCoreSeeded();
  const { user } = await upsertTelegramUser(ctx.initData.user);
  return getUserStatistics(user.id);
}
