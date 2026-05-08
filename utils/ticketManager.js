// utils/ticketManager.js
const {
  ChannelType,
  PermissionFlagsBits,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  MessageFlags,
} = require("discord.js");
const config = require("../config");
const db     = require("../database/db");
const { generateTranscript } = require("./transcript");
const { log } = require("./logger");

let ticketCounter = 1000;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function typeLabel(value) {
  return config.ticketTypes.find((t) => t.value === value)?.label ?? value;
}

function priorityInfo(value) {
  return config.priorities[value] ?? config.priorities.low;
}

function msToHuman(ms) {
  const s = Math.floor(ms / 1000), m = Math.floor(s / 60),
        h = Math.floor(m / 60),    d = Math.floor(h / 24);
  if (d) return `${d}d ${h % 24}h`;
  if (h) return `${h}h ${m % 60}m`;
  if (m) return `${m}m`;
  return `${s}s`;
}

// ─── Ticket controls embed (sent inside every ticket) ─────────────────────────

function buildControlsRow() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("t_close")     .setLabel("Close")     .setEmoji("🔒").setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId("t_claim")     .setLabel("Claim")     .setEmoji("✋").setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId("t_priority")  .setLabel("Priority")  .setEmoji("⚡").setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId("t_transcript").setLabel("Transcript").setEmoji("📄").setStyle(ButtonStyle.Secondary),
  );
}

// ─── CREATE ───────────────────────────────────────────────────────────────────

async function createTicket(interaction, ticketType) {
  const { guild, user } = interaction;

  const existing = db.getOpenTicketsByUser.all(user.id);
  if (config.maxTicketsPerUser > 0 && existing.length >= config.maxTicketsPerUser) {
    return interaction.reply({
      content: `❌ You already have an open ticket! Close it before opening a new one.`,
      flags: MessageFlags.Ephemeral,
    });
  }

  const number      = String(++ticketCounter);
  const channelName = `ticket-${number}-${user.username.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 16)}`;

  const permissionOverwrites = [
    { id: guild.id,           type: 0, deny:  [PermissionFlagsBits.ViewChannel] },
    { id: user.id,            type: 1, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles] },
    { id: config.supportRoleId, type: 0, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles, PermissionFlagsBits.ManageMessages] },
  ];

  const channel = await guild.channels.create({
    name: channelName,
    type: ChannelType.GuildText,
    parent: config.openCategoryId,
    permissionOverwrites,
    topic: `Ticket #${number} | ${ticketType} | ${user.tag} | ${new Date().toISOString()}`,
  });

  const now = Date.now();
  db.createTicket.run({ channelId: channel.id, guildId: guild.id, userId: user.id, userTag: user.tag, type: ticketType, priority: "low", ticketNumber: number, now });

  // ── Welcome embed ────────────────────────────────────────────────────────────
  const embed = new EmbedBuilder()
    .setColor(config.colors.primary)
    .setTitle(`🎫  Ticket #${number}`)
    .setDescription(
      `Hey ${user}! Thanks for reaching out.\n\n` +
      `**Category:** ${typeLabel(ticketType)}\n` +
      `**Priority:** ${priorityInfo("low").label}\n` +
      `**Opened:** <t:${Math.floor(now / 1000)}:F>\n\n` +
      `Please describe your issue in as much detail as possible. A staff member will assist you shortly.`
    )
    .setThumbnail(user.displayAvatarURL({ size: 64 }))
    .setFooter({ text: `Ticket Bot v2  •  ID: ${number}` })
    .setTimestamp();

  await channel.send({
    content: `${user} <@&${config.supportRoleId}>`,
    embeds: [embed],
    components: [buildControlsRow()],
  });

  await interaction.reply({
    content: `✅ Ticket created → ${channel}`,
    flags: MessageFlags.Ephemeral,
  });

  log(interaction.client, {
    type: "open",
    title: `Ticket #${number} opened`,
    fields: [
      { name: "User",     value: `${user.tag} (<@${user.id}>)`, inline: true },
      { name: "Category", value: typeLabel(ticketType),         inline: true },
      { name: "Channel",  value: `<#${channel.id}>`,            inline: true },
    ],
  });
}

// ─── CLOSE ────────────────────────────────────────────────────────────────────

