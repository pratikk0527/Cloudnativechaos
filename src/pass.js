import QRCode from "qrcode";
import { readFile } from "node:fs/promises";
import { EVENT } from "./event.js";

export { EVENT };

const brandAssets = Object.freeze({
  cnc: new URL("../public/assets/brand/cnc.png", import.meta.url),
  mcd: new URL("../public/assets/brand/mcd.png", import.meta.url),
  sbg: new URL("../public/assets/brand/sbg.png", import.meta.url),
  xch: new URL("../public/assets/brand/xch.png", import.meta.url),
  aws: new URL("../public/assets/brand/aws.png", import.meta.url),
  tag: new URL("../public/assets/brand/tag.png", import.meta.url),
});

const escapeXml = (value) => String(value).replace(/[<>&"']/g, (character) => ({
  "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;",
})[character]);

async function imageData(url) {
  const buffer = await readFile(url);
  return `data:image/png;base64,${buffer.toString("base64")}`;
}

function logoImage(data, x, y, width, height, label = "") {
  return `<image x="${x}" y="${y}" width="${width}" height="${height}" href="${data}" preserveAspectRatio="xMidYMid meet" aria-label="${escapeXml(label)}"/>`;
}

function text(value, x, y, size, options = {}) {
  const { color = "#101827", family = "Figtree,Arial,sans-serif", weight = 400, anchor = "middle", italic = false, maxWidth } = options;
  const needsFit = maxWidth && [...String(value)].length * size * 0.56 > maxWidth;
  const fit = needsFit ? ` textLength="${maxWidth}" lengthAdjust="spacingAndGlyphs"` : "";
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${color}" font-family="${family}" font-size="${size}" font-weight="${weight}"${italic ? ' font-style="italic"' : ""}${fit}>${escapeXml(value)}</text>`;
}

export function createPassRecord(attendee, { qrUrl, photoDataUrl = "" } = {}) {
  const name = String(attendee.full_name ?? attendee.name ?? "").trim();
  const registrationId = String(attendee.registration_id ?? attendee.passId ?? "").trim();
  if (!name || !registrationId || !qrUrl) throw new Error("Pass data is incomplete.");
  return {
    name,
    organization: String(attendee.organization ?? "").trim(),
    registrationId,
    qrUrl,
    photoDataUrl,
  };
}

