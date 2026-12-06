import { ensureCoreSeeded } from '../lib/seed.js';
import { upsertTelegramUser } from '../lib/users.js';
import { listBookmarks, listReadingHistory } from '../lib/articles.js';

export default async function (input, ctx) {
  await ensureCoreSeeded();
  const { user } = await upsertTelegramUser(ctx.initData.user);
  const [history, bookmarks] = await Promise.all([
    listReadingHistory(user.id, { page: input?.page ?? 1, pageSize: input?.pageSize ?? 30 }),
    listBookmarks(user.id, { page: 1, pageSize: 50 }),
  ]);
  return { history, bookmarks };
}