async function closeTicket(interaction, silent = false) {
  const { channel, guild, user } = interaction;
  const ticket = db.getTicket.get(channel.id);

  if (!ticket) {
    return interaction.reply({ content: "❌ Not a ticket channel.", flags: MessageFlags.Ephemeral });
  }

  if (!silent) await interaction.deferReply();

  const now = Date.now();
  db.updateStatus.run("closed", now, channel.id);

  // Transcript
  const attachment     = await generateTranscript(channel);
  const transcriptCh   = guild.channels.cache.get(config.transcriptChannelId);
  const pri            = priorityInfo(ticket.priority);

  const transcriptEmbed = new EmbedBuilder()
    .setColor(config.colors.danger)
    .setTitle(`📄 Transcript — Ticket #${ticket.ticket_number}`)
    .addFields(
      { name: "Opened by", value: `<@${ticket.user_id}> (${ticket.user_tag})`, inline: true },
      { name: "Category",  value: typeLabel(ticket.type),                       inline: true },
      { name: "Priority",  value: pri.label,                                    inline: true },
      { name: "Closed by", value: `${user.tag}`,                                inline: true },
      { name: "Duration",  value: msToHuman(now - ticket.created_at),           inline: true },
      { name: "Claimed by",value: ticket.claimed_tag ?? "Nobody",               inline: true },
    )
    .setTimestamp();

  if (transcriptCh) {
    await transcriptCh.send({ embeds: [transcriptEmbed], files: [attachment] });
  }

  // Prompt the user for a rating (DM)
  try {
    const ratingEmbed = new EmbedBuilder()
      .setColor(config.colors.primary)
      .setTitle("⭐ How was your support experience?")
      .setDescription(`Your ticket **#${ticket.ticket_number}** has been closed.\nTap a star to rate your experience!`);

    const ratingRow = new ActionRowBuilder().addComponents(
      ...[1,2,3,4,5].map((n) =>
        new ButtonBuilder()
          .setCustomId(`rate_${ticket.ticket_number}_${n}`)
          .setLabel(`${"⭐".repeat(n)}`)
          .setStyle(ButtonStyle.Secondary)
      )
    );

    const dmChannel = await interaction.client.users.fetch(ticket.user_id)
      .then((u) => u.createDM()).catch(() => null);

    if (dmChannel) {
      await dmChannel.send({ embeds: [ratingEmbed], components: [ratingRow] });
    }
  } catch (_) {}

  // Move to closed category or delete
  const closedEmbed = new EmbedBuilder()
    .setColor(config.colors.danger)
    .setDescription(`🔒 Closed by **${user.tag}** • Deleting in 60 seconds.\nTranscript saved to <#${config.transcriptChannelId}>.`);

  if (!silent) await interaction.editReply({ embeds: [closedEmbed] });

  if (config.closedCategoryId) {
    await channel.setParent(config.closedCategoryId, { lockPermissions: false });
    await channel.permissionOverwrites.edit(ticket.user_id, { SendMessages: false }, { type: 1 });
  }

  setTimeout(() => channel.delete().catch(() => {}), 60_000);

  log(interaction.client, {
    type: "close",
    title: `Ticket #${ticket.ticket_number} closed`,
    fields: [
      { name: "Closed by", value: `${user.tag}`,                       inline: true },
      { name: "Duration",  value: msToHuman(now - ticket.created_at),  inline: true },
    ],
  });
}

// ─── CLAIM / UNCLAIM ─────────────────────────────────────────────────────────

async function claimTicket(interaction) {
  const { channel, member } = interaction;
  const ticket = db.getTicket.get(channel.id);
  if (!ticket) return interaction.reply({ content: "❌ Not a ticket channel.", flags: MessageFlags.Ephemeral });

  const isStaff = member.roles.cache.has(config.supportRoleId) || member.roles.cache.has(config.adminRoleId);
  if (!isStaff) return interaction.reply({ content: "❌ Staff only.", flags: MessageFlags.Ephemeral });

  if (ticket.claimed_by) {
    // Unclaim
    db.unclaimTicket.run(channel.id);
    await interaction.reply({
      embeds: [new EmbedBuilder().setColor(config.colors.warning).setDescription(`✋ **${member.user.tag}** unclaimed this ticket.`)],
    });
  } else {
    // Claim
    db.claimTicket.run(member.id, member.user.tag, channel.id);
    await interaction.reply({
      embeds: [new EmbedBuilder().setColor(config.colors.success).setDescription(`✋ **${member.user.tag}** claimed this ticket and will be assisting you!`)],
    });
    log(interaction.client, { type: "claim", title: `Ticket #${ticket.ticket_number} claimed`, fields: [{ name: "By", value: member.user.tag }] });
  }
}

// ─── PRIORITY ────────────────────────────────────────────────────────────────

async function showPriorityMenu(interaction) {
  const ticket = db.getTicket.get(interaction.channel.id);
  if (!ticket) return interaction.reply({ content: "❌ Not a ticket channel.", flags: MessageFlags.Ephemeral });

  const isStaff = interaction.member.roles.cache.has(config.supportRoleId) || interaction.member.roles.cache.has(config.adminRoleId);
  if (!isStaff) return interaction.reply({ content: "❌ Staff only.", flags: MessageFlags.Ephemeral });

  const menu = new StringSelectMenuBuilder()
    .setCustomId("t_set_priority")
    .setPlaceholder("Select a priority…")
    .addOptions(
      Object.values(config.priorities).map((p) =>
        new StringSelectMenuOptionBuilder().setLabel(p.label).setValue(p.value)
      )
    );

  await interaction.reply({
    content: "⚡ Choose a new priority for this ticket:",
    components: [new ActionRowBuilder().addComponents(menu)],
    flags: MessageFlags.Ephemeral,
  });
}

async function setPriority(interaction, value) {
  const ticket = db.getTicket.get(interaction.channel.id);
  if (!ticket) return interaction.reply({ content: "❌ Not a ticket channel.", flags: MessageFlags.Ephemeral });

  db.updatePriority.run(value, interaction.channel.id);
  const pri = priorityInfo(value);

  await interaction.reply({
    embeds: [new EmbedBuilder().setColor(pri.color).setDescription(`⚡ Priority set to **${pri.label}** by ${interaction.user.tag}`)],
  });

  log(interaction.client, { type: "priority", title: `Ticket #${ticket.ticket_number} priority updated`, fields: [{ name: "Priority", value: pri.label, inline: true }, { name: "By", value: interaction.user.tag, inline: true }] });
}

// ─── REOPEN ───────────────────────────────────────────────────────────────────
// (used by admins via /reopen — not a button since the channel is deleted)
// Just for manual recovery within 60s window if needed; mainly used via command.

module.exports = { createTicket, closeTicket, claimTicket, showPriorityMenu, setPriority, typeLabel, priorityInfo, msToHuman };
