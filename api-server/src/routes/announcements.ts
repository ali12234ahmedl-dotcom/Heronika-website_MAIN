import { Router } from "express";
import { db } from "../../lib/db/src/index.js";
import { announcementsTable, playersTable } from "../../lib/db/src/schema/index.js";
import { eq, desc, sql, and, isNotNull } from "drizzle-orm";
import { requireAuth, requireOwner } from "../middlewares/auth.js";
import type { Request } from "express";
import type { AdminPayload } from "../middlewares/auth.js";

const router = Router();

type AuthRequest = Request & { admin?: AdminPayload };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function sendAnnouncementBroadcast(
  announcement: { title: string; body: string; type?: string; authorName?: string },
  recipients: { email: string; username?: string }[]
): Promise<{ sent: number; failed: number }> {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL;
  if (!apiKey || !senderEmail || recipients.length === 0) {
    return { sent: 0, failed: 0 };
  }
  const senderName = process.env.BREVO_SENDER_NAME || "HERONIKA Network";
  const typeLabel = (announcement.type || "announcement").toUpperCase();
  const safeTitle = (announcement.title || "").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const formattedBody = (announcement.body || "")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\n\n/g, "</p><p style=\"margin:0 0 16px;color:#d1d5db;line-height:1.7;font-size:15px;\">")
    .replace(/\n/g, "<br/>");

  const badgeColor =
    announcement.type === "event" ? "#ec4899" :
    announcement.type === "maintenance" ? "#f59e0b" :
    announcement.type === "update" ? "#3b82f6" : "#a855f7";

  const htmlContent = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin:0;padding:0;background-color:#090a0f;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#f3f4f6;">
  <div style="background-color:#090a0f;padding:40px 16px;">
    <div style="max-width:600px;margin:0 auto;background:#13151f;border:1px solid #232738;border-radius:18px;overflow:hidden;box-shadow:0 20px 40px rgba(0,0,0,0.5);">
      <div style="background:linear-gradient(90deg,#8b5cf6,#ec4899,#f59e0b);height:6px;width:100%;"></div>
      <div style="padding:32px 32px 20px;text-align:center;border-bottom:1px solid #1e2230;">
        <div style="font-size:24px;font-weight:900;letter-spacing:2px;color:#ffffff;text-transform:uppercase;">
          HERONIKA <span style="color:#a855f7;">NETWORK</span>
        </div>
        <div style="margin-top:6px;font-size:13px;color:#9ca3af;letter-spacing:1px;">
          OFFICIAL NETWORK ANNOUNCEMENT
        </div>
      </div>
      <div style="padding:32px;">
        <div style="margin-bottom:16px;">
          <span style="display:inline-block;padding:4px 12px;border-radius:20px;background:${badgeColor}22;border:1px solid ${badgeColor}66;color:${badgeColor};font-size:12px;font-weight:700;letter-spacing:1px;text-transform:uppercase;">
            ${typeLabel}
          </span>
          <span style="color:#6b7280;font-size:13px;margin-left:10px;">
            by <strong style="color:#e5e7eb;">${(announcement.authorName || "Staff").replace(/</g, "&lt;")}</strong>
          </span>
        </div>
        <h1 style="margin:0 0 20px;font-size:22px;font-weight:800;color:#ffffff;line-height:1.4;">
          ${safeTitle}
        </h1>
        <div style="background:#0c0d14;border:1px solid #1e2230;border-radius:12px;padding:22px;margin-bottom:28px;">
          <p style="margin:0 0 16px;color:#d1d5db;line-height:1.7;font-size:15px;">
            ${formattedBody}
          </p>
        </div>
        <div style="text-align:center;padding:20px 0 10px;">
          <a href="https://heronika.net" target="_blank" style="display:inline-block;padding:14px 32px;background:linear-gradient(135deg,#7c3aed,#a855f7);color:#ffffff;text-decoration:none;font-weight:bold;font-size:15px;border-radius:10px;box-shadow:0 4px 15px rgba(124,58,237,0.4);">
            Visit Website & Dashboard
          </a>
          <div style="margin-top:14px;color:#9ca3af;font-size:13px;">
            Minecraft Server IP: <strong style="color:#f59e0b;font-family:monospace;font-size:14px;">play.heronika.net</strong>
          </div>
        </div>
      </div>
      <div style="background:#0c0d14;padding:24px 32px;border-top:1px solid #1e2230;text-align:center;">
        <p style="margin:0 0 6px;color:#6b7280;font-size:12px;">
          You received this email because you have a registered account on HERONIKA Network.
        </p>
        <p style="margin:0;color:#4b5563;font-size:11px;">
          &copy; ${new Date().getFullYear()} HERONIKA Network. All rights reserved.
        </p>
      </div>
    </div>
  </div>
