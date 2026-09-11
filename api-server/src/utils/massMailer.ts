import { pool } from "../../lib/db/src/index.js";
import nodemailer from "nodemailer";

interface AnnouncementEmailOptions {
  title: string;
  body: string;
  type?: string;
  authorName?: string;
}

/**
 * Sends announcement emails to all registered player users asynchronously.
 * SMTP settings are read from site_settings: smtp_host, smtp_port, smtp_user, smtp_pass, smtp_from.
 */
export async function sendMassAnnouncementEmail(options: AnnouncementEmailOptions) {
  // Execute asynchronously in background so the POST response isn't blocked
  setTimeout(async () => {
    try {
      const client = await pool.connect();
      let settings: any = {};
      let recipients: { email: string; username: string }[] = [];
      try {
        const { rows: settingsRows } = await client.query("SELECT * FROM site_settings LIMIT 1");
        settings = settingsRows[0] ?? {};

        const { rows: playerRows } = await client.query(
          "SELECT email, username FROM players WHERE email IS NOT NULL AND email LIKE '%@%'"
        );
        recipients = playerRows;
      } finally {
        client.release();
      }

      const serverName = settings.server_name || "HERONIKA NETWORK";
      const smtpHost = settings.smtp_host;
      const smtpPort = parseInt(settings.smtp_port ?? "587");
      const smtpUser = settings.smtp_user;
      const smtpPass = settings.smtp_pass;
      const smtpFrom = settings.smtp_from || smtpUser;

      if (!smtpHost || !smtpUser || !smtpPass) {
        console.log("[Mass Mailer] Skipping — no SMTP credentials configured in site settings.");
        return;
      }

      if (recipients.length === 0) {
        console.log("[Mass Mailer] No registered user emails found to notify.");
        return;
      }

      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: { user: smtpUser, pass: smtpPass },
        tls: { rejectUnauthorized: false },
      });

      const typeEmoji: Record<string, string> = {
        update: "📢",
        event: "🎉",
        maintenance: "🔧",
        urgent: "🚨",
        news: "📰",
      };
      const emoji = typeEmoji[options.type ?? "update"] ?? "📢";
      const announcementType = (options.type ?? "update").charAt(0).toUpperCase() + (options.type ?? "update").slice(1);

      const htmlBody = `
<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>${serverName} Announcement</title>
</head>
<body style="margin:0;padding:0;background:#0f0f0f;font-family:'Segoe UI',Arial,sans-serif;color:#e5e7eb;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#0f0f0f;padding:32px 0;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="background:#1a1a2e;border-radius:12px;overflow:hidden;border:1px solid rgba(255,255,255,0.08);">
        <!-- Header -->
        <tr><td style="background:linear-gradient(135deg,#6d28d9,#7c3aed);padding:28px 32px;text-align:center;">
          <p style="margin:0;font-size:13px;color:rgba(255,255,255,0.7);letter-spacing:1px;text-transform:uppercase;">${serverName}</p>
          <h1 style="margin:8px 0 0;font-size:22px;color:#fff;font-weight:700;">${emoji} ${announcementType} Announcement</h1>
        </td></tr>
        <!-- Body -->
        <tr><td style="padding:32px;">
          <h2 style="margin:0 0 16px;font-size:20px;color:#fff;">${options.title}</h2>
          <div style="font-size:15px;line-height:1.7;color:#d1d5db;white-space:pre-wrap;">${options.body}</div>
          <hr style="border:none;border-top:1px solid rgba(255,255,255,0.08);margin:28px 0;">
          <p style="margin:0;font-size:13px;color:#6b7280;">Posted by <strong style="color:#a78bfa;">${options.authorName ?? "Staff"}</strong> on the ${serverName} team.</p>
        </td></tr>
        <!-- Footer -->
        <tr><td style="background:rgba(0,0,0,0.3);padding:20px 32px;text-align:center;">
          <p style="margin:0;font-size:12px;color:#6b7280;">You're receiving this because you registered on ${serverName}.<br>
          To stop emails, contact staff on Discord.</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

      console.log(`[Mass Mailer] Sending announcement "${options.title}" to ${recipients.length} player(s)...`);

      const sendResults = await Promise.allSettled(
        recipients.map(r =>
          transporter.sendMail({
            from: `"${serverName}" <${smtpFrom}>`,
            to: r.email,
            subject: `${emoji} [${serverName}] ${options.title}`,
            html: htmlBody,
          })
        )
      );

      const succeeded = sendResults.filter(r => r.status === "fulfilled").length;
      const failed = sendResults.filter(r => r.status === "rejected").length;
      console.log(`[Mass Mailer] Done. Sent: ${succeeded}, Failed: ${failed}`);
    } catch (err) {
      console.error("[Mass Mailer Error]:", err);
    }
  }, 100);
}