export async function renderPassSvg(pass) {
  const [aws, tag, sbg, cnc, mcd, xch] = await Promise.all([
    imageData(brandAssets.aws), imageData(brandAssets.tag), imageData(brandAssets.sbg),
    imageData(brandAssets.cnc), imageData(brandAssets.mcd), imageData(brandAssets.xch),
  ]);
  const qr = await QRCode.toString(pass.qrUrl, {
    type: "svg",
    width: 104,
    margin: 1,
    errorCorrectionLevel: "M",
    color: { dark: "#101827", light: "#FFFFFF" },
  });
  const nestedQr = qr.replace("<svg ", '<svg x="844" y="749" ');
  const nameLength = [...pass.name].length;
  const nameSize = nameLength <= 19 ? 96 : nameLength <= 30 ? 78 : 58;
  const nameWidth = nameLength > 19 ? 720 : undefined;
  const photo = pass.photoDataUrl
    ? `<image x="392" y="457" width="296" height="296" href="${pass.photoDataUrl}" preserveAspectRatio="xMidYMid slice" clip-path="url(#photo-clip)"/>`
    : `<circle cx="540" cy="605" r="148" fill="#e9ebf0"/>${text("Photo", 540, 615, 24, { color: "#525b6e" })}`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1080" height="1350" viewBox="0 0 1080 1350" role="img" aria-labelledby="pass-title pass-description">
  <title id="pass-title">Event pass for ${escapeXml(pass.name)}</title>
  <desc id="pass-description">${EVENT.title} participant pass, ${EVENT.date}, ${EVENT.venue}, ${EVENT.location}. Registration ${escapeXml(pass.registrationId)}.</desc>
  <defs>
    <clipPath id="card-clip"><rect x="56" y="48" width="968" height="1254" rx="40"/></clipPath>
    <clipPath id="photo-clip"><circle cx="540" cy="605" r="148"/></clipPath>
  </defs>
  <rect width="1080" height="1350" fill="#161d26"/>
  <g fill="#626873">
    ${Array.from({ length: 11 }, (_, i) => `<rect x="${i * 108 - 1}" y="0" width="2" height="1350"/>`).join("")}
    ${Array.from({ length: 19 }, (_, i) => `<rect x="0" y="${i * 75 - 1}" width="1080" height="2"/>`).join("")}
  </g>
  <g fill="#ff9900"><path d="M972 150h108v300H972zM0 600h108v300H0zM972 900h108v225H972zM0 1275h216v75H0zM324 1275h324v75H324zM864 1275h216v75H864z"/></g>
  ${logoImage(aws, 124, 42, 106, 66, "AWS")}
  ${logoImage(tag, 503, 26, 503, 98, "Cloudnativechaos event branding")}
  <g transform="translate(75.6 108.7) scale(.86)">
    <rect x="56" y="48" width="968" height="1254" rx="40" fill="#faf9f6"/>
    <g clip-path="url(#card-clip)" fill="rgba(22,29,38,.18)">
      ${Array.from({ length: 10 }, (_, i) => `<rect x="${146 + i * 90}" y="48" width="2" height="1254"/>`).join("")}
      ${Array.from({ length: 16 }, (_, i) => `<rect x="56" y="${123 + i * 75}" width="968" height="2"/>`).join("")}
    </g>
    <g clip-path="url(#card-clip)" fill="rgba(255,153,0,.35)">
      <path d="M926 48h98v249h-98zM866 423h158v225H866zM56 648h180v150H56zM56 1023h90v150H56zM686 1173h338v129H686z"/>
    </g>
    <rect x="92" y="78" width="110" height="110" rx="14" fill="#fff"/>
    ${logoImage(sbg, 97, 83, 100, 100, "AWS Student Builder Group")}
    ${text("AWS Student Builder Group", 218, 126, 22, { weight: 600, anchor: "start", maxWidth: 300 })}
    ${text("(AWS SBG)", 218, 156, 20, { anchor: "start" })}
    <rect x="556" y="78" width="110" height="110" rx="14" fill="#fff"/>
    ${logoImage(cnc, 561, 83, 100, 100, "Cloud Native Chaos Pune")}
    ${text("COMMUNITY PARTNER", 682, 126, 15, { color: "#8a4f00", weight: 600, anchor: "start" })}
    ${text("Cloud Native Chaos Pune", 682, 156, 22, { weight: 600, anchor: "start", maxWidth: 310 })}
    ${text("From Classroom", 540, 268, 108, { family: "'Cormorant Garamond',Georgia,serif", weight: 500 })}
    ${text("to Production", 540, 372, 108, { color: "#a85d00", family: "'Cormorant Garamond',Georgia,serif", weight: 500, italic: true })}
    ${text(EVENT.tagline, 540, 430, 23, { color: "#4a5468" })}
    <circle cx="540" cy="605" r="160" fill="#ff9900"/>
    <circle cx="540" cy="605" r="153" fill="#fff"/>
    ${photo}
    ${text(pass.name, 450, 835, nameSize, { family: "'Cormorant Garamond',Georgia,serif", weight: 700, maxWidth: nameWidth })}
    ${text(pass.organization || "Registered attendee", 450, 872, 18, { color: "#525b6e", maxWidth: 710 })}
    ${nestedQr}
    ${text(pass.registrationId, 896, 870, 10, { color: "#525b6e", weight: 600, maxWidth: 116 })}
    ${text("OFFICIAL PARTICIPANT PASS", 450, 920, 23, { color: "#8a4f00", weight: 600 })}
    <path d="M100 975H980" fill="none" stroke="#b9bdc7" stroke-width="3" stroke-dasharray="12 10"/>
    <circle cx="56" cy="975" r="30" fill="#161d26"/><circle cx="1024" cy="975" r="30" fill="#161d26"/>
    ${text("Date", 235, 1040, 20, { color: "#525b6e" })}
    ${text(EVENT.date, 235, 1078, 24, { weight: 600, maxWidth: 310 })}
    ${text(EVENT.weekday, 235, 1110, 18, { color: "#525b6e" })}
    ${text("Time", 520, 1040, 20, { color: "#525b6e" })}
    ${text(EVENT.time, 520, 1078, 24, { weight: 600, maxWidth: 310 })}
    ${text("Venue", 840, 1040, 20, { color: "#525b6e" })}
    ${text(EVENT.venue, 840, 1078, 21, { weight: 600, maxWidth: 310 })}
    ${text(EVENT.location, 840, 1110, 18, { color: "#525b6e" })}
    <path d="M112 1168H968" fill="none" stroke="#d5d8df"/>
    <rect x="150" y="1180" width="100" height="100" rx="14" fill="#fff"/>
    ${logoImage(mcd, 155, 1185, 90, 90, "McDonald's")}
    ${text("VENUE PARTNER", 268, 1222, 15, { color: "#8a4f00", weight: 600, anchor: "start" })}
    ${text("McDonald's", 268, 1252, 22, { weight: 600, anchor: "start" })}
    <rect x="570" y="1180" width="100" height="100" rx="14" fill="#fff"/>
    ${logoImage(xch, 575, 1185, 90, 90, "XchangeHub")}
    ${text("STREAMING PARTNER", 688, 1222, 15, { color: "#8a4f00", weight: 600, anchor: "start" })}
    ${text("XchangeHub", 688, 1252, 22, { weight: 600, anchor: "start" })}
  </g>
</svg>`;
}
