import { Router } from "express";
import { db } from "../../lib/db/src/index.js";
import { siteSettingsTable } from "../../lib/db/src/schema/index.js";
import { eq, desc } from "drizzle-orm";
import { requireAuth, requireOwner } from "../middlewares/auth.js";
import type { AdminPayload } from "../middlewares/auth.js";
import type { Request } from "express";
import nodemailer from "nodemailer";

type AuthReq = Request & { admin?: AdminPayload };

const router = Router();

const DEFAULTS = {
  serverName: "SERVER NAME",
  serverIp: "servername.net",
  discordUrl: "https://discord.gg/servername",
  discordWebhookUrl: "",
  discordBotToken: "",
  discordGuildId: "",
  discordChannelId: "",
  discordStaffRoleId: "",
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
  smtpHost: "",
  smtpPort: "587",
  smtpUser: "",
  smtpPass: "",
  smtpFrom: "",
};

router.get("/", async (_req, res) => {
  try {
    const [row] = await db.select().from(siteSettingsTable).limit(1);
    res.json(row ?? DEFAULTS);
  } catch (err) {
    console.error(err);
    res.json(DEFAULTS);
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
      smtpHost, smtpPort, smtpUser, smtpPass, smtpFrom,
    } = req.body;
    const updates: Record<string, unknown> = {};
    if (serverName?.trim()) updates.serverName = serverName.trim();
    if (serverIp?.trim()) updates.serverIp = serverIp.trim();
    if (discordUrl !== undefined) updates.discordUrl = discordUrl.trim();
    if (discordWebhookUrl !== undefined) updates.discordWebhookUrl = discordWebhookUrl.trim();
    if (discordBotToken !== undefined) updates.discordBotToken = discordBotToken.trim();
    if (discordGuildId !== undefined) updates.discordGuildId = discordGuildId.trim();
    if (discordChannelId !== undefined) updates.discordChannelId = discordChannelId.trim();
    if (discordStaffRoleId !== undefined) updates.discordStaffRoleId = discordStaffRoleId.trim();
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
    if (smtpHost !== undefined) updates.smtpHost = smtpHost.trim();
    if (smtpPort !== undefined) updates.smtpPort = smtpPort.toString().trim();
    if (smtpUser !== undefined) updates.smtpUser = smtpUser.trim();
    if (smtpPass !== undefined) updates.smtpPass = smtpPass.trim();
    if (smtpFrom !== undefined) updates.smtpFrom = smtpFrom.trim();
    if (req.body.roleColors !== undefined) {
      updates.roleColors = typeof req.body.roleColors === "object" ? JSON.stringify(req.body.roleColors) : req.body.roleColors;
    }

    const [existing] = await db.select().from(siteSettingsTable).limit(1);
    // Remove discordWebhookUrl from Drizzle update (handled via raw SQL below)
    const { discordWebhookUrl: _dwh, ...drizzleUpdates } = updates as any;
    let result;
    if (existing) {
      [result] = await db.update(siteSettingsTable).set({ ...drizzleUpdates, updatedAt: new Date() }).returning();
    } else {
      [result] = await db.insert(siteSettingsTable).values({ ...DEFAULTS, ...drizzleUpdates }).returning();
    }

    // Save discordWebhookUrl via raw SQL (column may be new, won't crash if not yet migrated)
    if (discordWebhookUrl !== undefined && result?.id) {
      try {
        const { pool } = await import("../../lib/db/src/index.js");
        await pool.query("UPDATE site_settings SET discord_webhook_url = $1 WHERE id = $2", [discordWebhookUrl.trim(), result.id]);
        result = { ...result, discordWebhookUrl: discordWebhookUrl.trim() };
      } catch { /* column not migrated yet */ }
    }

    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update settings" });
  }
});

// Test Discord webhook — fires a test embed to confirm the URL works
router.post("/test-webhook", requireAuth, requireOwner, async (_req, res) => {
  try {
    const { pool } = await import("../../lib/db/src/index.js");

    // Ensure column exists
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


// Test SMTP email — fires a test email to verify settings
router.post("/test-email", requireAuth, requireOwner, async (req: AuthReq, res) => {
  try {
    const { pool } = await import("../../lib/db/src/index.js");
    const result = await pool.query("SELECT smtp_host, smtp_port, smtp_user, smtp_pass, smtp_from, server_name FROM site_settings LIMIT 1");
    const s = result.rows[0];

    if (!s?.smtp_host || !s?.smtp_user || !s?.smtp_pass) {
      res.status(400).json({ error: "SMTP settings are not configured yet. Fill in all fields and save first." });
      return;
    }

    const toAddress: string = req.body?.to || s.smtp_user;
    const transporter = nodemailer.createTransport({
      host: s.smtp_host,
      port: parseInt(s.smtp_port ?? "587"),
      secure: parseInt(s.smtp_port ?? "587") === 465,
      auth: { user: s.smtp_user, pass: s.smtp_pass },
      tls: { rejectUnauthorized: false },
    });

    await transporter.sendMail({
      from: `"${s.server_name || "HERONIKA NETWORK"}" <${s.smtp_from || s.smtp_user}>`,
      to: toAddress,
      subject: `✅ Test Email — ${s.server_name || "HERONIKA NETWORK"} Panel`,
      html: `<div style="font-family:sans-serif;padding:24px;background:#0f0f0f;color:#e5e7eb;border-radius:12px;">
        <h2 style="color:#a78bfa;">✅ Email is working!</h2>
        <p>Your SMTP settings are configured correctly on the ${s.server_name || "HERONIKA NETWORK"} admin panel.</p>
        <p style="color:#6b7280;font-size:12px;">Sent at ${new Date().toISOString()}</p>
      </div>`,
    });

    res.json({ ok: true, message: `Test email sent to ${toAddress}. Check your inbox!` });
  } catch (err: any) {
    console.error("Test email error:", err);
    res.status(500).json({ error: err?.message || "Failed to send test email. Check your SMTP credentials." });
  }
});

export default router;
