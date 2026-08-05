import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const emailCodesTable = sqliteTable("email_codes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  email: text("email").notNull(),
  code: text("code").notNull(),
  createdAt: integer("created_at").notNull(),
  expiresAt: integer("expires_at").notNull(),
  used: integer("used", { mode: "boolean" }).notNull().default(false),
});

export type EmailCode = typeof emailCodesTable.$inferSelect;
