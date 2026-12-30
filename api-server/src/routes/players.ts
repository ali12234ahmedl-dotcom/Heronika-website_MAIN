import { Router } from "express";
import { db } from "../../lib/db/src/index.js";
import { playersTable, emailCodesTable } from "../../lib/db/src/schema/index.js";
import crypto from "node:crypto";
import { eq, desc, and, sql, gt, or } from "drizzle-orm";
import bcrypt from "bcryptjs";
import rateLimit from "express-rate-limit";
import { signPlayerToken, requirePlayer } from "../middlewares/playerAuth.js";
import {
  requireAuth,
  requirePermission,
  isTrueOwner,
  hasElevatedStaffRole,
  signToken,
} from "../middlewares/auth.js";
import type { Request } from "express";
import type { PlayerPayload } from "../middlewares/playerAuth.js";

const router = Router();

const EMAIL_CODE_MAX_ATTEMPTS = 5;
const EMAIL_CODE_TTL_MS = 10 * 60 * 1000;
const MIN_PASSWORD_LENGTH = 12;

function getCodeSecret(): string {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 16) throw new Error("JWT_SECRET must be set");
  return s;
}

function hashCode(code: string, email: string, purpose: string, accountId?: number | null): string {
  const normalized = `${purpose.trim().toLowerCase()}|${email.trim().toLowerCase()}|${accountId ?? ""}|${code.trim()}`;
  return crypto.createHmac("sha256", getCodeSecret()).update(normalized).digest("hex");
}

function timingSafeHexEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

const forgotLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 5,
  message: { error: "Too many reset code requests. Please try again later." },
  standardHeaders: true,
  legacyHeaders: false,
});

const resetVerifyLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 10,
  message: { error: "Too many verification attempts. Please try again later." },
  standardHeaders: true,
  legacyHeaders: false,
});

// Rate limiting: 15 attempts per 15 minutes per IP for player login
const playerLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 15, // limit each IP to 15 requests per windowMs
  message: "Too many login attempts, please try again later",
  standardHeaders: true,
  legacyHeaders: false,
});

