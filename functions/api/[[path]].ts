import type { Client } from "@libsql/client/web";
import { eq, desc, asc, count, sql, and, gt } from "drizzle-orm";
import * as schema from "../../api-server/lib/db/src/schema";
import { createDb, type Db } from "../lib/db";
import { initDb } from "../lib/init";
import { signToken, verifyToken, type TokenPayload } from "../lib/jwt";
import { hashPassword, verifyPassword } from "../lib/password";

interface Env {
  TURSO_DATABASE_URL?: string;
  TURSO_AUTH_TOKEN?: string;
  JWT_SECRET?: string;
  TURNSTILE_SECRET_KEY?: string;
  BREVO_API_KEY?: string;
  BREVO_SENDER_EMAIL?: string;
  BREVO_SENDER_NAME?: string;
}

interface HandlerCtx {
  request: Request;
  env: Env;
  params: string[];
  pathParams: Record<string, string>;
  body: any;
  db: Db;
  admin?: TokenPayload;
  player?: TokenPayload;
}

type Handler = (ctx: HandlerCtx) => Promise<Response> | Response;

interface Route {
  method: string;
  pattern: string[];
  handler: Handler;
}

const JWT_FALLBACK_SECRET = "nexcore-admin-secret-2025";
const getSecret = (env: Env) => env.JWT_SECRET || JWT_FALLBACK_SECRET;

// ---------------------------------------------------------------------------
// DB (cached per isolate) + lazy one-time init
// ---------------------------------------------------------------------------
let dbCache: { db: Db; client: Client } | null = null;
let initPromise: Promise<void> | null = null;

function getDb(env: Env): { db: Db; client: Client } {
  if (!dbCache) dbCache = createDb(env);
  return dbCache;
}

async function ensureReady(env: Env): Promise<{ db: Db; client: Client }> {
  const { db, client } = getDb(env);
  if (!initPromise) {
    initPromise = initDb(client, db).catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  await initPromise;
  return { db, client };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function error(message: string, status = 500): Response {
  return json({ error: message }, status);
}

function randomHex(bytes = 32): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr).map((b) => b.toString(16).padStart(2, "0")).join("");
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function verifyTurnstile(token: unknown, env: Env): Promise<boolean> {
  const secret = env.TURNSTILE_SECRET_KEY;
  if (!secret) return true;
  if (!token || typeof token !== "string" || token.length < 4) return false;
  try {
    const body = new URLSearchParams({ secret, response: token });
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch {
    return false;
  }
}

async function sendVerificationEmail(email: string, code: string, env: Env): Promise<{ ok: true } | { ok: false; message: string }> {
  const apiKey = env.BREVO_API_KEY;
  const senderEmail = env.BREVO_SENDER_EMAIL;
  if (!apiKey || !senderEmail) {
    return { ok: false, message: "Email service is not configured yet. Please contact an admin." };
  }
  const senderName = env.BREVO_SENDER_NAME || "HERONIKA Network";
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "api-key": apiKey,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      sender: { name: senderName, email: senderEmail },
      to: [{ email, name: email }],
      subject: "Your HERONIKA verification code",
      htmlContent: `
        <div style="background:#0a0a0a;padding:32px 16px;font-family:Arial,Helvetica,sans-serif;">
          <div style="max-width:480px;margin:0 auto;background:#111;border:1px solid #2a2a2a;border-radius:16px;overflow:hidden;">
            <div style="background:linear-gradient(90deg,#7c3aed,#a855f7,#f5c518);height:6px;"></div>
            <div style="padding:32px;">
              <div style="text-align:center;font-size:22px;font-weight:bold;letter-spacing:2px;color:#fff;">HERONIKA <span style="color:#a855f7;">NETWORK</span></div>
              <p style="color:#a1a1a1;font-size:14px;line-height:1.6;margin:20px 0 24px;text-align:center;">
                Welcome! Use the code below to verify your email and finish creating your account.
              </p>
              <div style="text-align:center;background:#161616;border:1px dashed #7c3aed;border-radius:12px;padding:18px;letter-spacing:10px;font-size:30px;font-weight:bold;color:#f5c518;">
                ${code}
              </div>
              <p style="color:#6b6b6b;font-size:12px;text-align:center;margin-top:20px;">This code expires in 15 minutes. If you didn't request this, you can ignore this email.</p>
            </div>
          </div>
        </div>`,
    }),
  });
  if (res.status === 201 || res.ok) return { ok: true };
  const text = await res.text().catch(() => "");
  return { ok: false, message: "Failed to send the verification email. Please try again in a moment." };
}

function match(segments: string[], pattern: string[]): Record<string, string> | null {
  if (segments.length !== pattern.length) return null;
  const out: Record<string, string> = {};
  for (let i = 0; i < segments.length; i++) {
    const p = pattern[i];
    if (p.startsWith(":")) out[p.slice(1)] = decodeURIComponent(segments[i]);
    else if (p !== segments[i]) return null;
  }
  return out;
}

async function requireAdmin(ctx: HandlerCtx): Promise<TokenPayload | Response> {
  const authHeader = ctx.request.headers.get("authorization");
  if (!authHeader?.startsWith("Bearer ")) return error("Unauthorized", 401);
  const payload = await verifyToken(authHeader.slice(7), getSecret(ctx.env));
  if (!payload) return error("Invalid or expired token", 401);
  return payload;
}

async function requireOwnerOf(ctx: HandlerCtx): Promise<TokenPayload | Response> {
  const admin = await requireAdmin(ctx);
  if (admin instanceof Response) return admin;
  if (admin.role !== "owner" && admin.role !== "co-owner") {
    return error("Owner permission required", 403);
  }
  return admin;
}

async function requirePlayer(ctx: HandlerCtx): Promise<TokenPayload | Response> {
  const authHeader = ctx.request.headers.get("authorization");
  if (!authHeader?.startsWith("Bearer ")) return error("Login required", 401);
  const payload = await verifyToken(authHeader.slice(7), getSecret(ctx.env));
  if (!payload) return error("Invalid or expired token", 401);
  if (payload.type !== "player") return error("Invalid token type", 401);
  return payload;
}

// ---------------------------------------------------------------------------
// Routes
// ---------------------------------------------------------------------------
const routes: Route[] = [];

function route(method: string, pattern: string[], handler: Handler) {
  routes.push({ method, pattern, handler });
}

// ── health ────────────────────────────────────────────────────────────────
route("GET", ["healthz"], () => json({ status: "ok" }));

// ── admin auth ────────────────────────────────────────────────────────────
route("POST", ["admin", "login"], async (ctx) => {
  const { username, password } = ctx.body as any || {};
  if (!username || !password) return error("username and password required", 400);
  const [user] = await ctx.db
    .select()
    .from(schema.adminUsersTable)
    .where(eq(schema.adminUsersTable.username, String(username)))
    .limit(1);
  if (!user) return error("Invalid credentials", 401);
  const valid = await verifyPassword(String(password), user.passwordHash);
  if (!valid) return error("Invalid credentials", 401);
  const token = await signToken({ id: user.id, username: user.username, role: user.role }, getSecret(ctx.env), 604800);
  return json({ token, username: user.username, role: user.role });
});

route("POST", ["admin", "register"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const { username, password, role = "staff" } = ctx.body as any || {};
  if (!username || !password) return error("username and password required", 400);
  const validRoles = ["owner", "co-owner", "admin", "staff"];
  if (!validRoles.includes(String(role))) return error("Invalid role", 400);
  const hash = await hashPassword(String(password));
  try {
    const [created] = await ctx.db
      .insert(schema.adminUsersTable)
      .values({ username: String(username), passwordHash: hash, role: String(role) })
      .returning({ id: schema.adminUsersTable.id, username: schema.adminUsersTable.username, role: schema.adminUsersTable.role });
    return json(created, 201);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes("unique")) return error("Username already exists", 409);
    throw err;
  }
});

route("GET", ["admin", "me"], async (ctx) => {
  const admin = await requireAdmin(ctx);
  if (admin instanceof Response) return admin;
  return json({ id: admin.id, username: admin.username, role: admin.role });
});

route("GET", ["admin", "public-staff"], async (ctx) => {
  const users = await ctx.db
    .select({
      id: schema.adminUsersTable.id,
      username: schema.adminUsersTable.username,
      role: schema.adminUsersTable.role,
      avatarUrl: schema.adminUsersTable.avatarUrl,
    })
    .from(schema.adminUsersTable)
    .orderBy(schema.adminUsersTable.id);
  return json(users);
});

route("GET", ["admin", "users"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const users = await ctx.db
    .select({
      id: schema.adminUsersTable.id,
      username: schema.adminUsersTable.username,
      role: schema.adminUsersTable.role,
      createdAt: schema.adminUsersTable.createdAt,
    })
    .from(schema.adminUsersTable);
  return json(users);
});

