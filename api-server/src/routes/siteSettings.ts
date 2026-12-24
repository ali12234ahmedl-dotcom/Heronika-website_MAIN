import { Router } from "express";
import { db } from "../../lib/db/src/index.js";
import { siteSettingsTable } from "../../lib/db/src/schema/index.js";
import { requireAuth, requireOwner } from "../middlewares/auth.js";
import type { AdminPayload } from "../middlewares/auth.js";
import type { Request } from "express";

type AuthReq = Request & { admin?: AdminPayload };

const router = Router();

const DEFAULTS = {
  serverName: "SERVER NAME",
  serverIp: "servername.net",
  discordUrl: "https://discord.gg/servername",
  primaryColor: "0 84% 60%",
  secondaryColor: "25 95% 53%",
  bannerEnabled: false,
  bannerText: "",
  bannerColor: "primary",
  bannerLink: "",
  maintenanceMode: false,
  maintenanceMessage: "We are performing scheduled maintenance.",
  maintenanceSubtitle: "We'll be back shortly. Follow our Discord for live updates.",
  faviconUrl: "",
  logoUrl: "",
  tickerText: "",
  partnerAppsOpen: false,
  staffAppsOpen: false,
  builderAppsOpen: false,
  developerAppsOpen: false,
  banAppealsOpen: false,
};

function pickPublicSettings(row: Record<string, any> | null | undefined) {
  const src = row ?? DEFAULTS;
  let roleColors: Record<string, unknown> = {};
  if (src.roleColors) {
    try {
      roleColors = typeof src.roleColors === "string" ? JSON.parse(src.roleColors) : src.roleColors;
    } catch {
      roleColors = {};
    }
  }
  return {
    serverName: src.serverName ?? DEFAULTS.serverName,
    serverIp: src.serverIp ?? DEFAULTS.serverIp,
    discordUrl: src.discordUrl ?? DEFAULTS.discordUrl,
    primaryColor: src.primaryColor ?? DEFAULTS.primaryColor,
    secondaryColor: src.secondaryColor ?? DEFAULTS.secondaryColor,
    bannerEnabled: Boolean(src.bannerEnabled),
    bannerText: src.bannerText ?? "",
    bannerColor: src.bannerColor ?? "primary",
    bannerLink: src.bannerLink ?? "",
    maintenanceMode: Boolean(src.maintenanceMode),
    maintenanceMessage: src.maintenanceMessage ?? DEFAULTS.maintenanceMessage,
    maintenanceSubtitle: src.maintenanceSubtitle ?? DEFAULTS.maintenanceSubtitle,
    faviconUrl: src.faviconUrl ?? "",
    logoUrl: src.logoUrl ?? "",
    tickerText: src.tickerText ?? "",
    partnerAppsOpen: Boolean(src.partnerAppsOpen),
    staffAppsOpen: Boolean(src.staffAppsOpen),
    builderAppsOpen: Boolean(src.builderAppsOpen),
    developerAppsOpen: Boolean(src.developerAppsOpen),
    banAppealsOpen: Boolean(src.banAppealsOpen),
    roleColors,
    updatedAt: src.updatedAt ?? null,
  };
}

router.get("/", async (_req, res) => {
  try {
    const [row] = await db.select().from(siteSettingsTable).limit(1);
    res.json(pickPublicSettings(row));
  } catch (err) {
    console.error(err);
    res.json(pickPublicSettings(DEFAULTS));
  }
});

