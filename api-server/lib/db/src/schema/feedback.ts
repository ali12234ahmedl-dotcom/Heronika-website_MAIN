import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const feedbackTable = sqliteTable("feedback", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  minecraftUsername: text("minecraft_username").notNull(),
  discordUsername: text("discord_username").notNull(),
  rating: text("rating").notNull().default("5"),
  feedbackText: text("feedback_text").notNull().default(""),
  category: text("category").notNull().default("General"),
  status: text("status").notNull().default("pending"),
  adminNotes: text("admin_notes").notNull().default(""),
  customAnswers: text("custom_answers").notNull().default("{}"),
  submittedAt: integer("submitted_at", { mode: "number" }),
});

export type Feedback = typeof feedbackTable.$inferSelect;
