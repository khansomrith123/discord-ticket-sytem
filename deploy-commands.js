// deploy-commands.js — Run once with: node deploy-commands.js
require("dotenv").config();
const { REST, Routes, SlashCommandBuilder, PermissionFlagsBits } = require("discord.js");
const config = require("./config");

const commands = [
  new SlashCommandBuilder()
    .setName("panel")
    .setDescription("📬 Post the ticket panel in this channel")
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .toJSON(),

  new SlashCommandBuilder()
    .setName("close")
    .setDescription("🔒 Close the current ticket")
    .toJSON(),

  new SlashCommandBuilder()
    .setName("add")
    .setDescription("➕ Add a user to this ticket")
    .addUserOption((o) => o.setName("user").setDescription("User to add").setRequired(true))
    .toJSON(),

  new SlashCommandBuilder()
    .setName("remove")
    .setDescription("➖ Remove a user from this ticket")
    .addUserOption((o) => o.setName("user").setDescription("User to remove").setRequired(true))
    .toJSON(),

  new SlashCommandBuilder()
    .setName("rename")
    .setDescription("✏️  Rename this ticket channel")
    .addStringOption((o) => o.setName("name").setDescription("New channel name").setRequired(true))
    .toJSON(),

  new SlashCommandBuilder()
    .setName("note")
    .setDescription("📝 Add a staff note to this ticket")
    .addStringOption((o) => o.setName("text").setDescription("Note content").setRequired(true))
    .toJSON(),

  new SlashCommandBuilder()
    .setName("notes")
    .setDescription("📋 View all staff notes on this ticket")
    .toJSON(),

  new SlashCommandBuilder()
    .setName("transcript")
    .setDescription("📄 Save a transcript of this ticket")
    .toJSON(),

  new SlashCommandBuilder()
    .setName("ticketinfo")
    .setDescription("ℹ️  Show info about the current ticket")
    .toJSON(),

  new SlashCommandBuilder()
    .setName("stats")
    .setDescription("📊 View ticket statistics for this server")
    .toJSON(),
];

const rest = new REST({ version: "10" }).setToken(config.token);

(async () => {
  try {
    console.log(`Deploying ${commands.length} commands to guild ${config.guildId}…`);
    await rest.put(
      Routes.applicationGuildCommands(config.clientId, config.guildId),
      { body: commands }
    );
    console.log("✅ Commands deployed successfully!");
  } catch (err) {
    console.error("❌ Deploy failed:", err);
  }
})();
