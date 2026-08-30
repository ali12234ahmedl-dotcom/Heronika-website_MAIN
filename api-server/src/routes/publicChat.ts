import { Router } from "express";
import { db } from "../../lib/db/src/index.js";
import { publicChatMessagesTable } from "../../lib/db/src/schema/index.js";
import { desc, sql, and, eq } from "drizzle-orm";
import jwt from "jsonwebtoken";
import { siteSettingsTable } from "../../lib/db/src/schema/index.js";

const router = Router();
const SEVEN_DAYS_SECONDS = 7 * 24 * 60 * 60;
const JWT_SECRET = process.env.JWT_SECRET || "nexcore-admin-secret-2025";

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

function sanitizeAttachmentUrl(url?: unknown): string | null {
  if (!url || typeof url !== "string") return null;
  const trimmed = url.trim();
  if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
    return trimmed.slice(0, 1000);
  }
  if (trimmed.startsWith("data:image/") && trimmed.length <= 3 * 1024 * 1024) {
    return trimmed;
  }
  return null;
}

router.get("/", async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    let currentUser = "Guest";
    if (authHeader?.startsWith("Bearer ")) {
      try {
        const decoded: any = jwt.verify(authHeader.slice(7), JWT_SECRET);
        if (decoded) {
          currentUser = decoded.minecraftUsername || decoded.username || "Guest";
        }
      } catch {}
    }

    const query = typeof req.query.query === "string" ? req.query.query.trim() : "";

    let builder = db.select().from(publicChatMessagesTable);
    
    // Always filter for public messages OR private messages involving the current user
    builder = builder.where(
      sql`(${publicChatMessagesTable.recipient} IS NULL
        OR LOWER(${publicChatMessagesTable.recipient}) = LOWER(${currentUser})
        OR LOWER(${publicChatMessagesTable.author}) = LOWER(${currentUser}))`
    );

    if (query) {
      const normalized = `%${query.toLowerCase()}%`;
      builder = builder.where(
        and(
          sql`(${publicChatMessagesTable.recipient} IS NULL
            OR LOWER(${publicChatMessagesTable.recipient}) = LOWER(${currentUser})
            OR LOWER(${publicChatMessagesTable.author}) = LOWER(${currentUser}))`,
          sql`(LOWER(${publicChatMessagesTable.author}) LIKE ${normalized}
            OR LOWER(${publicChatMessagesTable.role}) LIKE ${normalized}
            OR LOWER(${publicChatMessagesTable.text}) LIKE ${normalized})`
        )
      );
    }

    const rows = await builder.orderBy(desc(publicChatMessagesTable.createdAt)).limit(200);
    res.json(rows.reverse());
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

    // Verify staff auth
    const authHeader = req.headers.authorization;
    let isVerifiedStaff = false;
    let verifiedUsername: string | null = null;
    let verifiedRole = "player";

    if (authHeader?.startsWith("Bearer ")) {
      try {
        const decoded: any = jwt.verify(authHeader.slice(7), JWT_SECRET);
        if (decoded) {
          const userRole = String(decoded.role || "").toLowerCase();
          if (userRole) {
            verifiedRole = userRole;
          }
          const userRoles = userRole.split(",").map(r => r.trim());
          if (userRoles.some(r => ["admin", "administrator", "owner", "co-owner", "staff", "apex", "supervisor", "associate", "apprentice", "coordinator", "coordinator tier tests", "tier test coordinator", "tier test manager", "developer", "developer+", "builder"].includes(r))) {
            isVerifiedStaff = true;
          }
          verifiedUsername = decoded.minecraftUsername || decoded.username || null;
        }
      } catch {}
    }

    // Only assign role from token if we have a verified username — no username = Guest = player always
    const role = (verifiedUsername && verifiedRole) ? verifiedRole : "player";
    let author = (verifiedUsername || String(req.body.author || "Guest")).trim();

    if (!isVerifiedStaff) {
      const lower = author.toLowerCase();
      const isImpersonating = RESERVED_STAFF_NAMES.some(
        (name) => lower === name || lower.startsWith(name + " ") || lower.includes("heronika")
      );
      if (isImpersonating) {
        author = `Guest_${Math.floor(1000 + Math.random() * 9000)}`;
      }
    }

    if (author.length > 30) author = author.slice(0, 30);
    const allowPin = isVerifiedStaff && pinned ? 1 : 0;
    
    // Parse /msg command for DMs
    let recipient: string | null = null;
    let finalMessageText = rawText;
    if (rawText.toLowerCase().startsWith("/msg ")) {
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

    res.status(201).json({ success: true, message: created });

    // Discord Webhook Logic
    if (finalMessageText.toLowerCase().includes("@staff")) {
      const [settings] = await db.select({ webhook: siteSettingsTable.discordWebhookUrl }).from(siteSettingsTable).limit(1);
      if (settings?.webhook) {
        try {
          await fetch(settings.webhook, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              content: null,
              embeds: [
                {
                  title: "New Staff Mention",
                  description: `**${author}** mentioned @staff in the public chat.`,
                  color: 16711680,
                  fields: [{ name: "Message", value: finalMessageText }]
                }
              ],
              username: "Chat Alerts"
            })
          });
        } catch (e) {
          console.error("Failed to execute discord webhook", e);
        }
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

    const authHeader = req.headers.authorization;
    let isVerifiedStaff = false;
    if (authHeader?.startsWith("Bearer ")) {
      try {
        const decoded: any = jwt.verify(authHeader.slice(7), JWT_SECRET);
        if (decoded && ["admin", "owner", "co-owner", "staff", "apex", "administrator", "supervisor", "developer", "developer+", "builder"].includes(String(decoded.role || "").toLowerCase())) {
          isVerifiedStaff = true;
        }
      } catch {}
    }

    const { text, reactions, pinned } = req.body || {};
    const updates: Record<string, any> = {};

    if (text !== undefined) {
      updates.text = String(text).trim().slice(0, 350);
      updates.edited = 1;
    }
    if (reactions !== undefined) {
      updates.reactions = typeof reactions === "string" ? reactions : JSON.stringify(reactions);
    }
    if (pinned !== undefined && isVerifiedStaff) {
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
