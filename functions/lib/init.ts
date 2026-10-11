import type { Client } from "@libsql/client/web";
import { eq, count } from "drizzle-orm";
import {
  siteSettingsTable,
  adminUsersTable,
  faqItemsTable,
  storeItemsTable,
  gamemodesTable,
  tierTestsTable,
} from "../../api-server/lib/db/src/schema";
import type { Db } from "./db";
import { hashPassword } from "./password";

const DDL: string[] = [
  `CREATE TABLE IF NOT EXISTS admin_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'staff',
    avatar_url TEXT,
    role_start_color TEXT,
    role_end_color TEXT,
    permissions TEXT,
    overrides TEXT,
    hidden INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER
  )`,
  `CREATE TABLE IF NOT EXISTS announcements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    type TEXT NOT NULL DEFAULT 'update',
    author_id INTEGER,
    author_name TEXT NOT NULL,
    author_role TEXT NOT NULL,
    pinned INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER,
    updated_at INTEGER
  )`,
  `CREATE TABLE IF NOT EXISTS players (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    email TEXT,
    password_hash TEXT NOT NULL,
    minecraft_username TEXT NOT NULL,
    suspended INTEGER NOT NULL DEFAULT 0,
    role TEXT NOT NULL DEFAULT 'player',
    overrides TEXT,
    created_at INTEGER
  )`,
  `CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    player_id INTEGER NOT NULL,
    player_username TEXT NOT NULL,
    minecraft_username TEXT NOT NULL,
    item_name TEXT NOT NULL,
    item_type TEXT NOT NULL,
    gamemode TEXT NOT NULL,
    price TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    notes TEXT,
    created_at INTEGER,
    updated_at INTEGER
  )`,
  `CREATE TABLE IF NOT EXISTS site_settings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    server_name TEXT NOT NULL DEFAULT 'HERONIKA NETWORK',
    server_ip TEXT NOT NULL DEFAULT 'Play.heronika.com',
    discord_url TEXT NOT NULL DEFAULT 'https://discord.gg/heronika',
    discord_webhook_url TEXT NOT NULL DEFAULT '',
    discord_bot_token TEXT NOT NULL DEFAULT '',
    discord_guild_id TEXT NOT NULL DEFAULT '',
    discord_channel_id TEXT NOT NULL DEFAULT '',
    discord_staff_role_id TEXT NOT NULL DEFAULT '',
    primary_color TEXT NOT NULL DEFAULT '265 84% 58%',
    secondary_color TEXT NOT NULL DEFAULT '45 97% 54%',
    banner_enabled INTEGER NOT NULL DEFAULT 0,
    banner_text TEXT NOT NULL DEFAULT '',
    banner_color TEXT NOT NULL DEFAULT 'primary',
    banner_link TEXT NOT NULL DEFAULT '',
    maintenance_mode INTEGER NOT NULL DEFAULT 0,
    maintenance_message TEXT NOT NULL DEFAULT 'We are performing scheduled maintenance.',
    maintenance_subtitle TEXT NOT NULL DEFAULT 'We''ll be back shortly. Follow our Discord for live updates.',
    favicon_url TEXT NOT NULL DEFAULT '/images/heronika-favicon.png',
    logo_url TEXT NOT NULL DEFAULT '/images/heronika-logo.png',
    ticker_text TEXT NOT NULL DEFAULT '',
    partner_apps_open INTEGER NOT NULL DEFAULT 0,
    staff_apps_open INTEGER NOT NULL DEFAULT 0,
    builder_apps_open INTEGER NOT NULL DEFAULT 0,
    developer_apps_open INTEGER NOT NULL DEFAULT 0,
    staff_form_config TEXT,
    builder_form_config TEXT,
    developer_form_config TEXT,
    ban_appeals_open INTEGER NOT NULL DEFAULT 0,
    ban_form_config TEXT,
    partner_form_config TEXT,
    role_colors TEXT,
    updated_at INTEGER
  )`,
  `CREATE TABLE IF NOT EXISTS store_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category TEXT NOT NULL,
    name TEXT NOT NULL,
    price TEXT NOT NULL,
    sale_price TEXT,
    icon TEXT NOT NULL DEFAULT '⭐',
    badge TEXT,
    featured INTEGER NOT NULL DEFAULT 0,
    featured_label TEXT NOT NULL DEFAULT 'Featured',
    features TEXT NOT NULL DEFAULT '[]',
    color_theme TEXT NOT NULL DEFAULT 'red',
    meta TEXT NOT NULL DEFAULT '{}',
    display_order INTEGER NOT NULL DEFAULT 0,
    active INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER
  )`,
  `CREATE TABLE IF NOT EXISTS gamemodes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    icon TEXT NOT NULL DEFAULT '⚔️',
    status TEXT NOT NULL DEFAULT 'active',
    players TEXT NOT NULL DEFAULT 'Open',
    description TEXT,
    features TEXT NOT NULL DEFAULT '[]',
    color_theme TEXT NOT NULL DEFAULT 'red',
    display_order INTEGER NOT NULL DEFAULT 0,
    active INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER
  )`,
  `CREATE TABLE IF NOT EXISTS faq_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'General',
    display_order INTEGER NOT NULL DEFAULT 0,
    active INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER
  )`,
  `CREATE TABLE IF NOT EXISTS coupons (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE,
    type TEXT NOT NULL DEFAULT 'percent',
    value INTEGER NOT NULL DEFAULT 10,
    min_order INTEGER NOT NULL DEFAULT 0,
    max_uses INTEGER NOT NULL DEFAULT 0,
    uses_count INTEGER NOT NULL DEFAULT 0,
    expires_at INTEGER,
    active INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER
  )`,
  `CREATE TABLE IF NOT EXISTS email_codes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL,
    code TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    used INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE INDEX IF NOT EXISTS email_codes_email_idx ON email_codes (email)`,
  `CREATE TABLE IF NOT EXISTS tier_tests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ign TEXT NOT NULL,
    tester TEXT NOT NULL DEFAULT '',
    tier TEXT NOT NULL,
    photo TEXT,
    created_at INTEGER
  )`,
  `CREATE TABLE IF NOT EXISTS votes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    site_id INTEGER NOT NULL,
    site_name TEXT NOT NULL,
    player_username TEXT NOT NULL,
    voted_at INTEGER
  )`,
  `CREATE INDEX IF NOT EXISTS votes_player_idx ON votes (player_username)`,
  `CREATE INDEX IF NOT EXISTS votes_site_idx ON votes (site_id)`,
  `CREATE TABLE IF NOT EXISTS public_chat_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    author TEXT NOT NULL DEFAULT 'Guest',
    role TEXT NOT NULL DEFAULT 'player',
    text TEXT NOT NULL,
    reply_to TEXT,
    reactions TEXT,
    recipient TEXT,
    pinned INTEGER DEFAULT 0,
    attachment TEXT,
    edited INTEGER DEFAULT 0,
    created_at INTEGER NOT NULL DEFAULT (strftime('%s','now'))
  )`,
  `CREATE TABLE IF NOT EXISTS chat_staff_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    message_id INTEGER NOT NULL,
    requester TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    expires_at INTEGER NOT NULL,
    created_at INTEGER
   )`,
  `CREATE TABLE IF NOT EXISTS vote_sites (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    url TEXT NOT NULL,
    icon TEXT NOT NULL DEFAULT '🗳️',
    description TEXT NOT NULL DEFAULT '',
    reward TEXT NOT NULL DEFAULT '',
    cooldown TEXT NOT NULL DEFAULT 'Every 24 hours',
    color_gradient TEXT NOT NULL DEFAULT 'from-primary to-accent',
    display_order INTEGER NOT NULL DEFAULT 0,
    active INTEGER NOT NULL DEFAULT 1,
    callback_token TEXT,
    created_at INTEGER
  )`,
  `CREATE TABLE IF NOT EXISTS staff_applications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    account_id INTEGER,
    minecraft_username TEXT NOT NULL,
    discord_username TEXT NOT NULL,
    age TEXT NOT NULL DEFAULT '',
    timezone TEXT NOT NULL DEFAULT '',
    why_apply TEXT NOT NULL DEFAULT '',
    experience TEXT NOT NULL DEFAULT '',
    hours_per_week TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending',
    admin_notes TEXT NOT NULL DEFAULT '',
    custom_answers TEXT NOT NULL DEFAULT '{}',
    submitted_at INTEGER
  )`,
  `CREATE TABLE IF NOT EXISTS builder_applications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    account_id INTEGER,
    minecraft_username TEXT NOT NULL,
    discord_username TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    admin_notes TEXT NOT NULL DEFAULT '',
    custom_answers TEXT NOT NULL DEFAULT '{}',
    submitted_at INTEGER
  )`,
  `CREATE TABLE IF NOT EXISTS developer_applications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    account_id INTEGER,
    minecraft_username TEXT NOT NULL,
    discord_username TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    admin_notes TEXT NOT NULL DEFAULT '',
    custom_answers TEXT NOT NULL DEFAULT '{}',
    submitted_at INTEGER
  )`,
  `CREATE TABLE IF NOT EXISTS ban_appeals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    minecraft_username TEXT NOT NULL,
    discord_username TEXT NOT NULL,
    ban_reason TEXT NOT NULL DEFAULT '',
    appeal_reason TEXT NOT NULL DEFAULT '',
    additional_info TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending',
    admin_notes TEXT NOT NULL DEFAULT '',
    custom_answers TEXT NOT NULL DEFAULT '{}',
    submitted_at INTEGER
  )`,
  `CREATE TABLE IF NOT EXISTS partners (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    platform TEXT NOT NULL DEFAULT 'YouTube',
    channel_url TEXT NOT NULL DEFAULT '',
    subscriber_count TEXT NOT NULL DEFAULT '',
    avatar_url TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    display_order INTEGER NOT NULL DEFAULT 0,
    active INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER
  )`,
  `CREATE TABLE IF NOT EXISTS partner_applications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    discord TEXT NOT NULL DEFAULT '',
    channel_url TEXT NOT NULL,
    platform TEXT NOT NULL DEFAULT 'YouTube',
    subscriber_count TEXT NOT NULL DEFAULT '',
    content_type TEXT NOT NULL DEFAULT '',
    why_partner TEXT NOT NULL DEFAULT '',
    additional_info TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending',
    admin_notes TEXT NOT NULL DEFAULT '',
    custom_answers TEXT NOT NULL DEFAULT '{}',
    submitted_at INTEGER
  )`,
  `CREATE TABLE IF NOT EXISTS rules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category TEXT NOT NULL DEFAULT 'General',
    rule TEXT NOT NULL,
    display_order INTEGER NOT NULL DEFAULT 0,
    active INTEGER NOT NULL DEFAULT 1,
    created_at INTEGER
  )`,
  `CREATE TABLE IF NOT EXISTS mute_appeals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    minecraft_username TEXT NOT NULL,
    discord_username TEXT NOT NULL,
    mute_reason TEXT NOT NULL DEFAULT '',
    appeal_reason TEXT NOT NULL DEFAULT '',
    additional_info TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending',
    admin_notes TEXT NOT NULL DEFAULT '',
    custom_answers TEXT NOT NULL DEFAULT '{}',
    submitted_at INTEGER
  )`,
  `CREATE TABLE IF NOT EXISTS reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    minecraft_username TEXT NOT NULL,
    discord_username TEXT NOT NULL,
    reported_player TEXT NOT NULL DEFAULT '',
    reason TEXT NOT NULL DEFAULT '',
    evidence TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending',
    admin_notes TEXT NOT NULL DEFAULT '',
    custom_answers TEXT NOT NULL DEFAULT '{}',
    submitted_at INTEGER
  )`,
  `CREATE TABLE IF NOT EXISTS suggestions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    minecraft_username TEXT NOT NULL,
    discord_username TEXT NOT NULL,
    title TEXT NOT NULL DEFAULT '',
    suggestion TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'General',
    status TEXT NOT NULL DEFAULT 'pending',
    admin_notes TEXT NOT NULL DEFAULT '',
    custom_answers TEXT NOT NULL DEFAULT '{}',
    submitted_at INTEGER
  )`,
  `CREATE TABLE IF NOT EXISTS feedback (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    minecraft_username TEXT NOT NULL,
    discord_username TEXT NOT NULL,
    rating TEXT NOT NULL DEFAULT '5',
    feedback_text TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'General',
    status TEXT NOT NULL DEFAULT 'pending',
    admin_notes TEXT NOT NULL DEFAULT '',
    custom_answers TEXT NOT NULL DEFAULT '{}',
    submitted_at INTEGER
  )`,
  `CREATE TABLE IF NOT EXISTS audit_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    action TEXT NOT NULL,
    actor TEXT NOT NULL,
    actor_role TEXT NOT NULL DEFAULT '',
    target TEXT,
    details TEXT,
    created_at INTEGER
  )`,
  `CREATE INDEX IF NOT EXISTS audit_log_created_at_idx ON audit_log (created_at)`,
  `CREATE INDEX IF NOT EXISTS audit_log_action_idx ON audit_log (action)`,

  // ---------------------------------------------------------------------
  //  Account linking (website <-> Minecraft <-> Discord)
  //
  //  The website cannot reach the game's MySQL - a Worker has no way to open
  //  a MySQL connection - so the Discord bot, which already talks to both,
  //  pushes what is needed here over HTTPS. These three tables are the whole
  //  of what it writes.
  // ---------------------------------------------------------------------

  // One row per linked website account. player_id is the key because a
  // person has one account; uuid is the Minecraft identity it is proven to
  // own. The punishment columns are a copy of what the game knows, refreshed
  // every pass, and are what the appeal and application gates read.
  `CREATE TABLE IF NOT EXISTS minecraft_links (
    player_id INTEGER PRIMARY KEY,
    uuid TEXT NOT NULL,
    mc_name TEXT NOT NULL,
    discord_id TEXT,
    discord_name TEXT,
    active_mute INTEGER NOT NULL DEFAULT 0,
    active_ban INTEGER NOT NULL DEFAULT 0,
    last_mute_at INTEGER,
    last_ban_at INTEGER,
    linked_at INTEGER,
    updated_at INTEGER
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS minecraft_links_uuid_idx ON minecraft_links (uuid)`,

  // Codes handed out by /link in game. The bot copies them here so the
  // website can check one without reaching into the game database, and they
  // are short-lived and single-use.
  `CREATE TABLE IF NOT EXISTS minecraft_link_codes (
    code TEXT PRIMARY KEY,
    uuid TEXT NOT NULL,
    mc_name TEXT NOT NULL,
    discord_id TEXT,
    discord_name TEXT,
    expires_at INTEGER NOT NULL,
    claimed_by INTEGER,
    claimed_at INTEGER
  )`,
  `CREATE INDEX IF NOT EXISTS minecraft_link_codes_expires_idx ON minecraft_link_codes (expires_at)`,

  // Unlinks have to travel the other way: the player undoes it here, and the
  // bot picks the row up and clears the game side on its next pass.
  `CREATE TABLE IF NOT EXISTS minecraft_unlink_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    uuid TEXT NOT NULL,
    reason TEXT NOT NULL DEFAULT 'player',
    requested_at INTEGER,
    done INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE INDEX IF NOT EXISTS minecraft_unlink_done_idx ON minecraft_unlink_requests (done)`,

  // The email codes that confirm an unlink. Kept apart from the site's other
  // email codes so expiring or clearing one cannot affect sign-in.
  `CREATE TABLE IF NOT EXISTS minecraft_unlink_codes (
    player_id INTEGER PRIMARY KEY,
    code TEXT NOT NULL,
    expires_at INTEGER NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0
  )`,
];

