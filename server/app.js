import express from "express";
import session from "express-session";
import multer from "multer";
import sharp from "sharp";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createPassRecord, renderPassSvg } from "../src/pass.js";
import { SQLiteSessionStore, verifyPassword } from "./auth.js";
import { openDatabase } from "./db.js";
import { getCroppedPhotoDataUrl, readPhoto, removePhoto, savePhoto, validCropPosition } from "./images.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const asyncRoute = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter(_req, file, callback) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
      callback(new Error("Upload a JPG, PNG, or WebP photo no larger than 5 MB."));
      return;
    }
    callback(null, true);
  },
});

function normalizedEmail(value) {
  return String(value ?? "").trim().toLowerCase();
}

function safeAttendee(row) {
  if (!row) return null;
  return {
    id: row.id,
    registrationId: row.registration_id,
    name: row.full_name,
    email: row.email,
    organization: row.organization,
    photoX: row.photo_x,
    photoY: row.photo_y,
    registeredAt: row.created_at,
    passStatus: row.pass_status,
    verificationStatus: row.verification_status,
    verifiedAt: row.verified_at,
    checkedInAt: row.checked_in_at,
  };
}

function adminAttendee(row) {
  return { ...safeAttendee(row), photoUrl: `/api/admin/attendees/${row.id}/photo` };
}

function validRequestFields(body) {
  const name = String(body.name ?? "").trim();
  const email = String(body.email ?? "").trim();
  const organization = String(body.organization ?? "").trim();
  const photoX = validCropPosition(body.photoX);
  const photoY = validCropPosition(body.photoY);
  if (!name || name.length > 80) return { error: "Enter a name between 1 and 80 characters." };
  if (!emailPattern.test(email) || email.length > 254) return { error: "Enter a valid email address." };
  if (organization.length > 120) return { error: "Organization must be 120 characters or fewer." };
  if (photoX === null || photoY === null) return { error: "Photo position must be between 0 and 100." };
  return { name, email, emailNormalized: normalizedEmail(email), organization, photoX, photoY };
}

function verificationUrl(req, token, publicBaseUrl) {
  const origin = publicBaseUrl || `${req.protocol}://${req.get("host")}`;
  return new URL(`/verify/${encodeURIComponent(token)}`, origin).toString();
}

function withPrivateHeaders(res, contentType) {
  res.set({ "Cache-Control": "private, no-store", "Content-Type": contentType, "X-Content-Type-Options": "nosniff" });
}

async function createPassSvg(row, req, directory, publicBaseUrl) {
  const photoDataUrl = await getCroppedPhotoDataUrl(row.photo_file, row.photo_x, row.photo_y, directory);
  return renderPassSvg(createPassRecord(row, {
    qrUrl: verificationUrl(req, row.qr_token, publicBaseUrl),
    photoDataUrl,
  }));
}

function requireAdmin(req, res, next) {
  if (!req.session.adminId) return res.status(401).json({ error: "Administrator sign-in is required." });
  next();
}

function attendeeQuery(db, id) {
  return db.prepare("SELECT * FROM attendees WHERE id = ?").get(id);
}

