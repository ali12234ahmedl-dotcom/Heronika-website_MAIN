import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const publicChatMessagesTable = sqliteTable("public_chat_messages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  author: text("author").notNull().default("Guest"),
  role: text("role").notNull().default("player"),
  text: text("text").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).$defaultFn(() => new Date()),
});

export type PublicChatMessage = typeof publicChatMessagesTable.$inferSelect;
