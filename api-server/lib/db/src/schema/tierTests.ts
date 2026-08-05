import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const tierTestsTable = sqliteTable("tier_tests", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  ign: text("ign").notNull(),
  tester: text("tester").notNull().default(""),
  tier: text("tier").notNull(),
  photo: text("photo"),
  createdAt: integer("created_at").notNull(),
});

export type TierTest = typeof tierTestsTable.$inferSelect;
