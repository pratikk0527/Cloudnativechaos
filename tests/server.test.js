import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import QRCode from "qrcode";
import { createAdmin } from "../server/auth.js";
import { createApp } from "../server/app.js";
import { openDatabase } from "../server/db.js";

async function createFixture() {
  const directory = await mkdtemp(path.join(os.tmpdir(), "cloudnativechaos-test-"));
  const databasePath = path.join(directory, "event.sqlite");
  let db = openDatabase(databasePath);
  await createAdmin(db, "organizer", "Strong-test-password-2027");
  const options = {
    db,
    storageDir: path.join(directory, "uploads"),
    publicBaseUrl: "https://passes.example",
    sessionSecret: "test-only-session-secret-that-is-long-enough",
  };
  let server;
  const start = () => new Promise((resolve) => {
    server = createApp(options).listen(0, () => resolve(`http://127.0.0.1:${server.address().port}`));
  });
  const close = () => new Promise((resolve, reject) => {
    if (!server?.listening) return resolve();
    server.close((error) => error ? reject(error) : resolve());
  });
  const baseUrl = await start();
  return {
    baseUrl,
    db,
    directory,
    async restart() {
      await close();
      db.close();
      db = openDatabase(databasePath);
      options.db = db;
      return start();
    },
    async dispose() {
      await close();
      db.close();
      await rm(directory, { recursive: true, force: true });
    },
  };
}

async function makePhoto() {
  return sharp({
    create: { width: 96, height: 72, channels: 3, background: { r: 219, g: 122, b: 34 } },
  }).png().toBuffer();
}

async function register(baseUrl, { name = "Ada Lovelace", email = "ada@example.com", organization = "Builders", photoType = "image/png", photo } = {}) {
  const form = new FormData();
  form.set("name", name);
  form.set("email", email);
  form.set("organization", organization);
  form.set("photoX", "75");
  form.set("photoY", "35");
  form.set("photo", new Blob([photo || await makePhoto()], { type: photoType }), "attendee.png");
  return fetch(`${baseUrl}/api/register`, { method: "POST", body: form });
}

function responseCookie(response) {
  const setCookie = response.headers.getSetCookie?.()[0] || response.headers.get("set-cookie");
  assert.ok(setCookie, "successful registration/login should establish a session cookie");
  return setCookie.split(";")[0];
}

async function json(response) {
  return response.json();
}