route("PATCH", ["admin", "users", ":id"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  const body = ctx.body as any || {};
  const { role, password, username } = body;
  const validRoles = ["owner", "co-owner", "admin", "staff"];
  if (role && !validRoles.includes(String(role))) return error("Invalid role", 400);
  const updates: Record<string, unknown> = {};
  if (role !== undefined) updates.role = role;
  if (username !== undefined) {
    if (String(username).trim().length < 2) return error("Username too short", 400);
    updates.username = String(username).trim();
  }
  if (password !== undefined) {
    if (String(password).length < 6) return error("Password too short", 400);
    updates.passwordHash = await hashPassword(String(password));
  }
  if ("avatarUrl" in body) updates.avatarUrl = body.avatarUrl || null;
  const [updated] = await ctx.db
    .update(schema.adminUsersTable)
    .set(updates)
    .where(eq(schema.adminUsersTable.id, id))
    .returning({
      id: schema.adminUsersTable.id,
      username: schema.adminUsersTable.username,
      role: schema.adminUsersTable.role,
      avatarUrl: schema.adminUsersTable.avatarUrl,
    });
  if (!updated) return error("User not found", 404);
  return json(updated);
});

route("DELETE", ["admin", "users", ":id"], async (ctx) => {
  const admin = await requireOwnerOf(ctx);
  if (admin instanceof Response) return admin;
  const id = Number(ctx.pathParams.id);
  if (admin.id === id) return error("Cannot delete your own account", 400);
  const [deleted] = await ctx.db
    .delete(schema.adminUsersTable)
    .where(eq(schema.adminUsersTable.id, id))
    .returning({ id: schema.adminUsersTable.id });
  if (!deleted) return error("User not found", 404);
  return json({ success: true });
});

route("POST", ["admin", "change-password"], async (ctx) => {
  const admin = await requireAdmin(ctx);
  if (admin instanceof Response) return admin;
  const { currentPassword, newPassword } = ctx.body as any || {};
  if (!currentPassword || !newPassword) return error("Both passwords required", 400);
  if (String(newPassword).length < 6) return error("New password must be at least 6 characters", 400);
  const [user] = await ctx.db
    .select()
    .from(schema.adminUsersTable)
    .where(eq(schema.adminUsersTable.id, admin.id))
    .limit(1);
  if (!user) return error("User not found", 404);
  const valid = await verifyPassword(String(currentPassword), user.passwordHash);
  if (!valid) return error("Current password is incorrect", 401);
  const hash = await hashPassword(String(newPassword));
  await ctx.db.update(schema.adminUsersTable).set({ passwordHash: hash }).where(eq(schema.adminUsersTable.id, admin.id));
  return json({ success: true });
});

// ── players ───────────────────────────────────────────────────────────────
route("POST", ["players", "send-code"], async (ctx) => {
  const { email, username, turnstile, mode } = ctx.body as any || {};
  let em = String(email || "").trim().toLowerCase();

  if (mode === "reset") {
    const payload = await requirePlayer(ctx);
    if (payload instanceof Response) return payload;
    const [row] = await ctx.db.select().from(schema.playersTable).where(eq(schema.playersTable.id, payload.id)).limit(1);
    if (!row) return error("Account not found", 404);
    if (!em) em = String(row.email || "").trim().toLowerCase();
    if (!em) return error("Your account has no email yet. Add one in your Profile first.", 400);
    if (!EMAIL_RE.test(em)) return error("Please enter a valid email address", 400);
    if (String(row.email || "").trim().toLowerCase() !== em) return error("This email is not attached to your account", 400);
  } else {
    if (!em) return error("Email is required", 400);
    if (!EMAIL_RE.test(em)) return error("Please enter a valid email address", 400);

    const uname = String(username || "").trim();
    if (uname) {
      if (uname.length < 3 || uname.length > 50) return error("Username must be 3–50 characters", 400);
      const [taken] = await ctx.db
        .select({ id: schema.playersTable.id })
        .from(schema.playersTable)
        .where(sql`lower(username) = ${uname.toLowerCase()}`)
        .limit(1);
      if (taken) return error("This username is already taken. Try another one.", 409);
    }

    const [existingEmail] = await ctx.db
      .select({ id: schema.playersTable.id })
      .from(schema.playersTable)
      .where(sql`lower(email) = ${em}`)
      .limit(1);
    if (existingEmail) return error("An account with this email already exists. Sign in instead.", 409);
  }

  const ok = await verifyTurnstile(turnstile, ctx.env);
  if (!ok) return error("Bot verification failed. Please try again.", 403);

  const recent = await ctx.db
    .select({ id: schema.emailCodesTable.id, createdAt: schema.emailCodesTable.createdAt })
    .from(schema.emailCodesTable)
    .where(and(sql`lower(email) = ${em}`, gt(schema.emailCodesTable.createdAt, Date.now() - 45000)))
    .orderBy(desc(schema.emailCodesTable.createdAt))
    .limit(1);
  if (recent.length > 0) {
    return error("Please wait a moment before requesting a new code.", 429);
  }

  const code = String(Math.floor(100000 + Math.random() * 900000));
  const sent = await sendVerificationEmail(em, code, ctx.env);
  if (!sent.ok) return error(sent.message, 502);

  await ctx.db.insert(schema.emailCodesTable).values({
    email: em,
    code,
    createdAt: Date.now(),
    expiresAt: Date.now() + 15 * 60 * 1000,
    used: false,
  });
  return json({ ok: true });
});

route("POST", ["players", "register"], async (ctx) => {
  const { username, password, minecraftUsername, email, code } = ctx.body as any || {};
  if (!username || !password || !minecraftUsername || !email) {
    return error("username, password, minecraftUsername and email are required", 400);
  }
  if (!code) return error("Verification code is required. Check your email.", 400);
  const em = String(email).trim().toLowerCase();
  if (!EMAIL_RE.test(em)) return error("Please enter a valid email address", 400);
  if (String(username).length < 3 || String(username).length > 50) {
    return error("Username must be 3–50 characters", 400);
  }
  if (String(password).length < 6) {
    return error("Password must be at least 6 characters", 400);
  }

  const [verification] = await ctx.db
    .select()
    .from(schema.emailCodesTable)
    .where(and(sql`lower(email) = ${em}`, eq(schema.emailCodesTable.used, false)))
    .orderBy(desc(schema.emailCodesTable.createdAt))
    .limit(1);
  if (!verification) return error("No verification code found for this email. Request a new one first.", 400);
  if (verification.expiresAt < Date.now()) return error("Verification code expired. Request a new one.", 400);
  if (verification.code !== String(code).trim()) return error("Invalid verification code.", 400);

  const hash = await hashPassword(String(password));
  try {
    const [created] = await ctx.db
      .insert(schema.playersTable)
      .values({ username: String(username), passwordHash: hash, minecraftUsername: String(minecraftUsername), email: em })
      .returning({
        id: schema.playersTable.id,
        username: schema.playersTable.username,
        minecraftUsername: schema.playersTable.minecraftUsername,
        role: schema.playersTable.role,
        email: schema.playersTable.email,
      });
    await ctx.db
      .update(schema.emailCodesTable)
      .set({ used: true })
      .where(eq(schema.emailCodesTable.id, verification.id));
    const token = await signToken(
      { id: created.id, username: created.username, minecraftUsername: created.minecraftUsername, role: created.role ?? "player", type: "player" },
      getSecret(ctx.env),
      2592000,
    );
    return json({ token, id: created.id, username: created.username, minecraftUsername: created.minecraftUsername, email: created.email ?? null, role: created.role ?? "player" }, 201);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes("unique")) return error("Username already taken", 409);
    throw err;
  }
});

route("POST", ["players", "login"], async (ctx) => {
  const { username, password, turnstile } = ctx.body as any || {};
  const identifier = String(username || "").trim();
  if (!identifier || !password) return error("Username or email and password are required", 400);
  const ok = await verifyTurnstile(turnstile, ctx.env);
  if (!ok) return error("Bot verification failed. Please try again.", 403);
  const isEmail = EMAIL_RE.test(identifier);
  const [player] = isEmail
    ? await ctx.db.select().from(schema.playersTable).where(sql`lower(email) = ${identifier.toLowerCase()}`).limit(1)
    : await ctx.db.select().from(schema.playersTable).where(eq(schema.playersTable.username, identifier)).limit(1);
  if (!player) return error("Invalid credentials", 401);
  if (player.suspended) return error("Your account has been suspended. Contact an admin.", 403);
  const valid = await verifyPassword(String(password), player.passwordHash);
  if (!valid) return error("Invalid credentials", 401);
  const role = player.role ?? "player";
  const token = await signToken(
    { id: player.id, username: player.username, minecraftUsername: player.minecraftUsername, role, type: "player" },
    getSecret(ctx.env),
    2592000,
  );
  return json({ token, id: player.id, username: player.username, minecraftUsername: player.minecraftUsername, email: player.email ?? null, role });
});

