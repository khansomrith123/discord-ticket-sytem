// handlers/selectMenuHandler.js
const { createTicket, setPriority } = require("../utils/ticketManager");

module.exports = async function handleSelectMenu(interaction) {
  const { customId, values } = interaction;

  if (customId === "ticket_create")   return createTicket(interaction, values[0]);
  if (customId === "t_set_priority")  return setPriority(interaction, values[0]);
};
