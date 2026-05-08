// commands/index.js — All slash command handlers
const {
  EmbedBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  PermissionFlagsBits,
  MessageFlags,
} = require("discord.js");

const config  = require("../config");
const db      = require("../database/db");
const { generateTranscript }                    = require("../utils/transcript");
const { closeTicket, typeLabel, priorityInfo, msToHuman } = require("../utils/ticketManager");

// ─── /panel ───────────────────────────────────────────────────────────────────
async function panel(interaction) {
  if (!interaction.member.permissions.has(PermissionFlagsBits.Administrator)) {
    return interaction.reply({ content: "❌ Administrators only.", flags: MessageFlags.Ephemeral });
  }

  const embed = new EmbedBuilder()
    .setColor(config.colors.primary)
    .setTitle("🎫  Support Tickets")
    .setDescription(
      "Need help? Select a category from the dropdown below to open a ticket.\n\n" +
      config.ticketTypes.map((t) => `${t.label}\n> ${t.description}`).join("\n\n")
    )
    .setFooter({ text: `Maximum ${config.maxTicketsPerUser} open ticket per user` })
    .setTimestamp();

  const menu = new StringSelectMenuBuilder()
    .setCustomId("ticket_create")
    .setPlaceholder("📂  Choose a category to open a ticket…")
    .addOptions(
      config.ticketTypes.map((t) =>
        new StringSelectMenuOptionBuilder().setLabel(t.label).setValue(t.value).setDescription(t.description)
      )
    );

  await interaction.channel.send({
    embeds: [embed],
    components: [new ActionRowBuilder().addComponents(menu)],
  });

  await interaction.reply({ content: "✅ Panel sent!", flags: MessageFlags.Ephemeral });
}

// ─── /close ───────────────────────────────────────────────────────────────────
async function close(interaction) {
  return closeTicket(interaction);
}

// ─── /add ─────────────────────────────────────────────────────────────────────
async function add(interaction) {
  const ticket = db.getTicket.get(interaction.channel.id);
  if (!ticket) return interaction.reply({ content: "❌ Not a ticket channel.", flags: MessageFlags.Ephemeral });

  const target = interaction.options.getUser("user");
  await interaction.channel.permissionOverwrites.edit(
    target.id,
    { ViewChannel: true, SendMessages: true, ReadMessageHistory: true },
    { type: 1 }
  );
  db.addMember.run(interaction.channel.id, target.id);
  await interaction.reply({ content: `✅ Added ${target} to the ticket.` });
}

// ─── /remove ─────────────────────────────────────────────────────────────────
async function remove(interaction) {
  const ticket = db.getTicket.get(interaction.channel.id);
  if (!ticket) return interaction.reply({ content: "❌ Not a ticket channel.", flags: MessageFlags.Ephemeral });

  const target = interaction.options.getUser("user");
  if (target.id === ticket.user_id) {
    return interaction.reply({ content: "❌ Cannot remove the ticket owner.", flags: MessageFlags.Ephemeral });
  }
  await interaction.channel.permissionOverwrites.delete(target.id);
  db.removeMember.run(interaction.channel.id, target.id);
  await interaction.reply({ content: `✅ Removed ${target} from the ticket.` });
}

// ─── /rename ─────────────────────────────────────────────────────────────────
async function rename(interaction) {
  const ticket = db.getTicket.get(interaction.channel.id);
  if (!ticket) return interaction.reply({ content: "❌ Not a ticket channel.", flags: MessageFlags.Ephemeral });

  const name = interaction.options.getString("name").toLowerCase().replace(/[^a-z0-9-]/g, "-").slice(0, 80);
  await interaction.channel.setName(name);
  await interaction.reply({ content: `✅ Renamed to **${name}**.` });
}

// ─── /note ────────────────────────────────────────────────────────────────────
async function note(interaction) {
  const ticket = db.getTicket.get(interaction.channel.id);
  if (!ticket) return interaction.reply({ content: "❌ Not a ticket channel.", flags: MessageFlags.Ephemeral });

  const isStaff = interaction.member.roles.cache.has(config.supportRoleId) || interaction.member.roles.cache.has(config.adminRoleId);
  if (!isStaff) return interaction.reply({ content: "❌ Staff only.", flags: MessageFlags.Ephemeral });

  const noteText = interaction.options.getString("text");
  db.addNote.run({ channelId: interaction.channel.id, authorId: interaction.user.id, authorTag: interaction.user.tag, note: noteText, now: Date.now() });

  const embed = new EmbedBuilder()
    .setColor(config.colors.warning)
    .setTitle("📝 Staff Note")
    .setDescription(noteText)
    .setFooter({ text: `By ${interaction.user.tag}` })
    .setTimestamp();

  await interaction.reply({ embeds: [embed] });
}

