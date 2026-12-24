import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const banAppealsTable = sqliteTable("ban_appeals", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  accountId: integer("account_id"),
  minecraftUsername: text("minecraft_username").notNull(),
  discordUsername: text("discord_username").notNull(),
  banReason: text("ban_reason").notNull().default(""),
  appealReason: text("appeal_reason").notNull().default(""),
  additionalInfo: text("additional_info").default(""),
  status: text("status").notNull().default("pending"),
  adminNotes: text("admin_notes").default(""),
  customAnswers: text("custom_answers").notNull().default("{}"),
  submittedAt: integer("submitted_at", { mode: "timestamp" }).$defaultFn(() => new Date()),
});

export type BanAppeal = typeof banAppealsTable.$inferSelect;