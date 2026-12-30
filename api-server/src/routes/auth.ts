import { Router } from "express";
import { db } from "../../lib/db/src/index.js";
import { adminUsersTable, playersTable } from "../../lib/db/src/schema/index.js";
import { eq, ne, or, sql } from "drizzle-orm";
import bcrypt from "bcryptjs";
import rateLimit from "express-rate-limit";
import {
  signToken,
  requireAuth,
  requireOwner,
  isTrueOwner,
  hasElevatedStaffRole,
  getRoleRank,
  containsPrivilegedPermission,
} from "../middlewares/auth.js";
import type { Request } from "express";
import type { AdminPayload } from "../middlewares/auth.js";

const router = Router();
type AuthReq = Request & { admin?: AdminPayload };

const ADMIN_VALID_ROLES = [
  "apex", "administrator", "admin", "supervisor", "associate", "tier test coordinator", "tier test manager", "apprentice",
  "developer", "developer+", "builder", "staff",
];

// Rate limiting: 7 attempts per 15 minutes per IP
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 7, // limit each IP to 7 requests per windowMs
  message: "Too many login attempts, please try again later",
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => {
    return false;
  },
});

router.post("/login", loginLimiter, async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) { res.status(400).json({ error: "username and password required" }); return; }
    if (typeof username !== "string" || typeof password !== "string") { res.status(400).json({ error: "Invalid request format" }); return; }
    
    // 1. Try finding in adminUsersTable first
    const [user] = await db.select().from(adminUsersTable).where(eq(adminUsersTable.username, username)).limit(1);

    if (user) {
      const valid = await bcrypt.compare(password, user.passwordHash);
      if (!valid) { res.status(401).json({ error: "Invalid credentials" }); return; }

      let parsedPerms: string[] = [];
      if (user.permissions) {
        try {
          const p = JSON.parse(user.permissions);
          if (Array.isArray(p)) parsedPerms = p;
        } catch {}
      }
      let parsedOverrides: Record<string, boolean> = {};
      if (user.overrides) {
        try {
          const o = typeof user.overrides === "string" ? JSON.parse(user.overrides) : user.overrides;
          if (o && typeof o === "object") parsedOverrides = o;
        } catch {}
      }

      const token = signToken({
        id: user.id,
        username: user.username,
        role: user.role,
        permissions: parsedPerms,
        type: "admin",
        isPlayer: false,
        tv: user.tokenVersion ?? 0,
      });
      res.json({
        token,
        id: user.id,
        username: user.username,
        role: user.role,
        permissions: parsedPerms,
        overrides: parsedOverrides,
        avatarUrl: user.avatarUrl,
        roleStartColor: user.roleStartColor,
        roleEndColor: user.roleEndColor,
      });
      return;
    }

    // 2. Check playersTable for staff accounts
    const [playerUser] = await db.select().from(playersTable).where(or(
      eq(playersTable.username, username),
      sql`lower(${playersTable.username}) = ${username.toLowerCase()}`,
      sql`lower(${playersTable.minecraftUsername}) = ${username.toLowerCase()}`
    )).limit(1);

    if (!playerUser) {
      res.status(401).json({ error: "Invalid credentials" });
      return;
    }

    const valid = await bcrypt.compare(password, playerUser.passwordHash);
    if (!valid) { res.status(401).json({ error: "Invalid credentials" }); return; }

    if (playerUser.suspended) {
      res.status(403).json({ error: "Your account is suspended" });
      return;
    }

    const playerRoles = String(playerUser.role || "").split(",").map(r => r.trim().toLowerCase()).filter(Boolean);
    let parsedOverrides: Record<string, boolean> = {};
    if (playerUser.overrides) {
      try {
        const o = typeof playerUser.overrides === "string" ? JSON.parse(playerUser.overrides) : playerUser.overrides;
        if (o && typeof o === "object") parsedOverrides = o;
      } catch {}
    }

    const hasStaffRole = playerRoles.some(r => ADMIN_VALID_ROLES.includes(r) || ["owner", "co-owner", "admin", "apex", "administrator"].includes(r));
    const hasStaffOverride = Object.values(parsedOverrides).some(val => val === true);

    if (!hasStaffRole && !hasStaffOverride) {
      res.status(403).json({ error: "Access denied. This account does not have staff permissions to access the admin panel." });
      return;
    }

    const token = signToken({
      id: playerUser.id,
      username: playerUser.username,
      role: playerUser.role,
      permissions: [],
      type: "admin",
      isPlayer: true,
      tv: playerUser.tokenVersion ?? 0,
    });
    res.json({
      token,
      id: playerUser.id,
      username: playerUser.username,
      minecraftUsername: playerUser.minecraftUsername,
      role: playerUser.role,
      permissions: [],
      overrides: parsedOverrides,
      avatarUrl: null,
    });
  } catch (err) { console.error(err); res.status(500).json({ error: "Login failed" }); }
});

