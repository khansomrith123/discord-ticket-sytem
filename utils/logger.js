// utils/logger.js — Posts structured log embeds to the log channel
const { EmbedBuilder } = require("discord.js");
const config = require("../config");

async function log(client, options) {
  const { type = "info", title, fields = [], description } = options;

  const colorMap = {
    open:      config.colors.success,
    close:     config.colors.danger,
    claim:     config.colors.primary,
    note:      config.colors.warning,
    priority:  config.colors.warning,
    reopen:    config.colors.success,
    autoclose: config.colors.danger,
    info:      config.colors.primary,
  };

  const iconMap = {
    open:      "🎫",
    close:     "🔒",
    claim:     "✋",
    note:      "📝",
    priority:  "⚡",
    reopen:    "🔓",
    autoclose: "⏰",
    info:      "ℹ️",
  };

  const embed = new EmbedBuilder()
    .setColor(colorMap[type] ?? config.colors.primary)
    .setTitle(`${iconMap[type] ?? "•"} ${title}`)
    .setTimestamp();

  if (description) embed.setDescription(description);
  if (fields.length) embed.addFields(fields);

  try {
    const logChannel = client.channels.cache.get(config.logChannelId);
    if (logChannel) await logChannel.send({ embeds: [embed] });
  } catch (_) {}
}

module.exports = { log };