router.post("/register", async (req, res) => {
  try {
    const { username, password, minecraftUsername, email, code } = req.body;
    if (!username || !password || !minecraftUsername || !email || !code) {
      res.status(400).json({ error: "username, password, minecraftUsername, email, and verification code are required" });
      return;
    }
    if (username.length < 3 || username.length > 50) {
      res.status(400).json({ error: "Username must be 3–50 characters" });
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      res.status(400).json({ error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` });
      return;
    }

    const em = String(email).trim().toLowerCase();
    const [verification] = await db
      .select()
      .from(emailCodesTable)
      .where(and(
        sql`lower(${emailCodesTable.email}) = ${em}`,
        eq(emailCodesTable.purpose, "register"),
        eq(emailCodesTable.used, false),
      ))
      .orderBy(desc(emailCodesTable.createdAt))
      .limit(1);

    if (!verification || verification.expiresAt < Date.now()) {
      res.status(400).json({ error: "Invalid or expired verification code" });
      return;
    }
    if ((verification.attempts ?? 0) >= EMAIL_CODE_MAX_ATTEMPTS) {
      await db.update(emailCodesTable).set({ used: true }).where(eq(emailCodesTable.id, verification.id));
      res.status(429).json({ error: "Too many failed attempts. Please request a new code." });
      return;
    }
    const expectedHash = hashCode(String(code), em, "register", null);
    if (!timingSafeHexEqual(verification.code, expectedHash)) {
      const nextAttempts = (verification.attempts ?? 0) + 1;
      await db.update(emailCodesTable).set({ attempts: nextAttempts, used: nextAttempts >= EMAIL_CODE_MAX_ATTEMPTS }).where(eq(emailCodesTable.id, verification.id));
      res.status(nextAttempts >= EMAIL_CODE_MAX_ATTEMPTS ? 429 : 400).json({ error: "Invalid or expired verification code" });
      return;
    }
    await db.update(emailCodesTable).set({ used: true }).where(eq(emailCodesTable.id, verification.id));

    const hash = await bcrypt.hash(password, 12);
    const [created] = await db
      .insert(playersTable)
      .values({ username, passwordHash: hash, minecraftUsername, email: em, tokenVersion: 0 })
      .returning({
        id: playersTable.id,
        username: playersTable.username,
        minecraftUsername: playersTable.minecraftUsername,
        role: playersTable.role,
        tokenVersion: playersTable.tokenVersion,
      });

    const token = signPlayerToken({ id: created.id, username: created.username, minecraftUsername: created.minecraftUsername, role: created.role ?? "player", tv: created.tokenVersion ?? 0 });
    res.status(201).json({ token, username: created.username, minecraftUsername: created.minecraftUsername, role: created.role ?? "player" });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("unique")) {
      res.status(409).json({ error: "Username already taken" });
    } else {
      console.error(err);
      res.status(500).json({ error: "Registration failed" });
    }
  }
});

router.post("/login", playerLoginLimiter, async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      res.status(400).json({ error: "username and password required" });
      return;
    }

    const identifier = String(username).trim();
    const isEmail = identifier.includes("@");
    const [player] = isEmail
      ? await db.select().from(playersTable).where(sql`lower(email) = ${identifier.toLowerCase()}`).limit(1)
      : await db.select().from(playersTable).where(eq(playersTable.username, identifier)).limit(1);

    if (!player) {
      res.status(401).json({ error: "Invalid credentials" });
      return;
    }

    if (player.suspended) {
      res.status(403).json({ error: "Your account has been suspended. Contact an admin." });
      return;
    }

    const valid = await bcrypt.compare(password, player.passwordHash);
    if (!valid) {
      res.status(401).json({ error: "Invalid credentials" });
      return;
    }

    const role = player.role ?? "player";
    const token = signPlayerToken({ id: player.id, username: player.username, minecraftUsername: player.minecraftUsername, role, tv: player.tokenVersion ?? 0 });
    res.json({ token, id: player.id, username: player.username, minecraftUsername: player.minecraftUsername, email: player.email, role });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Login failed" });
  }
});

router.post("/forgot-password", forgotLimiter, async (req, res) => {
  try {
    const { email, username } = req.body;
    const identifier = String(email || username || "").trim().toLowerCase();
    if (!identifier) {
      res.status(400).json({ error: "Email or username is required" });
      return;
    }
    const genericMsg = "If the account exists and has an email attached, a reset code has been sent.";
    const isEmail = identifier.includes("@");
    const [player] = isEmail
      ? await db.select().from(playersTable).where(sql`lower(email) = ${identifier}`).limit(1)
      : await db.select().from(playersTable).where(sql`lower(username) = ${identifier}`).limit(1);

    if (!player || !player.email) {
      res.json({ ok: true, message: genericMsg });
      return;
    }

    const em = String(player.email).trim().toLowerCase();
    await db
      .update(emailCodesTable)
      .set({ used: true })
      .where(and(
        sql`lower(${emailCodesTable.email}) = ${em}`,
        eq(emailCodesTable.purpose, "reset"),
        eq(emailCodesTable.used, false),
      ));

    const code = String(crypto.randomInt(100000, 1000000));
    await db.insert(emailCodesTable).values({
      email: em,
      code: hashCode(code, em, "reset", player.id),
      purpose: "reset",
      accountId: player.id,
      attempts: 0,
      requestIp: req.ip || null,
      createdAt: Date.now(),
      expiresAt: Date.now() + EMAIL_CODE_TTL_MS,
      used: false,
    });

    res.json({ ok: true, message: genericMsg });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to process forgot password request" });
  }
});

router.post("/reset-password-with-code", resetVerifyLimiter, async (req, res) => {
  try {
    const { email, code, newPassword } = req.body;
    if (!email || !code || !newPassword) {
      res.status(400).json({ error: "Email, reset code, and new password are required" });
      return;
    }
    const em = String(email).trim().toLowerCase();
    const pw = String(newPassword);
    if (pw.length < MIN_PASSWORD_LENGTH) {
      res.status(400).json({ error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` });
      return;
    }

    const [player] = await db.select().from(playersTable).where(sql`lower(email) = ${em}`).limit(1);
    if (!player) {
      res.status(400).json({ error: "Invalid or expired verification code" });
      return;
    }

    const [verification] = await db
      .select()
      .from(emailCodesTable)
      .where(and(
        sql`lower(${emailCodesTable.email}) = ${em}`,
        eq(emailCodesTable.purpose, "reset"),
        eq(emailCodesTable.accountId, player.id),
        eq(emailCodesTable.used, false),
      ))
      .orderBy(desc(emailCodesTable.createdAt))
      .limit(1);

    if (!verification || verification.expiresAt < Date.now()) {
      res.status(400).json({ error: "Invalid or expired verification code" });
      return;
    }
    if ((verification.attempts ?? 0) >= EMAIL_CODE_MAX_ATTEMPTS) {
      await db.update(emailCodesTable).set({ used: true }).where(eq(emailCodesTable.id, verification.id));
      res.status(429).json({ error: "Too many failed attempts. Please request a new code." });
      return;
    }

    const expectedHash = hashCode(String(code), em, "reset", player.id);
    if (!timingSafeHexEqual(verification.code, expectedHash)) {
      const nextAttempts = (verification.attempts ?? 0) + 1;
      await db
        .update(emailCodesTable)
        .set({ attempts: nextAttempts, used: nextAttempts >= EMAIL_CODE_MAX_ATTEMPTS })
        .where(eq(emailCodesTable.id, verification.id));
      res.status(nextAttempts >= EMAIL_CODE_MAX_ATTEMPTS ? 429 : 400).json({
        error: nextAttempts >= EMAIL_CODE_MAX_ATTEMPTS
          ? "Too many failed attempts. Please request a new code."
          : "Invalid or expired verification code",
      });
      return;
    }

    const hash = await bcrypt.hash(pw, 12);
    const nextTv = (player.tokenVersion ?? 0) + 1;
    await db.update(playersTable).set({ passwordHash: hash, tokenVersion: nextTv }).where(eq(playersTable.id, player.id));
    await db.update(emailCodesTable).set({ used: true }).where(eq(emailCodesTable.id, verification.id));

    const role = player.role ?? "player";
    const token = signPlayerToken({ id: player.id, username: player.username, minecraftUsername: player.minecraftUsername, role, tv: nextTv });
    res.json({ token, id: player.id, username: player.username, minecraftUsername: player.minecraftUsername, email: player.email, role });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to reset password" });
  }
});