</body>
</html>`;

  const chunkSize = 50;
  let sentCount = 0;
  let failCount = 0;

  for (let i = 0; i < recipients.length; i += chunkSize) {
    const chunk = recipients.slice(i, i + chunkSize);
    const bccList = chunk.map((r) => ({
      email: r.email.trim(),
      name: (r.username || r.email).trim(),
    }));

    try {
      const res = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
          "api-key": apiKey,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          sender: { name: senderName, email: senderEmail },
          to: [{ email: senderEmail, name: senderName }],
          bcc: bccList,
          subject: `[HERONIKA] ${announcement.title}`,
          htmlContent,
        }),
      });

      if (res.ok || res.status === 201) {
        sentCount += chunk.length;
      } else {
        failCount += chunk.length;
      }
    } catch {
      failCount += chunk.length;
    }
  }

  return { sent: sentCount, failed: failCount };
}

router.get("/", async (_req, res) => {
  try {
    const items = await db
      .select()
      .from(announcementsTable)
      .orderBy(desc(announcementsTable.pinned), desc(announcementsTable.createdAt));
    res.json(items);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch announcements" });
  }
});

router.post("/", requireAuth, requireOwner, async (req: AuthRequest, res) => {
  try {
    const { title, body, type = "update", pinned = false, notifyEmail = true } = req.body;
    if (!title || !body) {
      res.status(400).json({ error: "title and body are required" });
      return;
    }
    const admin = req.admin!;
    const [created] = await db
      .insert(announcementsTable)
      .values({
        title,
        body,
        type,
        pinned,
        authorId: admin.id,
        authorName: admin.username,
        authorRole: admin.role,
      })
      .returning();

    let emailStats = { sent: 0, failed: 0 };
    if (notifyEmail !== false) {
      try {
        const usersWithEmail = await db
          .select({ email: playersTable.email, username: playersTable.username })
          .from(playersTable)
          .where(
            and(
              sql`${playersTable.email} IS NOT NULL`,
              sql`length(trim(${playersTable.email})) > 3`,
              sql`lower(${playersTable.email}) LIKE '%@%'`
            )
          );

        const seen = new Set<string>();
        const uniqueRecipients = usersWithEmail.filter((u) => {
          const em = (u.email || "").trim().toLowerCase();
          if (!em || !EMAIL_RE.test(em) || seen.has(em)) return false;
          seen.add(em);
          return true;
        });

        if (uniqueRecipients.length > 0) {
          emailStats = await sendAnnouncementBroadcast(
            {
              title: created.title,
              body: created.body,
              type: created.type,
              authorName: created.authorName,
            },
            uniqueRecipients
          );
        }
      } catch (err) {
        console.error("Failed to broadcast announcement email on create:", err);
      }
    }

    res.status(201).json({ ...created, emailStats });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to create announcement" });
  }
});

router.post("/:id/broadcast", requireAuth, requireOwner, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const [announcement] = await db.select().from(announcementsTable).where(eq(announcementsTable.id, id)).limit(1);
    if (!announcement) {
      res.status(404).json({ error: "Announcement not found" });
      return;
    }

    const usersWithEmail = await db
      .select({ email: playersTable.email, username: playersTable.username })
      .from(playersTable)
      .where(
        and(
          sql`${playersTable.email} IS NOT NULL`,
          sql`length(trim(${playersTable.email})) > 3`,
          sql`lower(${playersTable.email}) LIKE '%@%'`
        )
      );

    const seen = new Set<string>();
    const uniqueRecipients = usersWithEmail.filter((u) => {
      const em = (u.email || "").trim().toLowerCase();
      if (!em || !EMAIL_RE.test(em) || seen.has(em)) return false;
      seen.add(em);
      return true;
    });

    if (uniqueRecipients.length === 0) {
      res.json({ ok: true, message: "No registered users with valid email addresses found.", sent: 0, failed: 0 });
      return;
    }

    const emailStats = await sendAnnouncementBroadcast(
      {
        title: announcement.title,
        body: announcement.body,
        type: announcement.type,
        authorName: announcement.authorName,
      },
      uniqueRecipients
    );

    res.json({ ok: true, ...emailStats, totalRecipients: uniqueRecipients.length });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to broadcast announcement" });
  }
});

router.patch("/:id", requireAuth, requireOwner, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const { title, body, type, pinned } = req.body;
    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (title !== undefined) updates.title = title;
    if (body !== undefined) updates.body = body;
    if (type !== undefined) updates.type = type;
    if (pinned !== undefined) updates.pinned = pinned;

    const [updated] = await db
      .update(announcementsTable)
      .set(updates)
      .where(eq(announcementsTable.id, id))
      .returning();

    if (!updated) { res.status(404).json({ error: "Not found" }); return; }
    res.json(updated);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update" });
  }
});

router.delete("/:id", requireAuth, requireOwner, async (_req, res) => {
  try {
    const id = Number(_req.params.id);
    await db.delete(announcementsTable).where(eq(announcementsTable.id, id));
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete" });
  }
});

export default router;
