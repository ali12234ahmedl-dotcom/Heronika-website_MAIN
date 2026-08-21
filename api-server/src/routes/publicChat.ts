import { Router } from "express";
import { db } from "../../lib/db/src/index.js";
import { publicChatMessagesTable } from "../../lib/db/src/schema/index.js";
import { desc, sql, and, eq } from "drizzle-orm";

const router = Router();
const SEVEN_DAYS_SECONDS = 7 * 24 * 60 * 60;

router.get("/", async (req, res) => {
  try {
    const query = typeof req.query.query === "string" ? req.query.query.trim() : "";
    const cutoffSeconds = Math.floor(Date.now() / 1000) - SEVEN_DAYS_SECONDS;

    // Auto-delete messages older than 7 days
    try {
      await db
        .delete(publicChatMessagesTable)
        .where(sql`${publicChatMessagesTable.createdAt} < ${cutoffSeconds}`);
    } catch {}

    let builder = db
      .select()
      .from(publicChatMessagesTable)
      .where(sql`${publicChatMessagesTable.createdAt} >= ${cutoffSeconds}`);

    if (query) {
      const normalized = `%${query.toLowerCase()}%`;
      builder = builder.where(
        and(
          sql`${publicChatMessagesTable.createdAt} >= ${cutoffSeconds}`,
          sql`(LOWER(${publicChatMessagesTable.author}) LIKE ${normalized}
            OR LOWER(${publicChatMessagesTable.role}) LIKE ${normalized}
            OR LOWER(${publicChatMessagesTable.text}) LIKE ${normalized})`
        )
      );
    }

    const rows = await builder.orderBy(desc(publicChatMessagesTable.createdAt)).limit(100);
    res.json(rows.reverse());
  } catch (err) {
    console.error("Failed to fetch chat messages:", err);
    res.status(500).json({ error: "Failed to fetch chat messages" });
  }
});

router.post("/", async (req, res) => {
  try {
    const {
      author = "Guest",
      role = "player",
      text,
      replyTo,
      reactions,
      pinned = 0,
      attachment,
    } = req.body || {};

    const trimmedText = String(text || "").trim();
    if (!trimmedText && !attachment) {
      res.status(400).json({ error: "Message text or attachment required" });
      return;
    }

    const cutoffSeconds = Math.floor(Date.now() / 1000) - SEVEN_DAYS_SECONDS;

    // Purge old messages
    try {
      await db
        .delete(publicChatMessagesTable)
        .where(sql`${publicChatMessagesTable.createdAt} < ${cutoffSeconds}`);
    } catch {}

    const [created] = await db
      .insert(publicChatMessagesTable)
      .values({
        author: String(author || "Guest").trim() || "Guest",
        role: String(role || "player").trim() || "player",
        text: trimmedText,
        replyTo: replyTo ? JSON.stringify(replyTo) : null,
        reactions: reactions ? JSON.stringify(reactions) : null,
        pinned: pinned ? 1 : 0,
        attachment: attachment ? (typeof attachment === "string" ? attachment : JSON.stringify(attachment)) : null,
        edited: 0,
        createdAt: new Date(),
      })
      .returning();

    res.status(201).json({ success: true, message: created });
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

    const { text, reactions, pinned } = req.body || {};
    const updates: Record<string, any> = {};

    if (text !== undefined) {
      updates.text = String(text).trim();
      updates.edited = 1;
    }
    if (reactions !== undefined) {
      updates.reactions = typeof reactions === "string" ? reactions : JSON.stringify(reactions);
    }
    if (pinned !== undefined) {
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
