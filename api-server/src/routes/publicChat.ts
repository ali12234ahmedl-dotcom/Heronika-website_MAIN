import { Router } from "express";
import crypto from "node:crypto";
import { db } from "../../lib/db/src/index.js";
import { publicChatMessagesTable, adminUsersTable, playersTable } from "../../lib/db/src/schema/index.js";
import { eq } from "drizzle-orm";
import jwt from "jsonwebtoken";
import { pingRandomOnlineStaff } from "../lib/discordBot.js";
import { hasStaffRole } from "../middlewares/auth.js";

const router = Router();
const SEVEN_DAYS_SECONDS = 7 * 24 * 60 * 60;
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || JWT_SECRET.length < 16) {
  throw new Error("JWT_SECRET must be set in environment variables (min 16 chars)");
}

const CHAT_RATE_LIMITS = new Map<string, { count: number; firstSeen: number; lastText?: string; lastTime?: number }>();

function checkRateLimit(identifier: string, text?: string): { allowed: boolean; reason?: string } {
  const now = Date.now();
  const entry = CHAT_RATE_LIMITS.get(identifier) || { count: 0, firstSeen: now };

  if (now - entry.firstSeen > 10000) {
    entry.count = 1;
    entry.firstSeen = now;
  } else {
    entry.count += 1;
    if (entry.count > 5) {
      return { allowed: false, reason: "You are sending messages too fast. Please slow down (rate limit: 5 messages per 10s)." };
    }
  }

  if (text && entry.lastText === text && entry.lastTime && now - entry.lastTime < 45000) {
    return { allowed: false, reason: "Duplicate message detected. Please do not spam the same message." };
  }

  entry.lastText = text;
  entry.lastTime = now;
  CHAT_RATE_LIMITS.set(identifier, entry);

  if (CHAT_RATE_LIMITS.size > 1000) {
    for (const [k, v] of CHAT_RATE_LIMITS.entries()) {
      if (now - v.firstSeen > 30000) CHAT_RATE_LIMITS.delete(k);
    }
  }

  return { allowed: true };
}

const RESERVED_STAFF_NAMES = [
  "admin", "administrator", "owner", "co-owner", "staff", "system", "heronika", "heronika network",
  "apex", "supervisor", "developer", "builder", "support"
];

const ALLOWED_IMAGE_DATA_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/gif",
  "image/webp",
]);

function sanitizeAttachmentUrl(url?: unknown): string | null {
  if (!url || typeof url !== "string") return null;
  const trimmed = url.trim();
  if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
    return trimmed.slice(0, 1000);
  }
  if (trimmed.startsWith("data:") && trimmed.length <= 3 * 1024 * 1024) {
    const match = trimmed.match(/^data:([^;,]+)(;base64)?,/i);
    if (!match) return null;
    const mime = match[1].trim().toLowerCase();
    if (!ALLOWED_IMAGE_DATA_MIMES.has(mime)) return null;
    return trimmed;
  }
  return null;
}

interface VerifiedChatActor {
  id: number;
  type: "admin" | "player";
  username: string;
  minecraftUsername?: string;
  role: string;
  isStaff: boolean;
}

async function resolveChatActor(authHeader?: string): Promise<VerifiedChatActor | null> {
  if (!authHeader?.startsWith("Bearer ")) return null;
  let decoded: any;
  try {
    decoded = jwt.verify(authHeader.slice(7), JWT_SECRET!, { algorithms: ["HS256"] });
  } catch {
    return null;
  }
  if (!decoded || typeof decoded.id !== "number") return null;
  const tokenVersion = typeof decoded.tv === "number" ? decoded.tv : 0;

  if (decoded.type === "admin" && !decoded.isPlayer) {
    const [admin] = await db.select().from(adminUsersTable).where(eq(adminUsersTable.id, decoded.id)).limit(1);
    if (!admin || (admin.tokenVersion ?? 0) !== tokenVersion) return null;
    if (!hasStaffRole(admin.role)) return null;
    return {
      id: admin.id,
      type: "admin",
      username: admin.username,
      role: String(admin.role || "staff").toLowerCase(),
      isStaff: true,
    };
  }

  if (decoded.type === "player" || (decoded.type === "admin" && decoded.isPlayer)) {
    const [player] = await db.select().from(playersTable).where(eq(playersTable.id, decoded.id)).limit(1);
    if (!player || player.suspended || (player.tokenVersion ?? 0) !== tokenVersion) return null;
    const role = String(player.role || "player").toLowerCase();
    return {
      id: player.id,
      type: decoded.type === "admin" ? "admin" : "player",
      username: player.username,
      minecraftUsername: player.minecraftUsername,
      role,
      isStaff: hasStaffRole(role),
    };
  }

  return null;
}