router.get("/me", requirePlayer, async (req: Request & { player?: PlayerPayload }, res) => {
  try {
    const playerId = req.player!.id;
    const [fresh] = await db.select({
      id: playersTable.id,
      username: playersTable.username,
      minecraftUsername: playersTable.minecraftUsername,
      email: playersTable.email,
      role: playersTable.role,
      suspended: playersTable.suspended,
    }).from(playersTable).where(eq(playersTable.id, playerId)).limit(1);
    if (!fresh) {
      res.status(404).json({ error: "Player not found" });
      return;
    }
    if (fresh.suspended) {
      res.status(403).json({ error: "Account suspended" });
      return;
    }
    res.json({ ...req.player, ...fresh, role: fresh.role ?? "player" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch profile" });
  }
});

const STAFF_ROLES = [
  "admin", "administrator", "apex", "supervisor",
  "associate", "apprentice", "tier test coordinator", "tier test manager", "developer",
  "developer+", "builder", "owner", "co-owner", "staff"
];

const ALL_PLAYER_ROLES = [
  "player",
  "apex", "administrator", "admin", "supervisor", "associate", "tier test coordinator", "tier test manager", "apprentice",
  "rogue", "knight", "titan", "divine", "reaper", "sovereign",
  "developer", "developer+", "builder", "staff"
];

router.post("/claim-admin", requirePlayer, async (req: Request & { player?: PlayerPayload }, res) => {
  try {
    const player = req.player!;
    const [fresh] = await db.select().from(playersTable).where(eq(playersTable.id, player.id)).limit(1);
    if (!fresh) {
      res.status(401).json({ error: "Account not found" });
      return;
    }
    if (fresh.suspended) {
      res.status(403).json({ error: "Account suspended" });
      return;
    }
    const roles = String(fresh.role || "").split(",").map(r => r.trim().toLowerCase());
    let overrides: Record<string, boolean> = {};
    if (fresh.overrides) {
      try {
        const parsed = typeof fresh.overrides === "string" ? JSON.parse(fresh.overrides) : fresh.overrides;
        if (parsed && typeof parsed === "object") overrides = parsed;
      } catch {}
    }
    if (!roles.some(r => STAFF_ROLES.includes(r)) && !Object.values(overrides).some(Boolean)) {
      res.status(403).json({ error: "Insufficient role" });
      return;
    }
    const adminToken = signToken({
      id: fresh.id,
      username: fresh.username,
      role: fresh.role,
      overrides,
      type: "admin",
      isPlayer: true,
      tv: fresh.tokenVersion ?? 0,
    });
    res.json({ token: adminToken });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to issue admin token" });
  }
});

router.get("/profile/:ign", requireAuth, requirePermission("manage_players"), async (req, res) => {
  try {
    const ign = String(req.params.ign || "").trim().toLowerCase();
    if (!ign) { res.status(400).json({ error: "IGN is required" }); return; }
    const [player] = await db
      .select({
        id: playersTable.id,
        username: playersTable.username,
        minecraftUsername: playersTable.minecraftUsername,
        email: playersTable.email,
        role: playersTable.role,
        suspended: playersTable.suspended,
        createdAt: playersTable.createdAt,
      })
      .from(playersTable)
      .where(or(
        sql`lower(${playersTable.minecraftUsername}) = ${ign}`,
        sql`lower(${playersTable.username}) = ${ign}`
      ))
      .limit(1);

    if (!player) {
      res.json({ found: false, minecraftUsername: req.params.ign });
      return;
    }

    res.json({
      found: true,
      id: player.id,
      username: player.username,
      minecraftUsername: player.minecraftUsername,
      email: player.email,
      role: player.role,
      suspended: !!player.suspended,
      createdAt: player.createdAt,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch profile" });
  }
});

router.get("/", requireAuth, requirePermission("manage_players"), async (_req, res) => {
  try {
    const players = await db.select({
      id: playersTable.id,
      username: playersTable.username,
      minecraftUsername: playersTable.minecraftUsername,
      email: playersTable.email,
      suspended: playersTable.suspended,
      role: playersTable.role,
      overrides: playersTable.overrides,
      createdAt: playersTable.createdAt,
    }).from(playersTable).orderBy(desc(playersTable.createdAt));
    res.json(players);
  } catch (err) { console.error(err); res.status(500).json({ error: "Failed to fetch players" }); }
});

router.get("/:id", requireAuth, requirePermission("manage_players"), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [player] = await db.select({
      id: playersTable.id,
      username: playersTable.username,
      minecraftUsername: playersTable.minecraftUsername,
      email: playersTable.email,
      suspended: playersTable.suspended,
      role: playersTable.role,
      overrides: playersTable.overrides,
      createdAt: playersTable.createdAt,
    }).from(playersTable).where(eq(playersTable.id, id)).limit(1);
    if (!player) { res.status(404).json({ error: "Player not found" }); return; }
    res.json(player);
  } catch (err) { console.error(err); res.status(500).json({ error: "Failed to fetch player" }); }
});

router.patch("/:id/role", requireAuth, requirePermission("manage_players"), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: "Invalid player ID" }); return; }
    const [targetPlayer] = await db.select({ id: playersTable.id, role: playersTable.role }).from(playersTable).where(eq(playersTable.id, id)).limit(1);
    if (!targetPlayer) { res.status(404).json({ error: "Player not found" }); return; }

    const { role } = req.body;
    if (!role) {
      res.status(400).json({ error: "Role is required" });
      return;
    }
    let rolesArr: string[] = [];
    if (Array.isArray(role)) {
      rolesArr = role.map(r => String(r).trim().toLowerCase()).filter(Boolean);
    } else {
      rolesArr = String(role).split(",").map(r => r.trim().toLowerCase()).filter(Boolean);
    }
    // Allow any role name (including custom roles from Settings) - basic sanitization only
    for (const r of rolesArr) {
      if (!/^[a-z0-9 _+\-]+$/i.test(r)) {
        res.status(400).json({ error: `Invalid role name '${r}'. Only letters, numbers, spaces, +, _ and - are allowed.` });
        return;
      }
    }
    if (rolesArr.length === 0) rolesArr = ["player"];
    const normalizedRole = rolesArr.join(",");

    const callerRole = (req as any).admin?.role;
    if (!isTrueOwner(callerRole) && (hasElevatedStaffRole(targetPlayer.role) || hasElevatedStaffRole(normalizedRole))) {
      res.status(403).json({ error: "Only owners can assign or modify elevated staff roles." });
      return;
    }

    const [updated] = await db.update(playersTable).set({
      role: normalizedRole,
      tokenVersion: sql`COALESCE(${playersTable.tokenVersion}, 0) + 1`,
    }).where(eq(playersTable.id, id)).returning({
      id: playersTable.id, username: playersTable.username, minecraftUsername: playersTable.minecraftUsername,
      email: playersTable.email, suspended: playersTable.suspended, role: playersTable.role, overrides: playersTable.overrides, createdAt: playersTable.createdAt,
    });
    if (!updated) { res.status(404).json({ error: "Player not found" }); return; }
    res.json(updated);
  } catch (err) { console.error(err); res.status(500).json({ error: "Failed to update role" }); }
});

