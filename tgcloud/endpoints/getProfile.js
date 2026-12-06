import { ensureCoreSeeded } from '../lib/seed.js';
import { upsertTelegramUser } from '../lib/users.js';
import { getUserStatistics } from '../lib/quiz-engine.js';
import { getOwnerBootstrapStatus } from '../lib/permissions.js';

export default async function (_input, ctx) {
  await ensureCoreSeeded();
  const { user, preferences, admin } = await upsertTelegramUser(ctx.initData.user);
  const [stats, bootstrap] = await Promise.all([getUserStatistics(user.id), getOwnerBootstrapStatus()]);
  return {
    user: {
      ...user,
      photoUrl: user.photoUrl ?? ctx.initData.user?.photo_url ?? null,
    },
    preferences,
    admin: admin
      ? {
          roleCode: admin.roleCode,
          roleName: admin.roleName,
          permissions: admin.permissions,
          isProtectedOwner: admin.isProtectedOwner,
        }
      : null,
    ownerBootstrapped: bootstrap.bootstrapped,
    stats,
  };
}
