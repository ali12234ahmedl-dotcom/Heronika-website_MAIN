import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const auditLogTable = sqliteTable("audit_log", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  action: text("action").notNull(),
  actor: text("actor").notNull(),
  actorRole: text("actor_role").notNull().default(""),
  target: text("target"),
  details: text("details"),
  createdAt: integer("created_at", { mode: "number" }).$defaultFn(() => Date.now()),
});

export type AuditLogEntry = typeof auditLogTable.$inferSelect;
export type NewAuditLogEntry = typeof auditLogTable.$inferInsert;