route("GET", ["players", "me"], async (ctx) => {
  const payload = await requirePlayer(ctx);
  if (payload instanceof Response) return payload;
  const [row] = await ctx.db.select().from(schema.playersTable).where(eq(schema.playersTable.id, payload.id)).limit(1);
  if (!row) return error("Account not found", 404);
  return json({ id: row.id, username: row.username, minecraftUsername: row.minecraftUsername, email: row.email, role: row.role });
});

route("PATCH", ["players", "me"], async (ctx) => {
  const payload = await requirePlayer(ctx);
  if (payload instanceof Response) return payload;
  const { username, minecraftUsername, email } = ctx.body as any || {};
  const [row] = await ctx.db.select().from(schema.playersTable).where(eq(schema.playersTable.id, payload.id)).limit(1);
  if (!row) return error("Account not found", 404);

  const update: Record<string, string> = {};

  if (username !== undefined) {
    const uname = String(username).trim();
    if (uname.length < 3 || uname.length > 50) return error("Username must be 3–50 characters", 400);
    if (uname.toLowerCase() !== row.username.toLowerCase()) {
      const [taken] = await ctx.db
        .select({ id: schema.playersTable.id })
        .from(schema.playersTable)
        .where(sql`lower(username) = ${uname.toLowerCase()}`)
        .limit(1);
      if (taken) return error("This username is already taken.", 409);
    }
    update.username = uname;
  }

  if (minecraftUsername !== undefined) {
    const mc = String(minecraftUsername).trim();
    if (!mc || mc.length > 50) return error("Minecraft username is required", 400);
    update.minecraftUsername = mc;
  }

  if (email !== undefined) {
    const em = String(email).trim().toLowerCase();
    if (!em) return error("Email is required", 400);
    if (!EMAIL_RE.test(em)) return error("Please enter a valid email address", 400);
    if (em !== String(row.email || "").toLowerCase()) {
      const [taken] = await ctx.db
        .select({ id: schema.playersTable.id })
        .from(schema.playersTable)
        .where(sql`lower(email) = ${em}`)
        .limit(1);
      if (taken) return error("This email is already used by another account.", 409);
      const codeInput = String(ctx.body?.code || "").trim();
      if (!codeInput) return error("A verification code is required to change your email.", 400);
      const [verification] = await ctx.db
        .select()
        .from(schema.emailCodesTable)
        .where(and(sql`lower(email) = ${em}`, eq(schema.emailCodesTable.used, false)))
        .orderBy(desc(schema.emailCodesTable.createdAt))
        .limit(1);
      if (!verification) return error("No verification code found for this email. Request a new one.", 400);
      if (verification.expiresAt < Date.now()) return error("Verification code expired. Request a new one.", 400);
      if (verification.code !== codeInput) return error("Invalid verification code.", 400);
      await ctx.db.update(schema.emailCodesTable).set({ used: true }).where(eq(schema.emailCodesTable.id, verification.id));
    }
    update.email = em;
  }

  if (Object.keys(update).length === 0) return error("Nothing to update", 400);

  await ctx.db.update(schema.playersTable).set(update).where(eq(schema.playersTable.id, row.id));
  const fresh = { ...row, ...update };
  const token = await signToken(
    { id: fresh.id, username: fresh.username, minecraftUsername: fresh.minecraftUsername, role: fresh.role ?? "player", type: "player" },
    getSecret(ctx.env),
    2592000,
  );
  return json({ token, id: fresh.id, username: fresh.username, minecraftUsername: fresh.minecraftUsername, email: fresh.email ?? null, role: fresh.role ?? "player" });
});

route("POST", ["players", "change-password"], async (ctx) => {
  const payload = await requirePlayer(ctx);
  if (payload instanceof Response) return payload;
  const { via, currentPassword, email, code, newPassword } = ctx.body as any || {};
  const pw = String(newPassword || "");
  if (pw.length < 6) return error("New password must be at least 6 characters", 400);

  const [row] = await ctx.db.select().from(schema.playersTable).where(eq(schema.playersTable.id, payload.id)).limit(1);
  if (!row) return error("Account not found", 404);

  if (via === "code") {
    const em = String(email || row.email || "").trim().toLowerCase();
    if (!em) return error("Add an email to your account first", 400);
    if (String(row.email || "").trim().toLowerCase() !== em) return error("This email is not attached to your account", 400);
    if (!code) return error("Verification code is required", 400);
    const [verification] = await ctx.db
      .select()
      .from(schema.emailCodesTable)
      .where(and(sql`lower(email) = ${em}`, eq(schema.emailCodesTable.used, false)))
      .orderBy(desc(schema.emailCodesTable.createdAt))
      .limit(1);
    if (!verification) return error("No verification code found for this email. Request a new one.", 400);
    if (verification.expiresAt < Date.now()) return error("Verification code expired. Request a new one.", 400);
    if (verification.code !== String(code).trim()) return error("Invalid verification code.", 400);
    await ctx.db.update(schema.emailCodesTable).set({ used: true }).where(eq(schema.emailCodesTable.id, verification.id));
  } else {
    if (!currentPassword) return error("Current password is required", 400);
    const valid = await verifyPassword(String(currentPassword), row.passwordHash);
    if (!valid) return error("Current password is incorrect", 401);
  }

  const hash = await hashPassword(pw);
  await ctx.db.update(schema.playersTable).set({ passwordHash: hash }).where(eq(schema.playersTable.id, row.id));
  return json({ ok: true });
});

route("DELETE", ["players", "me"], async (ctx) => {
  const payload = await requirePlayer(ctx);
  if (payload instanceof Response) return payload;
  const [row] = await ctx.db.select().from(schema.playersTable).where(eq(schema.playersTable.id, payload.id)).limit(1);
  if (!row) return error("Account not found", 404);
  if (row.email) {
    await ctx.db.delete(schema.emailCodesTable).where(eq(schema.emailCodesTable.email, row.email));
  }
  await ctx.db.delete(schema.ordersTable).where(eq(schema.ordersTable.playerId, row.id));
  await ctx.db.delete(schema.votesTable).where(eq(schema.votesTable.playerUsername, row.username));
  await ctx.db.delete(schema.playersTable).where(eq(schema.playersTable.id, row.id));
  return json({ ok: true });
});

route("POST", ["players", "claim-admin"], async (ctx) => {
  const player = await requirePlayer(ctx);
  if (player instanceof Response) return player;
  if (player.role !== "admin" && player.role !== "owner") {
    return error("Insufficient role", 403);
  }
  const adminToken = await signToken({ id: player.id, username: player.username, role: player.role }, getSecret(ctx.env), 604800);
  return json({ token: adminToken });
});

route("GET", ["players"], async (ctx) => {
  const adminRes = await requireAdmin(ctx);
  if (adminRes instanceof Response) return adminRes;
  const players = await ctx.db
    .select({
      id: schema.playersTable.id,
      username: schema.playersTable.username,
      minecraftUsername: schema.playersTable.minecraftUsername,
      email: schema.playersTable.email,
      suspended: schema.playersTable.suspended,
      role: schema.playersTable.role,
      createdAt: schema.playersTable.createdAt,
    })
    .from(schema.playersTable)
    .orderBy(desc(schema.playersTable.createdAt));
  return json(players);
});

route("GET", ["players", ":id"], async (ctx) => {
  const adminRes = await requireAdmin(ctx);
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  const [player] = await ctx.db
    .select({
      id: schema.playersTable.id,
      username: schema.playersTable.username,
      minecraftUsername: schema.playersTable.minecraftUsername,
      email: schema.playersTable.email,
      suspended: schema.playersTable.suspended,
      role: schema.playersTable.role,
      createdAt: schema.playersTable.createdAt,
    })
    .from(schema.playersTable)
    .where(eq(schema.playersTable.id, id))
    .limit(1);
  if (!player) return error("Player not found", 404);
  return json(player);
});

route("PATCH", ["players", ":id", "role"], async (ctx) => {
  const adminRes = await requireAdmin(ctx);
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  const { role } = ctx.body as any || {};
  const valid = ["player", "mod", "admin", "owner"];
  if (!role || !valid.includes(String(role))) {
    return error(`Role must be one of: ${valid.join(", ")}`, 400);
  }
  const [updated] = await ctx.db
    .update(schema.playersTable)
    .set({ role: String(role) })
    .where(eq(schema.playersTable.id, id))
    .returning({
      id: schema.playersTable.id,
      username: schema.playersTable.username,
      minecraftUsername: schema.playersTable.minecraftUsername,
      email: schema.playersTable.email,
      suspended: schema.playersTable.suspended,
      role: schema.playersTable.role,
      createdAt: schema.playersTable.createdAt,
    });
  if (!updated) return error("Player not found", 404);
  return json(updated);
});

