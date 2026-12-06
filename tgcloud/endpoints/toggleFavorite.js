import { ensureCoreSeeded } from '../lib/seed.js';
import { upsertTelegramUser } from '../lib/users.js';
import { toggleFavorite } from '../lib/articles.js';

export default async function (input, ctx) {
  await ensureCoreSeeded();
  const { user } = await upsertTelegramUser(ctx.initData.user);
  return toggleFavorite(user.id, input?.articleNumber);
}
