import { db, EndpointError } from 'sdk';
import { eq, and } from 'sdk/db';
import { admins, adminRoles, appSettings } from '../schema.js';

export const ROLE_DEFINITIONS = [
  {
    code: 'owner',
    name: 'Owner',
    rank: 100,
    description: 'Protected project owner with full unrestricted administrative control.',
    permissions: [
      'admin.view',
      'users.view',
      'users.block',
      'users.roles',
      'content.view',
      'content.edit',
      'content.publish',
      'content.delete',
      'quiz.edit',
      'quiz.delete',
      'broadcast.send',
      'audit.view',
      'reports.manage',
      'settings.manage',
    ],
  },
  {
    code: 'super_admin',
    name: 'Super Admin',
    rank: 80,
    description: 'Senior administrator able to manage content, users, roles (except owner), and broadcasts.',
    permissions: [
      'admin.view',
      'users.view',
      'users.block',
      'users.roles',
      'content.view',
      'content.edit',
      'content.publish',
      'content.delete',
      'quiz.edit',
      'quiz.delete',
      'broadcast.send',
      'audit.view',
      'reports.manage',
      'settings.manage',
    ],
  },
  {
    code: 'admin',
    name: 'Admin',
    rank: 60,
    description: 'Platform administrator able to manage users, content, quizzes, and broadcasts.',
    permissions: [
      'admin.view',
      'users.view',
      'users.block',
      'content.view',
      'content.edit',
      'content.publish',
      'quiz.edit',
      'broadcast.send',
      'audit.view',
      'reports.manage',
    ],
  },
  {
    code: 'moderator',
    name: 'Moderator',
    rank: 40,
    description: 'Community moderator able to review user reports and block abusive accounts.',
    permissions: ['admin.view', 'users.view', 'users.block', 'reports.manage', 'audit.view'],
  },
  {
    code: 'content_editor',
    name: 'Content Editor',
    rank: 30,
    description: 'Legal and educational editor able to create and update articles and quiz questions.',
    permissions: ['admin.view', 'content.view', 'content.edit', 'quiz.edit', 'reports.manage'],
  },
];

export const ROLE_MAP = new Map(ROLE_DEFINITIONS.map((r) => [r.code, r]));

export async function getAdminRecord(tgId) {
  if (!tgId) return null;
  const row = await db
    .select()
    .from(admins)
    .where(and(eq(admins.tgId, Number(tgId)), eq(admins.isActive, true)))
    .get();
  if (!row) return null;
  const roleDef = ROLE_MAP.get(row.roleCode);
  return {
    ...row,
    rank: roleDef?.rank ?? 0,
    permissions: roleDef?.permissions ?? [],
    roleName: roleDef?.name ?? row.roleCode,
  };
}

export async function requireAdminPermission(tgId, permission) {
  const admin = await getAdminRecord(tgId);
  if (!admin) {
    throw new EndpointError('Administrator access required', { code: 'FORBIDDEN' });
  }
  if (permission && !admin.permissions.includes(permission)) {
    throw new EndpointError(`Missing required permission: ${permission}`, {
      code: 'FORBIDDEN',
      permission,
    });
  }
  return admin;
}

export async function canModifyTargetAdmin(actorAdmin, targetTgId, newRoleCode = null) {
  const target = await db.select().from(admins).where(eq(admins.tgId, Number(targetTgId))).get();
  if (target?.isProtectedOwner || target?.roleCode === 'owner') {
    throw new EndpointError('The protected Owner account cannot be modified or demoted', {
      code: 'OWNER_PROTECTED',
    });
  }
  if (newRoleCode === 'owner') {
    throw new EndpointError('Owner role cannot be assigned via admin panel', {
      code: 'OWNER_PROTECTED',
    });
  }
  if (newRoleCode) {
    const targetRoleDef = ROLE_MAP.get(newRoleCode);
    if (!targetRoleDef) {
      throw new EndpointError('Invalid admin role code', { code: 'INVALID_ROLE' });
    }
    if (targetRoleDef.rank >= actorAdmin.rank && actorAdmin.roleCode !== 'owner') {
      throw new EndpointError('Cannot assign a role equal to or higher than your own', {
        code: 'FORBIDDEN',
      });
    }
  }
  if (target && (ROLE_MAP.get(target.roleCode)?.rank ?? 0) >= actorAdmin.rank && actorAdmin.roleCode !== 'owner') {
    throw new EndpointError('Cannot modify an administrator with equal or higher rank', {
      code: 'FORBIDDEN',
    });
  }
  return target;
}

export async function getOwnerBootstrapStatus() {
  const ownerRow = await db.select().from(admins).where(eq(admins.roleCode, 'owner')).get();
  const settingRow = await db.select().from(appSettings).where(eq(appSettings.key, 'owner_bootstrapped')).get();
  return {
    bootstrapped: Boolean(ownerRow || settingRow?.value?.bootstrapped),
    ownerTgId: ownerRow?.tgId ?? null,
  };
}

export async function ensureAdminRolesSeeded() {
  for (const role of ROLE_DEFINITIONS) {
    await db
      .insert(adminRoles)
      .values({
        code: role.code,
        name: role.name,
        rank: role.rank,
        permissions: role.permissions,
        description: role.description,
      })
      .onConflictDoUpdate({
        target: adminRoles.code,
        set: {
          name: role.name,
          rank: role.rank,
          permissions: role.permissions,
          description: role.description,
        },
      })
      .run();
  }
}