router.patch("/:id", requireAuth, requirePermission("manage_players"), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: "Invalid player ID" }); return; }
    const [targetPlayer] = await db.select({ id: playersTable.id, role: playersTable.role }).from(playersTable).where(eq(playersTable.id, id)).limit(1);
    if (!targetPlayer) { res.status(404).json({ error: "Player not found" }); return; }

    const { minecraftUsername, email, newPassword, overrides } = req.body;
    const callerRole = (req as any).admin?.role;
    if (!isTrueOwner(callerRole) && hasElevatedStaffRole(targetPlayer.role)) {
      res.status(403).json({ error: "Only owners can modify elevated staff player accounts." });
      return;
    }
    if (overrides !== undefined && !isTrueOwner(callerRole)) {
      res.status(403).json({ error: "Only owners can modify permission overrides." });
      return;
    }
    const updates: Record<string, unknown> = {};
    if (minecraftUsername !== undefined) updates.minecraftUsername = minecraftUsername;
    if (email !== undefined) updates.email = email || null;
    if (newPassword) {
      if (newPassword.length < MIN_PASSWORD_LENGTH) {
        res.status(400).json({ error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters` });
        return;
      }
      updates.passwordHash = await bcrypt.hash(newPassword, 12);
      updates.tokenVersion = sql`COALESCE(${playersTable.tokenVersion}, 0) + 1`;
    }
    if (overrides !== undefined) {
      updates.overrides = typeof overrides === "string" ? overrides : JSON.stringify(overrides);
      updates.tokenVersion = sql`COALESCE(${playersTable.tokenVersion}, 0) + 1`;
    }
    if (Object.keys(updates).length === 0) {
      res.status(400).json({ error: "No fields to update" });
      return;
    }
    const [updated] = await db.update(playersTable).set(updates).where(eq(playersTable.id, id)).returning({
      id: playersTable.id,
      username: playersTable.username,
      minecraftUsername: playersTable.minecraftUsername,
      email: playersTable.email,
      suspended: playersTable.suspended,
      role: playersTable.role,
      overrides: playersTable.overrides,
      createdAt: playersTable.createdAt,
    });
    if (!updated) { res.status(404).json({ error: "Player not found" }); return; }
    res.json(updated);
  } catch (err) { console.error(err); res.status(500).json({ error: "Failed to update player" }); }
});

router.patch("/:id/suspend", requireAuth, requirePermission("manage_players"), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: "Invalid player ID" }); return; }
    const [current] = await db.select({ suspended: playersTable.suspended, role: playersTable.role }).from(playersTable).where(eq(playersTable.id, id)).limit(1);
    if (!current) { res.status(404).json({ error: "Player not found" }); return; }
    if (!isTrueOwner((req as any).admin?.role) && hasElevatedStaffRole(current.role)) {
      res.status(403).json({ error: "Only owners can suspend elevated staff accounts." });
      return;
    }
    const [updated] = await db.update(playersTable).set({
      suspended: !current.suspended,
      tokenVersion: sql`COALESCE(${playersTable.tokenVersion}, 0) + 1`,
    }).where(eq(playersTable.id, id)).returning({
      id: playersTable.id,
      username: playersTable.username,
      minecraftUsername: playersTable.minecraftUsername,
      email: playersTable.email,
      suspended: playersTable.suspended,
      role: playersTable.role,
      createdAt: playersTable.createdAt,
    });
    res.json(updated);
  } catch (err) { console.error(err); res.status(500).json({ error: "Failed to toggle suspend" }); }
});

router.delete("/:id", requireAuth, requirePermission("manage_players"), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: "Invalid player ID" }); return; }
    const [current] = await db.select({ id: playersTable.id, role: playersTable.role }).from(playersTable).where(eq(playersTable.id, id)).limit(1);
    if (!current) { res.status(404).json({ error: "Player not found" }); return; }
    if (!isTrueOwner((req as any).admin?.role) && hasElevatedStaffRole(current.role)) {
      res.status(403).json({ error: "Only owners can delete elevated staff accounts." });
      return;
    }
    const [deleted] = await db.delete(playersTable).where(eq(playersTable.id, id)).returning({ id: playersTable.id });
    if (!deleted) { res.status(404).json({ error: "Player not found" }); return; }
    res.json({ success: true });
  } catch (err) { console.error(err); res.status(500).json({ error: "Failed to delete player" }); }
});

export default router;
