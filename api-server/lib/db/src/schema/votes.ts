import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const votesTable = sqliteTable("votes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  siteId: integer("site_id").notNull(),
  siteName: text("site_name").notNull(),
  playerUsername: text("player_username").notNull(),
  votedAt: integer("voted_at", { mode: "timestamp" }).$defaultFn(() => new Date()),
});

export type Vote = typeof votesTable.$inferSelect;