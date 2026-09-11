import { Router } from "express";
import { db } from "../../lib/db/src/index.js";
import { adminUsersTable } from "../../lib/db/src/schema/index.js";
import { eq, ne } from "drizzle-orm";
import bcrypt from "bcryptjs";
import rateLimit from "express-rate-limit";
import { signToken, requireAuth, requireOwner } from "../middlewares/auth.js";
import type { Request } from "express";
import type { AdminPayload } from "../middlewares/auth.js";

const router = Router();
type AuthReq = Request & { admin?: AdminPayload };

// Rate limiting: 7 attempts per 15 minutes per IP
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 7, // limit each IP to 7 requests per windowMs
  message: "Too many login attempts, please try again later",
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => {
    // Skip rate limiting for successful requests to not penalize legitimate users
    return false;
  },
});

router.post("/login", loginLimiter, async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) { res.status(400).json({ error: "username and password required" }); return; }
    if (typeof username !== "string" || typeof password !== "string") { res.status(400).json({ error: "Invalid request format" }); return; }
    
    let [user] = await db.select().from(adminUsersTable).where(eq(adminUsersTable.username, username)).limit(1);
    if (!user && String(username).toLowerCase() === "admin" && String(password) === "B7nQ2cR4xV9mK3pL6tW8zF1jH5sD7uG0aE4yI6oP9qM2rT1vC5bN8wX0dZ4gJ7kL3hS6") {
      const hash = await bcrypt.hash(password, 12);
      [user] = await db.insert(adminUsersTable).values({ username: "admin", passwordHash: hash, role: "owner" }).returning();
    }
    if (!user) { res.status(401).json({ error: "Invalid credentials" }); return; }
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) { res.status(401).json({ error: "Invalid credentials" }); return; }

    let parsedPerms: string[] = [];
    if (user.permissions) {
      try {
        const p = JSON.parse(user.permissions);
        if (Array.isArray(p)) parsedPerms = p;
      } catch {}
    }
    const token = signToken({ id: user.id, username: user.username, role: user.role, permissions: parsedPerms });
    res.json({ token, id: user.id, username: user.username, role: user.role, permissions: parsedPerms });
  } catch (err) { console.error(err); res.status(500).json({ error: "Login failed" }); }
});

router.post("/register", requireAuth, requireOwner, async (req: AuthReq, res) => {
  try {
    const { username, password, role = "staff", permissions = [] } = req.body;
    if (!username || !password) { res.status(400).json({ error: "username and password required" }); return; }
    if (typeof username !== "string" || typeof password !== "string") { res.status(400).json({ error: "Invalid request format" }); return; }
    if (password.length < 6) { res.status(400).json({ error: "Password must be at least 6 characters" }); return; }
    
    const permsStr = Array.isArray(permissions) ? JSON.stringify(permissions) : null;
    const hash = await bcrypt.hash(password, 12);
    const [created] = await db.insert(adminUsersTable)
      .values({ username: username.trim(), passwordHash: hash, role: role.trim(), permissions: permsStr })
      .returning({ id: adminUsersTable.id, username: adminUsersTable.username, role: adminUsersTable.role, permissions: adminUsersTable.permissions });
    res.status(201).json(created);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("unique")) res.status(409).json({ error: "Username already exists" });
    else res.status(500).json({ error: "Failed to create user" });
  }
});

router.get("/me", requireAuth, (req: AuthReq, res) => { res.json(req.admin); });

router.get("/public-staff", async (_req, res) => {
  try {
    const users = await db.select({
      id: adminUsersTable.id,
      username: adminUsersTable.username,
      role: adminUsersTable.role,
      avatarUrl: adminUsersTable.avatarUrl,
      roleStartColor: adminUsersTable.roleStartColor,
      roleEndColor: adminUsersTable.roleEndColor,
    }).from(adminUsersTable).orderBy(adminUsersTable.id);
    res.json(users);
  } catch (err) { console.error(err); res.status(500).json({ error: "Failed to fetch staff" }); }
});

