import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const staffApplicationsTable = sqliteTable("staff_applications", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  accountId: integer("account_id"),
  minecraftUsername: text("minecraft_username").notNull(),
  discordUsername: text("discord_username").notNull(),
  age: text("age").notNull().default(""),
  timezone: text("timezone").notNull().default(""),
  whyApply: text("why_apply").notNull().default(""),
  experience: text("experience").default(""),
  hoursPerWeek: text("hours_per_week").default(""),
  status: text("status").notNull().default("pending"),
  adminNotes: text("admin_notes").default(""),
  customAnswers: text("custom_answers", { mode: "json" }).$type<Record<string, string>>().default({}),
  submittedAt: integer("submitted_at", { mode: "timestamp" }).$defaultFn(() => new Date()),
});

export type StaffApplication = typeof staffApplicationsTable.$inferSelect;