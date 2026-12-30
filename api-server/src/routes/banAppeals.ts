import { Router } from "express";
import { pool } from "../../lib/db/src/index.js";
import { requireAuth, requireOwner, requirePermission, isExecutiveStaff } from "../middlewares/auth.js";
import { requirePlayer } from "../middlewares/playerAuth.js";

const router = Router();

const DEFAULT_BAN_FORM_CONFIG = {
  fields: [
    { id: "minecraftUsername", label: "Minecraft Username", type: "text", placeholder: "e.g. Steve", required: true, active: true, core: true },
    { id: "discordUsername", label: "Discord Username", type: "text", placeholder: "e.g. steve#0001", required: true, active: true, core: true },
    { id: "banReason", label: "What were you banned for?", type: "textarea", placeholder: "Describe the reason you were banned...", required: true, active: true, core: true },
    { id: "appealReason", label: "Why should you be unbanned?", type: "textarea", placeholder: "Explain why you think your ban should be lifted...", required: true, active: true, core: true },
    { id: "additionalInfo", label: "Additional Information", type: "textarea", placeholder: "Anything else you would like to add...", required: false, active: true, core: false },
  ],
};

router.get("/form", async (_req, res) => {
  const client = await pool.connect();
  try {
    const { rows } = await client.query("SELECT ban_form_config FROM site_settings LIMIT 1");
    const raw = rows[0]?.ban_form_config;
    if (raw) {
      try { return res.json(JSON.parse(raw)); } catch {}
    }
    res.json(DEFAULT_BAN_FORM_CONFIG);
  } catch { res.json(DEFAULT_BAN_FORM_CONFIG); }
  finally { client.release(); }
});

router.put("/form", requireAuth, requireOwner, async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("UPDATE site_settings SET ban_form_config = $1", [JSON.stringify(req.body)]);
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to save form config." });
  } finally { client.release(); }
});

router.get("/status", async (_req, res) => {
  const client = await pool.connect();
  try {
    const { rows } = await client.query("SELECT ban_appeals_open FROM site_settings LIMIT 1");
    res.json({ open: rows[0]?.ban_appeals_open ?? false });
  } catch { res.json({ open: false }); }
  finally { client.release(); }
});

router.get("/check", requirePlayer, async (req, res) => {
  const player = (req as any).player as { id: number; minecraftUsername: string };
  const client = await pool.connect();
  try {
    const { rows } = await client.query(
      `SELECT id, status, submitted_at FROM ban_appeals
       WHERE (account_id = $1)
          OR (account_id IS NULL AND LOWER(minecraft_username) = LOWER($2))
       ORDER BY submitted_at DESC LIMIT 1`,
      [player.id, player.minecraftUsername]
    );
    if (!rows[0]) return res.json({ found: false });
    res.json({
      found: true,
      status: rows[0].status,
      submittedAt: rows[0].submitted_at,
    });
  } catch { res.status(500).json({ error: "Server error" }); }
  finally { client.release(); }
});

router.post("/", requirePlayer, async (req, res) => {
  const player = (req as any).player as { id: number; minecraftUsername: string };
  const client = await pool.connect();
  try {
    const { rows: cfg } = await client.query("SELECT ban_appeals_open FROM site_settings LIMIT 1");
    if (!cfg[0]?.ban_appeals_open) return res.status(403).json({ error: "Ban appeals are currently closed." });

    const { minecraftUsername, discordUsername, banReason, appealReason, additionalInfo } = req.body;
    if (!minecraftUsername?.trim()) return res.status(400).json({ error: "Minecraft username is required." });
    if (!discordUsername?.trim()) return res.status(400).json({ error: "Discord username is required." });
    if (!banReason?.trim()) return res.status(400).json({ error: "Please describe what you were banned for." });
    if (!appealReason?.trim()) return res.status(400).json({ error: "Please explain why you should be unbanned." });

    const { rows: acct } = await client.query("SELECT minecraft_username FROM players WHERE id = $1 LIMIT 1", [player.id]);
    if (!acct[0]) return res.status(401).json({ error: "Account not found." });
    if (String(acct[0].minecraft_username).trim().toLowerCase() !== minecraftUsername.trim().toLowerCase()) {
      return res.status(403).json({ error: `You can only appeal for your own Minecraft account (${acct[0].minecraft_username}).` });
    }

    const { rows: existing } = await client.query(
      "SELECT status FROM ban_appeals WHERE LOWER(minecraft_username) = LOWER($1) ORDER BY submitted_at DESC LIMIT 1",
      [minecraftUsername.trim()]
    );
    if (existing[0] && existing[0].status !== "rejected") {
      return res.status(409).json({
        error: "An active appeal for this Minecraft username already exists.",
        existingStatus: existing[0].status,
      });
    }

    await client.query(
      `INSERT INTO ban_appeals (account_id, minecraft_username, discord_username, ban_reason, appeal_reason, additional_info)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        player.id,
        minecraftUsername.trim(),
        discordUsername.trim(),
        banReason.trim(),
        appealReason.trim(),
        additionalInfo?.trim() || "",
      ]
    );

    // Send Discord webhook notification
    try {
      const { rows: settingsRows } = await client.query("SELECT server_name, logo_url, discord_webhook_url FROM site_settings LIMIT 1");
      const webhookUrl = settingsRows[0]?.discord_webhook_url?.trim() || process.env.DISCORD_WEBHOOK_URL;
      if (webhookUrl) {
        fetch(webhookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: `${settingsRows[0]?.server_name || "Heronika"} Appeals`,
            avatar_url: settingsRows[0]?.logo_url || undefined,
            embeds: [{
              title: "⚖️ New Ban Appeal Submitted",
              color: 0xED4245,
              thumbnail: { url: `https://crafatar.com/avatars/${encodeURIComponent(minecraftUsername.trim())}?overlay` },
              fields: [
                { name: "👤 Minecraft IGN", value: `\`${minecraftUsername.trim()}\``, inline: true },
                { name: "💬 Discord Tag", value: discordUsername.trim() || "Not provided", inline: true },
                { name: "🔨 Ban Reason", value: banReason.trim() || "None specified" },
                { name: "📝 Appeal Statement", value: appealReason.trim() || "None specified" },
                { name: "ℹ️ Additional Info", value: additionalInfo?.trim() || "None" },
              ],
              timestamp: new Date().toISOString(),
              footer: { text: "Heronika Ban Appeals" },
            }],
          }),
        }).catch(() => {});
      }
    } catch {}

    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to submit appeal." });
  } finally { client.release(); }
});

