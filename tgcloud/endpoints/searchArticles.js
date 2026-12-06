import { ensureCoreSeeded } from '../lib/seed.js';
import { upsertTelegramUser } from '../lib/users.js';
import { searchArticles } from '../lib/articles.js';
import { assertOptionalPositiveInt } from '../lib/validation.js';

export default async function (input, ctx) {
  await ensureCoreSeeded();
  const { user } = await upsertTelegramUser(ctx.initData.user);
  const sectionId = assertOptionalPositiveInt(input?.sectionId, 'sectionId', { min: 1, max: 6 });
  return searchArticles({
    query: input?.query ?? '',
    sectionId,
    page: input?.page ?? 1,
    pageSize: input?.pageSize ?? 20,
    userId: user.id,
  });
}