router.post("/register", requireAuth, requireOwner, async (req: AuthReq, res) => {
  try {
    const { username, password, role = "staff", avatarUrl, roleStartColor, roleEndColor, hidden = 0, permissions = [], overrides } = req.body;
    if (!username || !password) { res.status(400).json({ error: "username and password required" }); return; }
    if (typeof username !== "string" || typeof password !== "string") { res.status(400).json({ error: "Invalid request format" }); return; }
    if (password.length < 12) { res.status(400).json({ error: "Password must be at least 12 characters" }); return; }

    const callerIsTrueOwner = isTrueOwner(req.admin?.role);
    const callerRank = getRoleRank(req.admin?.role);
    const targetRank = getRoleRank(String(role));
    if (!callerIsTrueOwner && (hasElevatedStaffRole(String(role)) || targetRank >= callerRank)) {
      res.status(403).json({ error: "Only owners can create owner, admin, or supervisor accounts." });
      return;
    }
    if (!callerIsTrueOwner && (containsPrivilegedPermission(permissions) || containsPrivilegedPermission(overrides))) {
      res.status(403).json({ error: "Only owners can grant privileged permissions." });
      return;
    }
    
    const permsStr = Array.isArray(permissions) ? JSON.stringify(permissions) : null;
    const overridesStr = overrides ? (typeof overrides === "string" ? overrides : JSON.stringify(overrides)) : null;
    const hash = await bcrypt.hash(password, 12);
    const [created] = await db.insert(adminUsersTable)
      .values({
        username: username.trim(),
        passwordHash: hash,
        role: role.trim(),
        avatarUrl: avatarUrl ? String(avatarUrl).trim() : null,
        roleStartColor: roleStartColor || null,
        roleEndColor: roleEndColor || null,
        hidden: hidden ? 1 : 0,
        permissions: permsStr,
        overrides: overridesStr
      })
      .returning({
        id: adminUsersTable.id,
        username: adminUsersTable.username,
        role: adminUsersTable.role,
        avatarUrl: adminUsersTable.avatarUrl,
        roleStartColor: adminUsersTable.roleStartColor,
        roleEndColor: adminUsersTable.roleEndColor,
        hidden: adminUsersTable.hidden,
        permissions: adminUsersTable.permissions,
        overrides: adminUsersTable.overrides
      });
    res.status(201).json(created);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("unique")) res.status(409).json({ error: "Username already exists" });
    else res.status(500).json({ error: "Failed to create user" });
  }
});

