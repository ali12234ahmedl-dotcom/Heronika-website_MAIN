import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const reportsTable = sqliteTable("reports", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  minecraftUsername: text("minecraft_username").notNull(),
  discordUsername: text("discord_username").notNull(),
  reportedPlayer: text("reported_player").notNull().default(""),
  reason: text("reason").notNull().default(""),
  evidence: text("evidence").notNull().default(""),
  status: text("status").notNull().default("pending"),
  adminNotes: text("admin_notes").notNull().default(""),
  customAnswers: text("custom_answers").notNull().default("{}"),
  submittedAt: integer("submitted_at", { mode: "number" }),
});

export type PlayerReport = typeof reportsTable.$inferSelect;
