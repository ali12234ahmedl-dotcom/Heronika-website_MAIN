import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const storeItemsTable = sqliteTable("store_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  category: text("category").notNull(),
  name: text("name").notNull(),
  price: text("price").notNull(),
  salePrice: text("sale_price"),
  icon: text("icon").default("⭐"),
  badge: text("badge"),
  featured: integer("featured", { mode: "boolean" }).default(false),
  featuredLabel: text("featured_label").default("Featured"),
  features: text("features", { mode: "json" }).$type<string[]>().default([]),
  colorTheme: text("color_theme").default("red"),
  meta: text("meta", { mode: "json" }).$type<Record<string, string | number>>().default({}),
  displayOrder: integer("display_order").default(0),
  active: integer("active", { mode: "boolean" }).default(true),
  createdAt: integer("created_at", { mode: "timestamp" }).$defaultFn(() => new Date()),
});

export type StoreItem = typeof storeItemsTable.$inferSelect;