router.get("/", requireAuth, requirePermission("manage_ban_appeals"), async (_req, res) => {
  const client = await pool.connect();
  try {
    const { rows } = await client.query("SELECT * FROM ban_appeals ORDER BY submitted_at DESC");
    res.json(rows);
  } finally { client.release(); }
});

router.patch("/:id", requireAuth, requirePermission("manage_ban_appeals"), async (req, res) => {
  const client = await pool.connect();
  try {
    const { status, adminNotes } = req.body;
    const { rows } = await client.query(
      `UPDATE ban_appeals SET
        status = CASE WHEN $1::text IS NOT NULL THEN $1 ELSE status END,
        admin_notes = CASE WHEN $2::text IS NOT NULL THEN $2 ELSE admin_notes END
       WHERE id = $3 RETURNING *`,
      [status ?? null, adminNotes ?? null, req.params.id]
    );

    if (rows[0] && status) {
      try {
        const { rows: settingsRows } = await client.query("SELECT server_name, logo_url, discord_webhook_url FROM site_settings LIMIT 1");
        const webhookUrl = settingsRows[0]?.discord_webhook_url?.trim() || process.env.DISCORD_WEBHOOK_URL;
        if (webhookUrl) {
          const isApproved = status === "accepted" || status === "approved";
          const isRejected = status === "rejected";
          const statusTitle = isApproved ? "✅ Ban Appeal Approved" : isRejected ? "❌ Ban Appeal Rejected" : "🔄 Ban Appeal Status Updated";
          const statusColor = isApproved ? 0x57F287 : isRejected ? 0xED4245 : 0xFEE75C;

          fetch(webhookUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              username: `${settingsRows[0]?.server_name || "Heronika"} Appeals`,
              avatar_url: settingsRows[0]?.logo_url || undefined,
              embeds: [{
                title: statusTitle,
                color: statusColor,
                thumbnail: { url: `https://crafatar.com/avatars/${encodeURIComponent(rows[0].minecraft_username || "")}?overlay` },
                fields: [
                  { name: "👤 Player IGN", value: `\`${rows[0].minecraft_username || ""}\``, inline: true },
                  { name: "📋 Decision", value: `**${String(rows[0].status).toUpperCase()}**`, inline: true },
                  { name: "🛡️ Handled By", value: (req as any).user?.username || "Staff", inline: true },
                  { name: "📝 Admin Notes", value: rows[0].admin_notes || "No notes provided" },
                ],
                timestamp: new Date().toISOString(),
                footer: { text: "Heronika Ban Appeals" },
              }],
            }),
          }).catch(() => {});
        }
      } catch {}
    }

    res.json(rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update." });
  } finally { client.release(); }
});

router.post("/toggle", requireAuth, (req, res, next) => {
  const admin = (req as any).admin;
  if (!admin) return res.status(401).json({ error: "Unauthorized" });
  if (isExecutiveStaff(admin.role)) return next();
  const perms = Array.isArray(admin.permissions) ? admin.permissions : [];
  if (perms.includes("manage_ban_appeals") || perms.includes("manage_appeals") || perms.includes("*")) return next();
  return requireOwner(req, res, next);
}, async (req, res) => {
  const client = await pool.connect();
  try {
    const { open } = req.body;
    await client.query("UPDATE site_settings SET ban_appeals_open = $1", [!!open]);
    res.json({ ok: true, open: !!open });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to toggle." });
  } finally { client.release(); }
});

router.delete("/:id", requireAuth, requirePermission("manage_ban_appeals"), async (req, res) => {
  const client = await pool.connect();
  try {
    const { rows } = await client.query("DELETE FROM ban_appeals WHERE id = $1 RETURNING *", [req.params.id]);
    if (!rows[0]) return res.status(404).json({ error: "Appeal not found" });
    res.json({ success: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete appeal." });
  } finally { client.release(); }
});

export default router;
