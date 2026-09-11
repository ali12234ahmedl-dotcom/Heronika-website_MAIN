import { db } from "../../lib/db/src/index.js";
import { siteSettingsTable } from "../../lib/db/src/schema/index.js";

interface ApplicationNotificationOptions {
  appType: "Staff" | "Builder" | "Developer" | "Ban Appeal" | "Partner Application";
  username: string;
  discordUsername?: string | null;
  status: "accepted" | "rejected" | "pending" | string;
  adminNotes?: string | null;
  reviewerName?: string | null;
}

/**
 * Sends a rich Discord Embed notification whenever an application or appeal is reviewed, accepted, or rejected.
 */
export async function notifyApplicationStatusChange(options: ApplicationNotificationOptions) {
  try {
    const [settings] = await db.select().from(siteSettingsTable).limit(1);
    const webhookUrl = (settings as any)?.discordWebhookUrl || (settings as any)?.discord_webhook_url;
    const botToken = settings?.discordBotToken;
    const serverName = settings?.serverName || "HERONIKA NETWORK";

    if (!webhookUrl && !botToken) {
      console.log("[Discord Sync] Skipping notification — no Webhook URL or Bot Token configured.");
      return;
    }

    const isAccepted = options.status.toLowerCase() === "accepted";
    const isRejected = options.status.toLowerCase() === "rejected" || options.status.toLowerCase() === "denied";

    const color = isAccepted ? 0x22c55e : isRejected ? 0xef4444 : 0xf59e0b;
    const statusEmoji = isAccepted ? "🟢 Accepted" : isRejected ? "🔴 Denied / Rejected" : "💬 Review Note Added";

    const fields: Array<{ name: string; value: string; inline?: boolean }> = [
      { name: "Applicant", value: options.username, inline: true },
      { name: "Discord", value: options.discordUsername || "N/A", inline: true },
      { name: "New Status", value: statusEmoji, inline: true },
    ];

    if (options.adminNotes && options.adminNotes.trim()) {
      fields.push({
        name: "Review Note / Response",
        value: options.adminNotes.trim(),
        inline: false,
      });
    }

    const embed = {
      title: `Application Status Updated: ${options.appType}`,
      description: `The status for **${options.username}**'s ${options.appType} has been updated on the ${serverName} admin dashboard.`,
      color,
      fields,
      footer: {
        text: `${serverName} • Reviewed by ${options.reviewerName || "Staff Admin"}`,
      },
      timestamp: new Date().toISOString(),
    };

    const payload = {
      username: `${serverName} Bot`,
      avatar_url: settings?.logoUrl || undefined,
      embeds: [embed],
    };

    // 1. Send via Webhook URL if configured
    if (webhookUrl && webhookUrl.startsWith("http")) {
      await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      }).catch(err => console.error("[Discord Webhook Error]:", err));
    }

    // 2. If Discord bot token is configured and channel ID is set, send to channel via Discord API
    if (botToken && settings?.discordChannelId) {
      await fetch(`https://discord.com/api/v10/channels/${settings.discordChannelId}/messages`, {
        method: "POST",
        headers: {
          Authorization: `Bot ${botToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ embeds: [embed] }),
      }).catch(err => console.error("[Discord Bot API Error]:", err));
    }
  } catch (err) {
    console.error("[Discord Notification Error]:", err);
  }
}
