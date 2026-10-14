import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const infoCardsTable = sqliteTable("info_cards", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  section: text("section").notNull().default("rules"), // "rules" | "staff-info" | "general"
  category: text("category").default(""),
  title: text("title").notNull(),
  subtitle: text("subtitle").default(""),
  content: text("content").notNull().default(""),
  icon: text("icon").default("Info"),
  displayOrder: integer("display_order").default(0),
  active: integer("active", { mode: "boolean" }).default(true),
  createdAt: integer("created_at", { mode: "timestamp" }).$defaultFn(() => new Date()),
});

export type InfoCard = typeof infoCardsTable.$inferSelect;
