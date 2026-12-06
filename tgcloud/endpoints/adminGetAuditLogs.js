import { db, EndpointError } from 'sdk';
import { desc, eq } from 'sdk/db';
import { auditLogs, reports } from '../schema.js';
import { ensureCoreSeeded } from '../lib/seed.js';
import { upsertTelegramUser } from '../lib/users.js';
import { requireAdminPermission } from '../lib/permissions.js';
import { logAudit } from '../lib/audit.js';
import { parsePagination } from '../lib/validation.js';

export default async function (input, ctx) {
  await ensureCoreSeeded();
  await upsertTelegramUser(ctx.initData.user);

  const action = input?.action || 'logs';
  const pag = parsePagination(input, { page: 1, pageSize: 25, maxPageSize: 100 });

  if (action === 'reports') {
    await requireAdminPermission(ctx.initData.user.id, 'reports.manage');
    const items = await db
      .select()
      .from(reports)
      .orderBy(desc(reports.createdAt))
      .limit(pag.pageSize)
      .offset(pag.offset)
      .all();
    const total = await db.$count(reports);
    return { items, total, page: pag.page, pageSize: pag.pageSize };
  }

  if (action === 'resolve_report') {
    const actor = await requireAdminPermission(ctx.initData.user.id, 'reports.manage');
    const reportId = Number(input?.reportId);
    const nextStatus = ['open', 'reviewed', 'resolved', 'dismissed'].includes(input?.status)
      ? input.status
      : 'resolved';
    if (!Number.isInteger(reportId) || reportId <= 0) {
      throw new EndpointError('Valid reportId required', { code: 'INVALID_INPUT' });
    }
    const [updated] = await db
      .update(reports)
      .set({
        status: nextStatus,
        resolutionNote: typeof input?.resolutionNote === 'string' ? input.resolutionNote.slice(0, 500) : null,
        reviewedByTgId: actor.tgId,
        updatedAt: new Date(),
      })
      .where(eq(reports.id, reportId))
      .returning()
      .run();

    await logAudit({
      actorTgId: actor.tgId,
      actorRole: actor.roleCode,
      action: 'report.resolve',
      targetEntity: 'report',
      targetId: reportId,
      metadata: { status: nextStatus },
    });
    return { report: updated };
  }

  await requireAdminPermission(ctx.initData.user.id, 'audit.view');
  const items = await db
    .select()
    .from(auditLogs)
    .orderBy(desc(auditLogs.createdAt))
    .limit(pag.pageSize)
    .offset(pag.offset)
    .all();
  const total = await db.$count(auditLogs);

  return {
    items,
    total,
    page: pag.page,
    pageSize: pag.pageSize,
    totalPages: Math.max(1, Math.ceil(total / pag.pageSize)),
  };
}
