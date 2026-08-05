import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const gamemodesTable = sqliteTable("gamemodes", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  icon: text("icon").default("⚔️"),
  status: text("status").default("active"),
  players: text("players").default("Open"),
  description: text("description"),
  features: text("features", { mode: "json" }).$type<string[]>().default([]),
  colorTheme: text("color_theme").default("red"),
  displayOrder: integer("display_order").default(0),
  active: integer("active", { mode: "boolean" }).default(true),
  createdAt: integer("created_at", { mode: "timestamp" }).$defaultFn(() => new Date()),
});

export type Gamemode = typeof gamemodesTable.$inferSelect;