import { Router } from "express";
import { db } from "../../lib/db/src/index.js";
import { playersTable, emailCodesTable } from "../../lib/db/src/schema/index.js";
import { eq, desc, and, sql, gt, or } from "drizzle-orm";
import bcrypt from "bcryptjs";
import rateLimit from "express-rate-limit";
import { signPlayerToken, requirePlayer } from "../middlewares/playerAuth.js";
import { requireAuth, signToken } from "../middlewares/auth.js";
import type { Request } from "express";
import type { PlayerPayload } from "../middlewares/playerAuth.js";

const router = Router();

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
    const { username, password, minecraftUsername, email } = req.body;
    if (!username || !password || !minecraftUsername) {
      res.status(400).json({ error: "username, password and minecraftUsername are required" });
      return;
    }
    if (username.length < 3 || username.length > 50) {
      res.status(400).json({ error: "Username must be 3–50 characters" });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: "Password must be at least 6 characters" });
      return;
    }

    const hash = await bcrypt.hash(password, 10);
    const [created] = await db
      .insert(playersTable)
      .values({ username, passwordHash: hash, minecraftUsername, email: email || null })
      .returning({
        id: playersTable.id,
        username: playersTable.username,
        minecraftUsername: playersTable.minecraftUsername,
        role: playersTable.role,
      });

    const token = signPlayerToken({ id: created.id, username: created.username, minecraftUsername: created.minecraftUsername, role: created.role ?? "player" });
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
    const token = signPlayerToken({ id: player.id, username: player.username, minecraftUsername: player.minecraftUsername, role });
    res.json({ token, id: player.id, username: player.username, minecraftUsername: player.minecraftUsername, email: player.email, role });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Login failed" });
  }
});

router.post("/forgot-password", async (req, res) => {
  try {
    const { email, username } = req.body;
    const identifier = String(email || username || "").trim().toLowerCase();
    if (!identifier) {
      res.status(400).json({ error: "Email or username is required" });
      return;
    }
    const isEmail = identifier.includes("@");
    const [player] = isEmail
      ? await db.select().from(playersTable).where(sql`lower(email) = ${identifier}`).limit(1)
      : await db.select().from(playersTable).where(sql`lower(username) = ${identifier}`).limit(1);

    if (!player) {
      res.status(404).json({ error: "No account found with this email or username" });
      return;
    }
    if (!player.email) {
      res.status(400).json({ error: "This account has no email attached. Contact staff for assistance." });
      return;
    }

    const em = String(player.email).trim().toLowerCase();
    const code = String(Math.floor(100000 + Math.random() * 900000));
    await db.insert(emailCodesTable).values({
      email: em,
      code,
      createdAt: Date.now(),
      expiresAt: Date.now() + 15 * 60 * 1000,
      used: false,
    });

    res.json({ ok: true, email: em });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to process forgot password request" });
  }
});

router.post("/reset-password-with-code", async (req, res) => {
  try {
    const { email, code, newPassword } = req.body;
    if (!email || !code || !newPassword) {
      res.status(400).json({ error: "Email, reset code, and new password are required" });
      return;
    }
    const em = String(email).trim().toLowerCase();
    const pw = String(newPassword);
    if (pw.length < 6) {
      res.status(400).json({ error: "Password must be at least 6 characters" });
      return;
    }

    const [verification] = await db
      .select()
      .from(emailCodesTable)
      .where(and(sql`lower(email) = ${em}`, eq(emailCodesTable.used, false)))
      .orderBy(desc(emailCodesTable.createdAt))
      .limit(1);

    if (!verification) {
      res.status(400).json({ error: "No valid reset code found for this email. Request a new one." });
      return;
    }
    if (verification.expiresAt < Date.now()) {
      res.status(400).json({ error: "Reset code expired. Request a new one." });
      return;
    }
    if (verification.code !== String(code).trim()) {
      res.status(400).json({ error: "Invalid verification code" });
      return;
    }

    const [player] = await db.select().from(playersTable).where(sql`lower(email) = ${em}`).limit(1);
    if (!player) {
      res.status(404).json({ error: "Account not found" });
      return;
    }

    const hash = await bcrypt.hash(pw, 10);
    await db.update(playersTable).set({ passwordHash: hash }).where(eq(playersTable.id, player.id));
    await db.update(emailCodesTable).set({ used: true }).where(eq(emailCodesTable.id, verification.id));

    const role = player.role ?? "player";
    const token = signPlayerToken({ id: player.id, username: player.username, minecraftUsername: player.minecraftUsername, role });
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

router.post("/claim-admin", requirePlayer, (req: Request & { player?: PlayerPayload }, res) => {
  const player = req.player!;
  const roles = String(player.role || "").split(",").map(r => r.trim().toLowerCase());
  if (!roles.some(r => STAFF_ROLES.includes(r))) {
    res.status(403).json({ error: "Insufficient role" });
    return;
  }
  const adminToken = signToken({ id: player.id, username: player.username, role: player.role });
  res.json({ token: adminToken });
});

router.get("/profile/:ign", requireAuth, async (req, res) => {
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

router.get("/", requireAuth, async (_req, res) => {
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

router.get("/:id", requireAuth, async (req, res) => {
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

router.patch("/:id/role", requireAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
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

    const [updated] = await db.update(playersTable).set({ role: normalizedRole }).where(eq(playersTable.id, id)).returning({
      id: playersTable.id, username: playersTable.username, minecraftUsername: playersTable.minecraftUsername,
      email: playersTable.email, suspended: playersTable.suspended, role: playersTable.role, overrides: playersTable.overrides, createdAt: playersTable.createdAt,
    });
    if (!updated) { res.status(404).json({ error: "Player not found" }); return; }
    res.json(updated);
  } catch (err) { console.error(err); res.status(500).json({ error: "Failed to update role" }); }
});

router.patch("/:id", requireAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { minecraftUsername, email, newPassword, overrides } = req.body;
    const updates: Record<string, unknown> = {};
    if (minecraftUsername !== undefined) updates.minecraftUsername = minecraftUsername;
    if (email !== undefined) updates.email = email || null;
    if (newPassword) {
      if (newPassword.length < 6) {
        res.status(400).json({ error: "Password must be at least 6 characters" });
        return;
      }
      updates.passwordHash = await bcrypt.hash(newPassword, 10);
    }
    if (overrides !== undefined) {
      updates.overrides = typeof overrides === "string" ? overrides : JSON.stringify(overrides);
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

router.patch("/:id/suspend", requireAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [current] = await db.select({ suspended: playersTable.suspended }).from(playersTable).where(eq(playersTable.id, id)).limit(1);
    if (!current) { res.status(404).json({ error: "Player not found" }); return; }
    const [updated] = await db.update(playersTable).set({ suspended: !current.suspended }).where(eq(playersTable.id, id)).returning({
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

router.delete("/:id", requireAuth, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [deleted] = await db.delete(playersTable).where(eq(playersTable.id, id)).returning({ id: playersTable.id });
    if (!deleted) { res.status(404).json({ error: "Player not found" }); return; }
    res.json({ success: true });
  } catch (err) { console.error(err); res.status(500).json({ error: "Failed to delete player" }); }
});

export default router;
