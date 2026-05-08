require("dotenv").config();

module.exports = {
  // Credentials
  token:    process.env.BOT_TOKEN,
  clientId: process.env.CLIENT_ID,
  guildId:  process.env.GUILD_ID,

  // Channels
  panelChannelId:      process.env.TICKET_PANEL_CHANNEL_ID,
  transcriptChannelId: process.env.TRANSCRIPT_CHANNEL_ID,
  logChannelId:        process.env.LOG_CHANNEL_ID,
  feedbackChannelId:   process.env.FEEDBACK_CHANNEL_ID,

  // Categories
  openCategoryId:   process.env.OPEN_CATEGORY_ID,
  closedCategoryId: process.env.CLOSED_CATEGORY_ID,

  // Roles
  supportRoleId: process.env.SUPPORT_ROLE_ID,
  adminRoleId:   process.env.ADMIN_ROLE_ID,

  // Appearance
  colors: {
    primary: 0x5865f2,  // Blurple
    success: 0x57f287,  // Green
    warning: 0xfee75c,  // Yellow
    danger:  0xed4245,  // Red
    info:    0x5865f2,  // Blurple
  },

  // Priorities
  priorities: {
    low:    { label: "🟢 Low",    color: 0x57f287, value: "low"    },
    medium: { label: "🟡 Medium", color: 0xfee75c, value: "medium" },
    high:   { label: "🔴 High",   color: 0xed4245, value: "high"   },
    urgent: { label: "🚨 Urgent", color: 0xff0000, value: "urgent" },
  },

  // Ticket categories shown in the panel
  ticketTypes: [
    { label: "🛠️  General Support",   value: "general",     description: "General help & questions"         },
    { label: "💰  Billing",            value: "billing",     description: "Billing, refunds, subscriptions"  },
    { label: "🐛  Bug Report",         value: "bug",         description: "Report a bug or technical issue"  },
    { label: "🤝  Partnership",        value: "partnership", description: "Business & partnership enquiries" },
    { label: "⚠️  Report a User",      value: "report",      description: "Report rule-breaking behaviour"   },
  ],

  // Max open tickets per user (0 = unlimited)
  maxTicketsPerUser: 1,

  // Auto-close inactive tickets after N hours (0 = disabled)
  autoCloseHours: 48,

  // Warning sent before auto-close (in hours before)
  autoCloseWarnHours: 6,
};
