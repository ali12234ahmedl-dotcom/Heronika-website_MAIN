import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

/**
 * A website account proven to own a Minecraft account.
 *
 * The proof comes from in-game: /link hands the player a short code, the
 * Discord bot copies it into minecraft_link_codes, and claiming it here binds
 * the two. Because only someone logged into that Minecraft account can see
 * the code, the uuid and name on this row are trustworthy in a way the
 * self-typed players.minecraft_username never was.
 *
 * The punishment columns are a copy of what the game knows, refreshed by the
 * bot. They live here because a Cloudflare Worker cannot reach the game's
 * MySQL, and the appeal and application gates need to read them on request.
 */
export const minecraftLinksTable = sqliteTable("minecraft_links", {
  playerId: integer("player_id").primaryKey(),
  uuid: text("uuid").notNull(),
  mcName: text("mc_name").notNull(),
  discordId: text("discord_id"),
  discordName: text("discord_name"),
  activeMute: integer("active_mute", { mode: "boolean" }).notNull().default(false),
  activeBan: integer("active_ban", { mode: "boolean" }).notNull().default(false),
  lastMuteAt: integer("last_mute_at", { mode: "number" }),
  lastBanAt: integer("last_ban_at", { mode: "number" }),
  linkedAt: integer("linked_at", { mode: "number" }),
  updatedAt: integer("updated_at", { mode: "number" }),
});

export type MinecraftLink = typeof minecraftLinksTable.$inferSelect;

/** A code handed out by /link in game, copied here by the bot. Single use. */
export const minecraftLinkCodesTable = sqliteTable("minecraft_link_codes", {
  code: text("code").primaryKey(),
  uuid: text("uuid").notNull(),
  mcName: text("mc_name").notNull(),
  discordId: text("discord_id"),
  discordName: text("discord_name"),
  expiresAt: integer("expires_at", { mode: "number" }).notNull(),
  claimedBy: integer("claimed_by", { mode: "number" }),
  claimedAt: integer("claimed_at", { mode: "number" }),
});

export type MinecraftLinkCode = typeof minecraftLinkCodesTable.$inferSelect;

/**
 * An unlink travelling the other way.
 *
 * The player undoes the link here; the bot picks the row up on its next pass
 * and clears the game side, then marks it done.
 */
export const minecraftUnlinkRequestsTable = sqliteTable("minecraft_unlink_requests", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  uuid: text("uuid").notNull(),
  reason: text("reason").notNull().default("player"),
  requestedAt: integer("requested_at", { mode: "number" }),
  done: integer("done", { mode: "boolean" }).notNull().default(false),
});

export type MinecraftUnlinkRequest = typeof minecraftUnlinkRequestsTable.$inferSelect;

/**
 * The emailed code that confirms an unlink.
 *
 * Separate from the site's other email codes on purpose: expiring or clearing
 * one of these must never be able to interfere with signing in.
 */
export const minecraftUnlinkCodesTable = sqliteTable("minecraft_unlink_codes", {
  playerId: integer("player_id").primaryKey(),
  code: text("code").notNull(),
  expiresAt: integer("expires_at", { mode: "number" }).notNull(),
  attempts: integer("attempts").notNull().default(0),
});

export type MinecraftUnlinkCode = typeof minecraftUnlinkCodesTable.$inferSelect;
