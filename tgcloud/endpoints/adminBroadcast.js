import { api, db, EndpointError } from 'sdk';
import { eq, and, desc, gte } from 'sdk/db';
import { announcements, notifications, users, admins } from '../schema.js';
import { ensureCoreSeeded } from '../lib/seed.js';
import { upsertTelegramUser } from '../lib/users.js';
import { requireAdminPermission } from '../lib/permissions.js';
import { logAudit } from '../lib/audit.js';
import { assertNonEmptyString } from '../lib/validation.js';

async function resolveTargets(audience, targetTgId = null) {
  if (audience === 'single') {
    const idNum = Number(targetTgId);
    if (!Number.isInteger(idNum) || idNum <= 0) {
      throw new EndpointError('Valid targetTgId is required for single-user messaging', {
        code: 'INVALID_TARGET',
      });
    }
    const targetUser = await db.select().from(users).where(eq(users.tgId, idNum)).get();
    if (!targetUser) {
      throw new EndpointError('Selected user was not found in registered users', {
        code: 'USER_NOT_FOUND',
      });
    }
    if (targetUser.status !== 'active' || targetUser.botBlocked || !targetUser.botStarted) {
      throw new EndpointError(
        'Cannot message this user: user has blocked the bot, is suspended, or has not started the bot yet',
        { code: 'TARGET_UNREACHABLE' },
      );
    }
    return [targetUser];
  }

  if (audience === 'admins') {
    const adminRows = await db.select().from(admins).where(eq(admins.isActive, true)).all();
    const adminIds = new Set(adminRows.map((a) => a.tgId));
    const userRows = await db
      .select()
      .from(users)
      .where(and(eq(users.status, 'active'), eq(users.botBlocked, false), eq(users.botStarted, true)))
      .all();
    return userRows.filter((u) => adminIds.has(u.tgId));
  }

  if (audience === 'active_7d') {
    const cutoff = new Date(Date.now() - 7 * 86_400_000);
    return db
      .select()
      .from(users)
      .where(
        and(
          eq(users.status, 'active'),
          eq(users.botBlocked, false),
          eq(users.botStarted, true),
          gte(users.lastActiveAt, cutoff),
        ),
      )
      .all();
  }

  return db
    .select()
    .from(users)
    .where(and(eq(users.status, 'active'), eq(users.botBlocked, false), eq(users.botStarted, true)))
    .all();
}

export default async function (input, ctx) {
  await ensureCoreSeeded();
  await upsertTelegramUser(ctx.initData.user);
  const actor = await requireAdminPermission(ctx.initData.user.id, 'broadcast.send');

  const action = input?.action || 'history';

  if (action === 'history') {
    const items = await db
      .select()
      .from(announcements)
      .orderBy(desc(announcements.createdAt))
      .limit(20)
      .all();
    return { items };
  }

  const audience = ['all', 'active_7d', 'admins', 'single'].includes(input?.audience) ? input.audience : 'all';
  const targetTgId = input?.targetTgId ? Number(input.targetTgId) : null;

  if (action === 'preview') {
    const targets = await resolveTargets(audience, targetTgId);
    return {
      audience,
      targetCount: targets.length,
      targetUser:
        audience === 'single' && targets[0]
          ? {
              tgId: targets[0].tgId,
              firstName: targets[0].firstName,
              username: targets[0].username,
            }
          : null,
    };
  }

  const title = assertNonEmptyString(input?.title || 'Eʼlon', 'title', { max: 200 });
  const messageHtml = assertNonEmptyString(input?.messageHtml, 'messageHtml', { min: 2, max: 3800 });

  if (action === 'test') {
    try {
      await api.sendMessage({
        chat_id: actor.tgId,
        text: `<b>[TEST] ${title}</b>\n\n${messageHtml}`,
        parse_mode: 'HTML',
      });
      return { sentTest: true, chatId: actor.tgId };
    } catch (err) {
      throw new EndpointError(`Test send failed: ${err?.description || err?.message}`, {
        code: 'TELEGRAM_SEND_FAILED',
      });
    }
  }

  if (action === 'send') {
    const targets = await resolveTargets(audience, targetTgId);
    const audienceLabel = audience === 'single' ? `single:${targets[0].tgId}` : audience;

    const [record] = await db
      .insert(announcements)
      .values({
        createdByTgId: actor.tgId,
        title,
        messageHtml,
        audience: audienceLabel,
        status: 'draft',
        totalTargets: targets.length,
      })
      .returning()
      .run();

    let successCount = 0;
    let failureCount = 0;
    const errors = [];

    for (const target of targets) {
      try {
        await api.sendMessage({
          chat_id: target.tgId,
          text: `<b>${title}</b>\n\n${messageHtml}`,
          parse_mode: 'HTML',
        });
        successCount += 1;

        if (audience === 'single') {
          await db
            .insert(notifications)
            .values({
              userId: target.id,
              type: 'announcement',
              titleUz: title,
              titleRu: title,
              titleEn: title,
              bodyUz: messageHtml.replace(/<[^>]+>/g, ''),
              bodyRu: messageHtml.replace(/<[^>]+>/g, ''),
              bodyEn: messageHtml.replace(/<[^>]+>/g, ''),
              isRead: false,
            })
            .run();
        }
      } catch (err) {
        failureCount += 1;
        if (err?.code === 403) {
          await db
            .update(users)
            .set({ botBlocked: true })
            .where(eq(users.id, target.id))
            .run();
        }
        if (errors.length < 20) {
          errors.push({ tgId: target.tgId, code: err?.code ?? null, reason: err?.description || err?.message });
        }
      }
    }

    const finalStatus =
      failureCount === 0 ? 'sent' : successCount === 0 && targets.length > 0 ? 'failed' : 'partial';

    const [updated] = await db
      .update(announcements)
      .set({
        status: finalStatus,
        successCount,
        failureCount,
        errorSummary: errors,
        sentAt: new Date(),
      })
      .where(eq(announcements.id, record.id))
      .returning()
      .run();

    await logAudit({
      actorTgId: actor.tgId,
      actorRole: actor.roleCode,
      action: audience === 'single' ? 'broadcast.send_single' : 'broadcast.send',
      targetEntity: audience === 'single' ? 'user' : 'announcement',
      targetId: audience === 'single' ? String(targets[0].tgId) : String(record.id),
      metadata: { audience: audienceLabel, totalTargets: targets.length, successCount, failureCount },
    });

    return { announcement: updated };
  }

  throw new EndpointError('Invalid broadcast action', { code: 'INVALID_ACTION' });
}
