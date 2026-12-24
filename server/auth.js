import { promisify } from "node:util";
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import session from "express-session";

const scrypt = promisify(scryptCallback);

export class SQLiteSessionStore extends session.Store {
  constructor(db) {
    super();
    this.db = db;
    this.read = db.prepare("SELECT sess, expires FROM sessions WHERE sid = ?");
    this.write = db.prepare(`
      INSERT INTO sessions (sid, sess, expires) VALUES (?, ?, ?)
      ON CONFLICT(sid) DO UPDATE SET sess = excluded.sess, expires = excluded.expires
    `);
    this.remove = db.prepare("DELETE FROM sessions WHERE sid = ?");
    this.cleanup = db.prepare("DELETE FROM sessions WHERE expires <= ?");
  }

  get(sid, callback) {
    try {
      const row = this.read.get(sid);
      if (!row) return callback(null, null);
      if (row.expires <= Date.now()) {
        this.remove.run(sid);
        return callback(null, null);
      }
      callback(null, JSON.parse(row.sess));
    } catch (error) {
      callback(error);
    }
  }

  set(sid, value, callback = () => {}) {
    try {
      const expires = value.cookie?.expires ? new Date(value.cookie.expires).getTime() : Date.now() + 86400000;
      this.write.run(sid, JSON.stringify(value), expires);
      this.cleanup.run(Date.now());
      callback(null);
    } catch (error) {
      callback(error);
    }
  }

  touch(sid, value, callback = () => {}) {
    this.set(sid, value, callback);
  }

  destroy(sid, callback = () => {}) {
    try {
      this.remove.run(sid);
      callback(null);
    } catch (error) {
      callback(error);
    }
  }
}

export async function hashPassword(password) {
  if (typeof password !== "string" || password.length < 12 || password.length > 256) {
    throw new Error("Admin passwords must be 12–256 characters.");
  }
  const salt = randomBytes(16).toString("hex");
  const hash = await scrypt(password, salt, 64);
  return { salt, hash: hash.toString("hex") };
}

export async function verifyPassword(password, salt, expectedHex) {
  if (typeof password !== "string" || typeof salt !== "string" || !/^[a-f0-9]{128}$/i.test(expectedHex ?? "")) {
    return false;
  }
  const expected = Buffer.from(expectedHex, "hex");
  const actual = await scrypt(password, salt, expected.length);
  return timingSafeEqual(actual, expected);
}

export async function createAdmin(db, username, password) {
  const normalized = String(username ?? "").trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9._-]{2,63}$/.test(normalized)) {
    throw new Error("Admin usernames must be 3–64 letters, numbers, dots, underscores, or hyphens.");
  }
  const { salt, hash } = await hashPassword(password);
  const result = db.prepare(`
    INSERT INTO admins (username, password_salt, password_hash, created_at)
    VALUES (?, ?, ?, ?)
  `).run(normalized, salt, hash, new Date().toISOString());
  return result.lastInsertRowid;
}