router.get("/", async (req, res) => {
  try {
    // Derive viewer identity strictly from verified auth token; ignore ?viewer= query param.
    const actor = await resolveChatActor(req.headers.authorization);
    const viewerNames = actor
      ? Array.from(new Set([actor.username, actor.minecraftUsername].filter((n): n is string => Boolean(n && n.trim()))))
      : [];

    const query = typeof req.query.query === "string" ? req.query.query.trim() : "";
    const cutoff = new Date(Date.now() - SEVEN_DAYS_SECONDS * 1000);
    const safeQuery = query ? `%${query.toLowerCase()}%` : null;

    const { pool } = await import("../../lib/db/src/index.js");
    const params: any[] = [cutoff];
    const conds: string[] = ["created_at >= $1"];

    if (actor && viewerNames.length > 0) {
      const dmConds: string[] = ["recipient IS NULL"];
      for (const name of viewerNames) {
        params.push(name);
        const idx = params.length;
        dmConds.push(`LOWER(recipient) = LOWER($${idx})`);
        dmConds.push(`(author_account_id IS NULL AND LOWER(author) = LOWER($${idx}))`);
      }
      params.push(actor.id, actor.type);
      dmConds.push(`(author_account_id = $${params.length - 1} AND author_account_type = $${params.length})`);
      conds.push(`(${dmConds.join(" OR ")})`);
    } else {
      conds.push("recipient IS NULL");
    }

    if (safeQuery) {
      params.push(safeQuery);
      const qIdx = params.length;
      conds.push(`(LOWER(author) LIKE $${qIdx} OR LOWER(role) LIKE $${qIdx} OR LOWER(text) LIKE $${qIdx})`);
    }

    const rawSql = `SELECT * FROM public_chat_messages WHERE ${conds.join(" AND ")} ORDER BY created_at DESC LIMIT 200`;
    let rows: any[] = [];
    try {
      const result = await pool.query(rawSql, params);
      rows = result.rows;
    } catch (colErr: any) {
      if (colErr?.message?.includes("author_account_id") || colErr?.message?.includes("recipient")) {
        const fallbackSql = safeQuery
          ? `SELECT * FROM public_chat_messages WHERE created_at >= $1 AND recipient IS NULL AND (LOWER(author) LIKE $2 OR LOWER(role) LIKE $2 OR LOWER(text) LIKE $2) ORDER BY created_at DESC LIMIT 200`
          : `SELECT * FROM public_chat_messages WHERE created_at >= $1 AND recipient IS NULL ORDER BY created_at DESC LIMIT 200`;
        const result = await pool.query(fallbackSql, safeQuery ? [cutoff, safeQuery] : [cutoff]);
        rows = result.rows;
      } else {
        throw colErr;
      }
    }

    const normalized = rows.reverse().map((r: any) => ({
      id: String(r.id),
      author: r.author,
      role: r.role,
      text: r.text,
      recipient: r.recipient ?? null,
      replyTo: r.reply_to ? (typeof r.reply_to === "string" ? JSON.parse(r.reply_to) : r.reply_to) : null,
      reactions: r.reactions ? (typeof r.reactions === "string" ? JSON.parse(r.reactions) : r.reactions) : null,
      pinned: Boolean(r.pinned),
      attachment: r.attachment ? (typeof r.attachment === "string" ? JSON.parse(r.attachment) : r.attachment) : null,
      edited: Boolean(r.edited),
      createdAt: r.created_at,
      time: new Date(r.created_at).getTime(),
    }));

    res.json(normalized);
  } catch (err) {
    console.error("Failed to fetch chat messages:", err);
    res.status(500).json({ error: "Failed to fetch chat messages" });
  }
});

