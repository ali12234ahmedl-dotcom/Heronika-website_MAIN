import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const publicChatMessagesTable = sqliteTable("public_chat_messages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  author: text("author").notNull().default("Guest"),
  role: text("role").notNull().default("player"),
  text: text("text").notNull(),
  recipient: text("recipient"),
  replyTo: text("reply_to"),
  reactions: text("reactions"),
  pinned: integer("pinned").default(0),
  attachment: text("attachment"),
  edited: integer("edited").default(0),
  createdAt: integer("created_at", { mode: "timestamp" }).$defaultFn(() => new Date()),
});

export type PublicChatMessage = typeof publicChatMessagesTable.$inferSelect;
