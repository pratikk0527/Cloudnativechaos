import { Html5Qrcode } from "html5-qrcode";

const shell = document.querySelector(".generator");
shell.classList.add("admin-shell");
shell.innerHTML = `
  <div class="ev-backdrop" aria-hidden="true">
    <canvas id="ev-3d-canvas"></canvas>
    <div class="ev-cursor-light"></div>
  </div>
  <section class="admin-page">
    <header class="admin-header ev-glass">
      <a href="/" class="brand-lockup"><img src="/assets/brand/cnc-header.jpg" alt="Cloud Native Chaos Pune" /><img src="/assets/brand/tag.png" alt="Cloudnativechaos — From Classroom to Production" /></a>
      <a href="/" class="admin-back">← Event page</a>
    </header>
    <div id="admin-content" aria-live="polite"></div>
    <p id="admin-message" class="admin-message" role="status"></p>
  </section>
  <dialog id="attendee-dialog" class="attendee-dialog"></dialog>
`;

const content = document.querySelector("#admin-content");
const message = document.querySelector("#admin-message");
const dialog = document.querySelector("#attendee-dialog");
let scanner;
let scanBusy = false;

function node(tag, className = "", value = "") {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (value) element.textContent = value;
  return element;
}

async function request(url, options = {}) {
  const response = await fetch(url, { credentials: "same-origin", ...options });
  if (response.status === 204) return null;
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(result.error || "The request could not be completed.");
    error.status = response.status;
    error.data = result;
    throw error;
  }
  return result;
}

function setMessage(text, kind = "") {
  message.textContent = text;
  message.className = `admin-message ${kind}`.trim();
}

function renderLogin() {
  content.innerHTML = `
    <div class="admin-login">
      <p class="eyebrow">ORGANIZER ACCESS</p>
      <h1>Attendee dashboard</h1>
      <p>Sign in to manage registrations and verify event passes.</p>
      <form id="admin-login-form">
        <label for="admin-username">Username</label>
        <input id="admin-username" name="username" autocomplete="username" required />
        <label for="admin-password">Password</label>
        <input id="admin-password" name="password" type="password" autocomplete="current-password" required />
        <button class="generate-button" type="submit">Sign in <span aria-hidden="true">↗</span></button>
      </form>
    </div>
  `;
  content.querySelector("#admin-login-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = event.currentTarget.querySelector("button");
    button.disabled = true;
    setMessage("");
    try {
      const form = new FormData(event.currentTarget);
      const result = await request("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: form.get("username"), password: form.get("password") }),
      });
      renderDashboard(result.username);
    } catch (error) {
      setMessage(error.message, "error");
    } finally {
      button.disabled = false;
    }
  });
}

function renderDashboard(username) {
  content.innerHTML = `
    <div class="dashboard-title">
      <div><p class="eyebrow">CLOUDNATIVECHAOS · 4 JANUARY 2027</p><h1>Attendee dashboard</h1></div>
      <div class="dashboard-actions">
        <a class="download-button" href="/api/admin/export.csv">Export CSV</a>
        <button id="admin-logout" class="print-button" type="button">Sign out ${username}</button>
      </div>
    </div>
    <div class="stats-grid" aria-label="Registration totals">
      <article><span>Registered</span><strong id="stat-registered">—</strong></article>
      <article><span>Verified</span><strong id="stat-verified">—</strong></article>
      <article><span>Checked in</span><strong id="stat-checked-in">—</strong></article>
    </div>
    <section class="scanner-panel" aria-labelledby="scanner-title">
      <div><h2 id="scanner-title">Pass verification</h2><p>Scan an attendee QR code to verify the pass and record arrival.</p></div>
      <button id="start-scanner" class="generate-button" type="button">Start camera scanner <span aria-hidden="true">⌖</span></button>
      <button id="stop-scanner" class="print-button" type="button" hidden>Stop camera</button>
      <div id="qr-reader" class="qr-reader" hidden></div>
      <div id="scan-result" class="scan-result" role="status"></div>
    </section>
    <section class="attendees-panel">
      <div class="attendees-heading"><div><h2>Registered attendees</h2><p>Search by name, email, or registration ID.</p></div>
        <input id="attendee-search" type="search" placeholder="Search attendees…" aria-label="Search attendees" />
      </div>
      <div class="table-wrap"><table><thead><tr><th>Attendee</th><th>Registration ID</th><th>Registered</th><th>Status</th><th>Check-in</th><th>Actions</th></tr></thead><tbody id="attendee-rows"></tbody></table></div>
      <p id="list-empty" class="list-empty" hidden>No attendees match this search.</p>
      <p id="list-truncated" class="list-empty" hidden>Showing the latest 200 matches. Refine your search to see others.</p>
    </section>
  `;

  document.querySelector("#admin-logout").addEventListener("click", async () => {
    try {
      await request("/api/admin/logout", { method: "POST" });
      setMessage("You have signed out.");
      renderLogin();
    } catch (error) {
      setMessage(error.message, "error");
    }
  });

  const search = document.querySelector("#attendee-search");
  let searchTimer;
  search.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => loadAttendees(search.value), 180);
  });
  document.querySelector("#start-scanner").addEventListener("click", startScanner);
  document.querySelector("#stop-scanner").addEventListener("click", stopScanner);
  Promise.all([loadStats(), loadAttendees("")]).catch((error) => setMessage(error.message, "error"));
}

