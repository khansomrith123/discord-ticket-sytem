// database/db.js — SQLite via better-sqlite3
const Database = require("better-sqlite3");
const path = require("path");

const db = new Database(path.join(__dirname, "..", "tickets.db"));

// Enable WAL mode for better concurrent performance
db.pragma("journal_mode = WAL");

// ─── Schema ───────────────────────────────────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS tickets (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    channel_id      TEXT    UNIQUE NOT NULL,
    guild_id        TEXT    NOT NULL,
    user_id         TEXT    NOT NULL,
    user_tag        TEXT    NOT NULL,
    type            TEXT    NOT NULL,
    priority        TEXT    NOT NULL DEFAULT 'low',
    status          TEXT    NOT NULL DEFAULT 'open',
    claimed_by      TEXT,
    claimed_tag     TEXT,
    ticket_number   TEXT    NOT NULL,
    created_at      INTEGER NOT NULL,
    closed_at       INTEGER,
    last_activity   INTEGER NOT NULL,
    warned_inactive INTEGER DEFAULT 0,
    rating          INTEGER,
    rating_comment  TEXT
  );

  CREATE TABLE IF NOT EXISTS ticket_notes (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    channel_id TEXT    NOT NULL,
    author_id  TEXT    NOT NULL,
    author_tag TEXT    NOT NULL,
    note       TEXT    NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS ticket_members (
    channel_id TEXT NOT NULL,
    user_id    TEXT NOT NULL,
    PRIMARY KEY (channel_id, user_id)
  );
`);

// ─── Ticket CRUD ──────────────────────────────────────────────────────────────
const createTicket = db.prepare(`
  INSERT INTO tickets (channel_id, guild_id, user_id, user_tag, type, priority, ticket_number, created_at, last_activity)
  VALUES (@channelId, @guildId, @userId, @userTag, @type, @priority, @ticketNumber, @now, @now)
`);

const getTicket = db.prepare(`SELECT * FROM tickets WHERE channel_id = ?`);

const getOpenTicketsByUser = db.prepare(`
  SELECT * FROM tickets WHERE user_id = ? AND status = 'open'
`);

const updateStatus = db.prepare(`
  UPDATE tickets SET status = ?, closed_at = ? WHERE channel_id = ?
`);

const updatePriority = db.prepare(`
  UPDATE tickets SET priority = ? WHERE channel_id = ?
`);

const claimTicket = db.prepare(`
  UPDATE tickets SET claimed_by = ?, claimed_tag = ? WHERE channel_id = ?
`);

const unclaimTicket = db.prepare(`
  UPDATE tickets SET claimed_by = NULL, claimed_tag = NULL WHERE channel_id = ?
`);

const updateActivity = db.prepare(`
  UPDATE tickets SET last_activity = ? WHERE channel_id = ?
`);

const setWarned = db.prepare(`
  UPDATE tickets SET warned_inactive = 1 WHERE channel_id = ?
`);

const setRating = db.prepare(`
  UPDATE tickets SET rating = ?, rating_comment = ? WHERE channel_id = ?
`);

const getInactiveTickets = db.prepare(`
  SELECT * FROM tickets
  WHERE status = 'open'
    AND last_activity < ?
    AND warned_inactive = 0
`);

const getExpiredTickets = db.prepare(`
  SELECT * FROM tickets
  WHERE status = 'open'
    AND last_activity < ?
`);

const getStats = db.prepare(`
  SELECT
    COUNT(*) AS total,
    SUM(CASE WHEN status = 'open'   THEN 1 ELSE 0 END) AS open,
    SUM(CASE WHEN status = 'closed' THEN 1 ELSE 0 END) AS closed,
    AVG(CASE WHEN rating IS NOT NULL THEN rating END) AS avg_rating,
    AVG(CASE WHEN closed_at IS NOT NULL THEN (closed_at - created_at) END) AS avg_duration
  FROM tickets
  WHERE guild_id = ?
`);

// ─── Notes ────────────────────────────────────────────────────────────────────
const addNote = db.prepare(`
  INSERT INTO ticket_notes (channel_id, author_id, author_tag, note, created_at)
  VALUES (@channelId, @authorId, @authorTag, @note, @now)
`);

const getNotes = db.prepare(`
  SELECT * FROM ticket_notes WHERE channel_id = ? ORDER BY created_at ASC
`);

// ─── Members ─────────────────────────────────────────────────────────────────
const addMember = db.prepare(`
  INSERT OR IGNORE INTO ticket_members (channel_id, user_id) VALUES (?, ?)
`);

const removeMember = db.prepare(`
  DELETE FROM ticket_members WHERE channel_id = ? AND user_id = ?
`);

module.exports = {
  createTicket,
  getTicket,
  getOpenTicketsByUser,
  updateStatus,
  updatePriority,
  claimTicket,
  unclaimTicket,
  updateActivity,
  setWarned,
  setRating,
  getInactiveTickets,
  getExpiredTickets,
  getStats,
  addNote,
  getNotes,
  addMember,
  removeMember,
};
