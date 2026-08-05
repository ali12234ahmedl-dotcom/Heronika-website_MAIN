import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const partnersTable = sqliteTable("partners", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  platform: text("platform").notNull().default("YouTube"),
  channelUrl: text("channel_url").notNull().default(""),
  subscriberCount: text("subscriber_count").notNull().default(""),
  avatarUrl: text("avatar_url").notNull().default(""),
  description: text("description").notNull().default(""),
  displayOrder: integer("display_order").notNull().default(0),
  active: integer("active", { mode: "boolean" }).default(true),
  createdAt: integer("created_at", { mode: "timestamp" }).$defaultFn(() => new Date()),
});

export type Partner = typeof partnersTable.$inferSelect;