import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const playersTable = sqliteTable("players", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  username: text("username").notNull().unique(),
  email: text("email"),
  passwordHash: text("password_hash").notNull(),
  minecraftUsername: text("minecraft_username").notNull(),
  suspended: integer("suspended", { mode: "boolean" }).default(false),
  role: text("role").notNull().default("player"),
  overrides: text("overrides"),
  tokenVersion: integer("token_version").notNull().default(0),
  createdAt: integer("created_at", { mode: "timestamp" }).$defaultFn(() => new Date()),
});

export type Player = typeof playersTable.$inferSelect;