router.get("/admin", requireAuth, requireOwner, async (_req, res) => {
  try {
    const [row] = await db.select().from(siteSettingsTable).limit(1);
    res.json({
      ...pickPublicSettings(row),
      hasDiscordWebhookUrl: Boolean(row?.discordWebhookUrl?.trim()),
      hasDiscordBotToken: Boolean(row?.discordBotToken?.trim()),
      discordGuildId: row?.discordGuildId ?? "",
      discordChannelId: row?.discordChannelId ?? "",
      discordStaffRoleId: row?.discordStaffRoleId ?? "",
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load admin settings" });
  }
});

router.patch("/", requireAuth, requireOwner, async (req: AuthReq, res) => {
  try {
    const {
      serverName, serverIp, discordUrl, primaryColor, secondaryColor,
      bannerEnabled, bannerText, bannerColor, bannerLink,
      maintenanceMode, maintenanceMessage, maintenanceSubtitle,
      faviconUrl, logoUrl, tickerText, partnerAppsOpen,
      discordWebhookUrl, discordBotToken, discordGuildId, discordChannelId, discordStaffRoleId,
      clearDiscordWebhookUrl, clearDiscordBotToken,
    } = req.body;
    const updates: Record<string, unknown> = {};
    if (serverName?.trim()) updates.serverName = serverName.trim();
    if (serverIp?.trim()) updates.serverIp = serverIp.trim();
    if (discordUrl !== undefined) updates.discordUrl = discordUrl.trim();
    if (typeof discordWebhookUrl === "string" && discordWebhookUrl.trim()) {
      updates.discordWebhookUrl = discordWebhookUrl.trim();
    } else if (clearDiscordWebhookUrl === true) {
      updates.discordWebhookUrl = "";
    }
    if (typeof discordBotToken === "string" && discordBotToken.trim()) {
      updates.discordBotToken = discordBotToken.trim();
    } else if (clearDiscordBotToken === true) {
      updates.discordBotToken = "";
    }
    if (typeof discordGuildId === "string" && discordGuildId.trim()) updates.discordGuildId = discordGuildId.trim();
    if (typeof discordChannelId === "string" && discordChannelId.trim()) updates.discordChannelId = discordChannelId.trim();
    if (typeof discordStaffRoleId === "string" && discordStaffRoleId.trim()) updates.discordStaffRoleId = discordStaffRoleId.trim();
    if (primaryColor?.trim()) updates.primaryColor = primaryColor.trim();
    if (secondaryColor?.trim()) updates.secondaryColor = secondaryColor.trim();
    if (bannerEnabled !== undefined) updates.bannerEnabled = bannerEnabled;
    if (bannerText !== undefined) updates.bannerText = bannerText;
    if (bannerColor !== undefined) updates.bannerColor = bannerColor;
    if (bannerLink !== undefined) updates.bannerLink = bannerLink;
    if (maintenanceMode !== undefined) updates.maintenanceMode = maintenanceMode;
    if (maintenanceMessage !== undefined) updates.maintenanceMessage = maintenanceMessage;
    if (maintenanceSubtitle !== undefined) updates.maintenanceSubtitle = maintenanceSubtitle;
    if (faviconUrl !== undefined) updates.faviconUrl = faviconUrl;
    if (logoUrl !== undefined) updates.logoUrl = logoUrl;
    if (tickerText !== undefined) updates.tickerText = tickerText;
    if (partnerAppsOpen !== undefined) updates.partnerAppsOpen = partnerAppsOpen;
    if (req.body.roleColors !== undefined) {
      updates.roleColors = typeof req.body.roleColors === "object" ? JSON.stringify(req.body.roleColors) : req.body.roleColors;
    }

    const [existing] = await db.select().from(siteSettingsTable).limit(1);
    const { discordWebhookUrl: _dwh, ...drizzleUpdates } = updates as any;
    let result;
    if (existing) {
      [result] = await db.update(siteSettingsTable).set({ ...drizzleUpdates, updatedAt: new Date() }).returning();
    } else {
      [result] = await db.insert(siteSettingsTable).values({ ...DEFAULTS, ...drizzleUpdates }).returning();
    }

    if ((typeof discordWebhookUrl === "string" && discordWebhookUrl.trim()) || clearDiscordWebhookUrl === true) {
      if (result?.id) {
        try {
          const { pool } = await import("../../lib/db/src/index.js");
          await pool.query("UPDATE site_settings SET discord_webhook_url = $1 WHERE id = $2", [
            clearDiscordWebhookUrl === true ? "" : discordWebhookUrl.trim(),
            result.id,
          ]);
        } catch { /* column not migrated yet */ }
      }
    }

    res.json({
      ...pickPublicSettings(result),
      hasDiscordWebhookUrl: Boolean(result?.discordWebhookUrl?.trim() || (typeof discordWebhookUrl === "string" && discordWebhookUrl.trim())),
      hasDiscordBotToken: Boolean(result?.discordBotToken?.trim()),
      discordGuildId: result?.discordGuildId ?? "",
      discordChannelId: result?.discordChannelId ?? "",
      discordStaffRoleId: result?.discordStaffRoleId ?? "",
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update settings" });
  }
});

// Test Discord webhook — fires a test embed to confirm the URL works
router.post("/test-webhook", requireAuth, requireOwner, async (_req, res) => {
  try {
    const { pool } = await import("../../lib/db/src/index.js");

    try {
      await pool.query(`ALTER TABLE site_settings ADD COLUMN IF NOT EXISTS discord_webhook_url VARCHAR(500) DEFAULT ''`);
    } catch {}

    const result = await pool.query("SELECT discord_webhook_url FROM site_settings LIMIT 1");
    const webhookUrl = result.rows[0]?.discord_webhook_url ?? null;

    if (!webhookUrl) {
      res.status(400).json({ error: "No Discord Webhook URL saved. Please save the URL in Server Settings first." });
      return;
    }

    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        embeds: [{
          title: "✅ Test Alert — Heronika Chat",
          description: "Your Discord webhook is working! Staff alerts will be sent here when someone types `@staff` in the chat.",
          color: 5763719,
          footer: { text: "Heronika Chat Alerts" }
        }],
        username: "Heronika Chat"
      })
    });

    if (!response.ok) {
      const txt = await response.text();
      res.status(400).json({ error: `Discord rejected the webhook: ${txt}` });
      return;
    }

    res.json({ ok: true, message: "Test message sent! Check your Discord channel." });
  } catch (err: any) {
    console.error("Test webhook error:", err);
    res.status(500).json({ error: err?.message || "Failed to send test message" });
  }
});

router.get("/role-colors", async (_req, res) => {
  try {
    const [row] = await db.select({ roleColors: siteSettingsTable.roleColors }).from(siteSettingsTable).limit(1);
    if (!row?.roleColors) return res.json({});
    try {
      res.json(JSON.parse(row.roleColors));
    } catch {
      res.json({});
    }
  } catch (err) {
    console.error(err);
    res.json({});
  }
});

router.put("/role-colors", requireAuth, requireOwner, async (req: AuthReq, res) => {
  try {
    const roleColorsStr = typeof req.body === "object" ? JSON.stringify(req.body) : String(req.body || "{}");
    const [existing] = await db.select().from(siteSettingsTable).limit(1);
    if (existing) {
      await db.update(siteSettingsTable).set({ roleColors: roleColorsStr, updatedAt: new Date() });
    } else {
      await db.insert(siteSettingsTable).values({ ...DEFAULTS, roleColors: roleColorsStr });
    }
    res.json({ ok: true, roleColors: req.body });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update role colors" });
  }
});

export default router;
