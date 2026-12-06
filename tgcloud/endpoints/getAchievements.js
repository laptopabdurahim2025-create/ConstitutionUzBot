import { db } from 'sdk';
import { eq } from 'sdk/db';
import { achievements, userAchievements } from '../schema.js';
import { ensureCoreSeeded } from '../lib/seed.js';
import { upsertTelegramUser } from '../lib/users.js';

export default async function (_input, ctx) {
  await ensureCoreSeeded();
  const { user } = await upsertTelegramUser(ctx.initData.user);
  const all = await db.select().from(achievements).all();
  const unlocked = await db.select().from(userAchievements).where(eq(userAchievements.userId, user.id)).all();
  const unlockedMap = new Map(unlocked.map((u) => [u.achievementId, u.unlockedAt]));

  return {
    items: all.map((a) => ({
      ...a,
      unlocked: unlockedMap.has(a.id),
      unlockedAt: unlockedMap.get(a.id) ?? null,
    })),
    unlockedCount: unlocked.length,
    totalCount: all.length,
  };
}