route("PATCH", ["players", ":id"], async (ctx) => {
  const adminRes = await requireAdmin(ctx);
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  const { minecraftUsername, email, newPassword } = ctx.body as any || {};
  const updates: Record<string, unknown> = {};
  if (minecraftUsername !== undefined) updates.minecraftUsername = minecraftUsername;
  if (email !== undefined) updates.email = email || null;
  if (newPassword) {
    if (String(newPassword).length < 6) return error("Password must be at least 6 characters", 400);
    updates.passwordHash = await hashPassword(String(newPassword));
  }
  if (Object.keys(updates).length === 0) return error("No fields to update", 400);
  const [updated] = await ctx.db
    .update(schema.playersTable)
    .set(updates)
    .where(eq(schema.playersTable.id, id))
    .returning({
      id: schema.playersTable.id,
      username: schema.playersTable.username,
      minecraftUsername: schema.playersTable.minecraftUsername,
      email: schema.playersTable.email,
      suspended: schema.playersTable.suspended,
      role: schema.playersTable.role,
      createdAt: schema.playersTable.createdAt,
    });
  if (!updated) return error("Player not found", 404);
  return json(updated);
});

route("PATCH", ["players", ":id", "suspend"], async (ctx) => {
  const adminRes = await requireAdmin(ctx);
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  const [current] = await ctx.db
    .select({ suspended: schema.playersTable.suspended })
    .from(schema.playersTable)
    .where(eq(schema.playersTable.id, id))
    .limit(1);
  if (!current) return error("Player not found", 404);
  const [updated] = await ctx.db
    .update(schema.playersTable)
    .set({ suspended: !current.suspended })
    .where(eq(schema.playersTable.id, id))
    .returning({
      id: schema.playersTable.id,
      username: schema.playersTable.username,
      minecraftUsername: schema.playersTable.minecraftUsername,
      email: schema.playersTable.email,
      suspended: schema.playersTable.suspended,
      role: schema.playersTable.role,
      createdAt: schema.playersTable.createdAt,
    });
  return json(updated);
});

route("DELETE", ["players", ":id"], async (ctx) => {
  const adminRes = await requireAdmin(ctx);
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  const [deleted] = await ctx.db
    .delete(schema.playersTable)
    .where(eq(schema.playersTable.id, id))
    .returning({ id: schema.playersTable.id });
  if (!deleted) return error("Player not found", 404);
  return json({ success: true });
});

// ── orders ────────────────────────────────────────────────────────────────
route("POST", ["orders"], async (ctx) => {
  const player = await requirePlayer(ctx);
  if (player instanceof Response) return player;
  const { itemName, itemType, gamemode, price } = ctx.body as any || {};
  if (!itemName || !itemType || !gamemode || !price) {
    return error("itemName, itemType, gamemode and price are required", 400);
  }
  const [order] = await ctx.db
    .insert(schema.ordersTable)
    .values({
      playerId: player.id,
      playerUsername: player.username,
      minecraftUsername: String(player.minecraftUsername ?? player.username),
      itemName: String(itemName),
      itemType: String(itemType),
      gamemode: String(gamemode),
      price: String(price),
      status: "pending",
    })
    .returning();
  return json(order, 201);
});

route("GET", ["orders", "my"], async (ctx) => {
  const player = await requirePlayer(ctx);
  if (player instanceof Response) return player;
  const orders = await ctx.db
    .select()
    .from(schema.ordersTable)
    .where(eq(schema.ordersTable.playerId, player.id))
    .orderBy(desc(schema.ordersTable.createdAt));
  return json(orders);
});

route("GET", ["orders"], async (ctx) => {
  const adminRes = await requireAdmin(ctx);
  if (adminRes instanceof Response) return adminRes;
  const orders = await ctx.db
    .select()
    .from(schema.ordersTable)
    .orderBy(desc(schema.ordersTable.createdAt));
  return json(orders);
});

route("PATCH", ["orders", ":id"], async (ctx) => {
  const adminRes = await requireAdmin(ctx);
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  const { status, notes } = ctx.body as any || {};
  const validStatuses = ["pending", "confirmed", "completed", "cancelled"];
  if (status && !validStatuses.includes(String(status))) return error("Invalid status", 400);
  const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (status !== undefined) updates.status = status;
  if (notes !== undefined) updates.notes = notes;
  const [updated] = await ctx.db
    .update(schema.ordersTable)
    .set(updates)
    .where(eq(schema.ordersTable.id, id))
    .returning();
  if (!updated) return error("Order not found", 404);
  return json(updated);
});

// ── stats ─────────────────────────────────────────────────────────────────
route("GET", ["stats"], async (ctx) => {
  const adminRes = await requireAdmin(ctx);
  if (adminRes instanceof Response) return adminRes;
  const [{ value: totalPlayers }] = await ctx.db.select({ value: count() }).from(schema.playersTable);
  const [{ value: totalOrders }] = await ctx.db.select({ value: count() }).from(schema.ordersTable);
  const [{ value: totalAnnouncements }] = await ctx.db.select({ value: count() }).from(schema.announcementsTable);
  const [{ value: totalStaff }] = await ctx.db.select({ value: count() }).from(schema.adminUsersTable);
  const [{ value: pendingOrders }] = await ctx.db.select({ value: count() }).from(schema.ordersTable).where(eq(schema.ordersTable.status, "pending"));
  const [{ value: completedOrders }] = await ctx.db.select({ value: count() }).from(schema.ordersTable).where(eq(schema.ordersTable.status, "completed"));
  const [{ value: cancelledOrders }] = await ctx.db.select({ value: count() }).from(schema.ordersTable).where(eq(schema.ordersTable.status, "cancelled"));
  const [{ value: confirmedOrders }] = await ctx.db.select({ value: count() }).from(schema.ordersTable).where(eq(schema.ordersTable.status, "confirmed"));
  const recentOrders = await ctx.db.select().from(schema.ordersTable).orderBy(schema.ordersTable.createdAt).limit(5);
  const recentPlayers = await ctx.db
    .select({
      id: schema.playersTable.id,
      username: schema.playersTable.username,
      minecraftUsername: schema.playersTable.minecraftUsername,
      createdAt: schema.playersTable.createdAt,
    })
    .from(schema.playersTable)
    .orderBy(schema.playersTable.createdAt)
    .limit(5);
  return json({
    totalPlayers,
    totalOrders,
    totalAnnouncements,
    totalStaff,
    ordersByStatus: { pending: pendingOrders, confirmed: confirmedOrders, completed: completedOrders, cancelled: cancelledOrders },
    recentOrders,
    recentPlayers,
  });
});

// ── settings ──────────────────────────────────────────────────────────────
const SETTINGS_DEFAULTS = {
  serverName: "SERVER NAME",
  serverIp: "servername.net",
  discordUrl: "https://discord.gg/servername",
  primaryColor: "0 84% 60%",
  secondaryColor: "25 95% 53%",
  bannerEnabled: false,
  bannerText: "",
  bannerColor: "primary",
  bannerLink: "",
  maintenanceMode: false,
  maintenanceMessage: "We are performing scheduled maintenance.",
  maintenanceSubtitle: "We'll be back shortly. Follow our Discord for live updates.",
  faviconUrl: "",
  logoUrl: "",
  tickerText: "",
  partnerAppsOpen: false,
  staffAppsOpen: false,
  banAppealsOpen: false,
};

route("GET", ["settings"], async (ctx) => {
  const [row] = await ctx.db.select().from(schema.siteSettingsTable).limit(1);
  return json(row ?? SETTINGS_DEFAULTS);
});

route("PATCH", ["settings"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const body = ctx.body as any || {};
  const updates: Record<string, unknown> = {};
  if (body.serverName?.toString().trim()) updates.serverName = body.serverName.toString().trim();
  if (body.serverIp?.toString().trim()) updates.serverIp = body.serverIp.toString().trim();
  if (body.discordUrl !== undefined) updates.discordUrl = body.discordUrl.toString().trim();
  if (body.primaryColor?.toString().trim()) updates.primaryColor = body.primaryColor.toString().trim();
  if (body.secondaryColor?.toString().trim()) updates.secondaryColor = body.secondaryColor.toString().trim();
  if (body.bannerEnabled !== undefined) updates.bannerEnabled = body.bannerEnabled;
  if (body.bannerText !== undefined) updates.bannerText = body.bannerText;
  if (body.bannerColor !== undefined) updates.bannerColor = body.bannerColor;
  if (body.bannerLink !== undefined) updates.bannerLink = body.bannerLink;
  if (body.maintenanceMode !== undefined) updates.maintenanceMode = body.maintenanceMode;
  if (body.maintenanceMessage !== undefined) updates.maintenanceMessage = body.maintenanceMessage;
  if (body.maintenanceSubtitle !== undefined) updates.maintenanceSubtitle = body.maintenanceSubtitle;
  if (body.faviconUrl !== undefined) updates.faviconUrl = body.faviconUrl;
  if (body.logoUrl !== undefined) updates.logoUrl = body.logoUrl;
  if (body.tickerText !== undefined) updates.tickerText = body.tickerText;
  if (body.partnerAppsOpen !== undefined) updates.partnerAppsOpen = body.partnerAppsOpen;
  const [existing] = await ctx.db.select().from(schema.siteSettingsTable).limit(1);
  let result;
  if (existing) {
    [result] = await ctx.db.update(schema.siteSettingsTable).set({ ...updates, updatedAt: new Date() }).returning();
  } else {
    [result] = await ctx.db.insert(schema.siteSettingsTable).values({ ...SETTINGS_DEFAULTS, ...updates }).returning();
  }
  return json(result);
});

