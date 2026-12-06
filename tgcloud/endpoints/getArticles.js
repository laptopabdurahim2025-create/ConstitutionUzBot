import { ensureCoreSeeded } from '../lib/seed.js';
import { upsertTelegramUser } from '../lib/users.js';
import { listArticles } from '../lib/articles.js';
import { assertOptionalPositiveInt } from '../lib/validation.js';

export default async function (input, ctx) {
  await ensureCoreSeeded();
  await upsertTelegramUser(ctx.initData.user);
  const sectionId = assertOptionalPositiveInt(input?.sectionId, 'sectionId', { min: 1, max: 6 });
  const chapterId = assertOptionalPositiveInt(input?.chapterId, 'chapterId', { min: 1, max: 27 });
  return listArticles({
    sectionId,
    chapterId,
    page: input?.page ?? 1,
    pageSize: input?.pageSize ?? 30,
  });
}
