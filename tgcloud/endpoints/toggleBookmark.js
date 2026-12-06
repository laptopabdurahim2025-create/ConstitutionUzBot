import { ensureCoreSeeded } from '../lib/seed.js';
import { upsertTelegramUser } from '../lib/users.js';
import { toggleBookmark } from '../lib/articles.js';

export default async function (input, ctx) {
  await ensureCoreSeeded();
  const { user } = await upsertTelegramUser(ctx.initData.user);
  return toggleBookmark(user.id, input?.articleNumber, {
    note: input?.note ?? '',
    scrollOffset: input?.scrollOffset ?? 0,
    remove: Boolean(input?.remove),
  });
}
