import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { eq } from "drizzle-orm";
import { db } from "../../lib/db/src/index.js";
import { playersTable } from "../../lib/db/src/schema/index.js";

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET.length < 16) {
  throw new Error("JWT_SECRET must be set in environment variables (min 16 chars)");
}

export interface PlayerPayload {
  id: number;
  username: string;
  minecraftUsername: string;
  role: string;
  type?: "player";
  tv?: number;
}

export function signPlayerToken(payload: PlayerPayload): string {
  return jwt.sign({ ...payload, type: "player" }, JWT_SECRET!, { expiresIn: "7d", algorithm: "HS256" });
}

async function resolveActivePlayer(token: string): Promise<{ ok: true; player: PlayerPayload } | { ok: false; status: number; error: string }> {
  let payload: PlayerPayload & { type?: string };
  try {
    payload = jwt.verify(token, JWT_SECRET!, { algorithms: ["HS256"] }) as PlayerPayload & { type?: string };
  } catch {
    return { ok: false, status: 401, error: "Invalid or expired token" };
  }
  if (payload.type !== "player") {
    return { ok: false, status: 401, error: "Invalid token type" };
  }
  const [fresh] = await db.select().from(playersTable).where(eq(playersTable.id, payload.id)).limit(1);
  if (!fresh) return { ok: false, status: 401, error: "Session revoked" };
  if (fresh.suspended) return { ok: false, status: 403, error: "Your account has been suspended. Contact an admin." };
  const tokenVersion = typeof payload.tv === "number" ? payload.tv : 0;
  if ((fresh.tokenVersion ?? 0) !== tokenVersion) {
    return { ok: false, status: 401, error: "Session expired or revoked" };
  }
  return {
    ok: true,
    player: {
      id: fresh.id,
      username: fresh.username,
      minecraftUsername: fresh.minecraftUsername,
      role: fresh.role ?? "player",
      type: "player",
      tv: fresh.tokenVersion ?? 0,
    },
  };
}

export async function requirePlayer(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Login required" });
    return;
  }
  try {
    const resolved = await resolveActivePlayer(authHeader.slice(7));
    if (!resolved.ok) {
      res.status(resolved.status).json({ error: resolved.error });
      return;
    }
    (req as Request & { player: PlayerPayload }).player = resolved.player;
    next();
  } catch {
    res.status(500).json({ error: "Authentication check failed" });
  }
}

export async function optionalPlayer(req: Request, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith("Bearer ")) {
    try {
      const resolved = await resolveActivePlayer(authHeader.slice(7));
      if (resolved.ok) {
        (req as Request & { player?: PlayerPayload }).player = resolved.player;
      }
    } catch {}
  }
  next();
}
