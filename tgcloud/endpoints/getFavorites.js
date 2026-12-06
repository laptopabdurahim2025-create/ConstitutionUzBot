import { ensureCoreSeeded } from '../lib/seed.js';
import { upsertTelegramUser } from '../lib/users.js';
import { listFavorites } from '../lib/articles.js';

export default async function (input, ctx) {
  await ensureCoreSeeded();
  const { user } = await upsertTelegramUser(ctx.initData.user);
  return listFavorites(user.id, { page: input?.page ?? 1, pageSize: input?.pageSize ?? 30 });
}
