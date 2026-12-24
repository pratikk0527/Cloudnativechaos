import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import path from "node:path";

export function openDatabase(filename = process.env.EVENT_PASS_DB || "data/event-pass.sqlite") {
  if (filename !== ":memory:") mkdirSync(path.dirname(path.resolve(filename)), { recursive: true });

  const db = new Database(filename);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.exec(`
    CREATE TABLE IF NOT EXISTS attendees (
      id INTEGER PRIMARY KEY,
      registration_id TEXT NOT NULL UNIQUE,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL,
      email_normalized TEXT NOT NULL UNIQUE,
      organization TEXT NOT NULL DEFAULT '',
      photo_file TEXT NOT NULL,
      photo_x INTEGER NOT NULL DEFAULT 50 CHECK (photo_x BETWEEN 0 AND 100),
      photo_y INTEGER NOT NULL DEFAULT 50 CHECK (photo_y BETWEEN 0 AND 100),
      qr_token TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL,
      pass_status TEXT NOT NULL DEFAULT 'active' CHECK (pass_status IN ('active', 'revoked')),
      verification_status TEXT NOT NULL DEFAULT 'unverified' CHECK (verification_status IN ('unverified', 'verified')),
      verified_at TEXT,
      checked_in_at TEXT
    );
    CREATE INDEX IF NOT EXISTS attendees_name_idx ON attendees(full_name COLLATE NOCASE);
    CREATE INDEX IF NOT EXISTS attendees_created_idx ON attendees(created_at);

    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY,
      username TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_salt TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      sid TEXT PRIMARY KEY,
      sess TEXT NOT NULL,
      expires INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS sessions_expires_idx ON sessions(expires);
  `);
  return db;
}
