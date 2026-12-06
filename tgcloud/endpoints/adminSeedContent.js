import { EndpointError } from 'sdk';
import { bootstrapOwner, seedConstitutionData, seedQuizzesAndAchievements } from '../lib/seed.js';
import { INITIAL_OWNER_TG_ID } from '../lib/owner-config.js';
import { requireAdminPermission, getOwnerBootstrapStatus } from '../lib/permissions.js';
import { logAudit } from '../lib/audit.js';
import { syncBotMenuButton } from '../lib/bot.js';

export default async function (input, ctx) {
  const action = input?.action || 'verify';

  if (action === 'bootstrap_owner') {
    const status = await getOwnerBootstrapStatus();
    if (status.bootstrapped) {
      throw new EndpointError('Owner has already been bootstrapped', { code: 'OWNER_ALREADY_EXISTS' });
    }
    const callerId = Number(ctx?.initData?.user?.id);
    if (!INITIAL_OWNER_TG_ID || callerId !== Number(INITIAL_OWNER_TG_ID)) {
      throw new EndpointError(
        'Owner bootstrap requires INITIAL_OWNER_TG_ID to be configured in tgcloud/lib/owner-config.js and called by that Telegram account',
        { code: 'OWNER_BOOTSTRAP_LOCKED' },
      );
    }
    const res = await bootstrapOwner(INITIAL_OWNER_TG_ID);
    await logAudit({
      actorTgId: INITIAL_OWNER_TG_ID,
      actorRole: 'owner',
      action: 'owner.bootstrap',
      targetEntity: 'admin',
      targetId: INITIAL_OWNER_TG_ID,
    });
    return res;
  }

  if (action === 'sync_menu_button') {
    const actor = await requireAdminPermission(ctx?.initData?.user?.id, 'settings.manage');
    const menuRes = await syncBotMenuButton();
    await logAudit({
      actorTgId: actor.tgId,
      actorRole: actor.roleCode,
      action: 'bot.sync_menu_button',
      targetEntity: 'bot',
      metadata: menuRes,
    });
    return menuRes;
  }

  // Re-import / re-verify Constitution dataset (admin-only)
  const actor = await requireAdminPermission(ctx?.initData?.user?.id, 'settings.manage');
  const force = Boolean(input?.force);
  const constitutionReport = await seedConstitutionData({ force });
  await seedQuizzesAndAchievements({ force });

  await logAudit({
    actorTgId: actor.tgId,
    actorRole: actor.roleCode,
    action: 'content.seed_verify',
    targetEntity: 'content_sources',
    targetId: 'constitution_uz_official',
    metadata: constitutionReport,
  });

  return {
    ok: true,
    constitutionReport,
  };
}
