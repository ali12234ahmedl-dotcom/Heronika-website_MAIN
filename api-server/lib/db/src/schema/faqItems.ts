import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const faqItemsTable = sqliteTable("faq_items", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  question: text("question").notNull(),
  answer: text("answer").notNull(),
  category: text("category").default("General"),
  displayOrder: integer("display_order").default(0),
  active: integer("active", { mode: "boolean" }).default(true),
  createdAt: integer("created_at", { mode: "timestamp" }).$defaultFn(() => new Date()),
});

export type FaqItem = typeof faqItemsTable.$inferSelect;