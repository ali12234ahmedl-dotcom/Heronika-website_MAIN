import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const siteSettingsTable = sqliteTable("site_settings", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  serverName: text("server_name").notNull().default("SERVER NAME"),
  serverIp: text("server_ip").notNull().default("servername.net"),
  discordUrl: text("discord_url").notNull().default("https://discord.gg/servername"),
  discordWebhookUrl: text("discord_webhook_url").default(""),
  discordBotToken: text("discord_bot_token").default(""),
  discordGuildId: text("discord_guild_id").default(""),
  discordChannelId: text("discord_channel_id").default(""),
  discordStaffRoleId: text("discord_staff_role_id").default(""),
  primaryColor: text("primary_color").notNull().default("0 84% 60%"),
  secondaryColor: text("secondary_color").notNull().default("25 95% 53%"),
  bannerEnabled: integer("banner_enabled", { mode: "boolean" }).default(false),
  bannerText: text("banner_text").default(""),
  bannerColor: text("banner_color").default("primary"),
  bannerLink: text("banner_link").default(""),
  maintenanceMode: integer("maintenance_mode", { mode: "boolean" }).default(false),
  maintenanceMessage: text("maintenance_message").default("We are performing scheduled maintenance."),
  maintenanceSubtitle: text("maintenance_subtitle").default("We'll be back shortly. Follow our Discord for live updates."),
  faviconUrl: text("favicon_url").default(""),
  logoUrl: text("logo_url").default(""),
  tickerText: text("ticker_text").default(""),
  partnerAppsOpen: integer("partner_apps_open", { mode: "boolean" }).default(false),
  staffAppsOpen: integer("staff_apps_open", { mode: "boolean" }).default(false),
  builderAppsOpen: integer("builder_apps_open", { mode: "boolean" }).default(false),
  developerAppsOpen: integer("developer_apps_open", { mode: "boolean" }).default(false),
  staffFormConfig: text("staff_form_config"),
  builderFormConfig: text("builder_form_config"),
  developerFormConfig: text("developer_form_config"),
  banFormConfig: text("ban_form_config"),
  partnerFormConfig: text("partner_form_config"),
  banAppealsOpen: integer("ban_appeals_open", { mode: "boolean" }).default(false),
  roleColors: text("role_colors"),
  /** JSON: the Link section's switches and waiting periods. See LinkSettings. */
  linkSettings: text("link_settings"),
  /** JSON: target sections definition for info cards */
  targetSections: text("target_sections"),
  updatedAt: integer("updated_at", { mode: "timestamp" }).$defaultFn(() => new Date()),
});

export type SiteSettings = typeof siteSettingsTable.$inferSelect;