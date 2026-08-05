import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const voteSitesTable = sqliteTable("vote_sites", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  url: text("url").notNull(),
  icon: text("icon").notNull().default("🗳️"),
  description: text("description").notNull().default(""),
  reward: text("reward").notNull().default(""),
  cooldown: text("cooldown").notNull().default("Every 24 hours"),
  colorGradient: text("color_gradient").notNull().default("from-primary to-accent"),
  displayOrder: integer("display_order").notNull().default(0),
  active: integer("active", { mode: "boolean" }).default(true),
  callbackToken: text("callback_token"),
  createdAt: integer("created_at", { mode: "timestamp" }).$defaultFn(() => new Date()),
});

export type VoteSite = typeof voteSitesTable.$inferSelect;