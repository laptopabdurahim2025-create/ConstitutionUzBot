import { db } from 'sdk';
import { eq } from 'sdk/db';
import { users } from '../schema.js';
import { ensureCoreSeeded } from '../lib/seed.js';
import { upsertTelegramUser } from '../lib/users.js';

export default async function (chatMemberUpdated) {
  if (!chatMemberUpdated || !chatMemberUpdated.from) return;
  try {
    await ensureCoreSeeded();
    const newStatus = chatMemberUpdated.new_chat_member?.status;
    const isBlocked = newStatus === 'kicked' || newStatus === 'left';
    const { user } = await upsertTelegramUser(chatMemberUpdated.from, {
      markBotStarted: !isBlocked,
      enforceNotBlocked: false,
    });
    await db
      .update(users)
      .set({ botBlocked: isBlocked, updatedAt: new Date() })
      .where(eq(users.id, user.id))
      .run();
  } catch (err) {
    console.error('my_chat_member handler error:', err);
  }
}
