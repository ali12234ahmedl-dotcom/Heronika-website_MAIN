import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const ordersTable = sqliteTable("orders", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  playerId: integer("player_id").notNull(),
  playerUsername: text("player_username").notNull(),
  minecraftUsername: text("minecraft_username").notNull(),
  itemId: integer("item_id"),
  itemName: text("item_name").notNull(),
  itemType: text("item_type").notNull(),
  gamemode: text("gamemode").notNull(),
  price: text("price").notNull(),
  couponCode: text("coupon_code"),
  discountAmount: text("discount_amount"),
  paymentVerified: integer("payment_verified", { mode: "boolean" }).notNull().default(false),
  paymentReference: text("payment_reference"),
  status: text("status").notNull().default("pending"),
  notes: text("notes"),
  createdAt: integer("created_at", { mode: "timestamp" }).$defaultFn(() => new Date()),
  updatedAt: integer("updated_at", { mode: "timestamp" }).$defaultFn(() => new Date()),
});

export type Order = typeof ordersTable.$inferSelect;