const DEFAULT_FAQS = [
  { q: "How do I receive my rank after purchasing?", a: "Your rank is applied automatically within a few minutes of payment confirmation. Join the server and it will be active. If you don't receive it within 10 minutes, contact our support on Discord.", cat: "Purchases", order: 1 },
  { q: "Are ranks permanent?", a: "Yes! All ranks are a one-time purchase and last forever. They won't disappear between seasons unless stated otherwise.", cat: "Purchases", order: 2 },
  { q: "What currency are prices in?", a: "All prices are in USD ($). Payment methods include card and PayPal.", cat: "Purchases", order: 3 },
  { q: "Can I upgrade my rank later?", a: "Yes, upgrades are available at a discounted price. Contact a staff member on our Discord server for upgrade pricing.", cat: "Purchases", order: 4 },
  { q: "Do coins carry over between seasons?", a: "Coins are tied to your account and persist across seasons unless a full economy reset is announced with advance notice.", cat: "General", order: 5 },
  { q: "How do I report a bug or player?", a: "Please open a ticket on our Discord server or use the /report command in-game. Our staff team reviews all reports within 24 hours.", cat: "General", order: 6 },
];

export async function initDb(client: Client, db: Db): Promise<void> {
  // The whole schema in one request rather than one per statement.
  //
  // Every client.execute() is a separate HTTP call to Turso, and Cloudflare
  // counts each as a subrequest - capped at 50 for a single request on the
  // free plan. This runs inside whichever request happens to warm a new
  // isolate, so the DDL alone was spending the entire budget: 40 statements
  // here plus ten more below left nothing for the route's own queries, and
  // the whole thing failed as "Database unavailable". Batching makes it one
  // call, which also makes every cold start markedly faster.
  //
  // Keep new tables in the DDL array above, never as another execute() here.
  try {
    await client.batch(DDL, "write");
  } catch (err) {
    // Older libsql clients have no batch(). Falling back one at a time is
    // slow and close to the subrequest cap, but it beats not starting.
    if (err instanceof TypeError || (err as any)?.message?.includes("batch")) {
      for (const ddl of DDL) {
        await client.execute(ddl);
      }
    } else {
      throw err;
    }
  }

  const ruleCols = await client.execute(`PRAGMA table_info("rules")`);
  const ruleNames = ruleCols.rows.map((r: any) => r.name);
  if (!ruleNames.includes("rule")) {
    await client.execute(`ALTER TABLE rules ADD COLUMN rule TEXT`);
    await client.execute(`UPDATE rules SET rule = title`);
  }
  if (!ruleNames.includes("display_order")) {
    await client.execute(`ALTER TABLE rules ADD COLUMN display_order INTEGER NOT NULL DEFAULT 0`);
    await client.execute(`UPDATE rules SET display_order = "order"`);
  }
  if (!ruleNames.includes("active")) {
    await client.execute(`ALTER TABLE rules ADD COLUMN active INTEGER NOT NULL DEFAULT 1`);
  }
  if (!ruleNames.includes("created_at")) {
    await client.execute(`ALTER TABLE rules ADD COLUMN created_at INTEGER`);
  }
  if (ruleNames.includes("title")) {
    await client.execute(`CREATE TABLE rules_new (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL DEFAULT 'General',
      rule TEXT NOT NULL,
      display_order INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER
    )`);
    await client.execute(`INSERT INTO rules_new (id, category, rule, display_order, active, created_at)
      SELECT id, COALESCE(category, 'General'), COALESCE(rule, title, ''), COALESCE(display_order, 0), COALESCE(active, 1), created_at FROM rules`);
    await client.execute(`DROP TABLE rules`);
    await client.execute(`ALTER TABLE rules_new RENAME TO rules`);
  }

  for (const table of ["staff_applications", "builder_applications", "developer_applications"]) {
    const columns = await client.execute(`PRAGMA table_info("${table}")`);
    if (!columns.rows.some((row: any) => row.name === "account_id")) {
      await client.execute(`ALTER TABLE ${table} ADD COLUMN account_id INTEGER`);
    }
    await client.execute(`UPDATE ${table} SET account_id = (SELECT id FROM players WHERE LOWER(players.minecraft_username) = LOWER(${table}.minecraft_username)) WHERE account_id IS NULL AND EXISTS (SELECT 1 FROM players WHERE LOWER(players.minecraft_username) = LOWER(${table}.minecraft_username))`);
  }

  const settingsCols = await client.execute(`PRAGMA table_info("site_settings")`);
  const settingsNames = settingsCols.rows.map((r: any) => r.name);
  if (!settingsNames.includes("ban_form_config")) {
    await client.execute(`ALTER TABLE site_settings ADD COLUMN ban_form_config TEXT`);
  }
  // Everything the Link section of the admin panel can change: whether a
  // link is required to appeal or apply, and how long after a punishment
  // somebody has to wait. Stored as JSON so new switches do not each need a
  // column and a migration.
  if (!settingsNames.includes("link_settings")) {
    await client.execute(`ALTER TABLE site_settings ADD COLUMN link_settings TEXT`);
  }
  if (!settingsNames.includes("partner_form_config")) {
    await client.execute(`ALTER TABLE site_settings ADD COLUMN partner_form_config TEXT`);
  }
  if (!settingsNames.includes("builder_apps_open")) {
    await client.execute(`ALTER TABLE site_settings ADD COLUMN builder_apps_open INTEGER NOT NULL DEFAULT 0`);
  }
  if (!settingsNames.includes("developer_apps_open")) {
    await client.execute(`ALTER TABLE site_settings ADD COLUMN developer_apps_open INTEGER NOT NULL DEFAULT 0`);
  }
  if (!settingsNames.includes("builder_form_config")) {
    await client.execute(`ALTER TABLE site_settings ADD COLUMN builder_form_config TEXT`);
  }
  if (!settingsNames.includes("developer_form_config")) {
    await client.execute(`ALTER TABLE site_settings ADD COLUMN developer_form_config TEXT`);
  }
  if (!settingsNames.includes("role_colors")) {
    await client.execute(`ALTER TABLE site_settings ADD COLUMN role_colors TEXT`);
  }
  if (!settingsNames.includes("discord_webhook_url")) {
    await client.execute(`ALTER TABLE site_settings ADD COLUMN discord_webhook_url TEXT DEFAULT ''`);
  }
  if (!settingsNames.includes("discord_bot_token")) {
    await client.execute(`ALTER TABLE site_settings ADD COLUMN discord_bot_token TEXT DEFAULT ''`);
  }
  if (!settingsNames.includes("discord_guild_id")) {
    await client.execute(`ALTER TABLE site_settings ADD COLUMN discord_guild_id TEXT DEFAULT ''`);
  }
  if (!settingsNames.includes("discord_channel_id")) {
    await client.execute(`ALTER TABLE site_settings ADD COLUMN discord_channel_id TEXT DEFAULT ''`);
  }
  if (!settingsNames.includes("discord_staff_role_id")) {
    await client.execute(`ALTER TABLE site_settings ADD COLUMN discord_staff_role_id TEXT DEFAULT ''`);
  }

  const adminCols = await client.execute(`PRAGMA table_info("admin_users")`);
  const adminNames = adminCols.rows.map((r: any) => r.name);
  if (!adminNames.includes("role_start_color")) {
    await client.execute(`ALTER TABLE admin_users ADD COLUMN role_start_color TEXT`);
  }
  if (!adminNames.includes("role_end_color")) {
    await client.execute(`ALTER TABLE admin_users ADD COLUMN role_end_color TEXT`);
  }
  if (!adminNames.includes("permissions")) {
    await client.execute(`ALTER TABLE admin_users ADD COLUMN permissions TEXT`);
  }
  if (!adminNames.includes("overrides")) {
    try { await client.execute(`ALTER TABLE admin_users ADD COLUMN overrides TEXT`); } catch {}
  }

  const playerCols = await client.execute(`PRAGMA table_info("players")`);
  const playerNames = playerCols.rows.map((r: any) => r.name);
  if (!playerNames.includes("overrides")) {
    try { await client.execute(`ALTER TABLE players ADD COLUMN overrides TEXT`); } catch {}
  }

  const banCols = await client.execute(`PRAGMA table_info("ban_appeals")`);
  if (!banCols.rows.some((r: any) => r.name === "custom_answers")) {
    await client.execute(`ALTER TABLE ban_appeals ADD COLUMN custom_answers TEXT NOT NULL DEFAULT '{}'`);
  }

  const partnerAppCols = await client.execute(`PRAGMA table_info("partner_applications")`);
  if (!partnerAppCols.rows.some((r: any) => r.name === "custom_answers")) {
    await client.execute(`ALTER TABLE partner_applications ADD COLUMN custom_answers TEXT NOT NULL DEFAULT '{}'`);
  }

  const chatCols = await client.execute(`PRAGMA table_info("public_chat_messages")`);
  const chatColNames = chatCols.rows.map((r: any) => r.name);
  if (!chatColNames.includes("reply_to")) {
    await client.execute(`ALTER TABLE public_chat_messages ADD COLUMN reply_to TEXT`);
  }
  if (!chatColNames.includes("reactions")) {
    await client.execute(`ALTER TABLE public_chat_messages ADD COLUMN reactions TEXT`);
  }
  if (!chatColNames.includes("recipient")) {
    await client.execute(`ALTER TABLE public_chat_messages ADD COLUMN recipient TEXT`);
  }
  if (!chatColNames.includes("pinned")) {
    await client.execute(`ALTER TABLE public_chat_messages ADD COLUMN pinned INTEGER DEFAULT 0`);
  }
  if (!chatColNames.includes("attachment")) {
    await client.execute(`ALTER TABLE public_chat_messages ADD COLUMN attachment TEXT`);
  }
  if (!chatColNames.includes("edited")) {
    await client.execute(`ALTER TABLE public_chat_messages ADD COLUMN edited INTEGER DEFAULT 0`);
  }

  const auditCols = await client.execute(`PRAGMA table_info("audit_log")`);
  const auditColNames = auditCols.rows.map((r: any) => r.name);
  if (!auditColNames.includes("actor_role")) {
    try { await client.execute(`ALTER TABLE audit_log ADD COLUMN actor_role TEXT NOT NULL DEFAULT ''`); } catch {}
  }
  if (!auditColNames.includes("target")) {
    try { await client.execute(`ALTER TABLE audit_log ADD COLUMN target TEXT`); } catch {}
  }
  const adminCols2 = await client.execute(`PRAGMA table_info("admin_users")`);
  const adminColNames = adminCols2.rows.map((r: any) => r.name);
  if (!adminColNames.includes("hidden")) {
    try { await client.execute(`ALTER TABLE admin_users ADD COLUMN hidden INTEGER NOT NULL DEFAULT 0`); } catch {}
  }

  const settings = await db.select().from(siteSettingsTable).limit(1);
  const isFirstSetup = settings.length === 0;
  if (isFirstSetup) {
    await db.insert(siteSettingsTable).values({});
    for (const f of DEFAULT_FAQS) {
      await db
        .insert(faqItemsTable)
        .values({ question: f.q, answer: f.a, category: f.cat, displayOrder: f.order });
    }
    await seedStoreItems(db);
    await seedGamemodes(db);
    await seedTierTests(db);
  }

  const admins = await db
    .select()
    .from(adminUsersTable)
    .where(eq(adminUsersTable.username, "admin"));
  if (admins.length === 0) {
    const hash = await hashPassword("B7nQ2cR4xV9mK3pL6tW8zF1jH5sD7uG0aE4yI6oP9qM2rT1vC5bN8wX0dZ4gJ7kL3hS6");
    await db
      .insert(adminUsersTable)
      .values({ username: "admin", passwordHash: hash, role: "owner" });
  }
}

