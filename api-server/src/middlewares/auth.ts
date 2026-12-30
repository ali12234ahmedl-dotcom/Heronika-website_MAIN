import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { eq } from "drizzle-orm";
import { db } from "../../lib/db/src/index.js";
import { adminUsersTable, playersTable } from "../../lib/db/src/schema/index.js";

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET.length < 16) {
  throw new Error("JWT_SECRET must be set in environment variables (min 16 chars)");
}

export const ADMIN_VALID_ROLES = [
  "apex", "administrator", "admin", "supervisor", "associate",
  "tier test coordinator", "tier test manager", "apprentice",
  "developer", "developer+", "builder", "staff", "owner", "co-owner",
];

export interface AdminPayload {
  id: number;
  username: string;
  role: string;
  permissions?: string[];
  overrides?: Record<string, boolean>;
  type?: "admin" | "player";
  isPlayer?: boolean;
  tv?: number;
}

export const TRUE_OWNER_ROLES = new Set(["owner", "co-owner", "apex"]);
export const ELEVATED_STAFF_ROLES = new Set(["owner", "co-owner", "apex", "administrator", "admin", "supervisor"]);
export const PRIVILEGED_PERMISSIONS = new Set(["*", "manage_permissions", "manage_roles", "manage_staff"]);

const DEFAULT_ROLE_BASE_PERMISSIONS: Record<string, string[]> = {
  apprentice: ["manage_rules", "manage_staff_apps", "manage_dev_apps", "manage_tier_tests"],
  associate: ["manage_staff_apps"],
  supervisor: ["*"],
  "tier test coordinator": ["manage_tier_tests"],
  "tier test manager": ["manage_tier_tests"],
  builder: ["manage_builder_apps"],
  developer: ["manage_dev_apps"],
  "developer+": ["manage_dev_apps"],
  staff: ["manage_staff_apps", "manage_rules"],
};

export function isTrueOwner(role?: string): boolean {
  if (!role) return false;
  return role.split(",").map((r) => r.toLowerCase().trim()).filter(Boolean).some((r) => TRUE_OWNER_ROLES.has(r));
}

export function isExecutiveStaff(role?: string): boolean {
  if (!role) return false;
  const roles = role.split(",").map((r) => r.toLowerCase().trim()).filter(Boolean);
  return roles.some((r) => ["apex", "administrator", "admin", "supervisor", "owner", "co-owner"].includes(r));
}

export function hasElevatedStaffRole(role?: string): boolean {
  if (!role) return false;
  return role.split(",").map((r) => r.toLowerCase().trim()).filter(Boolean).some((r) => ELEVATED_STAFF_ROLES.has(r));
}

export function getRoleRank(role?: string): number {
  if (!role) return 0;
  let best = 0;
  for (const r of role.split(",").map((x) => x.toLowerCase().trim()).filter(Boolean)) {
    if (r === "owner") best = Math.max(best, 100);
    else if (r === "co-owner" || r === "apex") best = Math.max(best, 90);
    else if (r === "administrator" || r === "admin") best = Math.max(best, 70);
    else if (r === "supervisor") best = Math.max(best, 50);
    else if (ADMIN_VALID_ROLES.includes(r)) best = Math.max(best, 20);
  }
  return best;
}

export function containsPrivilegedPermission(raw: unknown): boolean {
  if (!raw) return false;
  if (Array.isArray(raw)) return raw.some((p) => PRIVILEGED_PERMISSIONS.has(String(p).trim().toLowerCase()));
  if (typeof raw === "string") {
    try { return containsPrivilegedPermission(JSON.parse(raw)); } catch { return PRIVILEGED_PERMISSIONS.has(raw.trim().toLowerCase()); }
  }
  if (typeof raw === "object") {
    return Object.entries(raw as Record<string, unknown>).some(([k, v]) => v === true && PRIVILEGED_PERMISSIONS.has(k.trim().toLowerCase()));
  }
  return false;
}

export function hasPermission(admin: AdminPayload | undefined, permKey: string): boolean {
  if (!admin) return false;
  const roles = String(admin.role || "").split(",").map((r) => r.toLowerCase().trim()).filter(Boolean);
  if (roles.some((r) => ["apex", "administrator", "admin", "owner", "co-owner"].includes(r))) return true;
  if (permKey === "dashboard") return true;

  const overrides = admin.overrides || {};
  if (overrides[permKey] === true) return true;
  if (overrides[permKey] === false) return false;

  const direct = Array.isArray(admin.permissions) ? admin.permissions : [];
  if (direct.includes("*") || direct.includes(permKey)) return true;

  for (const r of roles) {
    const base = DEFAULT_ROLE_BASE_PERMISSIONS[r];
    if (base && (base.includes("*") || base.includes(permKey))) return true;
  }

  if (["manage_staff_apps", "manage_builder_apps", "manage_dev_apps", "manage_ban_appeals", "manage_mute_appeals", "manage_reports"].includes(permKey)) {
    if (direct.includes("manage_appeals") || direct.includes("manage_staff")) return true;
  }
  if (permKey === "manage_partners" && direct.includes("manage_content")) return true;
  return false;
}

