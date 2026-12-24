import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const publicChatMessagesTable = sqliteTable("public_chat_messages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  author: text("author").notNull().default("Guest"),
  authorAccountId: integer("author_account_id"),
  authorAccountType: text("author_account_type"),
  role: text("role").notNull().default("player"),
  text: text("text").notNull(),
  replyTo: text("reply_to"),
  reactions: text("reactions"),
  recipient: text("recipient"),
  pinned: integer("pinned").default(0),
  attachment: text("attachment"),
  edited: integer("edited").default(0),
  createdAt: integer("created_at", { mode: "timestamp" }).$defaultFn(() => new Date()),
});

export type PublicChatMessage = typeof publicChatMessagesTable.$inferSelect;

export const chatStaffRequestsTable = sqliteTable("chat_staff_requests", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  messageId: integer("message_id").notNull(),
  requester: text("requester").notNull(),
  status: text("status").notNull().default("pending"),
  expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
  createdAt: integer("created_at", { mode: "timestamp" }).$defaultFn(() => new Date()),
});