async function seedTierTests(db: Db) {
  const entries: (typeof tierTestsTable.$inferInsert)[] = [
    { ign: "Telshi", tester: "oth", tier: "A+", photo: "skins/telshi.png", createdAt: Date.now() },
    { ign: "UkOnly", tester: "432_", tier: "A", photo: "skins/oo.png", createdAt: Date.now() },
    { ign: "Swmkf", tester: "432", tier: "A", photo: "skins/swmm.png", createdAt: Date.now() },
    { ign: "xalexk3ng_", tester: "432_", tier: "A", createdAt: Date.now() },
    { ign: "Cllass", tester: "oth", tier: "A", createdAt: Date.now() },
    { ign: "ZerotTick", tester: "432_", tier: "A", createdAt: Date.now() },
    { ign: "raifxq", tester: "oth0098", tier: "A-", createdAt: Date.now() },
    { ign: "Disheet", tester: "432", tier: "A-", createdAt: Date.now() },
    { ign: "Sgnatures_", tester: "432", tier: "A-", createdAt: Date.now() },
    { ign: "MinoTotoro", tester: "oth0098", tier: "A-", createdAt: Date.now() },
    { ign: "KitsuneKraze", tester: "432", tier: "A-", createdAt: Date.now() },
    { ign: "abdullah_613", tester: "Imishu311", tier: "B+", createdAt: Date.now() },
    { ign: "_ZestTapxD", tester: "432", tier: "B", createdAt: Date.now() },
    { ign: "RingWraith66", tester: "HelexMC", tier: "B", createdAt: Date.now() },
    { ign: "Userplay5", tester: "Imishu311", tier: "B-", createdAt: Date.now() },
    { ign: "Zhadow3", tester: "432", tier: "B-", createdAt: Date.now() },
    { ign: "AhmedX8888", tester: "432", tier: "B-", createdAt: Date.now() },
    { ign: "oxc", tester: "snoshii", tier: "B-", createdAt: Date.now() },
    { ign: "Knearly_", tester: "snoshii", tier: "B-", createdAt: Date.now() },
    { ign: "h2mzh", tester: "oth0098", tier: "B-", createdAt: Date.now() },
    { ign: "SG_AMOGH_1", tester: "HelexMC", tier: "C", createdAt: Date.now() },
    { ign: "Fredy_9", tester: "HelexMC", tier: "C", createdAt: Date.now() },
    { ign: "ItzEagles", tester: "HelexMC", tier: "C", createdAt: Date.now() },
    { ign: "Zonqie", tester: "432", tier: "C", createdAt: Date.now() },
    { ign: "Aliggg", tester: "HelexMC", tier: "C-", createdAt: Date.now() },
    { ign: "dimonking", tester: "432_", tier: "D", createdAt: Date.now() },
    { ign: "gb2144_", tester: "432_", tier: "D-", createdAt: Date.now() },
    { ign: "ash2012_", tester: "432_", tier: "D-", createdAt: Date.now() },
  ];
  for (const it of entries) {
    await db.insert(tierTestsTable).values(it);
  }
}

