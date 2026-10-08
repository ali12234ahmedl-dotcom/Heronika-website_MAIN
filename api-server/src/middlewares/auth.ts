import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  throw new Error("JWT_SECRET must be set in environment variables");
}

export interface AdminPayload {
  id: number;
  username: string;
  role: string;
  permissions?: string[];
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const token = authHeader.slice(7);
  try {
    const payload = jwt.verify(token, JWT_SECRET) as AdminPayload;
    (req as Request & { admin: AdminPayload }).admin = payload;
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token" });
  }
}

export function isExecutiveStaff(role?: string): boolean {
  if (!role) return false;
  const lower = role.toLowerCase().trim();
  return ["apex", "administrator", "admin", "supervisor", "owner", "co-owner"].includes(lower);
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
  return jwt.sign(payload, JWT_SECRET, { expiresIn: "7d" });
}
