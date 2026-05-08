# 🎫 Ticket Bot v2

An advanced Discord ticket system built with **discord.js v14** and **SQLite**.

---

## 🚀 Quick Start

```bash
# 1 — Install dependencies
npm install

# 2 — Configure environment
cp .env.example .env
# Fill in every value in .env

# 3 — Deploy slash commands (run once)
node deploy-commands.js

# 4 — Start the bot
node index.js
```

Then go to your panel channel and run `/panel`.

---

## ⚙️ .env Reference

```env
BOT_TOKEN=                    # Bot token from Discord Developer Portal
CLIENT_ID=                    # Application Client ID
GUILD_ID=                     # Your server ID

TICKET_PANEL_CHANNEL_ID=      # Channel where /panel is posted
TRANSCRIPT_CHANNEL_ID=        # Channel where HTML transcripts are saved
LOG_CHANNEL_ID=               # Channel where action logs are posted
FEEDBACK_CHANNEL_ID=          # Channel where star ratings are posted

OPEN_CATEGORY_ID=             # Category for open ticket channels
CLOSED_CATEGORY_ID=           # Category for closed tickets (optional)

SUPPORT_ROLE_ID=              # Role that can manage tickets
ADMIN_ROLE_ID=                # Admin role (extra permissions)
```

> **How to get IDs:** Enable Developer Mode in Discord Settings → Advanced, then right-click any channel, category, or role and click **Copy ID**.

---

## 🛠️ Slash Commands

| Command | Description | Who |
|---|---|---|
| `/panel` | Post the ticket creation panel | Admin |
| `/close` | Close the current ticket | Anyone in ticket |
| `/add @user` | Add a user to the ticket | Staff |
| `/remove @user` | Remove a user from the ticket | Staff |
| `/rename <name>` | Rename the ticket channel | Staff |
| `/note <text>` | Add a private staff-only note | Staff |
| `/notes` | View all staff notes on this ticket | Staff |
| `/transcript` | Save an HTML transcript | Anyone in ticket |
| `/ticketinfo` | Show ticket details and status | Anyone in ticket |
| `/stats` | Show server-wide ticket statistics | Staff |

---

## 🎛️ In-Ticket Buttons

Every ticket channel gets a control bar with four buttons:

| Button | Action |
|---|---|
| 🔒 Close | Closes the ticket, saves transcript, prompts user for rating |
| ✋ Claim / Unclaim | Staff can claim a ticket (click again to unclaim) |
| ⚡ Priority | Set priority to Low / Medium / High / Urgent |
| 📄 Transcript | Save an HTML transcript privately |

---

## ✨ Features

**SQLite persistence** — All ticket data survives bot restarts. History, notes, ratings, and stats are stored in `tickets.db`.

**Ticket priorities** — 🟢 Low · 🟡 Medium · 🔴 High · 🚨 Urgent. Set via the in-ticket button, colour-coded throughout.

**Staff notes** — Private notes only visible to staff using `/note` and `/notes`. Never shown to the ticket owner.

**Auto-close** — Tickets with no activity for 48 hours receive a warning at 42 hours, then are automatically closed and deleted. The timer resets on every message.

**Star ratings** — After a ticket closes, the user receives a DM with ⭐ buttons to rate their experience 1–5. Ratings are posted as an embed to your feedback channel and saved to the database.

**Ticket stats** — `/stats` shows total tickets, open/closed counts, average rating, and average resolution time.

**HTML transcripts** — Beautiful styled transcript with avatars, images, embeds, and timestamps. Saved automatically on close and available on demand.

**Log channel** — Every open, close, claim, priority change, and auto-close is posted as a structured embed to your log channel.

**Claim toggle** — Staff click Claim to take ownership. Clicking again unclaims it.

**Activity tracking** — Every message in a ticket resets the auto-close timer.

---

## 📁 File Structure

```
ticket-bot-v2/
├── index.js                    ← Entry point, events, auto-close scheduler
├── config.js                   ← All settings
├── deploy-commands.js          ← Register slash commands (run once)
├── package.json
├── .env
├── tickets.db                  ← Auto-created SQLite database
│
├── commands/
│   └── index.js                ← All slash command handlers
│
├── handlers/
│   ├── buttonHandler.js        ← Button clicks (close, claim, priority, transcript, ratings)
│   └── selectMenuHandler.js    ← Dropdowns (ticket type, priority)
│
├── utils/
│   ├── ticketManager.js        ← Core logic: create, close, claim, priority
│   ├── transcript.js           ← HTML transcript generator
│   └── logger.js               ← Log channel embed poster
│
└── database/
    └── db.js                   ← SQLite schema and prepared statements
```

---

## 🔒 Required Bot Permissions

Make sure your bot role has these permissions in the server:

- Manage Channels
- Manage Roles
- View Channels
- Send Messages
- Embed Links
- Attach Files
- Read Message History
- Manage Messages

The bot's role must also be **higher** than `@everyone` in the role list for permission overwrites to work correctly.

---

## ⚙️ Customisation

### Change ticket categories
Edit `ticketTypes` in `config.js`:
```js
ticketTypes: [
  { label: "🛠️  General Support", value: "general", description: "General help & questions" },
  // Add or remove entries here
],
```

### Change auto-close timing
```js
autoCloseHours:     48,   // Close after N hours of inactivity
autoCloseWarnHours:  6,   // Warn N hours before closing
```

### Change max tickets per user
```js
maxTicketsPerUser: 1,   // 0 = unlimited
```