// ─── /notes ───────────────────────────────────────────────────────────────────
async function notes(interaction) {
  const ticket = db.getTicket.get(interaction.channel.id);
  if (!ticket) return interaction.reply({ content: "❌ Not a ticket channel.", flags: MessageFlags.Ephemeral });

  const isStaff = interaction.member.roles.cache.has(config.supportRoleId) || interaction.member.roles.cache.has(config.adminRoleId);
  if (!isStaff) return interaction.reply({ content: "❌ Staff only.", flags: MessageFlags.Ephemeral });

  const allNotes = db.getNotes.all(interaction.channel.id);
  if (!allNotes.length) {
    return interaction.reply({ content: "📝 No notes on this ticket yet.", flags: MessageFlags.Ephemeral });
  }

  const embed = new EmbedBuilder()
    .setColor(config.colors.warning)
    .setTitle(`📝 Notes — Ticket #${ticket.ticket_number}`)
    .setDescription(
      allNotes.map((n, i) =>
        `**${i + 1}.** ${n.note}\n*— ${n.author_tag} • <t:${Math.floor(n.created_at / 1000)}:R>*`
      ).join("\n\n")
    );

  await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
}

// ─── /transcript ─────────────────────────────────────────────────────────────
async function transcript(interaction) {
  const ticket = db.getTicket.get(interaction.channel.id);
  if (!ticket) return interaction.reply({ content: "❌ Not a ticket channel.", flags: MessageFlags.Ephemeral });

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const file = await generateTranscript(interaction.channel);
  await interaction.editReply({ content: "📄 Here is the transcript:", files: [file] });
}

// ─── /ticketinfo ─────────────────────────────────────────────────────────────
async function ticketinfo(interaction) {
  const ticket = db.getTicket.get(interaction.channel.id);
  if (!ticket) return interaction.reply({ content: "❌ Not a ticket channel.", flags: MessageFlags.Ephemeral });

  const pri = priorityInfo(ticket.priority);
  const embed = new EmbedBuilder()
    .setColor(pri.color)
    .setTitle(`ℹ️  Ticket #${ticket.ticket_number}`)
    .addFields(
      { name: "Opened by", value: `<@${ticket.user_id}> (${ticket.user_tag})`,  inline: true },
      { name: "Category",  value: typeLabel(ticket.type),                         inline: true },
      { name: "Priority",  value: pri.label,                                       inline: true },
      { name: "Status",    value: ticket.status === "open" ? "🟢 Open" : "🔴 Closed", inline: true },
      { name: "Claimed by",value: ticket.claimed_tag ? `${ticket.claimed_tag}` : "Nobody", inline: true },
      { name: "Created",   value: `<t:${Math.floor(ticket.created_at / 1000)}:R>`, inline: true },
    )
    .setTimestamp();

  await interaction.reply({ embeds: [embed] });
}

// ─── /stats ───────────────────────────────────────────────────────────────────
async function stats(interaction) {
  const isStaff = interaction.member.roles.cache.has(config.supportRoleId) || interaction.member.roles.cache.has(config.adminRoleId);
  if (!isStaff) return interaction.reply({ content: "❌ Staff only.", flags: MessageFlags.Ephemeral });

  const s = db.getStats.get(interaction.guild.id);

  const embed = new EmbedBuilder()
    .setColor(config.colors.primary)
    .setTitle("📊  Ticket Statistics")
    .addFields(
      { name: "Total Tickets",   value: String(s.total),                                              inline: true },
      { name: "Open",            value: String(s.open),                                               inline: true },
      { name: "Closed",          value: String(s.closed),                                             inline: true },
      { name: "Avg Rating",      value: s.avg_rating ? `⭐ ${Number(s.avg_rating).toFixed(1)}/5` : "N/A", inline: true },
      { name: "Avg Close Time",  value: s.avg_duration ? msToHuman(s.avg_duration) : "N/A",           inline: true },
    )
    .setTimestamp();

  await interaction.reply({ embeds: [embed] });
}

module.exports = { panel, close, add, remove, rename, note, notes, transcript, ticketinfo, stats };
