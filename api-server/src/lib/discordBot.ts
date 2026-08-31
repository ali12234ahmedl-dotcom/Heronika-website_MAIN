import { Client, GatewayIntentBits, EmbedBuilder } from "discord.js";
import { pool } from "./db/src/index.js";

// Global instance
let discordClient: Client | null = null;
let currentToken: string | null = null;

export async function initDiscordBot() {
  try {
    const { rows } = await pool.query(
      "SELECT discord_bot_token FROM site_settings LIMIT 1"
    );
    const token = rows[0]?.discord_bot_token;

    if (!token) {
      console.log("Discord Bot: No token configured. Skipping initialization.");
      return;
    }

    if (currentToken === token && discordClient?.isReady()) {
      return; // Already initialized with this token
    }

    // Destroy old client if token changed
    if (discordClient) {
      discordClient.destroy();
    }

    currentToken = token;
    discordClient = new Client({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildPresences,
      ],
    });

    discordClient.once("ready", () => {
      console.log(`Discord Bot ready! Logged in as ${discordClient?.user?.tag}`);
    });

    await discordClient.login(token);
  } catch (err) {
    console.error("Discord Bot initialization failed:", err);
  }
}

export async function pingRandomOnlineStaff(authorName: string, messageText: string) {
  try {
    // Refresh bot in case token was added after startup
    await initDiscordBot();

    if (!discordClient || !discordClient.isReady()) {
      console.log("Discord Bot is not ready.");
      return false;
    }

    const { rows } = await pool.query(
      "SELECT discord_guild_id, discord_channel_id, discord_staff_role_id FROM site_settings LIMIT 1"
    );
    const settings = rows[0];

    const guildId = settings?.discord_guild_id;
    const channelId = settings?.discord_channel_id;
    const roleId = settings?.discord_staff_role_id;

    if (!guildId || !channelId || !roleId) {
      console.log("Discord Bot: Missing guild, channel, or role config.");
      return false;
    }

    const guild = discordClient.guilds.cache.get(guildId) || await discordClient.guilds.fetch(guildId).catch(() => null);
    if (!guild) {
      console.log(`Discord Bot: Cannot find guild ${guildId}`);
      return false;
    }

    const channel = guild.channels.cache.get(channelId) || await guild.channels.fetch(channelId).catch(() => null);
    if (!channel || !channel.isTextBased()) {
      console.log(`Discord Bot: Cannot find text channel ${channelId}`);
      return false;
    }

    // Fetch members and their presences to ensure we have the latest
    await guild.members.fetch();

    const staffMembers = guild.members.cache.filter((member) => member.roles.cache.has(roleId));

    // Find online staff (online, idle, or dnd)
    const onlineStaff = staffMembers.filter((member) => 
      member.presence?.status === "online" || 
      member.presence?.status === "idle" || 
      member.presence?.status === "dnd"
    );

    let mentionTarget = `<@&${roleId}>`; // Fallback to role ping
    let isSpecific = false;

    if (onlineStaff.size > 0) {
      // Pick a random online staff member
      const onlineArray = Array.from(onlineStaff.values());
      const randomStaff = onlineArray[Math.floor(Math.random() * onlineArray.length)];
      mentionTarget = `<@${randomStaff.id}>`;
      isSpecific = true;
    }

    const embed = new EmbedBuilder()
      .setTitle("🔔 Staff Assistance Required")
      .setDescription(`**${authorName}** mentioned staff in the public chat.`)
      .setColor(0xed4245)
      .addFields({ name: "Message", value: messageText.slice(0, 1024) })
      .setFooter({ text: "Heronika Chat Alerts" });

    let content = `Hey ${mentionTarget}, a user needs help!`;
    if (!isSpecific) {
        content = `Hey ${mentionTarget}, a user needs help! (No staff were found online)`;
    }

    await channel.send({
      content,
      embeds: [embed]
    });

    return true;
  } catch (err) {
    console.error("Discord Bot: Failed to ping staff", err);
    return false;
  }
}
