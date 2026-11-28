// Database layer for the expense tracker — written fresh for this project.
// Two backends, one interface:
//  - Turso (libsql) when TURSO_DATABASE_URL is set (required on Vercel, where
//    each instance has its own /tmp and a local file would diverge).
//  - Local node:sqlite file otherwise (local dev / tests).
// All money is stored in piasters (integer minor units) to avoid float errors.
const fs = require('fs');
const path = require('path');

const DATA_DIR = process.env.DATA_DIR || (process.env.VERCEL ? '/tmp/data' : path.join(__dirname, 'data'));

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  birthdate TEXT,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT,
  is_admin INTEGER NOT NULL DEFAULT 0,
  is_owner INTEGER NOT NULL DEFAULT 0,
  verified INTEGER NOT NULL DEFAULT 0,
  pending_claim INTEGER NOT NULL DEFAULT 0,
  avatar_key TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS auth_codes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  code TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS settings (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  cash_start INTEGER NOT NULL DEFAULT 0,
  visa_start INTEGER NOT NULL DEFAULT 0,
  vodafone_start INTEGER NOT NULL DEFAULT 0,
  report_email TEXT NOT NULL DEFAULT '',
  goal_target INTEGER NOT NULL DEFAULT 15000000,
  goal_deadline TEXT NOT NULL DEFAULT '2027-03-01',
  split_essentials INTEGER NOT NULL DEFAULT 25,
  split_savings INTEGER NOT NULL DEFAULT 50,
  split_personal INTEGER NOT NULL DEFAULT 15,
  split_development INTEGER NOT NULL DEFAULT 10,
  lang TEXT NOT NULL DEFAULT 'ar',
  theme TEXT NOT NULL DEFAULT 'dark',
  notify_tasks INTEGER NOT NULL DEFAULT 1,
  notify_prayer INTEGER NOT NULL DEFAULT 1,
  notify_dhikr INTEGER NOT NULL DEFAULT 1,
  dhikr_freq TEXT NOT NULL DEFAULT 'hourly'
);
CREATE TABLE IF NOT EXISTS categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('income','expense')),
  name TEXT NOT NULL,
  bucket TEXT NOT NULL DEFAULT 'essentials',
  is_default INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('income','expense')),
  category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  category_name TEXT NOT NULL DEFAULT '',
  merchant TEXT NOT NULL DEFAULT '',
  wallet TEXT NOT NULL CHECK (wallet IN ('cash','visa','vodafone')),
  amount INTEGER NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS goals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  target INTEGER NOT NULL,
  deadline TEXT NOT NULL DEFAULT '',
  goal_type TEXT NOT NULL DEFAULT 'Financial',
  timeframe TEXT NOT NULL DEFAULT 'Monthly',
  is_primary INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS goal_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  goal_id INTEGER NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
  wallet TEXT NOT NULL CHECK (wallet IN ('cash','visa','vodafone')),
  amount INTEGER NOT NULL,
  date TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE IF NOT EXISTS avatars (
  key TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  mime TEXT NOT NULL,
  data BLOB NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tx_user_date ON transactions(user_id, date);
CREATE INDEX IF NOT EXISTS idx_cat_user ON categories(user_id, kind);
CREATE INDEX IF NOT EXISTS idx_goals_user ON goals(user_id);
CREATE TABLE IF NOT EXISTS tasks (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, title TEXT NOT NULL, notes TEXT NOT NULL DEFAULT '', priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('high','medium','low')), due_date TEXT NOT NULL DEFAULT '', remind_time TEXT NOT NULL DEFAULT '', completed INTEGER NOT NULL DEFAULT 0, completed_at TEXT, recurring TEXT NOT NULL DEFAULT 'none' CHECK (recurring IN ('none','daily','weekly')), goal_id INTEGER REFERENCES goals(id) ON DELETE SET NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS goal_milestones (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, goal_id INTEGER NOT NULL REFERENCES goals(id) ON DELETE CASCADE, title TEXT NOT NULL, completed INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS habits (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, name TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT (datetime('now')));
CREATE TABLE IF NOT EXISTS habit_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, habit_id INTEGER NOT NULL REFERENCES habits(id) ON DELETE CASCADE, date TEXT NOT NULL, UNIQUE(user_id, habit_id, date));
CREATE INDEX IF NOT EXISTS idx_tasks_user ON tasks(user_id, due_date);
CREATE INDEX IF NOT EXISTS idx_milestones_user ON goal_milestones(user_id, goal_id);
CREATE INDEX IF NOT EXISTS idx_habits_user ON habits(user_id);
CREATE INDEX IF NOT EXISTS idx_habit_logs_user ON habit_logs(user_id, habit_id, date);

`;

let dbGet, dbAll, dbRun, ready;

if (process.env.TURSO_DATABASE_URL) {
  const { createClient } = require('@libsql/client');
  const client = createClient({ url: process.env.TURSO_DATABASE_URL, authToken: process.env.TURSO_AUTH_TOKEN || undefined });
  const toRow = (r) => (r === undefined || r === null ? r : { ...r });
  dbGet = async (sql, ...args) => { const res = await client.execute({ sql, args }); return res.rows.length ? toRow(res.rows[0]) : undefined; };
  dbAll = async (sql, ...args) => { const res = await client.execute({ sql, args }); return res.rows.map(toRow); };
  dbRun = async (sql, ...args) => { const res = await client.execute({ sql, args }); return { lastInsertRowid: res.lastInsertRowid == null ? undefined : Number(res.lastInsertRowid), changes: res.rowsAffected }; };
  ready = (async () => {
    for (const stmt of SCHEMA.split(';')) { const s = stmt.trim(); if (s) await client.execute(s); }
    for (const m of ["ALTER TABLE goals ADD COLUMN goal_type TEXT NOT NULL DEFAULT 'Financial'", "ALTER TABLE goals ADD COLUMN timeframe TEXT NOT NULL DEFAULT 'Monthly'", "ALTER TABLE settings ADD COLUMN notify_tasks INTEGER NOT NULL DEFAULT 1", "ALTER TABLE settings ADD COLUMN notify_prayer INTEGER NOT NULL DEFAULT 1", "ALTER TABLE settings ADD COLUMN notify_dhikr INTEGER NOT NULL DEFAULT 1", "ALTER TABLE settings ADD COLUMN dhikr_freq TEXT NOT NULL DEFAULT 'hourly'"]) { try { await client.execute(m); } catch (e) {} }
  })();
} else {
  const { DatabaseSync } = require('node:sqlite');
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const db = new DatabaseSync(path.join(DATA_DIR, 'expense.db'));
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(SCHEMA);
  for (const m of ["ALTER TABLE goals ADD COLUMN goal_type TEXT NOT NULL DEFAULT 'Financial'", "ALTER TABLE goals ADD COLUMN timeframe TEXT NOT NULL DEFAULT 'Monthly'", "ALTER TABLE settings ADD COLUMN notify_tasks INTEGER NOT NULL DEFAULT 1", "ALTER TABLE settings ADD COLUMN notify_prayer INTEGER NOT NULL DEFAULT 1", "ALTER TABLE settings ADD COLUMN notify_dhikr INTEGER NOT NULL DEFAULT 1", "ALTER TABLE settings ADD COLUMN dhikr_freq TEXT NOT NULL DEFAULT 'hourly'"]) { try { db.exec(m); } catch (e) {} }
  dbGet = async (sql, ...args) => db.prepare(sql).get(...args);
  dbAll = async (sql, ...args) => db.prepare(sql).all(...args);
  dbRun = async (sql, ...args) => db.prepare(sql).run(...args);
  ready = Promise.resolve();
}

module.exports = { dbGet, dbAll, dbRun, ready, DATA_DIR };
