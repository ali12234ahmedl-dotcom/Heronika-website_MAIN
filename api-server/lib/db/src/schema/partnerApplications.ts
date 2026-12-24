import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const partnerApplicationsTable = sqliteTable("partner_applications", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  accountId: integer("account_id"),
  name: text("name").notNull(),
  discord: text("discord").notNull().default(""),
  channelUrl: text("channel_url").notNull(),
  platform: text("platform").notNull().default("YouTube"),
  subscriberCount: text("subscriber_count").notNull().default(""),
  contentType: text("content_type").notNull().default(""),
  whyPartner: text("why_partner").notNull().default(""),
  additionalInfo: text("additional_info").notNull().default(""),
  status: text("status").notNull().default("pending"),
  adminNotes: text("admin_notes").notNull().default(""),
  customAnswers: text("custom_answers").notNull().default("{}"),
  submittedAt: integer("submitted_at", { mode: "timestamp" }).$defaultFn(() => new Date()),
});

export type PartnerApplication = typeof partnerApplicationsTable.$inferSelect;