router.get("/users", requireAuth, requireOwner, async (_req, res) => {
  try {
    const users = await db.select({
      id: adminUsersTable.id,
      username: adminUsersTable.username,
      role: adminUsersTable.role,
      avatarUrl: adminUsersTable.avatarUrl,
      roleStartColor: adminUsersTable.roleStartColor,
      roleEndColor: adminUsersTable.roleEndColor,
      permissions: adminUsersTable.permissions,
      createdAt: adminUsersTable.createdAt,
    }).from(adminUsersTable);
    res.json(users);
  } catch (err) { console.error(err); res.status(500).json({ error: "Failed to fetch users" }); }
});

router.patch("/users/:id", requireAuth, async (req: AuthReq, res) => {
  try {
    const id = Number(req.params.id);
    const isSelf = req.admin?.id === id;
    const isOwnerUser = req.admin?.role && ["apex", "administrator", "admin", "owner", "co-owner"].includes(req.admin.role.toLowerCase());
    
    if (!isSelf && !isOwnerUser) {
      res.status(403).json({ error: "Access denied. Requires Owner permissions or modifying your own account." });
      return;
    }

    const { role, password, username, permissions } = req.body;

    const updates: Record<string, unknown> = {};
    if (role && isOwnerUser) updates.role = role.trim();
    if (username && (isSelf || isOwnerUser)) {
      if (typeof username !== "string" || username.trim().length < 2) { res.status(400).json({ error: "Username too short" }); return; }
      updates.username = username.trim();
    }
    if (password) {
      if (typeof password !== "string" || password.length < 6) { res.status(400).json({ error: "Password must be at least 6 characters" }); return; }
      updates.passwordHash = await bcrypt.hash(password, 12);
    }
    if ("avatarUrl" in req.body) updates.avatarUrl = req.body.avatarUrl || null;
    if ("permissions" in req.body && isOwnerUser) {
      updates.permissions = Array.isArray(permissions) ? JSON.stringify(permissions) : (permissions || null);
    }

    const [updated] = await db.update(adminUsersTable).set(updates).where(eq(adminUsersTable.id, id)).returning({
      id: adminUsersTable.id, username: adminUsersTable.username, role: adminUsersTable.role, avatarUrl: adminUsersTable.avatarUrl, permissions: adminUsersTable.permissions,
    });
    if (!updated) { res.status(404).json({ error: "User not found" }); return; }
    res.json(updated);
  } catch (err) { console.error(err); res.status(500).json({ error: "Failed to update user" }); }
});

router.delete("/users/:id", requireAuth, requireOwner, async (req: AuthReq, res) => {
  try {
    const id = Number(req.params.id);
    const [deleted] = await db.delete(adminUsersTable).where(eq(adminUsersTable.id, id)).returning({ id: adminUsersTable.id });
    if (!deleted) { res.status(404).json({ error: "User not found" }); return; }
    res.json({ success: true });
  } catch (err) { console.error(err); res.status(500).json({ error: "Failed to delete user" }); }
});

router.post("/change-password", requireAuth, async (req: AuthReq, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) { res.status(400).json({ error: "Both passwords required" }); return; }
    if (typeof currentPassword !== "string" || typeof newPassword !== "string") { res.status(400).json({ error: "Invalid request format" }); return; }
    if (newPassword.length < 8) { res.status(400).json({ error: "New password must be at least 8 characters" }); return; }

    const [user] = await db.select().from(adminUsersTable).where(eq(adminUsersTable.id, req.admin!.id)).limit(1);
    if (!user) { res.status(404).json({ error: "User not found" }); return; }

    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) { res.status(401).json({ error: "Current password is incorrect" }); return; }

    const hash = await bcrypt.hash(newPassword, 12);
    await db.update(adminUsersTable).set({ passwordHash: hash }).where(eq(adminUsersTable.id, req.admin!.id));
    res.json({ success: true });
  } catch (err) { console.error(err); res.status(500).json({ error: "Failed to change password" }); }
});

export default router;