test("registration persists a private photo and stable server-issued pass across a server restart", async (t) => {
  const fixture = await createFixture();
  t.after(() => fixture.dispose());
  const response = await register(fixture.baseUrl, { email: "Ada@Example.com", photo: await makePhoto() });
  assert.equal(response.status, 201);
  const cookie = responseCookie(response);
  const registered = await json(response);
  assert.match(registered.attendee.registrationId, /^CNC-2027-[0-9A-F-]{36}$/);
  assert.equal(registered.attendee.email, "Ada@Example.com");
  assert.equal("qrToken" in registered.attendee, false);

  const row = fixture.db.prepare("SELECT * FROM attendees WHERE id = ?").get(registered.attendee.id);
  assert.equal(row.email_normalized, "ada@example.com");
  assert.match(row.qr_token, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(row.photo_x, 75);
  assert.equal(row.photo_y, 35);
  assert.equal(row.pass_status, "active");
  assert.equal(row.verification_status, "unverified");
  assert.equal((await readdir(path.join(fixture.directory, "uploads"))).length, 1);

  const headers = { Cookie: cookie };
  const svgResponse = await fetch(`${fixture.baseUrl}/api/me/pass.svg`, { headers });
  assert.equal(svgResponse.status, 200);
  const svg = await svgResponse.text();
  const qrUrl = `https://passes.example/verify/${row.qr_token}`;
  const expectedQr = await QRCode.toString(qrUrl, {
    type: "svg",
    width: 132,
    margin: 2,
    errorCorrectionLevel: "M",
    color: { dark: "#101827", light: "#FFFFFF" },
  });
  assert.ok(svg.includes(expectedQr.replace("<svg ", '<svg x="812" y="766" ')));
  assert.match(svg, new RegExp(row.registration_id));
  assert.doesNotMatch(svg, /Ada@Example\.com/);

  const pngResponse = await fetch(`${fixture.baseUrl}/api/me/pass.png`, { headers });
  assert.equal(pngResponse.status, 200);
  const image = await sharp(Buffer.from(await pngResponse.arrayBuffer())).metadata();
  assert.deepEqual({ width: image.width, height: image.height, format: image.format }, { width: 1080, height: 1350, format: "png" });
  const download = await fetch(`${fixture.baseUrl}/api/me/pass.png?download=1`, { headers });
  assert.match(download.headers.get("content-disposition"), new RegExp(`${row.registration_id}\\.png`));

  const verify = await fetch(`${fixture.baseUrl}/verify/${row.qr_token}`);
  assert.equal(verify.status, 200);
  const verificationPage = await verify.text();
  assert.match(verificationPage, /Pass verified/);
  assert.doesNotMatch(verificationPage, /Ada@Example\.com|Lovelace/);
  assert.equal(fixture.db.prepare("SELECT verification_status FROM attendees WHERE id = ?").get(row.id).verification_status, "verified");

  const restartedBaseUrl = await fixture.restart();
  const restored = await json(await fetch(`${restartedBaseUrl}/api/me`, { headers }));
  assert.equal(restored.attendee.registrationId, row.registration_id);
  const refreshedPass = await (await fetch(`${restartedBaseUrl}/api/me/pass.svg`, { headers })).text();
  assert.match(refreshedPass, new RegExp(row.registration_id));
});

test("database uniqueness rejects case-insensitive duplicate emails and issues distinct IDs", async (t) => {
  const fixture = await createFixture();
  t.after(() => fixture.dispose());
  const first = await register(fixture.baseUrl, { email: "same@example.com" });
  const firstData = await json(first);
  assert.equal(first.status, 201);
  const second = await register(fixture.baseUrl, { name: "Grace Hopper", email: "other@example.com" });
  const secondData = await json(second);
  assert.equal(second.status, 201);
  assert.notEqual(firstData.attendee.registrationId, secondData.attendee.registrationId);

  const duplicate = await register(fixture.baseUrl, { email: "SAME@example.com" });
  assert.equal(duplicate.status, 409);
  assert.match((await json(duplicate)).error, /already has a registration/i);
  assert.equal(fixture.db.prepare("SELECT COUNT(*) AS count FROM attendees").get().count, 2);
  assert.equal((await readdir(path.join(fixture.directory, "uploads"))).length, 2);
});

test("image validation rejects invalid image bytes and unsupported upload formats", async (t) => {
  const fixture = await createFixture();
  t.after(() => fixture.dispose());
  const invalidImage = await register(fixture.baseUrl, { email: "bad-image@example.com", photo: Buffer.from("not an image") });
  assert.equal(invalidImage.status, 400);
  assert.match((await json(invalidImage)).error, /not a supported image/i);

  const unsupported = await register(fixture.baseUrl, { email: "text@example.com", photoType: "text/plain", photo: Buffer.from("not a photo") });
  assert.equal(unsupported.status, 400);
  assert.equal(fixture.db.prepare("SELECT COUNT(*) AS count FROM attendees").get().count, 0);
});

test("production mode requires a long session secret and a configured HTTPS verification origin", () => {
  const db = openDatabase(":memory:");
  try {
    assert.throws(
      () => createApp({ db, production: true, sessionSecret: "short", publicBaseUrl: "https://passes.example" }),
      /at least 32 characters/i,
    );
    assert.throws(
      () => createApp({ db, production: true, sessionSecret: "x".repeat(48), publicBaseUrl: "http://passes.example" }),
      /HTTPS in production/i,
    );
    assert.throws(
      () => createApp({ db, production: true, sessionSecret: "x".repeat(48), publicBaseUrl: "" }),
      /PUBLIC_BASE_URL/i,
    );
  } finally {
    db.close();
  }
});

test("admin authentication protects attendee data and supports check-in override, edit, CSV, and delete", async (t) => {
  const fixture = await createFixture();
  t.after(() => fixture.dispose());
  const registration = await register(fixture.baseUrl, { email: "person@example.com", organization: '=CMD("x")' });
  const attendee = (await json(registration)).attendee;
  assert.equal((await fetch(`${fixture.baseUrl}/api/admin/attendees`)).status, 401);
  assert.equal((await fetch(`${fixture.baseUrl}/api/admin/attendees/${attendee.id}/photo`)).status, 401);

  const badLogin = await fetch(`${fixture.baseUrl}/api/admin/login`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "organizer", password: "wrong-password" }),
  });
  assert.equal(badLogin.status, 401);
  const login = await fetch(`${fixture.baseUrl}/api/admin/login`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: "ORGANIZER", password: "Strong-test-password-2027" }),
  });
  assert.equal(login.status, 200);
  const adminCookie = responseCookie(login);
  const adminHeaders = { Cookie: adminCookie };

  const stats = await json(await fetch(`${fixture.baseUrl}/api/admin/stats`, { headers: adminHeaders }));
  assert.deepEqual(stats, { registered: 1, verified: 0, checkedIn: 0 });

  const checkInUrl = `${fixture.baseUrl}/api/admin/verify`;
  const checkInOptions = (override = false) => ({
    method: "POST", headers: { ...adminHeaders, "Content-Type": "application/json" },
    body: JSON.stringify({ value: attendee.registrationId, checkIn: true, override }),
  });
  assert.equal((await fetch(checkInUrl, checkInOptions())).status, 200);
  const repeated = await fetch(checkInUrl, checkInOptions());
  assert.equal(repeated.status, 409);
  assert.equal((await json(repeated)).alreadyCheckedIn, true);
  assert.equal((await fetch(checkInUrl, checkInOptions(true))).status, 200);

  const csv = await fetch(`${fixture.baseUrl}/api/admin/export.csv`, { headers: adminHeaders });
  assert.equal(csv.status, 200);
  const csvText = await csv.text();
  assert.match(csvText, /registration_id,full_name,email/);
  assert.match(csvText, /"'=CMD\(""x""\)"/);

  const patch = new FormData();
  patch.set("name", "Ada Byron");
  patch.set("email", "person@example.com");
  patch.set("organization", "Revised");
  patch.set("photoX", "75");
  patch.set("photoY", "35");
  patch.set("passStatus", "active");
  const edited = await fetch(`${fixture.baseUrl}/api/admin/attendees/${attendee.id}`, {
    method: "PATCH", headers: adminHeaders, body: patch,
  });
  assert.equal(edited.status, 200);
  assert.equal((await json(edited)).attendee.name, "Ada Byron");

  const regenerated = await json(await fetch(`${fixture.baseUrl}/api/admin/attendees/${attendee.id}/regenerate`, {
    method: "POST", headers: adminHeaders,
  }));
  assert.equal(regenerated.registrationId, attendee.registrationId);

  const deleted = await fetch(`${fixture.baseUrl}/api/admin/attendees/${attendee.id}`, {
    method: "DELETE", headers: adminHeaders,
  });
  assert.equal(deleted.status, 204);
  assert.equal(fixture.db.prepare("SELECT COUNT(*) AS count FROM attendees").get().count, 0);
});
