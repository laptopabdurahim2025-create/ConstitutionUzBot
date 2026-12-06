import { ensureCoreSeeded } from '../lib/seed.js';
import { upsertTelegramUser } from '../lib/users.js';
import { submitReport } from '../lib/articles.js';

export default async function (input, ctx) {
  await ensureCoreSeeded();
  const { user } = await upsertTelegramUser(ctx.initData.user);
  const report = await submitReport(user.id, {
    articleNumber: input?.articleNumber ?? null,
    questionId: input?.questionId ?? null,
    reportType: input?.reportType ?? 'typo',
    message: input?.message,
  });
  return { report };
}