export function requirePermission(permKey: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    const admin = (req as Request & { admin?: AdminPayload }).admin;
    if (!admin) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    if (!hasPermission(admin, permKey)) {
      res.status(403).json({ error: `Access denied. Missing required permission: ${permKey}` });
      return;
    }
    next();
  };
}

export function hasStaffRole(role?: string): boolean {
  if (!role) return false;
  const roles = role.split(",").map((r) => r.toLowerCase().trim()).filter(Boolean);
  return roles.some((r) => ADMIN_VALID_ROLES.includes(r));
}

function parseOverrides(raw: unknown): Record<string, boolean> {
  if (!raw) return {};
  if (typeof raw === "string") {
    try {
      const p = JSON.parse(raw);
      return p && typeof p === "object" && !Array.isArray(p) ? p : {};
    } catch {
      return {};
    }
  }
  return typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, boolean>) : {};
}

function parsePermissions(raw: unknown): string[] {
  if (Array.isArray(raw)) return raw.map(String);
  if (typeof raw === "string") {
    try {
      const p = JSON.parse(raw);
      return Array.isArray(p) ? p.map(String) : [];
    } catch {
      return [];
    }
  }
  return [];
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const token = authHeader.slice(7);
  let payload: AdminPayload;
  try {
    payload = jwt.verify(token, JWT_SECRET!, { algorithms: ["HS256"] }) as AdminPayload;
  } catch {
    res.status(401).json({ error: "Invalid or expired token" });
    return;
  }

  // Reject player tokens and require explicit admin token type
  if (payload.type === "player" || payload.type !== "admin") {
    res.status(403).json({ error: "Admin privileges required" });
    return;
  }

  try {
    const tokenVersion = typeof payload.tv === "number" ? payload.tv : 0;
    if (payload.isPlayer) {
      const [player] = await db.select().from(playersTable).where(eq(playersTable.id, payload.id)).limit(1);
      if (!player || (player.tokenVersion ?? 0) !== tokenVersion) {
        res.status(401).json({ error: "Session revoked or expired" });
        return;
      }
      if (player.suspended) {
        res.status(403).json({ error: "Account suspended" });
        return;
      }
      const overrides = parseOverrides(player.overrides);
      if (!hasStaffRole(player.role) && !Object.values(overrides).some(Boolean)) {
        res.status(403).json({ error: "Staff privileges required" });
        return;
      }
      (req as Request & { admin: AdminPayload }).admin = {
        id: player.id,
        username: player.username,
        role: player.role,
        permissions: [],
        overrides,
        type: "admin",
        isPlayer: true,
        tv: player.tokenVersion ?? 0,
      };
      next();
      return;
    }

    const [admin] = await db.select().from(adminUsersTable).where(eq(adminUsersTable.id, payload.id)).limit(1);
    if (!admin || (admin.tokenVersion ?? 0) !== tokenVersion) {
      res.status(401).json({ error: "Session revoked or expired" });
      return;
    }
    const permissions = parsePermissions(admin.permissions);
    const overrides = parseOverrides(admin.overrides);
    if (!hasStaffRole(admin.role) && !Object.values(overrides).some(Boolean) && permissions.length === 0) {
      res.status(403).json({ error: "Staff privileges required" });
      return;
    }
    (req as Request & { admin: AdminPayload }).admin = {
      id: admin.id,
      username: admin.username,
      role: admin.role,
      permissions,
      overrides,
      type: "admin",
      isPlayer: false,
      tv: admin.tokenVersion ?? 0,
    };
    next();
  } catch {
    res.status(500).json({ error: "Authentication check failed" });
  }
}

export function requireOwner(req: Request, res: Response, next: NextFunction) {
  const admin = (req as Request & { admin?: AdminPayload }).admin;
  if (!admin) {
    res.status(403).json({ error: "Staff permission required" });
    return;
  }
  if (isExecutiveStaff(admin.role)) {
    return next();
  }
  if (Array.isArray(admin.permissions) && (admin.permissions.includes("manage_staff") || admin.permissions.includes("manage_roles") || admin.permissions.includes("manage_permissions") || admin.permissions.includes("*"))) {
    return next();
  }
  res.status(403).json({ error: "Executive permission required" });
}

export function signToken(payload: AdminPayload): string {
  return jwt.sign({ ...payload, type: "admin" }, JWT_SECRET!, { expiresIn: "12h", algorithm: "HS256" });
}
