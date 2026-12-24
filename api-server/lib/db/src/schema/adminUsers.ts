import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const adminUsersTable = sqliteTable("admin_users", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  username: text("username").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull().default("staff"),
  avatarUrl: text("avatar_url"),
  roleStartColor: text("role_start_color"),
  roleEndColor: text("role_end_color"),
  permissions: text("permissions"),
  overrides: text("overrides"),
  hidden: integer("hidden").notNull().default(0),
  tokenVersion: integer("token_version").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp" }).$defaultFn(() => new Date()),
});

export type AdminUser = typeof adminUsersTable.$inferSelect;
