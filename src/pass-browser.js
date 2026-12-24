import QRCode from "qrcode";
import { EVENT } from "./event.js";

const escapeXml = (value) => String(value).replace(/[<>&"']/g, (character) => ({
  "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;",
})[character]);

async function fetchDataUrl(path) {
  const response = await fetch(path);
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

async function cropPhotoDataUrl(file, cropX, cropY) {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const sx = Math.round((bitmap.width - side) * (cropX / 100));
  const sy = Math.round((bitmap.height - side) * (cropY / 100));
  const canvas = document.createElement("canvas");
  canvas.width = 296;
  canvas.height = 296;
  canvas.getContext("2d").drawImage(bitmap, sx, sy, side, side, 0, 0, 296, 296);
  bitmap.close();
  return canvas.toDataURL("image/png");
}

function text(value, x, y, size, options = {}) {
  const { color = "#101827", family = "Figtree,Arial,sans-serif", weight = 400, anchor = "middle", italic = false, letterSpacing, maxWidth } = options;
  const needsFit = maxWidth && [...String(value)].length * size * 0.56 > maxWidth;
  const fit = needsFit ? ` textLength="${maxWidth}" lengthAdjust="spacingAndGlyphs"` : "";
  const spacing = letterSpacing ? ` letter-spacing="${letterSpacing}"` : "";
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${color}" font-family="${family}" font-size="${size}" font-weight="${weight}"${italic ? ' font-style="italic"' : ""}${spacing}${fit}>${escapeXml(value)}</text>`;
}

export async function generateBrowserPass({ name, organization, file, photoX, photoY }) {
  const registrationId = `CNC-2027-${crypto.randomUUID().toUpperCase()}`;
  const qrUrl = `${window.location.origin}/verify/${encodeURIComponent(registrationId)}`;
  const [aws, tag, sbg, cnc, mcd, xch, photoDataUrl, qrSvg] = await Promise.all([
    fetchDataUrl("/assets/brand/aws.png"),
    fetchDataUrl("/assets/brand/tag.png"),
    fetchDataUrl("/assets/brand/sbg.png"),
    fetchDataUrl("/assets/brand/cnc.png"),
    fetchDataUrl("/assets/brand/mcd.png"),
    fetchDataUrl("/assets/brand/xch.png"),
    cropPhotoDataUrl(file, Number(photoX ?? 50), Number(photoY ?? 50)),
    QRCode.toString(qrUrl, {
      type: "svg",
      width: 132,
      margin: 2,
      errorCorrectionLevel: "M",
      color: { dark: "#101827", light: "#FFFFFF" },
    }),
  ]);

  const nestedQr = qrSvg.replace("<svg ", '<svg x="812" y="766" ');
  const nameLength = [...name].length;
  const nameWidth = 640;
  const nameSize = Math.max(14, Math.min(52, Math.floor(nameWidth / (nameLength * 0.58))));
  const logoImage = (data, x, y, width, height, label = "") =>
    `<image x="${x}" y="${y}" width="${width}" height="${height}" href="${data}" preserveAspectRatio="xMidYMid meet" aria-label="${escapeXml(label)}"/>`;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1080" height="1350" viewBox="0 0 1080 1350" role="img" aria-labelledby="pass-title pass-description">
  <title id="pass-title">Event pass for ${escapeXml(name)}</title>
  <desc id="pass-description">${EVENT.title} participant pass, ${EVENT.date}, ${EVENT.venue}, ${EVENT.location}. Registration ${escapeXml(registrationId)}.</desc>
  <defs>
    <clipPath id="card-clip"><rect x="56" y="48" width="968" height="1254" rx="40"/></clipPath>
    <clipPath id="photo-clip"><circle cx="540" cy="575" r="140"/></clipPath>
  </defs>
  <rect width="1080" height="1350" fill="#161d26"/>
  <g fill="#626873">
    ${Array.from({ length: 11 }, (_, i) => `<rect x="${i * 108 - 1}" y="0" width="2" height="1350"/>`).join("")}
    ${Array.from({ length: 19 }, (_, i) => `<rect x="0" y="${i * 75 - 1}" width="1080" height="2"/>`).join("")}
  </g>
  <g fill="#ff9900"><path d="M972 150h108v300H972zM0 600h108v300H0zM972 900h108v225H972zM0 1275h216v75H0zM324 1275h324v75H324zM864 1275h216v75H864z"/></g>
  ${logoImage(aws, 135, 49, 84, 52, "AWS")}
  ${logoImage(tag, 576, 33, 430, 84, "Cloudnativechaos event branding")}
  <g transform="translate(75.6 108.7) scale(.86)">
    <rect x="56" y="48" width="968" height="1254" rx="40" fill="#faf9f6"/>
    <g clip-path="url(#card-clip)" fill="rgba(22,29,38,.18)">
      ${Array.from({ length: 10 }, (_, i) => `<rect x="${146 + i * 90}" y="48" width="2" height="1254"/>`).join("")}
      ${Array.from({ length: 16 }, (_, i) => `<rect x="56" y="${123 + i * 75}" width="968" height="2"/>`).join("")}
    </g>
    <g clip-path="url(#card-clip)" fill="rgba(255,153,0,.35)">
      <path d="M926 48h98v249h-98zM866 423h158v225H866zM56 648h180v150H56zM56 1023h90v150H56zM686 1173h338v129H686z"/>
    </g>
    <rect x="96" y="82" width="96" height="96" rx="14" fill="#fff"/>
    ${logoImage(sbg, 106, 92, 76, 76, "AWS Student Builder Group")}
    ${text("AWS Student Builder Group", 208, 124, 16, { weight: 600, anchor: "start", maxWidth: 300 })}
    ${text("(AWS SBG)", 208, 150, 14, { color: "#525b6e", anchor: "start" })}
    <rect x="556" y="82" width="96" height="96" rx="14" fill="#fff"/>
    ${logoImage(cnc, 566, 92, 76, 76, "Cloud Native Chaos Pune")}
    ${text("COMMUNITY PARTNER", 668, 122, 11, { color: "#8a4f00", weight: 600, anchor: "start", letterSpacing: 1 })}
    ${text("Cloud Native Chaos Pune", 668, 150, 16, { weight: 600, anchor: "start", maxWidth: 310 })}
    ${text("From Classroom", 540, 252, 68, { family: "'Cormorant Garamond',Georgia,serif", weight: 500 })}
    ${text("to Production", 540, 334, 68, { color: "#a85d00", family: "'Cormorant Garamond',Georgia,serif", weight: 500, italic: true })}
    ${text(EVENT.tagline, 540, 386, 16, { color: "#4a5468" })}
    <circle cx="540" cy="575" r="152" fill="#ff9900"/>
    <circle cx="540" cy="575" r="145" fill="#fff"/>
    <image x="400" y="435" width="280" height="280" href="${photoDataUrl}" preserveAspectRatio="xMidYMid slice" clip-path="url(#photo-clip)"/>
    ${text(name, 428, 810, nameSize, { family: "'Cormorant Garamond',Georgia,serif", weight: 700, maxWidth: nameWidth })}
    ${text(organization || "Registered attendee", 428, 850, 15, { color: "#525b6e", maxWidth: 640 })}
    ${text("OFFICIAL PARTICIPANT PASS", 428, 896, 13, { color: "#8a4f00", weight: 600, letterSpacing: 1.4 })}
    <rect x="800" y="754" width="156" height="156" rx="14" fill="#fff" stroke="#d5d8df" stroke-width="2"/>
    ${nestedQr}
    ${text(registrationId, 878, 932, 9.5, { color: "#525b6e", weight: 500, maxWidth: 180 })}
    <path d="M100 975H980" fill="none" stroke="#b9bdc7" stroke-width="3" stroke-dasharray="12 10"/>
    <circle cx="56" cy="975" r="30" fill="#161d26"/><circle cx="1024" cy="975" r="30" fill="#161d26"/>
    ${text("Date", 220, 1036, 13, { color: "#525b6e", weight: 500 })}
    ${text(EVENT.date, 220, 1068, 16, { weight: 600, maxWidth: 260 })}
    ${text(EVENT.weekday, 220, 1098, 14, { color: "#525b6e" })}
    ${text("Time", 530, 1036, 13, { color: "#525b6e", weight: 500 })}
    ${text(EVENT.time, 530, 1068, 16, { weight: 600, maxWidth: 260 })}
    ${text("Venue", 845, 1036, 13, { color: "#525b6e", weight: 500 })}
    ${text(EVENT.venue, 845, 1068, 16, { weight: 600, maxWidth: 270 })}
    ${text(EVENT.location, 845, 1098, 14, { color: "#525b6e" })}
    <path d="M112 1156H968" fill="none" stroke="#d5d8df"/>
    <rect x="160" y="1180" width="88" height="88" rx="12" fill="#fff"/>
    ${logoImage(mcd, 170, 1190, 68, 68, "McDonald's")}
    ${text("VENUE PARTNER", 264, 1216, 11, { color: "#8a4f00", weight: 600, anchor: "start", letterSpacing: 1 })}
    ${text("McDonald's", 264, 1244, 16, { weight: 600, anchor: "start" })}
    <rect x="580" y="1180" width="88" height="88" rx="12" fill="#fff"/>
    ${logoImage(xch, 590, 1190, 68, 68, "XchangeHub")}
    ${text("STREAMING PARTNER", 684, 1216, 11, { color: "#8a4f00", weight: 600, anchor: "start", letterSpacing: 1 })}
    ${text("XchangeHub", 684, 1244, 16, { weight: 600, anchor: "start" })}
  </g>
</svg>`;

  return { registrationId, svg };
}

export async function svgToPngBlob(svg) {
  const svgBlob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(svgBlob);
  try {
    const img = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = url;
    });
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1350;
    canvas.getContext("2d").drawImage(img, 0, 0, 1080, 1350);
    return await new Promise((resolve, reject) => {
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not render PNG."))), "image/png");
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function downloadSvgAsPng(svg, filename) {
  const pngBlob = await svgToPngBlob(svg);
  const pngUrl = URL.createObjectURL(pngBlob);
  try {
    const link = document.createElement("a");
    link.href = pngUrl;
    link.download = filename;
    link.click();
  } finally {
    URL.revokeObjectURL(pngUrl);
  }
}