router.get("/me", requireAuth, async (req: AuthReq, res) => {
  try {
    const id = req.admin?.id;
    if (!id) { res.status(401).json({ error: "Unauthorized" }); return; }

    const [adminUser] = await db.select().from(adminUsersTable).where(eq(adminUsersTable.id, id)).limit(1);
    if (adminUser) {
      let parsedPerms: string[] = [];
      if (adminUser.permissions) {
        try {
          const p = JSON.parse(adminUser.permissions);
          if (Array.isArray(p)) parsedPerms = p;
        } catch {}
      }
      let parsedOverrides: Record<string, boolean> = {};
      if (adminUser.overrides) {
        try {
          const o = typeof adminUser.overrides === "string" ? JSON.parse(adminUser.overrides) : adminUser.overrides;
          if (o && typeof o === "object") parsedOverrides = o;
        } catch {}
      }
      res.json({
        id: adminUser.id,
        username: adminUser.username,
        role: adminUser.role,
        permissions: parsedPerms,
        overrides: parsedOverrides,
        avatarUrl: adminUser.avatarUrl,
        roleStartColor: adminUser.roleStartColor,
        roleEndColor: adminUser.roleEndColor,
        hidden: adminUser.hidden,
        createdAt: adminUser.createdAt,
      });
      return;
    }

    const [playerUser] = await db.select().from(playersTable).where(eq(playersTable.id, id)).limit(1);
    if (playerUser) {
      let parsedOverrides: Record<string, boolean> = {};
      if (playerUser.overrides) {
        try {
          const o = typeof playerUser.overrides === "string" ? JSON.parse(playerUser.overrides) : playerUser.overrides;
          if (o && typeof o === "object") parsedOverrides = o;
        } catch {}
      }
      res.json({
        id: playerUser.id,
        username: playerUser.username,
        minecraftUsername: playerUser.minecraftUsername,
        role: playerUser.role,
        permissions: [],
        overrides: parsedOverrides,
        avatarUrl: null,
        createdAt: playerUser.createdAt,
      });
      return;
    }

    res.status(401).json({ error: "User session not found" });
  } catch (err) {
    console.error("Error in /api/admin/me:", err);
    res.status(401).json({ error: "Invalid session" });
  }
});

router.get("/public-staff", async (_req, res) => {
  try {
    const users = await db.select({
      id: adminUsersTable.id,
      username: adminUsersTable.username,
      role: adminUsersTable.role,
      avatarUrl: adminUsersTable.avatarUrl,
      roleStartColor: adminUsersTable.roleStartColor,
      roleEndColor: adminUsersTable.roleEndColor,
    })
      .from(adminUsersTable)
      .where(or(eq(adminUsersTable.hidden, 0), sql`${adminUsersTable.hidden} IS NULL`))
      .orderBy(adminUsersTable.id);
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
      overrides: adminUsersTable.overrides,
      hidden: adminUsersTable.hidden,
      createdAt: adminUsersTable.createdAt,
    }).from(adminUsersTable);
    res.json(users);
  } catch (err) { console.error(err); res.status(500).json({ error: "Failed to fetch users" }); }
});