// ── store items ───────────────────────────────────────────────────────────
route("GET", ["store-items"], async (ctx) => {
  const items = await ctx.db
    .select()
    .from(schema.storeItemsTable)
    .where(eq(schema.storeItemsTable.active, true))
    .orderBy(asc(schema.storeItemsTable.displayOrder));
  return json(items);
});

route("GET", ["store-items", "all"], async (ctx) => {
  const adminRes = await requireAdmin(ctx);
  if (adminRes instanceof Response) return adminRes;
  const items = await ctx.db
    .select()
    .from(schema.storeItemsTable)
    .orderBy(asc(schema.storeItemsTable.category), asc(schema.storeItemsTable.displayOrder));
  return json(items);
});

route("POST", ["store-items"], async (ctx) => {
  const adminRes = await requireAdmin(ctx);
  if (adminRes instanceof Response) return adminRes;
  const body = ctx.body as any || {};
  const [item] = await ctx.db
    .insert(schema.storeItemsTable)
    .values({
      category: String(body.category ?? ""),
      name: String(body.name ?? ""),
      price: String(body.price ?? ""),
      salePrice: body.salePrice || null,
      icon: body.icon || "⭐",
      badge: body.badge || null,
      featured: body.featured ?? false,
      featuredLabel: body.featuredLabel || "Featured",
      features: (body.features as string[]) || [],
      colorTheme: body.colorTheme || "red",
      meta: (body.meta as Record<string, string | number>) || {},
      displayOrder: body.displayOrder ?? 0,
    })
    .returning();
  return json(item);
});

route("PATCH", ["store-items", ":id"], async (ctx) => {
  const adminRes = await requireAdmin(ctx);
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  const body = ctx.body as any || {};
  const updates: Record<string, unknown> = {};
  if (body.category !== undefined) updates.category = body.category;
  if (body.name !== undefined) updates.name = body.name;
  if (body.price !== undefined) updates.price = body.price;
  if (body.salePrice !== undefined) updates.salePrice = body.salePrice || null;
  if (body.icon !== undefined) updates.icon = body.icon;
  if (body.badge !== undefined) updates.badge = body.badge || null;
  if (body.featured !== undefined) updates.featured = body.featured;
  if (body.featuredLabel !== undefined) updates.featuredLabel = body.featuredLabel || "Featured";
  if (body.features !== undefined) updates.features = body.features;
  if (body.colorTheme !== undefined) updates.colorTheme = body.colorTheme;
  if (body.meta !== undefined) updates.meta = body.meta;
  if (body.displayOrder !== undefined) updates.displayOrder = body.displayOrder;
  if (body.active !== undefined) updates.active = body.active;
  const [item] = await ctx.db.update(schema.storeItemsTable).set(updates).where(eq(schema.storeItemsTable.id, id)).returning();
  if (!item) return error("Not found", 404);
  return json(item);
});

route("DELETE", ["store-items", ":id"], async (ctx) => {
  const adminRes = await requireAdmin(ctx);
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  await ctx.db.delete(schema.storeItemsTable).where(eq(schema.storeItemsTable.id, id));
  return json({ success: true });
});

// ── gamemodes ─────────────────────────────────────────────────────────────
route("GET", ["gamemodes"], async (ctx) => {
  const modes = await ctx.db
    .select()
    .from(schema.gamemodesTable)
    .where(eq(schema.gamemodesTable.active, true))
    .orderBy(asc(schema.gamemodesTable.displayOrder));
  return json(modes);
});

route("GET", ["gamemodes", "all"], async (ctx) => {
  const adminRes = await requireAdmin(ctx);
  if (adminRes instanceof Response) return adminRes;
  const modes = await ctx.db.select().from(schema.gamemodesTable).orderBy(asc(schema.gamemodesTable.displayOrder));
  return json(modes);
});

route("POST", ["gamemodes"], async (ctx) => {
  const adminRes = await requireAdmin(ctx);
  if (adminRes instanceof Response) return adminRes;
  const body = ctx.body as any || {};
  const [mode] = await ctx.db
    .insert(schema.gamemodesTable)
    .values({
      title: String(body.title ?? ""),
      icon: body.icon || "⚔️",
      status: body.status || "active",
      players: body.players || "Open",
      description: body.description || "",
      features: (body.features as string[]) || [],
      colorTheme: body.colorTheme || "red",
      displayOrder: body.displayOrder ?? 0,
    })
    .returning();
  return json(mode);
});

route("PATCH", ["gamemodes", ":id"], async (ctx) => {
  const adminRes = await requireAdmin(ctx);
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  const body = ctx.body as any || {};
  const updates: Record<string, unknown> = {};
  if (body.title !== undefined) updates.title = body.title;
  if (body.icon !== undefined) updates.icon = body.icon;
  if (body.status !== undefined) updates.status = body.status;
  if (body.players !== undefined) updates.players = body.players;
  if (body.description !== undefined) updates.description = body.description;
  if (body.features !== undefined) updates.features = body.features;
  if (body.colorTheme !== undefined) updates.colorTheme = body.colorTheme;
  if (body.displayOrder !== undefined) updates.displayOrder = body.displayOrder;
  if (body.active !== undefined) updates.active = body.active;
  const [mode] = await ctx.db.update(schema.gamemodesTable).set(updates).where(eq(schema.gamemodesTable.id, id)).returning();
  if (!mode) return error("Not found", 404);
  return json(mode);
});

route("DELETE", ["gamemodes", ":id"], async (ctx) => {
  const adminRes = await requireAdmin(ctx);
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  await ctx.db.delete(schema.gamemodesTable).where(eq(schema.gamemodesTable.id, id));
  return json({ success: true });
});

// ── vote sites ────────────────────────────────────────────────────────────
route("GET", ["vote-sites"], async (ctx) => {
  const rows = await ctx.db
    .select()
    .from(schema.voteSitesTable)
    .where(eq(schema.voteSitesTable.active, true))
    .orderBy(asc(schema.voteSitesTable.displayOrder));
  return json(rows);
});

route("GET", ["vote-sites", "all"], async (ctx) => {
  const adminRes = await requireAdmin(ctx);
  if (adminRes instanceof Response) return adminRes;
  const rows = await ctx.db.select().from(schema.voteSitesTable).orderBy(asc(schema.voteSitesTable.displayOrder));
  return json(rows);
});

route("POST", ["vote-sites"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const body = ctx.body as any || {};
  if (!body.name || !body.url) return error("name and url are required", 400);
  const callbackToken = randomHex(32);
  const [row] = await ctx.db
    .insert(schema.voteSitesTable)
    .values({
      name: String(body.name),
      url: String(body.url),
      icon: body.icon || "🗳️",
      description: body.description || "",
      reward: body.reward || "",
      cooldown: body.cooldown || "Every 24 hours",
      colorGradient: body.colorGradient || "from-primary to-accent",
      displayOrder: body.displayOrder ?? 0,
      callbackToken,
    })
    .returning();
  return json(row, 201);
});

route("PATCH", ["vote-sites", ":id"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  const body = ctx.body as any || {};
  const updates: Record<string, unknown> = {};
  if (body.name !== undefined) updates.name = body.name;
  if (body.url !== undefined) updates.url = body.url;
  if (body.icon !== undefined) updates.icon = body.icon;
  if (body.description !== undefined) updates.description = body.description;
  if (body.reward !== undefined) updates.reward = body.reward;
  if (body.cooldown !== undefined) updates.cooldown = body.cooldown;
  if (body.colorGradient !== undefined) updates.colorGradient = body.colorGradient;
  if (body.displayOrder !== undefined) updates.displayOrder = body.displayOrder;
  if (body.active !== undefined) updates.active = body.active;
  const [row] = await ctx.db.update(schema.voteSitesTable).set(updates).where(eq(schema.voteSitesTable.id, id)).returning();
  if (!row) return error("Vote site not found", 404);
  return json(row);
});

route("DELETE", ["vote-sites", ":id"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  await ctx.db.delete(schema.voteSitesTable).where(eq(schema.voteSitesTable.id, id));
  return json({ success: true });
});

// ── faq ───────────────────────────────────────────────────────────────────
route("GET", ["faq"], async (ctx) => {
  const items = await ctx.db
    .select()
    .from(schema.faqItemsTable)
    .where(eq(schema.faqItemsTable.active, true))
    .orderBy(asc(schema.faqItemsTable.displayOrder));
  return json(items);
});

route("GET", ["faq", "all"], async (ctx) => {
  const adminRes = await requireAdmin(ctx);
  if (adminRes instanceof Response) return adminRes;
  const items = await ctx.db.select().from(schema.faqItemsTable).orderBy(asc(schema.faqItemsTable.displayOrder));
  return json(items);
});

