import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const couponsTable = sqliteTable("coupons", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  code: text("code").notNull().unique(),
  type: text("type").notNull().default("percent"),
  value: integer("value").notNull().default(10),
  minOrder: integer("min_order").default(0),
  maxUses: integer("max_uses").default(0),
  usesCount: integer("uses_count").default(0),
  expiresAt: integer("expires_at", { mode: "timestamp" }),
  active: integer("active", { mode: "boolean" }).default(true),
  createdAt: integer("created_at", { mode: "timestamp" }).$defaultFn(() => new Date()),
});

export type Coupon = typeof couponsTable.$inferSelect;