async function loadStats() {
  const stats = await request("/api/admin/stats");
  document.querySelector("#stat-registered").textContent = stats.registered;
  document.querySelector("#stat-verified").textContent = stats.verified;
  document.querySelector("#stat-checked-in").textContent = stats.checkedIn;
}

function actionButton(label, className, handler) {
  const button = node("button", className, label);
  button.type = "button";
  button.addEventListener("click", handler);
  return button;
}

function formattedDate(value) {
  return new Date(value).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

async function loadAttendees(query) {
  const result = await request(`/api/admin/attendees?q=${encodeURIComponent(query)}`);
  const table = document.querySelector("#attendee-rows");
  table.replaceChildren();
  for (const attendee of result.attendees) {
    const row = node("tr");
    const identity = node("td", "attendee-cell");
    const photo = node("img", "table-photo");
    photo.src = attendee.photoUrl;
    photo.alt = "";
    identity.append(photo, node("span", "", attendee.name), node("small", "", attendee.email));
    const id = node("td", "registration-cell", attendee.registrationId);
    const registered = node("td", "", formattedDate(attendee.registeredAt));
    const status = node("td");
    const badge = node("span", `status-badge ${attendee.passStatus}`, attendee.passStatus === "active" ? attendee.verificationStatus : "revoked");
    status.append(badge);
    const checkin = node("td", "", attendee.checkedInAt ? formattedDate(attendee.checkedInAt) : "Not checked in");
    const actions = node("td", "row-actions");
    actions.append(
      actionButton("View", "small-action", () => openAttendee(attendee)),
      actionButton(attendee.checkedInAt ? "Checked in" : "Check in", "small-action", () => verifyCode(attendee.registrationId, true)),
    );
    row.append(identity, id, registered, status, checkin, actions);
    table.append(row);
  }
  document.querySelector("#list-empty").hidden = result.attendees.length !== 0;
  document.querySelector("#list-truncated").hidden = !result.truncated;
}

function openAttendee(attendee) {
  dialog.innerHTML = `
    <div class="dialog-heading"><div><p class="eyebrow">ATTENDEE DETAILS</p><h2></h2></div><button class="dialog-close" type="button" aria-label="Close">×</button></div>
    <div class="detail-grid"><img class="detail-photo" alt="Participant photo" /><div class="detail-copy"><p class="detail-name"></p><p class="detail-email"></p><p class="detail-org"></p><p class="detail-id"></p><p class="detail-date"></p><p class="detail-state"></p></div></div>
    <div class="detail-actions"><button id="edit-attendee" class="print-button" type="button">Edit details</button><button id="regenerate-pass" class="print-button" type="button">Regenerate pass</button><a id="download-attendee-pass" class="download-button">Download PNG</a><button id="delete-attendee" class="danger-button" type="button">Delete attendee</button></div>
    <img class="admin-pass-image" alt="Current attendee pass" />
  `;
  dialog.querySelector("h2").textContent = attendee.name;
  dialog.querySelector(".detail-photo").src = attendee.photoUrl;
  dialog.querySelector(".detail-name").textContent = attendee.name;
  dialog.querySelector(".detail-email").textContent = attendee.email;
  dialog.querySelector(".detail-org").textContent = attendee.organization || "No organization provided";
  dialog.querySelector(".detail-id").textContent = attendee.registrationId;
  dialog.querySelector(".detail-date").textContent = `Registered ${formattedDate(attendee.registeredAt)}`;
  dialog.querySelector(".detail-state").textContent = `${attendee.passStatus} · ${attendee.verificationStatus} · ${attendee.checkedInAt ? "checked in" : "not checked in"}`;
  const passUrl = `/api/admin/attendees/${attendee.id}/pass.png`;
  dialog.querySelector("#download-attendee-pass").href = `${passUrl}?download=1`;
  const passImage = dialog.querySelector(".admin-pass-image");
  passImage.src = `/api/admin/attendees/${attendee.id}/pass.svg?v=${Date.now()}`;
  dialog.querySelector(".dialog-close").addEventListener("click", () => dialog.close());
  dialog.querySelector("#edit-attendee").addEventListener("click", () => openEditor(attendee));
  dialog.querySelector("#regenerate-pass").addEventListener("click", async () => {
    try {
      await request(`/api/admin/attendees/${attendee.id}/regenerate`, { method: "POST" });
      passImage.src = `/api/admin/attendees/${attendee.id}/pass.svg?v=${Date.now()}`;
      setMessage(`Pass regenerated. Registration ID ${attendee.registrationId} is unchanged.`);
    } catch (error) {
      setMessage(error.message, "error");
    }
  });
  dialog.querySelector("#delete-attendee").addEventListener("click", async () => {
    if (!window.confirm(`Permanently delete ${attendee.name}'s registration?`)) return;
    try {
      await request(`/api/admin/attendees/${attendee.id}`, { method: "DELETE" });
      dialog.close();
      await Promise.all([loadStats(), loadAttendees(document.querySelector("#attendee-search").value)]);
      setMessage("Attendee deleted.");
    } catch (error) {
      setMessage(error.message, "error");
    }
  });
  if (!dialog.open) dialog.showModal();
}

function openEditor(attendee) {
  dialog.innerHTML = `
    <div class="dialog-heading"><div><p class="eyebrow">EDIT REGISTRATION</p><h2>Attendee details</h2></div><button class="dialog-close" type="button" aria-label="Close">×</button></div>
    <form id="edit-attendee-form" class="edit-form">
      <label>Full name<input name="name" required maxlength="80" /></label>
      <label>Email address<input name="email" type="email" required maxlength="254" /></label>
      <label>Organization / college<input name="organization" maxlength="120" /></label>
      <label>Replace photo (optional)<input name="photo" type="file" accept="image/jpeg,image/png,image/webp" /></label>
      <input name="photoX" type="hidden" /><input name="photoY" type="hidden" />
      <label>Pass status<select name="passStatus"><option value="active">Active</option><option value="revoked">Revoked</option></select></label>
      <button class="generate-button" type="submit">Save changes <span aria-hidden="true">↗</span></button>
    </form>
  `;
  const form = dialog.querySelector("#edit-attendee-form");
  form.elements.name.value = attendee.name;
  form.elements.email.value = attendee.email;
  form.elements.organization.value = attendee.organization;
  form.elements.photoX.value = attendee.photoX;
  form.elements.photoY.value = attendee.photoY;
  form.elements.passStatus.value = attendee.passStatus;
  dialog.querySelector(".dialog-close").addEventListener("click", () => dialog.close());
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    try {
      await request(`/api/admin/attendees/${attendee.id}`, { method: "PATCH", body: new FormData(form) });
      dialog.close();
      await loadAttendees(document.querySelector("#attendee-search").value);
      setMessage("Attendee details updated.");
    } catch (error) {
      setMessage(error.message, "error");
    }
  });
}

