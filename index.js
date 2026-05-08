// index.js — Ticket Bot v2
require("dotenv").config();
const {
  Client,
  GatewayIntentBits,
  Partials,
  MessageFlags,
} = require("discord.js");

const config       = require("./config");
const db           = require("./database/db");
const commands     = require("./commands/index");
const handleButton = require("./handlers/buttonHandler");
const handleSelect = require("./handlers/selectMenuHandler");

// ─── Client ───────────────────────────────────────────────────────────────────
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.DirectMessages,
  ],
  partials: [Partials.Channel, Partials.Message],
});

// ─── Ready ────────────────────────────────────────────────────────────────────
client.once("clientReady", () => {
  console.log(`✅ Ticket Bot v2 ready — logged in as ${client.user.tag}`);
  console.log(`📋 Loaded commands: ${Object.keys(commands).join(", ")}`);
  client.user.setActivity("🎫 /panel to get help", { type: 3 });

  if (config.autoCloseHours > 0) {
    setInterval(() => runAutoClose(client), 15 * 60 * 1000);
  }
});

// ─── Message activity tracker ─────────────────────────────────────────────────
client.on("messageCreate", (message) => {
  if (message.author.bot || !message.guild) return;
  const ticket = db.getTicket.get(message.channelId);
  if (ticket && ticket.status === "open") {
    db.updateActivity.run(Date.now(), message.channelId);
  }
});

// ─── Interactions ─────────────────────────────────────────────────────────────
client.on("interactionCreate", async (interaction) => {
  console.log(
    "▶ Interaction:",
    interaction.type,
    interaction.commandName ?? interaction.customId ?? "(no id)"
  );

  try {
    if (interaction.isChatInputCommand()) {
      const cmd = commands[interaction.commandName];
      console.log(`  Command "${interaction.commandName}" found:`, !!cmd);
      if (cmd) return await cmd(interaction);

      // Unknown command fallback
      return interaction.reply({ content: "❌ Unknown command.", flags: MessageFlags.Ephemeral });
    }

    if (interaction.isButton()) {
      console.log("  Button:", interaction.customId);
      return await handleButton(interaction);
    }

    if (interaction.isStringSelectMenu()) {
      console.log("  Select menu:", interaction.customId, "→", interaction.values);
      return await handleSelect(interaction);
    }

  } catch (err) {
    console.error("❌ Interaction error:", err);
    const payload = { content: "❌ Something went wrong. Please try again.", flags: MessageFlags.Ephemeral };
    try {
      interaction.deferred || interaction.replied
        ? await interaction.editReply(payload)
        : await interaction.reply(payload);
    } catch (_) {}
  }
});

// ─── Auto-close ───────────────────────────────────────────────────────────────
async function runAutoClose(client) {
  if (!config.autoCloseHours) return;

  const now      = Date.now();
  const warnMs   = (config.autoCloseHours - config.autoCloseWarnHours) * 3600 * 1000;
  const expireMs = config.autoCloseHours * 3600 * 1000;

  // Warn tickets approaching expiry
  const toWarn = db.getInactiveTickets.all(now - warnMs);
  for (const ticket of toWarn) {
    try {
      const ch = client.channels.cache.get(ticket.channel_id);
      if (!ch) continue;
      await ch.send({
        content:
          `⏰ <@${ticket.user_id}> This ticket will be **automatically closed in ` +
          `${config.autoCloseWarnHours} hours** due to inactivity. ` +
          `Send a message to reset the timer.`,
      });
      db.setWarned.run(ticket.channel_id);
    } catch (_) {}
  }

  // Close expired tickets
  const toClose = db.getExpiredTickets.all(now - expireMs);
  for (const ticket of toClose) {
    try {
      const ch = client.channels.cache.get(ticket.channel_id);
      if (!ch) continue;

      db.updateStatus.run("closed", now, ticket.channel_id);

      const { generateTranscript }                    = require("./utils/transcript");
      const { typeLabel, priorityInfo, msToHuman }    = require("./utils/ticketManager");
      const { EmbedBuilder }                          = require("discord.js");

      const attachment   = await generateTranscript(ch);
      const transcriptCh = client.channels.cache.get(config.transcriptChannelId);

      if (transcriptCh) {
        const embed = new EmbedBuilder()
          .setColor(0xed4245)
          .setTitle(`📄 Auto-close — Ticket #${ticket.ticket_number}`)
          .addFields(
            { name: "User",     value: `<@${ticket.user_id}> (${ticket.user_tag})`, inline: true },
            { name: "Reason",   value: "Inactivity",                                inline: true },
            { name: "Duration", value: msToHuman(now - ticket.created_at),          inline: true },
          )
          .setTimestamp();
        await transcriptCh.send({ embeds: [embed], files: [attachment] });
      }

      await ch.send({
        content: `⏰ This ticket has been automatically closed due to **${config.autoCloseHours} hours** of inactivity.`,
      });
      setTimeout(() => ch.delete().catch(() => {}), 10_000);
    } catch (_) {}
  }
}

// ─── Login ────────────────────────────────────────────────────────────────────
client.login(config.token);