export function createApp({
  db = openDatabase(),
  storageDir = process.env.EVENT_PASS_UPLOADS || "data/uploads",
  publicBaseUrl = process.env.PUBLIC_BASE_URL || process.env.RENDER_EXTERNAL_URL || "",
  production = process.env.NODE_ENV === "production",
  sessionSecret = process.env.SESSION_SECRET || (production ? "" : randomBytes(32).toString("hex")),
  frontendMiddleware,
  frontendIndex = path.join(root, "dist", "index.html"),
} = {}) {
  if (publicBaseUrl) {
    const parsed = new URL(publicBaseUrl);
    if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password) {
      throw new Error("PUBLIC_BASE_URL must be an HTTP(S) origin or base URL without credentials.");
    }
    if (production && parsed.protocol !== "https:" && !["localhost", "127.0.0.1", "::1"].includes(parsed.hostname)) {
      throw new Error("PUBLIC_BASE_URL must use HTTPS in production.");
    }
    publicBaseUrl = parsed.origin;
  }
  if (production && (!sessionSecret || sessionSecret.length < 32)) throw new Error("SESSION_SECRET must be configured with at least 32 characters in production.");
  if (production && !publicBaseUrl) throw new Error("PUBLIC_BASE_URL must be configured in production.");

  const uploadDirectory = path.resolve(storageDir);
  const app = express();
  app.disable("x-powered-by");
  if (production) app.set("trust proxy", 1);
  app.use(express.json({ limit: "256kb" }));
  app.use(session({
    name: "cnc.sid",
    secret: sessionSecret,
    store: new SQLiteSessionStore(db),
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: "lax", secure: production, maxAge: 7 * 24 * 60 * 60 * 1000 },
  }));

  app.get("/api/me", (req, res) => {
    const attendee = req.session.attendeeId && attendeeQuery(db, req.session.attendeeId);
    res.json({ attendee: safeAttendee(attendee) });
  });

  app.post("/api/register", upload.single("photo"), asyncRoute(async (req, res) => {
    const fields = validRequestFields(req.body);
    if (fields.error) return res.status(400).json({ error: fields.error });
    if (!req.file || !req.file.mimetype.startsWith("image/")) {
      return res.status(400).json({ error: "Choose a JPG, PNG, or WebP participant photo." });
    }

    const existing = db.prepare("SELECT * FROM attendees WHERE email_normalized = ?").get(fields.emailNormalized);
    if (existing) {
      if (req.session.attendeeId === existing.id) return res.json({ attendee: safeAttendee(existing) });
      return res.status(409).json({ error: "This email already has a registration. Contact the event organizers for help." });
    }

    const filename = await savePhoto(req.file, uploadDirectory);
    try {
      let attendee;
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const registrationId = `CNC-2027-${randomUUID().toUpperCase()}`;
        const token = randomBytes(32).toString("base64url");
        try {
          const result = db.prepare(`
            INSERT INTO attendees
              (registration_id, full_name, email, email_normalized, organization, photo_file, photo_x, photo_y, qr_token, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `).run(
            registrationId, fields.name, fields.email, fields.emailNormalized, fields.organization,
            filename, fields.photoX, fields.photoY, token, new Date().toISOString(),
          );
          attendee = attendeeQuery(db, result.lastInsertRowid);
          break;
        } catch (error) {
          const duplicate = db.prepare("SELECT id FROM attendees WHERE email_normalized = ?").get(fields.emailNormalized);
          if (duplicate) {
            await removePhoto(filename, uploadDirectory);
            return res.status(409).json({ error: "This email already has a registration. Contact the event organizers for help." });
          }
          if (attempt === 2 || !String(error.code).startsWith("SQLITE_CONSTRAINT")) throw error;
        }
      }
      if (!attendee) throw new Error("Could not allocate a unique registration ID.");
      req.session.attendeeId = attendee.id;
      return res.status(201).json({ attendee: safeAttendee(attendee) });
    } catch (error) {
      await removePhoto(filename, uploadDirectory);
      throw error;
    }
  }));

  app.get("/api/me/photo", asyncRoute(async (req, res) => {
    const attendee = req.session.attendeeId && attendeeQuery(db, req.session.attendeeId);
    if (!attendee) return res.status(401).json({ error: "No attendee session is active." });
    const image = await readPhoto(attendee.photo_file, uploadDirectory);
    withPrivateHeaders(res, "image/webp");
    res.send(image);
  }));

  app.get("/api/me/pass.svg", asyncRoute(async (req, res) => {
    const attendee = req.session.attendeeId && attendeeQuery(db, req.session.attendeeId);
    if (!attendee) return res.status(401).json({ error: "No attendee session is active." });
    if (attendee.pass_status !== "active") return res.status(410).json({ error: "This pass is no longer active." });
    const svg = await createPassSvg(attendee, req, uploadDirectory, publicBaseUrl);
    withPrivateHeaders(res, "image/svg+xml; charset=utf-8");
    res.send(svg);
  }));

  app.get("/api/me/pass.png", asyncRoute(async (req, res) => {
    const attendee = req.session.attendeeId && attendeeQuery(db, req.session.attendeeId);
    if (!attendee) return res.status(401).json({ error: "No attendee session is active." });
    if (attendee.pass_status !== "active") return res.status(410).json({ error: "This pass is no longer active." });
    const svg = await createPassSvg(attendee, req, uploadDirectory, publicBaseUrl);
    const png = await sharp(Buffer.from(svg)).png().toBuffer();
    withPrivateHeaders(res, "image/png");
    if (req.query.download === "1") res.set("Content-Disposition", `attachment; filename="${attendee.registration_id}.png"`);
    res.send(png);
  }));

  app.get("/verify/:token", (req, res) => {
    const row = db.prepare("SELECT pass_status, verification_status FROM attendees WHERE qr_token = ?").get(req.params.token);
    const valid = row?.pass_status === "active";
    if (valid) db.prepare("UPDATE attendees SET verification_status = 'verified', verified_at = COALESCE(verified_at, ?) WHERE qr_token = ?").run(new Date().toISOString(), req.params.token);
    const title = valid ? "Pass verified" : "Pass not valid";
    const detail = valid ? "This Cloudnativechaos participant pass is valid." : "This pass could not be verified.";
    res.set({ "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
    res.status(valid ? 200 : 404).type("html").send(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="dark"><title>${title}</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#101827;color:#f5f6f8;font:16px system-ui"><main style="max-width:28rem;padding:2rem;text-align:center;border:1px solid #34415c;border-radius:20px;background:#182236"><p style="color:#ff9900">CLOUDNATIVECHAOS</p><h1>${title}</h1><p>${detail}</p></main></body></html>`);
  });

  app.post("/api/admin/login", asyncRoute(async (req, res, next) => {
    const username = String(req.body?.username ?? "").trim().toLowerCase();
    const password = String(req.body?.password ?? "");
    const admin = db.prepare("SELECT * FROM admins WHERE username = ?").get(username);
    const passwordValid = await verifyPassword(
      password,
      admin?.password_salt || "invalid-admin-account-salt",
      admin?.password_hash || "0".repeat(128),
    );
    if (!admin || !passwordValid) return res.status(401).json({ error: "Invalid username or password." });
    req.session.regenerate((error) => {
      if (error) return next(error);
      req.session.adminId = admin.id;
      req.session.save((saveError) => {
        if (saveError) return next(saveError);
        res.json({ username: admin.username });
      });
    });
  }));

  app.get("/api/admin/me", requireAdmin, (req, res) => {
    const admin = db.prepare("SELECT username FROM admins WHERE id = ?").get(req.session.adminId);
    if (!admin) return res.status(401).json({ error: "Administrator sign-in is required." });
    res.json({ username: admin.username });
  });

  app.post("/api/admin/logout", requireAdmin, (req, res, next) => {
    req.session.destroy((error) => {
      if (error) return next(error);
      res.clearCookie("cnc.sid", { httpOnly: true, sameSite: "lax", secure: production });
      res.status(204).end();
    });
  });

  app.get("/api/admin/stats", requireAdmin, (_req, res) => {
    const stats = db.prepare(`
      SELECT COUNT(*) AS registered,
        SUM(CASE WHEN verification_status = 'verified' THEN 1 ELSE 0 END) AS verified,
        SUM(CASE WHEN checked_in_at IS NOT NULL THEN 1 ELSE 0 END) AS checkedIn
      FROM attendees
    `).get();
    res.json({ registered: stats.registered, verified: stats.verified || 0, checkedIn: stats.checkedIn || 0 });
  });

  app.get("/api/admin/attendees", requireAdmin, (req, res) => {
    const query = String(req.query.q ?? "").trim().slice(0, 120);
    const pattern = `%${query}%`;
    const rows = db.prepare(`
      SELECT * FROM attendees
      WHERE ? = '' OR full_name LIKE ? COLLATE NOCASE OR email LIKE ? COLLATE NOCASE OR registration_id LIKE ? COLLATE NOCASE
      ORDER BY created_at DESC, id DESC
      LIMIT 200
    `).all(query, pattern, pattern, pattern);
    res.json({ attendees: rows.map(adminAttendee), truncated: rows.length === 200 });
  });

  app.get("/api/admin/attendees/:id", requireAdmin, (req, res) => {
    const row = attendeeQuery(db, req.params.id);
    if (!row) return res.status(404).json({ error: "Attendee not found." });
    res.json({ attendee: adminAttendee(row) });
  });

  app.get("/api/admin/attendees/:id/photo", requireAdmin, asyncRoute(async (req, res) => {
    const row = attendeeQuery(db, req.params.id);
    if (!row) return res.status(404).json({ error: "Attendee not found." });
    const image = await readPhoto(row.photo_file, uploadDirectory);
    withPrivateHeaders(res, "image/webp");
    res.send(image);
  }));

  app.patch("/api/admin/attendees/:id", requireAdmin, upload.single("photo"), asyncRoute(async (req, res) => {
    const row = attendeeQuery(db, req.params.id);
    if (!row) return res.status(404).json({ error: "Attendee not found." });
    const fields = validRequestFields(req.body);
    if (fields.error) return res.status(400).json({ error: fields.error });
    const passStatus = req.body.passStatus ?? row.pass_status;
    if (!["active", "revoked"].includes(passStatus)) return res.status(400).json({ error: "Pass status must be active or revoked." });
    let replacement = null;
    try {
      if (req.file) replacement = await savePhoto(req.file, uploadDirectory);
      db.prepare(`
        UPDATE attendees SET full_name = ?, email = ?, email_normalized = ?, organization = ?,
          photo_x = ?, photo_y = ?, photo_file = ?, pass_status = ?
        WHERE id = ?
      `).run(
        fields.name, fields.email, fields.emailNormalized, fields.organization,
        fields.photoX, fields.photoY, replacement || row.photo_file, passStatus, row.id,
      );
    } catch (error) {
      if (replacement) await removePhoto(replacement, uploadDirectory);
      if (String(error.code).includes("CONSTRAINT")) return res.status(409).json({ error: "That email is already registered." });
      throw error;
    }
    if (replacement) await removePhoto(row.photo_file, uploadDirectory);
    res.json({ attendee: adminAttendee(attendeeQuery(db, row.id)) });
  }));

  app.delete("/api/admin/attendees/:id", requireAdmin, asyncRoute(async (req, res) => {
    const row = attendeeQuery(db, req.params.id);
    if (!row) return res.status(404).json({ error: "Attendee not found." });
    db.prepare("DELETE FROM attendees WHERE id = ?").run(row.id);
    await removePhoto(row.photo_file, uploadDirectory);
    res.status(204).end();
  }));

  app.post("/api/admin/attendees/:id/regenerate", requireAdmin, (req, res) => {
    const row = attendeeQuery(db, req.params.id);
    if (!row) return res.status(404).json({ error: "Attendee not found." });
    res.json({ registrationId: row.registration_id, passUrl: `/api/admin/attendees/${row.id}/pass.png` });
  });

  const adminPass = (format) => asyncRoute(async (req, res) => {
    const row = attendeeQuery(db, req.params.id);
    if (!row) return res.status(404).json({ error: "Attendee not found." });
    if (row.pass_status !== "active") return res.status(410).json({ error: "This pass is no longer active." });
    const svg = await createPassSvg(row, req, uploadDirectory, publicBaseUrl);
    const data = format === "png" ? await sharp(Buffer.from(svg)).png().toBuffer() : svg;
    withPrivateHeaders(res, format === "png" ? "image/png" : "image/svg+xml; charset=utf-8");
    if (format === "png" && req.query.download === "1") res.set("Content-Disposition", `attachment; filename="${row.registration_id}.png"`);
    res.send(data);
  });
  app.get("/api/admin/attendees/:id/pass.svg", requireAdmin, adminPass("svg"));
  app.get("/api/admin/attendees/:id/pass.png", requireAdmin, adminPass("png"));

  app.post("/api/admin/verify", requireAdmin, (req, res) => {
    const code = String(req.body?.value ?? "").trim();
    if (!code || code.length > 512) return res.status(400).json({ error: "Scan a valid pass QR code." });
    const row = db.prepare("SELECT * FROM attendees WHERE registration_id = ? OR qr_token = ?").get(code, code);
    if (!row || row.pass_status !== "active") return res.status(404).json({ valid: false, error: "Invalid or revoked pass." });
    const now = new Date().toISOString();
    db.prepare("UPDATE attendees SET verification_status = 'verified', verified_at = COALESCE(verified_at, ?) WHERE id = ?").run(now, row.id);
    if (req.body?.checkIn === true && row.checked_in_at && req.body?.override !== true) {
      return res.status(409).json({ valid: true, alreadyCheckedIn: true, attendee: adminAttendee(row), error: "This attendee has already checked in." });
    }
    if (req.body?.checkIn === true) {
      db.prepare("UPDATE attendees SET checked_in_at = ? WHERE id = ?").run(now, row.id);
    }
    res.json({ valid: true, attendee: adminAttendee(attendeeQuery(db, row.id)) });
  });

  app.get("/api/admin/export.csv", requireAdmin, (req, res) => {
    const rows = db.prepare("SELECT * FROM attendees ORDER BY created_at DESC, id DESC").all();
    const safeCell = (value) => {
      let text = String(value ?? "");
      if (/^[\s]*[=+\-@]/.test(text)) text = `'${text}`;
      return `"${text.replaceAll('"', '""')}"`;
    };
    const columns = ["registration_id", "full_name", "email", "organization", "created_at", "pass_status", "verification_status", "verified_at", "checked_in_at"];
    const csv = [columns.join(","), ...rows.map((row) => columns.map((column) => safeCell(row[column])).join(","))].join("\r\n");
    res.set({ "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="cloudnativechaos-attendees.csv"', "Cache-Control": "private, no-store" }).send(csv);
  });

  if (frontendMiddleware) app.use(frontendMiddleware);
  if (production) {
    app.get(/.*/, (req, res, next) => {
      if (req.method !== "GET" || req.path.startsWith("/api/")) return next();
      res.sendFile(frontendIndex, (error) => { if (error) next(error); });
    });
  }

  app.use((error, _req, res, _next) => {
    if (error instanceof multer.MulterError) return res.status(400).json({ error: error.code === "LIMIT_FILE_SIZE" ? "Photo must be 5 MB or smaller." : "The uploaded photo could not be accepted." });
    if (error.message?.startsWith("Upload a JPG") || error.message?.startsWith("The uploaded file")) return res.status(400).json({ error: error.message });
    console.error("Event pass request failed.", error);
    res.status(500).json({ error: "The request could not be completed. Please try again." });
  });

  return app;
}

async function startServer() {
  const db = openDatabase();
  const production = process.env.NODE_ENV === "production" || process.argv.includes("--production");
  let frontendMiddleware;
  if (production) {
    frontendMiddleware = express.static(path.join(root, "dist"), { index: false, maxAge: "1h" });
  } else {
    const { createServer } = await import("vite");
    const vite = await createServer({ server: { middlewareMode: true }, appType: "spa" });
    frontendMiddleware = vite.middlewares;
  }
  const app = createApp({ db, production, sessionSecret: await loadSessionSecret(production), frontendMiddleware });
  const port = Number(process.env.PORT || 3000);
  const server = app.listen(port, () => console.log(`Cloudnativechaos pass app listening on http://localhost:${port}`));
  const shutdown = () => server.close(() => { db.close(); process.exit(0); });
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

async function loadSessionSecret(production) {
  if (process.env.SESSION_SECRET) {
    if (process.env.SESSION_SECRET.length < 32) throw new Error("SESSION_SECRET must contain at least 32 characters.");
    return process.env.SESSION_SECRET;
  }
  if (production) throw new Error("SESSION_SECRET must be configured in production.");
  const filename = path.resolve(process.env.EVENT_PASS_SESSION_SECRET_FILE || "data/session-secret");
  try {
    const secret = (await readFile(filename, "utf8")).trim();
    if (secret.length < 32) throw new Error("The development session secret file must contain at least 32 characters.");
    return secret;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    await mkdir(path.dirname(filename), { recursive: true });
    const secret = randomBytes(48).toString("base64url");
    try {
      await writeFile(filename, secret, { encoding: "utf8", mode: 0o600, flag: "wx" });
      return secret;
    } catch (writeError) {
      if (writeError.code !== "EEXIST") throw writeError;
      return (await readFile(filename, "utf8")).trim();
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  await mkdir(process.env.EVENT_PASS_UPLOADS || "data/uploads", { recursive: true });
  await startServer();
}
