import { db, EndpointError } from 'sdk';
import { eq, desc, like, or, and, sql } from 'sdk/db';
import { users, admins, favorites, quizAttempts, readingHistory } from '../schema.js';
import { ensureCoreSeeded } from '../lib/seed.js';
import { fetchTelegramProfilePhotoDataUrl, upsertTelegramUser } from '../lib/users.js';
import { requireAdminPermission, ROLE_DEFINITIONS } from '../lib/permissions.js';
import { parsePagination } from '../lib/validation.js';

export default async function (input, ctx) {
  await ensureCoreSeeded();
  await upsertTelegramUser(ctx.initData.user);
  await requireAdminPermission(ctx.initData.user.id, 'users.view');

  if (input?.action === 'detail') {
    const targetUserId = Number(input?.userId);
    const targetTgId = Number(input?.tgId);
    const userRow = targetUserId
      ? await db.select().from(users).where(eq(users.id, targetUserId)).get()
      : await db.select().from(users).where(eq(users.tgId, targetTgId)).get();

    if (!userRow) {
      throw new EndpointError('User not found', { code: 'USER_NOT_FOUND' });
    }

    if (!userRow.photoUrl) {
      const fetchedPhoto = await fetchTelegramProfilePhotoDataUrl(userRow.tgId);
      if (fetchedPhoto) {
        await db.update(users).set({ photoUrl: fetchedPhoto }).where(eq(users.id, userRow.id)).run();
        userRow.photoUrl = fetchedPhoto;
      }
    }

    const [adminRow, favCount, recentAttempts, recentHistory] = await Promise.all([
      db.select().from(admins).where(eq(admins.tgId, userRow.tgId)).get(),
      db.$count(favorites, eq(favorites.userId, userRow.id)),
      db
        .select()
        .from(quizAttempts)
        .where(and(eq(quizAttempts.userId, userRow.id), eq(quizAttempts.status, 'completed')))
        .orderBy(desc(quizAttempts.completedAt))
        .limit(10)
        .all(),
      db
        .select()
        .from(readingHistory)
        .where(eq(readingHistory.userId, userRow.id))
        .orderBy(desc(readingHistory.lastReadAt))
        .limit(10)
        .all(),
    ]);

    return {
      user: userRow,
      adminRole: adminRow?.isActive ? adminRow : null,
      favoritesCount: favCount,
      recentAttempts,
      recentHistory,
    };
  }

  const pag = parsePagination(input, { page: 1, pageSize: 20, maxPageSize: 100 });
  const search = String(input?.search || '').trim();
  const statusFilter = ['active', 'blocked'].includes(input?.status) ? input.status : null;

  const conds = [];
  if (statusFilter) conds.push(eq(users.status, statusFilter));
  if (search) {
    const num = Number(search);
    const pattern = `%${search}%`;
    conds.push(
      or(
        like(users.username, pattern),
        like(users.firstName, pattern),
        like(users.lastName, pattern),
        ...(Number.isInteger(num) && num > 0 ? [eq(users.tgId, num)] : []),
      ),
    );
  }

  const whereExpr = conds.length > 0 ? and(...conds) : undefined;
  const rows = whereExpr
    ? await db
        .select()
        .from(users)
        .where(whereExpr)
        .orderBy(desc(users.lastActiveAt))
        .limit(pag.pageSize)
        .offset(pag.offset)
        .all()
    : await db
        .select()
        .from(users)
        .orderBy(desc(users.lastActiveAt))
        .limit(pag.pageSize)
        .offset(pag.offset)
        .all();

  const total = await db.$count(users, whereExpr);
  const allAdmins = await db.select().from(admins).where(eq(admins.isActive, true)).all();
  const adminByTg = new Map(allAdmins.map((a) => [a.tgId, a]));

  const favCounts = await db.all(sql`SELECT user_id AS userId, COUNT(*) AS cnt FROM favorites GROUP BY user_id`);
  const favMap = new Map(favCounts.map((r) => [Number(r.userId), Number(r.cnt)]));

  // Lazily backfill up to 5 missing profile photos when admin views user list
  let backfilled = 0;
  for (const u of rows) {
    if (!u.photoUrl && backfilled < 5) {
      backfilled += 1;
      const fetched = await fetchTelegramProfilePhotoDataUrl(u.tgId);
      if (fetched) {
        u.photoUrl = fetched;
        await db.update(users).set({ photoUrl: fetched }).where(eq(users.id, u.id)).run();
      }
    }
  }

  return {
    items: rows.map((u) => {
      const adm = adminByTg.get(u.tgId);
      return {
        id: u.id,
        tgId: u.tgId,
        username: u.username,
        firstName: u.firstName,
        lastName: u.lastName,
        photoUrl: u.photoUrl ?? null,
        status: u.status,
        botBlocked: u.botBlocked,
        totalPoints: u.totalPoints,
        articlesReadCount: u.articlesReadCount,
        quizzesCompletedCount: u.quizzesCompletedCount,
        favoritesCount: favMap.get(u.id) ?? 0,
        streakDays: u.streakDays,
        createdAt: u.createdAt,
        lastActiveAt: u.lastActiveAt,
        adminRole: adm ? { roleCode: adm.roleCode, isProtectedOwner: adm.isProtectedOwner } : null,
      };
    }),
    total,
    page: pag.page,
    pageSize: pag.pageSize,
    totalPages: Math.max(1, Math.ceil(total / pag.pageSize)),
    roles: ROLE_DEFINITIONS.filter((r) => r.code !== 'owner'),
  };
}
