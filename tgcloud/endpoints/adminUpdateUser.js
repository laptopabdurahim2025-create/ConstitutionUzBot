import { api, db, EndpointError } from 'sdk';
import { eq } from 'sdk/db';
import { users, admins } from '../schema.js';
import { ensureCoreSeeded } from '../lib/seed.js';
import { sendUserProfileMessage, upsertTelegramUser } from '../lib/users.js';
import { canModifyTargetAdmin, requireAdminPermission } from '../lib/permissions.js';
import { getMiniAppUrl } from '../lib/bot.js';
import { logAudit } from '../lib/audit.js';

let cachedBotUsername = null;

export default async function (input, ctx) {
  await ensureCoreSeeded();
  await upsertTelegramUser(ctx.initData.user);

  const action = input?.action;
  const targetTgId = Number(input?.targetTgId);
  if (!Number.isInteger(targetTgId) || targetTgId <= 0) {
    throw new EndpointError('Valid targetTgId is required', { code: 'INVALID_TARGET' });
  }

  const targetUser = await db.select().from(users).where(eq(users.tgId, targetTgId)).get();
  if (!targetUser) {
    throw new EndpointError('Registered user not found', { code: 'USER_NOT_FOUND' });
  }

  if (action === 'set_status') {
    const actor = await requireAdminPermission(ctx.initData.user.id, 'users.block');
    const nextStatus = input?.status === 'blocked' ? 'blocked' : 'active';

    if (targetTgId === ctx.initData.user.id && nextStatus === 'blocked') {
      throw new EndpointError('You cannot block yourself', { code: 'SELF_ACTION_FORBIDDEN' });
    }
    const existingAdmin = await db.select().from(admins).where(eq(admins.tgId, targetTgId)).get();
    if (existingAdmin?.isProtectedOwner || existingAdmin?.roleCode === 'owner') {
      throw new EndpointError('The protected Owner cannot be blocked', { code: 'OWNER_PROTECTED' });
    }

    const [updated] = await db
      .update(users)
      .set({ status: nextStatus, updatedAt: new Date() })
      .where(eq(users.id, targetUser.id))
      .returning()
      .run();

    await logAudit({
      actorTgId: actor.tgId,
      actorRole: actor.roleCode,
      action: nextStatus === 'blocked' ? 'user.block' : 'user.unblock',
      targetEntity: 'user',
      targetId: targetTgId,
      metadata: { reason: input?.reason ?? null },
    });

    return { user: updated };
  }

  if (action === 'set_role') {
    const actor = await requireAdminPermission(ctx.initData.user.id, 'users.roles');
    const roleCode = input?.roleCode ? String(input.roleCode) : null;

    await canModifyTargetAdmin(actor, targetTgId, roleCode);

    if (!roleCode) {
      await db
        .update(admins)
        .set({ isActive: false, updatedAt: new Date() })
        .where(eq(admins.tgId, targetTgId))
        .run();

      await logAudit({
        actorTgId: actor.tgId,
        actorRole: actor.roleCode,
        action: 'admin.revoke',
        targetEntity: 'admin',
        targetId: targetTgId,
      });

      return { targetTgId, roleCode: null };
    }

    const [savedAdmin] = await db
      .insert(admins)
      .values({
        tgId: targetTgId,
        roleCode,
        grantedByTgId: actor.tgId,
        note: typeof input?.note === 'string' ? input.note.slice(0, 300) : null,
        isActive: true,
        isProtectedOwner: false,
      })
      .onConflictDoUpdate({
        target: admins.tgId,
        set: {
          roleCode,
          grantedByTgId: actor.tgId,
          isActive: true,
          updatedAt: new Date(),
        },
      })
      .returning()
      .run();

    await logAudit({
      actorTgId: actor.tgId,
      actorRole: actor.roleCode,
      action: 'admin.set_role',
      targetEntity: 'admin',
      targetId: targetTgId,
      metadata: { roleCode },
    });

    return { admin: savedAdmin };
  }

  if (action === 'send_profile_link') {
    const actor = await requireAdminPermission(ctx.initData.user.id, 'users.view');
    if (!cachedBotUsername) {
      try {
        const me = await api.getMe();
        if (me?.username) cachedBotUsername = me.username;
      } catch {
        // fallback below
      }
    }
    const miniAppUrl = await getMiniAppUrl().catch(() => null);
    const result = await sendUserProfileMessage({
      chatId: actor.tgId,
      targetUser,
      headerHtml: `👤 <b>Foydalanuvchi profili</b>`,
      footerHtml: `<i>Profilga oʻtish uchun quyidagi tugmani bosing.</i>`,
      miniAppUrl,
    });
    return {
      sent: result.sent,
      privacyRestricted: result.privacyRestricted,
      botUsername: cachedBotUsername || 'ConstitutionUzBot',
    };
  }

  throw new EndpointError('Unknown user management action', { code: 'INVALID_ACTION' });
}
