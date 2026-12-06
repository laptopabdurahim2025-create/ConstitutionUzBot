import { ensureCoreSeeded } from '../lib/seed.js';
import { upsertTelegramUser } from '../lib/users.js';
import { getArticleByNumber } from '../lib/articles.js';

export default async function (input, ctx) {
  await ensureCoreSeeded();
  const { user } = await upsertTelegramUser(ctx.initData.user);
  const recordRead = input?.recordRead !== false;
  return getArticleByNumber(input?.articleNumber, { userId: user.id, recordRead });
}
