import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const developerApplicationsTable = sqliteTable("developer_applications", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  accountId: integer("account_id"),
  minecraftUsername: text("minecraft_username").notNull(),
  discordUsername: text("discord_username").notNull(),
  status: text("status").notNull().default("pending"),
  adminNotes: text("admin_notes").default(""),
  customAnswers: text("custom_answers", { mode: "json" }).$type<Record<string, string>>().default({}),
  submittedAt: integer("submitted_at", { mode: "timestamp" }).$defaultFn(() => new Date()),
});

export type DeveloperApplication = typeof developerApplicationsTable.$inferSelect;
