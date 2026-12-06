import { ensureCoreSeeded } from '../lib/seed.js';
import { upsertTelegramUser } from '../lib/users.js';
import { getConstitutionOverview, listSections } from '../lib/articles.js';

export default async function (_input, ctx) {
  await ensureCoreSeeded();
  await upsertTelegramUser(ctx.initData.user);
  const [sections, overview] = await Promise.all([listSections(), getConstitutionOverview()]);
  return {
    sections,
    preamble: overview.preamble,
    metadata: overview.metadata,
    counts: overview.counts,
  };
}
