import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const muteAppealsTable = sqliteTable("mute_appeals", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  minecraftUsername: text("minecraft_username").notNull(),
  discordUsername: text("discord_username").notNull(),
  muteReason: text("mute_reason").notNull().default(""),
  appealReason: text("appeal_reason").notNull().default(""),
  additionalInfo: text("additional_info").notNull().default(""),
  status: text("status").notNull().default("pending"),
  adminNotes: text("admin_notes").notNull().default(""),
  customAnswers: text("custom_answers").notNull().default("{}"),
  submittedAt: integer("submitted_at", { mode: "number" }),
});

export type MuteAppeal = typeof muteAppealsTable.$inferSelect;
