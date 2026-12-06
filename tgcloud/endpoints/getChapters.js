import { ensureCoreSeeded } from '../lib/seed.js';
import { upsertTelegramUser } from '../lib/users.js';
import { listChapters } from '../lib/articles.js';
import { assertOptionalPositiveInt } from '../lib/validation.js';

export default async function (input, ctx) {
  await ensureCoreSeeded();
  await upsertTelegramUser(ctx.initData.user);
  const sectionNumber = assertOptionalPositiveInt(input?.sectionNumber, 'sectionNumber', { min: 1, max: 6 });
  const chapters = await listChapters({ sectionNumber });
  return { chapters };
}