route("POST", ["faq"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const body = ctx.body as any || {};
  const [item] = await ctx.db
    .insert(schema.faqItemsTable)
    .values({
      question: String(body.question ?? ""),
      answer: String(body.answer ?? ""),
      category: body.category || "General",
      displayOrder: body.displayOrder ?? 0,
    })
    .returning();
  return json(item);
});

route("PATCH", ["faq", ":id"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  const body = ctx.body as any || {};
  const updates: Record<string, unknown> = {};
  if (body.question !== undefined) updates.question = body.question;
  if (body.answer !== undefined) updates.answer = body.answer;
  if (body.category !== undefined) updates.category = body.category;
  if (body.displayOrder !== undefined) updates.displayOrder = body.displayOrder;
  if (body.active !== undefined) updates.active = body.active;
  const [item] = await ctx.db.update(schema.faqItemsTable).set(updates).where(eq(schema.faqItemsTable.id, id)).returning();
  if (!item) return error("Not found", 404);
  return json(item);
});

route("DELETE", ["faq", ":id"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  await ctx.db.delete(schema.faqItemsTable).where(eq(schema.faqItemsTable.id, id));
  return json({ success: true });
});

// ── coupons ───────────────────────────────────────────────────────────────
route("GET", ["coupons"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const coupons = await ctx.db.select().from(schema.couponsTable).orderBy(asc(schema.couponsTable.createdAt));
  return json(coupons);
});

route("POST", ["coupons", "validate"], async (ctx) => {
  const { code, orderAmount } = ctx.body as any || {};
  if (!code) return error("No code provided", 400);
  const [coupon] = await ctx.db
    .select()
    .from(schema.couponsTable)
    .where(eq(schema.couponsTable.code, String(code).toUpperCase().trim()));
  if (!coupon || !coupon.active) return error("Invalid or expired coupon code", 404);
  if (coupon.expiresAt && new Date(coupon.expiresAt) < new Date()) return error("This coupon has expired", 400);
  if (coupon.maxUses && coupon.maxUses > 0 && (coupon.usesCount ?? 0) >= coupon.maxUses) {
    return error("This coupon has reached its usage limit", 400);
  }
  const order = parseInt(String(orderAmount)) || 0;
  if (coupon.minOrder && coupon.minOrder > 0 && order < coupon.minOrder) {
    return error(`Minimum order of ${coupon.minOrder} required for this coupon`, 400);
  }
  let discount = 0;
  if (coupon.type === "percent") discount = Math.floor((order * coupon.value) / 100);
  else discount = Math.min(coupon.value, order);
  return json({ valid: true, coupon, discount, finalAmount: Math.max(0, order - discount) });
});

route("POST", ["coupons"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const body = ctx.body as any || {};
  if (!body.code || !body.value) return error("Code and value required", 400);
  try {
    const [coupon] = await ctx.db
      .insert(schema.couponsTable)
      .values({
        code: String(body.code).toUpperCase().trim(),
        type: body.type || "percent",
        value: parseInt(String(body.value)),
        minOrder: parseInt(String(body.minOrder)) || 0,
        maxUses: parseInt(String(body.maxUses)) || 0,
        expiresAt: body.expiresAt ? new Date(String(body.expiresAt)) : undefined,
      })
      .returning();
    return json(coupon);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.toLowerCase().includes("unique")) return error("Coupon code already exists", 400);
    throw err;
  }
});

route("PATCH", ["coupons", ":id"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  const body = ctx.body as any || {};
  const updates: Record<string, unknown> = {};
  if (body.code !== undefined) updates.code = String(body.code).toUpperCase().trim();
  if (body.type !== undefined) updates.type = body.type;
  if (body.value !== undefined) updates.value = parseInt(String(body.value));
  if (body.minOrder !== undefined) updates.minOrder = parseInt(String(body.minOrder)) || 0;
  if (body.maxUses !== undefined) updates.maxUses = parseInt(String(body.maxUses)) || 0;
  if (body.expiresAt !== undefined) updates.expiresAt = body.expiresAt ? new Date(String(body.expiresAt)) : null;
  if (body.active !== undefined) updates.active = body.active;
  const [coupon] = await ctx.db.update(schema.couponsTable).set(updates).where(eq(schema.couponsTable.id, id)).returning();
  if (!coupon) return error("Not found", 404);
  return json(coupon);
});

route("DELETE", ["coupons", ":id"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  await ctx.db.delete(schema.couponsTable).where(eq(schema.couponsTable.id, id));
  return json({ success: true });
});

// ── staff applications ────────────────────────────────────────────────────
const DEFAULT_FORM_CONFIG = {
  fields: [
    { id: "minecraftUsername", label: "Minecraft Username", type: "text", placeholder: "e.g. Steve", required: true, active: true, core: true },
    { id: "discordUsername", label: "Discord Username", type: "text", placeholder: "e.g. steve#0001", required: true, active: true, core: true },
    { id: "age", label: "Age", type: "text", placeholder: "e.g. 16", required: true, active: true, core: false },
    { id: "timezone", label: "Timezone", type: "select", placeholder: "", required: true, active: true, core: false },
    { id: "hoursPerWeek", label: "Hours per week", type: "text", placeholder: "e.g. 10-15 hours", required: false, active: true, core: false },
    { id: "whyApply", label: "Why do you want to be staff?", type: "textarea", placeholder: "Tell us why you want to join the team and what makes you a good fit...", required: true, active: true, core: false },
    { id: "experience", label: "Previous staff experience", type: "textarea", placeholder: "List any previous Minecraft staff experience, server names, roles, etc.", required: false, active: true, core: false },
  ],
};

const FIXED_FIELD_MAP: Record<string, string> = {
  minecraftUsername: "minecraft_username",
  discordUsername: "discord_username",
  age: "age",
  timezone: "timezone",
  hoursPerWeek: "hours_per_week",
  whyApply: "why_apply",
  experience: "experience",
};

route("GET", ["staff-applications", "status"], async (ctx) => {
  const [row] = await ctx.db.select({ open: schema.siteSettingsTable.staffAppsOpen }).from(schema.siteSettingsTable).limit(1);
  return json({ open: row?.open ?? false });
});

route("GET", ["staff-applications", "check"], async (ctx) => {
  const url = new URL(ctx.request.url);
  const username = url.searchParams.get("username")?.trim();
  if (!username) return error("Username required", 400);
  const [row] = await ctx.db
    .select({ id: schema.staffApplicationsTable.id, status: schema.staffApplicationsTable.status, submittedAt: schema.staffApplicationsTable.submittedAt })
    .from(schema.staffApplicationsTable)
    .where(sql`LOWER(${schema.staffApplicationsTable.minecraftUsername}) = LOWER(${username})`)
    .orderBy(desc(schema.staffApplicationsTable.submittedAt))
    .limit(1);
  if (!row) return json({ found: false });
  return json({ found: true, status: row.status, submittedAt: row.submittedAt });
});

route("GET", ["staff-applications", "form"], async (ctx) => {
  const [row] = await ctx.db.select({ config: schema.siteSettingsTable.staffFormConfig }).from(schema.siteSettingsTable).limit(1);
  const raw = row?.config;
  if (raw) {
    try {
      return json(JSON.parse(raw));
    } catch {
      // fall through to default
    }
  }
  return json(DEFAULT_FORM_CONFIG);
});

route("PUT", ["staff-applications", "form"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  await ctx.db.update(schema.siteSettingsTable).set({ staffFormConfig: JSON.stringify(ctx.body) });
  return json({ ok: true });
});

route("POST", ["staff-applications"], async (ctx) => {
  const [cfg] = await ctx.db
    .select({ open: schema.siteSettingsTable.staffAppsOpen, config: schema.siteSettingsTable.staffFormConfig })
    .from(schema.siteSettingsTable)
    .limit(1);
  if (!cfg?.open) return error("Staff applications are currently closed.", 403);

  let formConfig = DEFAULT_FORM_CONFIG;
  if (cfg.config) {
    try {
      formConfig = JSON.parse(cfg.config);
    } catch {
      // keep default
    }
  }

  const body = ctx.body as any || {};
  const customAnswers: Record<string, string> = {};
  for (const field of (formConfig as { fields: Array<{ id: string; label: string; required?: boolean; active?: boolean }> }).fields) {
    if (field.active === false) continue;
    if (field.required && !body[field.id]?.toString().trim()) {
      return error(`"${field.label}" is required.`, 400);
    }
    if (!FIXED_FIELD_MAP[field.id]) {
      customAnswers[field.id] = body[field.id]?.toString().trim() || "";
    }
  }

  const minecraftUsername = body.minecraftUsername?.toString().trim() || "";
  const discordUsername = body.discordUsername?.toString().trim() || "";
  if (!minecraftUsername || !discordUsername) {
    return error("Minecraft username and Discord username are required.", 400);
  }

  const [existing] = await ctx.db
    .select({ status: schema.staffApplicationsTable.status })
    .from(schema.staffApplicationsTable)
    .where(sql`LOWER(${schema.staffApplicationsTable.minecraftUsername}) = LOWER(${minecraftUsername})`)
    .limit(1);
  if (existing) {
    return json({ error: "An application for this Minecraft username already exists.", existingStatus: existing.status }, 409);
  }

  await ctx.db.insert(schema.staffApplicationsTable).values({
    minecraftUsername,
    discordUsername,
    age: body.age?.toString().trim() || "",
    timezone: body.timezone?.toString().trim() || "",
    whyApply: body.whyApply?.toString().trim() || "",
    experience: body.experience?.toString().trim() || "",
    hoursPerWeek: body.hoursPerWeek?.toString().trim() || "",
    customAnswers,
  });
  return json({ ok: true });
});