router.patch("/users/:id", requireAuth, async (req: AuthReq, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: "Invalid user ID" }); return; }
    const [targetUser] = await db.select().from(adminUsersTable).where(eq(adminUsersTable.id, id)).limit(1);
    if (!targetUser) { res.status(404).json({ error: "User not found" }); return; }

    const isSelf = !req.admin?.isPlayer && req.admin?.id === id;
    const callerIsTrueOwner = isTrueOwner(req.admin?.role);
    const callerRank = getRoleRank(req.admin?.role);
    const targetRank = getRoleRank(targetUser.role);
    const canManageStaff = callerIsTrueOwner || (!isSelf && callerRank > targetRank && isExecutiveRoleCheck(req.admin?.role));

    if (!isSelf && !canManageStaff) {
      res.status(403).json({ error: "Access denied. Cannot modify an account with an equal or higher role." });
      return;
    }

    const { role, password, username, permissions, overrides, hidden } = req.body;

    const updates: Record<string, unknown> = {};
    if (role !== undefined && !isSelf) {
      const roleClean = String(role).trim();
      if (!callerIsTrueOwner && (hasElevatedStaffRole(roleClean) || getRoleRank(roleClean) >= callerRank)) {
        res.status(403).json({ error: "Only owners can assign owner, admin, or supervisor roles." });
        return;
      }
      updates.role = roleClean;
    }
    if (username) {
      if (typeof username !== "string" || username.trim().length < 2) { res.status(400).json({ error: "Username too short" }); return; }
      updates.username = username.trim();
    }
    if (password) {
      if (typeof password !== "string" || password.length < 12) { res.status(400).json({ error: "Password must be at least 12 characters" }); return; }
      updates.passwordHash = await bcrypt.hash(password, 12);
    }
    if ("avatarUrl" in req.body) updates.avatarUrl = req.body.avatarUrl || null;
    if ("hidden" in req.body && canManageStaff) {
      updates.hidden = hidden ? 1 : 0;
    }
    if ("permissions" in req.body && canManageStaff) {
      if (!callerIsTrueOwner && containsPrivilegedPermission(permissions)) {
        res.status(403).json({ error: "Only owners can grant privileged permissions." });
        return;
      }
      updates.permissions = Array.isArray(permissions) ? JSON.stringify(permissions) : (permissions || null);
    }
    if ("overrides" in req.body && canManageStaff) {
      if (!callerIsTrueOwner && containsPrivilegedPermission(overrides)) {
        res.status(403).json({ error: "Only owners can grant privileged permission overrides." });
        return;
      }
      updates.overrides = typeof overrides === "string" ? overrides : (overrides ? JSON.stringify(overrides) : null);
    }
    if (updates.role || updates.passwordHash || "permissions" in updates || "overrides" in updates) {
      updates.tokenVersion = sql`COALESCE(${adminUsersTable.tokenVersion}, 0) + 1`;
    }

    const [updated] = await db.update(adminUsersTable).set(updates).where(eq(adminUsersTable.id, id)).returning({
      id: adminUsersTable.id, username: adminUsersTable.username, role: adminUsersTable.role, avatarUrl: adminUsersTable.avatarUrl, permissions: adminUsersTable.permissions, overrides: adminUsersTable.overrides, hidden: adminUsersTable.hidden,
    });
    if (!updated) { res.status(404).json({ error: "User not found" }); return; }
    res.json(updated);
  } catch (err) { console.error(err); res.status(500).json({ error: "Failed to update user" }); }
});

function isExecutiveRoleCheck(role?: string): boolean {
  if (!role) return false;
  return role.split(",").map((r) => r.trim().toLowerCase()).some((r) => ["apex", "administrator", "admin", "owner", "co-owner"].includes(r));
}

router.delete("/users/:id", requireAuth, requireOwner, async (req: AuthReq, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) { res.status(400).json({ error: "Invalid user ID" }); return; }
    if (!req.admin?.isPlayer && req.admin?.id === id) {
      res.status(400).json({ error: "You cannot delete your own admin account." });
      return;
    }
    const [targetUser] = await db.select({ id: adminUsersTable.id, role: adminUsersTable.role }).from(adminUsersTable).where(eq(adminUsersTable.id, id)).limit(1);
    if (!targetUser) { res.status(404).json({ error: "User not found" }); return; }
    if (!isTrueOwner(req.admin?.role) && (isTrueOwner(targetUser.role) || getRoleRank(targetUser.role) >= getRoleRank(req.admin?.role))) {
      res.status(403).json({ error: "Cannot delete an account with an equal or higher role." });
      return;
    }
    if (isTrueOwner(targetUser.role)) {
      const allAdmins = await db.select({ id: adminUsersTable.id, role: adminUsersTable.role }).from(adminUsersTable);
      if (allAdmins.filter((a) => a.id !== id && isTrueOwner(a.role)).length === 0) {
        res.status(400).json({ error: "Cannot delete the last owner account." });
        return;
      }
    }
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
    if (newPassword.length < 12) { res.status(400).json({ error: "New password must be at least 12 characters" }); return; }

    const [user] = await db.select().from(adminUsersTable).where(eq(adminUsersTable.id, req.admin!.id)).limit(1);
    if (!user) { res.status(404).json({ error: "User not found" }); return; }

    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) { res.status(401).json({ error: "Current password is incorrect" }); return; }

    const hash = await bcrypt.hash(newPassword, 12);
    await db.update(adminUsersTable).set({
      passwordHash: hash,
      tokenVersion: sql`COALESCE(${adminUsersTable.tokenVersion}, 0) + 1`,
    }).where(eq(adminUsersTable.id, req.admin!.id));
    res.json({ success: true });
  } catch (err) { console.error(err); res.status(500).json({ error: "Failed to change password" }); }
});

export default router;
