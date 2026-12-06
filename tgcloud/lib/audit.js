import { db } from 'sdk';
import { auditLogs } from '../schema.js';

export async function logAudit({
  actorTgId,
  actorRole,
  action,
  targetEntity,
  targetId = null,
  metadata = null,
  success = true,
  errorMessage = null,
}) {
  try {
    await db
      .insert(auditLogs)
      .values({
        actorTgId: Number(actorTgId),
        actorRole: String(actorRole || 'unknown'),
        action: String(action),
        targetEntity: String(targetEntity),
        targetId: targetId === null || targetId === undefined ? null : String(targetId),
        metadata,
        success: Boolean(success),
        errorMessage: errorMessage ? String(errorMessage).slice(0, 1000) : null,
      })
      .run();
  } catch (err) {
    console.error('Failed to write audit log:', err);
  }
}