route("GET", ["staff-applications"], async (ctx) => {
  const adminRes = await requireAdmin(ctx);
  if (adminRes instanceof Response) return adminRes;
  const rows = await ctx.db.select().from(schema.staffApplicationsTable).orderBy(desc(schema.staffApplicationsTable.submittedAt));
  return json(rows);
});

route("PATCH", ["staff-applications", ":id"], async (ctx) => {
  const adminRes = await requireAdmin(ctx);
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  const { status, adminNotes } = ctx.body as any || {};
  const updates: Record<string, unknown> = {};
  if (status !== undefined) updates.status = status;
  if (adminNotes !== undefined) updates.adminNotes = adminNotes;
  const [row] = await ctx.db.update(schema.staffApplicationsTable).set(updates).where(eq(schema.staffApplicationsTable.id, id)).returning();
  return json(row);
});

route("POST", ["staff-applications", "toggle"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const { open } = ctx.body as any || {};
  await ctx.db.update(schema.siteSettingsTable).set({ staffAppsOpen: !!open });
  return json({ ok: true, open: !!open });
});

// ── ban appeals ───────────────────────────────────────────────────────────
route("GET", ["ban-appeals", "status"], async (ctx) => {
  const [row] = await ctx.db.select({ open: schema.siteSettingsTable.banAppealsOpen }).from(schema.siteSettingsTable).limit(1);
  return json({ open: row?.open ?? false });
});

route("GET", ["ban-appeals", "check"], async (ctx) => {
  const url = new URL(ctx.request.url);
  const username = url.searchParams.get("username")?.trim();
  if (!username) return error("Username required", 400);
  const [row] = await ctx.db
    .select({ id: schema.banAppealsTable.id, status: schema.banAppealsTable.status, submittedAt: schema.banAppealsTable.submittedAt })
    .from(schema.banAppealsTable)
    .where(sql`LOWER(${schema.banAppealsTable.minecraftUsername}) = LOWER(${username})`)
    .orderBy(desc(schema.banAppealsTable.submittedAt))
    .limit(1);
  if (!row) return json({ found: false });
  return json({ found: true, status: row.status, submittedAt: row.submittedAt });
});

route("POST", ["ban-appeals"], async (ctx) => {
  const [cfg] = await ctx.db.select({ open: schema.siteSettingsTable.banAppealsOpen }).from(schema.siteSettingsTable).limit(1);
  if (!cfg?.open) return error("Ban appeals are currently closed.", 403);
  const body = ctx.body as any || {};
  const minecraftUsername = body.minecraftUsername?.toString().trim() || "";
  const discordUsername = body.discordUsername?.toString().trim() || "";
  if (!minecraftUsername) return error("Minecraft username is required.", 400);
  if (!discordUsername) return error("Discord username is required.", 400);
  if (!body.banReason?.toString().trim()) return error("Please describe what you were banned for.", 400);
  if (!body.appealReason?.toString().trim()) return error("Please explain why you should be unbanned.", 400);
  const [existing] = await ctx.db
    .select({ status: schema.banAppealsTable.status })
    .from(schema.banAppealsTable)
    .where(sql`LOWER(${schema.banAppealsTable.minecraftUsername}) = LOWER(${minecraftUsername})`)
    .limit(1);
  if (existing) {
    return json({ error: "An appeal for this Minecraft username already exists.", existingStatus: existing.status }, 409);
  }
  await ctx.db.insert(schema.banAppealsTable).values({
    minecraftUsername,
    discordUsername,
    banReason: body.banReason.toString().trim(),
    appealReason: body.appealReason.toString().trim(),
    additionalInfo: body.additionalInfo?.toString().trim() || "",
  });
  return json({ ok: true });
});

route("GET", ["ban-appeals"], async (ctx) => {
  const adminRes = await requireAdmin(ctx);
  if (adminRes instanceof Response) return adminRes;
  const rows = await ctx.db.select().from(schema.banAppealsTable).orderBy(desc(schema.banAppealsTable.submittedAt));
  return json(rows);
});

route("PATCH", ["ban-appeals", ":id"], async (ctx) => {
  const adminRes = await requireAdmin(ctx);
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  const { status, adminNotes } = ctx.body as any || {};
  const updates: Record<string, unknown> = {};
  if (status !== undefined) updates.status = status;
  if (adminNotes !== undefined) updates.adminNotes = adminNotes;
  const [row] = await ctx.db.update(schema.banAppealsTable).set(updates).where(eq(schema.banAppealsTable.id, id)).returning();
  return json(row);
});

route("POST", ["ban-appeals", "toggle"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const { open } = ctx.body as any || {};
  await ctx.db.update(schema.siteSettingsTable).set({ banAppealsOpen: !!open });
  return json({ ok: true, open: !!open });
});

// ── rules ─────────────────────────────────────────────────────────────────
route("GET", ["rules"], async (ctx) => {
  const rows = await ctx.db
    .select()
    .from(schema.rulesTable)
    .where(eq(schema.rulesTable.active, true))
    .orderBy(asc(schema.rulesTable.displayOrder), asc(schema.rulesTable.id));
  return json(rows);
});

route("GET", ["rules", "all"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const rows = await ctx.db.select().from(schema.rulesTable).orderBy(asc(schema.rulesTable.displayOrder), asc(schema.rulesTable.id));
  return json(rows);
});

route("POST", ["rules"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const { category, rule, displayOrder } = ctx.body as any || {};
  if (!category?.toString().trim() || !rule?.toString().trim()) {
    return error("Category and rule are required.", 400);
  }
  const [row] = await ctx.db
    .insert(schema.rulesTable)
    .values({ category: category.toString().trim(), rule: rule.toString().trim(), displayOrder: displayOrder ?? 0 })
    .returning();
  return json(row);
});

route("PATCH", ["rules", ":id"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  const body = ctx.body as any || {};
  const updates: Record<string, unknown> = {};
  if (body.category !== undefined) updates.category = body.category;
  if (body.rule !== undefined) updates.rule = body.rule;
  if (body.displayOrder !== undefined) updates.displayOrder = body.displayOrder;
  if (body.active !== undefined) updates.active = body.active;
  const [row] = await ctx.db.update(schema.rulesTable).set(updates).where(eq(schema.rulesTable.id, id)).returning();
  return json(row);
});

route("DELETE", ["rules", ":id"], async (ctx) => {
  const adminRes = await requireOwnerOf(ctx);
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  await ctx.db.delete(schema.rulesTable).where(eq(schema.rulesTable.id, id));
  return json({ ok: true });
});

// ── partners ──────────────────────────────────────────────────────────────
route("GET", ["partners"], async (ctx) => {
  const rows = await ctx.db
    .select({
      id: schema.partnersTable.id,
      name: schema.partnersTable.name,
      platform: schema.partnersTable.platform,
      channelUrl: schema.partnersTable.channelUrl,
      subscriberCount: schema.partnersTable.subscriberCount,
      avatarUrl: schema.partnersTable.avatarUrl,
      description: schema.partnersTable.description,
      displayOrder: schema.partnersTable.displayOrder,
    })
    .from(schema.partnersTable)
    .where(eq(schema.partnersTable.active, true))
    .orderBy(asc(schema.partnersTable.displayOrder), asc(schema.partnersTable.id));
  return json(rows);
});

route("GET", ["partners", "all"], async (ctx) => {
  const adminRes = await requireAdmin(ctx);
  if (adminRes instanceof Response) return adminRes;
  const rows = await ctx.db.select().from(schema.partnersTable).orderBy(asc(schema.partnersTable.displayOrder), asc(schema.partnersTable.id));
  return json(rows);
});

route("POST", ["partners"], async (ctx) => {
  const adminRes = await requireAdmin(ctx);
  if (adminRes instanceof Response) return adminRes;
  const body = ctx.body as any || {};
  if (!body.name) return error("name required", 400);
  const [row] = await ctx.db
    .insert(schema.partnersTable)
    .values({
      name: String(body.name),
      platform: body.platform || "YouTube",
      channelUrl: body.channelUrl || "",
      subscriberCount: body.subscriberCount || "",
      avatarUrl: body.avatarUrl || "",
      description: body.description || "",
      displayOrder: body.displayOrder ?? 0,
    })
    .returning();
  return json(row, 201);
});

