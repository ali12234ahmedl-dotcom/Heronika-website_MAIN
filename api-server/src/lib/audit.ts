import { db } from "./db.js";
import { auditLogTable } from "./db/src/schema/index.js";

export async function writeAuditLog(
  user: any,
  action: string,
  target: string,
  details?: Record<string, unknown> | null
): Promise<void> {
  try {
    const actor = user?.username || "system";
    const actorRole = user?.role || "";
    await db.insert(auditLogTable).values({
      action,
      actor,
      actorRole,
      target,
      details: details ? JSON.stringify(details) : null,
      createdAt: Date.now(),
    });
  } catch (err) {
    console.error("writeAuditLog error in api-server:", err);
  }
}