function verificationCode(value) {
  try {
    const url = new URL(value);
    const match = url.pathname.match(/^\/verify\/([^/]+)\/?$/);
    if (match) return decodeURIComponent(match[1]);
  } catch {
    return value;
  }
  return value;
}

async function verifyCode(value, checkIn, override = false) {
  const target = document.querySelector("#scan-result");
  try {
    const result = await request("/api/admin/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ value: verificationCode(value), checkIn, override }),
    });
    target.replaceChildren(node("strong", "valid-result", `Valid pass · ${result.attendee.name}`));
    target.append(node("span", "", `${result.attendee.registrationId} · ${result.attendee.checkedInAt ? "checked in" : "not checked in"}`));
    await Promise.all([loadStats(), loadAttendees(document.querySelector("#attendee-search").value)]);
  } catch (error) {
    if (error.status === 409 && error.data?.alreadyCheckedIn) {
      target.replaceChildren(node("strong", "warning-result", `${error.data.attendee.name} has already checked in.`));
      target.append(node("span", "", error.data.attendee.registrationId));
      target.append(actionButton("Override check-in", "small-action override-button", () => verifyCode(value, true, true)));
      return;
    }
    target.textContent = error.message;
    target.className = "scan-result error";
  }
}

async function startScanner() {
  const reader = document.querySelector("#qr-reader");
  const start = document.querySelector("#start-scanner");
  const stop = document.querySelector("#stop-scanner");
  reader.hidden = false;
  start.disabled = true;
  setMessage("");
  try {
    scanner = new Html5Qrcode("qr-reader");
    await scanner.start(
      { facingMode: "environment" },
      { fps: 10, qrbox: { width: 240, height: 240 } },
      async (decoded) => {
        if (scanBusy) return;
        scanBusy = true;
        await stopScanner();
        await verifyCode(decoded, true);
        scanBusy = false;
      },
      () => {},
    );
    stop.hidden = false;
  } catch (error) {
    reader.hidden = true;
    start.disabled = false;
    setMessage(`Camera scanner could not start: ${error.message || "camera permission is unavailable"}. Use a secure browser connection and allow camera access.`, "error");
  }
}

async function stopScanner() {
  if (scanner?.isScanning) {
    await scanner.stop();
    await scanner.clear();
  }
  scanner = null;
  scanBusy = false;
  const reader = document.querySelector("#qr-reader");
  if (reader) reader.hidden = true;
  const start = document.querySelector("#start-scanner");
  if (start) start.disabled = false;
  const stop = document.querySelector("#stop-scanner");
  if (stop) stop.hidden = true;
}

request("/api/admin/me")
  .then(({ username }) => renderDashboard(username))
  .catch(() => renderLogin());