route("PATCH", ["partners", ":id"], async (ctx) => {
  const adminRes = await requireAdmin(ctx);
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  const body = ctx.body as any || {};
  const updates: Record<string, unknown> = {};
  if (body.name !== undefined) updates.name = body.name;
  if (body.platform !== undefined) updates.platform = body.platform;
  if (body.channelUrl !== undefined) updates.channelUrl = body.channelUrl;
  if (body.subscriberCount !== undefined) updates.subscriberCount = body.subscriberCount;
  if (body.avatarUrl !== undefined) updates.avatarUrl = body.avatarUrl;
  if (body.description !== undefined) updates.description = body.description;
  if (body.displayOrder !== undefined) updates.displayOrder = body.displayOrder;
  if (body.active !== undefined) updates.active = body.active;
  const [row] = await ctx.db.update(schema.partnersTable).set(updates).where(eq(schema.partnersTable.id, id)).returning();
  if (!row) return error("Not found", 404);
  return json(row);
});

route("DELETE", ["partners", ":id"], async (ctx) => {
  const adminRes = await requireAdmin(ctx);
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  await ctx.db.delete(schema.partnersTable).where(eq(schema.partnersTable.id, id));
  return json({ success: true });
});

route("GET", ["partners", "applications", "status"], async (ctx) => {
  const [row] = await ctx.db.select({ open: schema.siteSettingsTable.partnerAppsOpen }).from(schema.siteSettingsTable).limit(1);
  return json({ open: row?.open ?? false });
});

route("POST", ["partners", "applications"], async (ctx) => {
  const body = ctx.body as any || {};
  if (!body.name || !body.channelUrl) return error("name and channelUrl required", 400);
  const [st] = await ctx.db.select({ open: schema.siteSettingsTable.partnerAppsOpen }).from(schema.siteSettingsTable).limit(1);
  if (!st?.open) return error("Applications are currently closed", 403);
  const [row] = await ctx.db
    .insert(schema.partnerApplicationsTable)
    .values({
      name: String(body.name),
      discord: body.discord || "",
      channelUrl: String(body.channelUrl),
      platform: body.platform || "YouTube",
      subscriberCount: body.subscriberCount || "",
      contentType: body.contentType || "",
      whyPartner: body.whyPartner || "",
      additionalInfo: body.additionalInfo || "",
    })
    .returning({ id: schema.partnerApplicationsTable.id, submittedAt: schema.partnerApplicationsTable.submittedAt });
  return json(row, 201);
});

route("GET", ["partners", "applications"], async (ctx) => {
  const adminRes = await requireAdmin(ctx);
  if (adminRes instanceof Response) return adminRes;
  const rows = await ctx.db.select().from(schema.partnerApplicationsTable).orderBy(desc(schema.partnerApplicationsTable.submittedAt));
  return json(rows);
});

route("PATCH", ["partners", "applications", ":id"], async (ctx) => {
  const adminRes = await requireAdmin(ctx);
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  const { status, adminNotes } = ctx.body as any || {};
  const updates: Record<string, unknown> = {};
  if (status !== undefined) updates.status = status;
  if (adminNotes !== undefined) updates.adminNotes = adminNotes;
  const [row] = await ctx.db.update(schema.partnerApplicationsTable).set(updates).where(eq(schema.partnerApplicationsTable.id, id)).returning();
  if (!row) return error("Not found", 404);
  return json(row);
});

route("POST", ["partners", "applications", "toggle"], async (ctx) => {
  const adminRes = await requireAdmin(ctx);
  if (adminRes instanceof Response) return adminRes;
  const { open } = ctx.body as any || {};
  await ctx.db.update(schema.siteSettingsTable).set({ partnerAppsOpen: !!open });
  return json({ open: !!open });
});

// ── announcements ────────────────────────────────────────────────────────
route("GET", ["announcements"], async (ctx) => {
  const rows = await ctx.db
    .select({
      id: schema.announcementsTable.id,
      title: schema.announcementsTable.title,
      body: schema.announcementsTable.body,
      type: schema.announcementsTable.type,
      authorName: schema.announcementsTable.authorName,
      authorRole: schema.announcementsTable.authorRole,
      pinned: schema.announcementsTable.pinned,
      createdAt: schema.announcementsTable.createdAt,
      updatedAt: schema.announcementsTable.updatedAt,
    })
    .from(schema.announcementsTable)
    .orderBy(desc(schema.announcementsTable.pinned), desc(schema.announcementsTable.createdAt));
  return json(rows);
});

route("POST", ["announcements"], async (ctx) => {
  const adminRes = await requireAdmin(ctx);
  if (adminRes instanceof Response) return adminRes;
  const { title, body, type, pinned } = ctx.body as any || {};
  if (!title?.toString().trim() || !body?.toString().trim()) {
    return error("Title and body are required.", 400);
  }
  const [row] = await ctx.db
    .insert(schema.announcementsTable)
    .values({
      title: title.toString().trim(),
      body: body.toString().trim(),
      type: type?.toString().trim() || "update",
      pinned: !!pinned,
      authorName: adminRes.username || "Admin",
      authorRole: adminRes.role || "Staff",
    })
    .returning();
  return json(row, 201);
});

route("PATCH", ["announcements", ":id"], async (ctx) => {
  const adminRes = await requireAdmin(ctx);
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  const body = ctx.body as any || {};
  const updates: Record<string, unknown> = {};
  if (body.title !== undefined) updates.title = body.title;
  if (body.body !== undefined) updates.body = body.body;
  if (body.type !== undefined) updates.type = body.type;
  if (body.pinned !== undefined) updates.pinned = !!body.pinned;
  updates.updatedAt = new Date();
  const [row] = await ctx.db.update(schema.announcementsTable).set(updates).where(eq(schema.announcementsTable.id, id)).returning();
  if (!row) return error("Not found", 404);
  return json(row);
});

route("DELETE", ["announcements", ":id"], async (ctx) => {
  const adminRes = await requireAdmin(ctx);
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  await ctx.db.delete(schema.announcementsTable).where(eq(schema.announcementsTable.id, id));
  return json({ ok: true });
});

// ── tier tests ───────────────────────────────────────────────────────────
route("GET", ["tier-tests"], async (ctx) => {
  const rows = await ctx.db.select().from(schema.tierTestsTable).orderBy(asc(schema.tierTestsTable.id));
  return json(rows);
});

route("POST", ["admin", "tier-tests"], async (ctx) => {
  const adminRes = await requireAdmin(ctx);
  if (adminRes instanceof Response) return adminRes;
  const { ign, tester, tier, photo } = ctx.body as any || {};
  if (!ign || !tier) return error("ign and tier are required", 400);
  const [row] = await ctx.db
    .insert(schema.tierTestsTable)
    .values({
      ign: String(ign).trim(),
      tester: String(tester || "").trim(),
      tier: String(tier).trim(),
      photo: photo ? String(photo) : null,
      createdAt: Date.now(),
    })
    .returning();
  return json(row, 201);
});

route("DELETE", ["admin", "tier-tests", ":id"], async (ctx) => {
  const adminRes = await requireAdmin(ctx);
  if (adminRes instanceof Response) return adminRes;
  const id = Number(ctx.pathParams.id);
  const [row] = await ctx.db.delete(schema.tierTestsTable).where(eq(schema.tierTestsTable.id, id)).returning({ id: schema.tierTestsTable.id });
  if (!row) return error("Not found", 404);
  return json({ success: true });
});

// ── dispatcher ────────────────────────────────────────────────────────────
const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

export const onRequest: PagesFunction<Env> = async ({ request, env, params }) => {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  const rawSegments = (params.path as string[]) || [];
  const segments = rawSegments.map((s) => s.toLowerCase());
  const path = segments;

  let body: any = {};
  if (request.method !== "GET" && request.method !== "HEAD") {
    try {
      body = await request.json();
    } catch {
      body = {};
    }
  }

  let matched: { route: Route; pathParams: Record<string, string> } | null = null;
  for (const r of routes) {
    if (r.method !== request.method) continue;
    const pathParams = match(path, r.pattern);
    if (pathParams) {
      matched = { route: r, pathParams };
      break;
    }
  }

  if (!matched) return json({ error: "Not found" }, 404);

  let db: Db;
  try {
    const ready = await ensureReady(env);
    db = ready.db;
  } catch (err) {
    console.error("DB init failed:", err);
    return error("Database unavailable", 500);
  }

  try {
    const result = await matched.route.handler({ request, env, params: path, pathParams: matched.pathParams, body, db });
    const headers = new Headers(result.headers);
    for (const [k, v] of Object.entries(CORS_HEADERS)) {
      if (!headers.has(k)) headers.set(k, v);
    }
    return new Response(result.body, { status: result.status, headers });
  } catch (err) {
    console.error("Handler error:", err);
    return error("Server error", 500);
  }
};
