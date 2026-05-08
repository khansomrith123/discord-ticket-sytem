// handlers/buttonHandler.js
const { MessageFlags, EmbedBuilder } = require("discord.js");
const { closeTicket, claimTicket, showPriorityMenu } = require("../utils/ticketManager");
const { generateTranscript } = require("../utils/transcript");
const db = require("../database/db");

module.exports = async function handleButton(interaction) {
  const { customId } = interaction;

  // ── Ticket controls ─────────────────────────────────────────────────────────
  if (customId === "t_close")      return closeTicket(interaction);
  if (customId === "t_claim")      return claimTicket(interaction);
  if (customId === "t_priority")   return showPriorityMenu(interaction);

  if (customId === "t_transcript") {
    const ticket = db.getTicket.get(interaction.channel.id);
    if (!ticket) return interaction.reply({ content: "❌ Not a ticket channel.", flags: MessageFlags.Ephemeral });
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const file = await generateTranscript(interaction.channel);
    return interaction.editReply({ content: "📄 Transcript:", files: [file] });
  }

  // ── Rating (comes via DM) ────────────────────────────────────────────────────
  if (customId.startsWith("rate_")) {
    const [, ticketNum, stars] = customId.split("_");
    const rating = parseInt(stars, 10);

    try {
      const Database = require("better-sqlite3");
      const path = require("path");
      const config = require("../config");

      const directDb = new Database(path.join(__dirname, "..", "tickets.db"));
      const ticket = directDb.prepare("SELECT * FROM tickets WHERE ticket_number = ?").get(ticketNum);
      directDb.prepare("UPDATE tickets SET rating = ? WHERE ticket_number = ?").run(rating, ticketNum);
      directDb.close();

      // Post to feedback channel
      const feedbackCh = interaction.client.channels.cache.get(config.feedbackChannelId);
      if (feedbackCh && ticket) {
        const filled = "⭐".repeat(rating);
        const empty  = "☆".repeat(5 - rating);
        const embed = new EmbedBuilder()
          .setColor(rating >= 4 ? 0x57f287 : rating >= 3 ? 0xfee75c : 0xed4245)
          .setTitle(`${filled}${empty}  Ticket Feedback`)
          .addFields(
            { name: "Ticket",     value: `#${ticketNum}`,                  inline: true },
            { name: "Rating",     value: `${rating} / 5`,                  inline: true },
            { name: "User",       value: `<@${interaction.user.id}>`,      inline: true },
            { name: "Category",   value: ticket.type,                       inline: true },
            { name: "Claimed by", value: ticket.claimed_tag ?? "Nobody",   inline: true },
          )
          .setTimestamp();
        await feedbackCh.send({ embeds: [embed] });
      }
    } catch (err) {
      console.error("Rating error:", err);
    }

    const display = "⭐".repeat(rating) + "☆".repeat(5 - rating);
    await interaction.update({
      content: `${display}  Thank you! Your rating of **${rating}/5** for ticket **#${ticketNum}** has been recorded.`,
      components: [],
      embeds: [],
    });
  }
};
