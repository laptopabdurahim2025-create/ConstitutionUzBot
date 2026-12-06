import { db } from 'sdk';
import { eq, and } from 'sdk/db';
import { notifications } from '../schema.js';
import { ensureCoreSeeded } from '../lib/seed.js';
import { getUserNotifications, upsertTelegramUser } from '../lib/users.js';

export default async function (input, ctx) {
  await ensureCoreSeeded();
  const { user } = await upsertTelegramUser(ctx.initData.user);

  if (input?.action === 'mark_read') {
    if (input?.notificationId) {
      await db
        .update(notifications)
        .set({ isRead: true })
        .where(and(eq(notifications.id, Number(input.notificationId)), eq(notifications.userId, user.id)))
        .run();
    } else {
      await db
        .update(notifications)
        .set({ isRead: true })
        .where(eq(notifications.userId, user.id))
        .run();
    }
  }

  return getUserNotifications(user.id, { page: input?.page ?? 1, pageSize: input?.pageSize ?? 25 });
}