async function seedStoreItems(db: Db) {
  const items: (typeof storeItemsTable.$inferInsert)[] = [
    { category: "lifesteal", name: "VIP", price: "500", icon: "⭐", colorTheme: "cyan", displayOrder: 0, features: ["Cyan Chat Color", "/nick command", "1.5x Coin Multiplier", "Join Full Server", "VIP Tag in Chat"] },
    { category: "lifesteal", name: "MVP", price: "1,000", icon: "💎", badge: "Most Popular", colorTheme: "red", displayOrder: 1, features: ["Red Chat Color", "2x Coin Multiplier", "Priority Queue", "Custom Join Message", "MVP Tag in Chat"] },
    { category: "lifesteal", name: "LEGEND", price: "2,000", icon: "👑", badge: "Best Value", colorTheme: "amber", displayOrder: 2, features: ["Gold Chat Color", "3x Coin Multiplier", "Highest Priority", "Exclusive Pets & Tags", "LEGEND Tag in Chat"] },
  ];
  for (const it of items) {
    await db.insert(storeItemsTable).values(it);
  }
}

async function seedGamemodes(db: Db) {
  const modes: (typeof gamemodesTable.$inferInsert)[] = [
    { title: "LifeSteal SMP", icon: "❤️", colorTheme: "red", displayOrder: 0, description: "The ultimate hardcore survival experience. Steal hearts on kill.", features: ["Steal hearts on kill", "Permanent heart loss on death", "Alliance system", "Seasonal resets"] },
    { title: "BedWars", icon: "🛏️", colorTheme: "orange", displayOrder: 1, description: "Protect your bed while destroying enemy beds.", features: ["Solo & Team modes", "Custom maps", "Ranked ladder", "Cosmetic unlocks"] },
    { title: "Duels", icon: "⚔️", colorTheme: "blue", displayOrder: 2, status: "coming-soon", players: "Coming Soon", description: "1v1 battles in custom arenas.", features: ["1v1 custom arenas", "Ranked ELO system", "Spectator mode"] },
  ];
  for (const it of modes) {
    await db.insert(gamemodesTable).values(it);
  }
}
