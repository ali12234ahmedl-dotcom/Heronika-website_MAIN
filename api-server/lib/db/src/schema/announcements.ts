import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const announcementsTable = sqliteTable("announcements", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  body: text("body").notNull(),
  type: text("type").notNull().default("update"),
  authorId: integer("author_id"),
  authorName: text("author_name").notNull(),
  authorRole: text("author_role").notNull(),
  pinned: integer("pinned", { mode: "boolean" }).default(false),
  createdAt: integer("created_at", { mode: "timestamp" }).$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" }).$defaultFn(() => new Date()),
});

export type Announcement = typeof announcementsTable.$inferSelect;
