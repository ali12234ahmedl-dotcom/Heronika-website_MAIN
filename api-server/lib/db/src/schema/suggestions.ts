import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const suggestionsTable = sqliteTable("suggestions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  minecraftUsername: text("minecraft_username").notNull(),
  discordUsername: text("discord_username").notNull(),
  title: text("title").notNull().default(""),
  suggestion: text("suggestion").notNull().default(""),
  category: text("category").notNull().default("General"),
  status: text("status").notNull().default("pending"),
  adminNotes: text("admin_notes").notNull().default(""),
  customAnswers: text("custom_answers").notNull().default("{}"),
  submittedAt: integer("submitted_at", { mode: "number" }),
});

export type Suggestion = typeof suggestionsTable.$inferSelect;
