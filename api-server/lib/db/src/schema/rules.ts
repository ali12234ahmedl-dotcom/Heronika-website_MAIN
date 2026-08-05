import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const rulesTable = sqliteTable("rules", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  category: text("category").notNull().default("General"),
  rule: text("rule").notNull(),
  displayOrder: integer("display_order").default(0),
  active: integer("active", { mode: "boolean" }).default(true),
  createdAt: integer("created_at", { mode: "timestamp" }).$defaultFn(() => new Date()),
});

export type Rule = typeof rulesTable.$inferSelect;