router.post("/", async (req, res) => {
  try {
    const clientIp = req.ip || req.headers["x-forwarded-for"] || "client";
    const {
      text,
      replyTo,
      reactions,
      pinned = 0,
      attachment,
    } = req.body || {};

    let rawText = String(text || "").trim();
    if (rawText.length > 350) {
      rawText = rawText.slice(0, 350);
    }

    const cleanAttachment = attachment ? sanitizeAttachmentUrl(typeof attachment === "object" ? attachment.url : attachment) : null;
    const attachmentObj = cleanAttachment ? (typeof attachment === "object" ? { ...attachment, url: cleanAttachment } : { type: "image", url: cleanAttachment }) : null;

    if (!rawText && !attachmentObj) {
      res.status(400).json({ error: "Message text or attachment required" });
      return;
    }

    const rateCheck = checkRateLimit(String(clientIp), rawText);
    if (!rateCheck.allowed) {
      res.status(429).json({ error: rateCheck.reason || "Rate limit exceeded" });
      return;
    }

    const actor = await resolveChatActor(req.headers.authorization);
    const isVerifiedStaff = Boolean(actor?.isStaff);
    const verifiedUsername = actor ? (actor.minecraftUsername || actor.username) : null;
    const verifiedRole = actor?.role || "player";

    const role = (verifiedUsername && verifiedRole) ? verifiedRole : "player";
    let author = (verifiedUsername || String(req.body.author || "Guest")).trim();

    if (!isVerifiedStaff) {
      const lower = author.toLowerCase();
      const isImpersonating = RESERVED_STAFF_NAMES.some(
        (name) => lower === name || lower.startsWith(name + " ") || lower.includes("heronika")
      );
      if (isImpersonating) {
        author = `Guest_${crypto.randomInt(1000, 10000)}`;
      }
    }

    if (author.length > 30) author = author.slice(0, 30);
    const allowPin = isVerifiedStaff && pinned ? 1 : 0;

    let recipient: string | null = null;
    let finalMessageText = rawText;
    if (rawText.toLowerCase().startsWith("/msg ")) {
      if (!actor) {
        res.status(401).json({ error: "Sign in to send private messages" });
        return;
      }
      const parts = rawText.split(" ");
      if (parts.length > 2) {
        recipient = parts[1];
        finalMessageText = parts.slice(2).join(" ");
      }
    }

    const [created] = await db
      .insert(publicChatMessagesTable)
      .values({
        author,
        authorAccountId: actor?.id ?? null,
        authorAccountType: actor?.type ?? null,
        role,
        text: finalMessageText,
        recipient,
        replyTo: replyTo ? JSON.stringify(replyTo) : null,
        reactions: reactions ? JSON.stringify(reactions) : null,
        pinned: allowPin,
        attachment: attachmentObj ? JSON.stringify(attachmentObj) : null,
        edited: 0,
        createdAt: new Date(),
      })
      .returning();

    res.status(201).json({ success: true, message: { ...created, id: String(created.id), recipient } });

    if (finalMessageText.toLowerCase().includes("@staff")) {
      try {
        await pingRandomOnlineStaff(author, finalMessageText);
      } catch (e) {
        console.error("Failed to ping staff via Discord Bot", e);
      }
    }
  } catch (err) {
    console.error("Failed to save chat message:", err);
    res.status(500).json({ error: "Failed to save chat message" });
  }
});

router.patch("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (isNaN(id)) {
      res.status(400).json({ error: "Invalid message ID" });
      return;
    }

    const actor = await resolveChatActor(req.headers.authorization);
    if (!actor) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const [existing] = await db
      .select()
      .from(publicChatMessagesTable)
      .where(eq(publicChatMessagesTable.id, id))
      .limit(1);
    if (!existing) {
      res.status(404).json({ error: "Message not found" });
      return;
    }

    const isAuthor = existing.authorAccountId != null
      && existing.authorAccountId === actor.id
      && existing.authorAccountType === actor.type;

    const { text, reactions, pinned } = req.body || {};
    if (text !== undefined && !isAuthor && !actor.isStaff) {
      res.status(403).json({ error: "You can only edit your own messages" });
      return;
    }
    if (pinned !== undefined && !actor.isStaff) {
      res.status(403).json({ error: "Staff permission required to pin messages" });
      return;
    }
    if (existing.recipient && !isAuthor && !actor.isStaff) {
      const names = [actor.username, actor.minecraftUsername].filter(Boolean).map((n) => String(n).toLowerCase());
      if (!names.includes(existing.recipient.toLowerCase())) {
        res.status(403).json({ error: "Forbidden" });
        return;
      }
    }

    const updates: Record<string, any> = {};
    if (text !== undefined) {
      updates.text = String(text).trim().slice(0, 350);
      updates.edited = 1;
    }
    if (reactions !== undefined) {
      updates.reactions = typeof reactions === "string" ? reactions : JSON.stringify(reactions);
    }
    if (pinned !== undefined && actor.isStaff) {
      updates.pinned = pinned ? 1 : 0;
    }

    if (Object.keys(updates).length === 0) {
      res.status(400).json({ error: "No fields to update" });
      return;
    }

    const [updated] = await db
      .update(publicChatMessagesTable)
      .set(updates)
      .where(eq(publicChatMessagesTable.id, id))
      .returning();

    res.json({ success: true, message: updated });
  } catch (err) {
    console.error("Failed to update message:", err);
    res.status(500).json({ error: "Failed to update message" });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (isNaN(id)) {
      res.status(400).json({ error: "Invalid message ID" });
      return;
    }

    const actor = await resolveChatActor(req.headers.authorization);
    if (!actor) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }

    const [existing] = await db
      .select()
      .from(publicChatMessagesTable)
      .where(eq(publicChatMessagesTable.id, id))
      .limit(1);
    if (!existing) {
      res.status(404).json({ error: "Message not found" });
      return;
    }

    const isAuthor = existing.authorAccountId != null
      && existing.authorAccountId === actor.id
      && existing.authorAccountType === actor.type;
    if (!isAuthor && !actor.isStaff) {
      res.status(403).json({ error: "You can only delete your own messages" });
      return;
    }

    await db
      .delete(publicChatMessagesTable)
      .where(eq(publicChatMessagesTable.id, id));
    res.json({ success: true });
  } catch (err) {
    console.error("Failed to delete chat message:", err);
    res.status(500).json({ error: "Failed to delete chat message" });
  }
});

export default router;
