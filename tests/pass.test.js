import test from "node:test";
import assert from "node:assert/strict";
import QRCode from "qrcode";
import { createPassRecord, EVENT, renderPassSvg } from "../src/pass.js";

const qrUrl = "https://passes.example/verify/opaque-verification-token";

test("pass renderer requires the stable server-issued registration ID and QR URL", () => {
  assert.throws(() => createPassRecord({ full_name: "Ada Lovelace" }), /incomplete/i);
  const pass = createPassRecord({
    full_name: "Ada Lovelace",
    registration_id: "CNC-2027-11111111-1111-4111-8111-111111111111",
    organization: "Builders",
    email: "private@example.com",
  }, { qrUrl });
  assert.equal(pass.registrationId, "CNC-2027-11111111-1111-4111-8111-111111111111");
  assert.equal(pass.qrUrl, qrUrl);
  assert.equal(pass.organization, "Builders");
  assert.equal(EVENT.slug, "from-classroom-to-production");
});

test("updated pass SVG preserves the 4:5 design, supplied logos, crop portrait, QR, and private-data boundary", async () => {
  const pass = createPassRecord({
    full_name: "Ada <Lovelace> & Co",
    registration_id: "CNC-2027-44444444-4444-4444-8444-444444444444",
    organization: "Builders",
    email: "ada@example.com",
  }, { qrUrl, photoDataUrl: "data:image/png;base64,ZmFrZQ==" });
  const svg = await renderPassSvg(pass);
  const qrSvg = await QRCode.toString(qrUrl, {
    type: "svg",
    width: 104,
    margin: 1,
    errorCorrectionLevel: "M",
    color: { dark: "#101827", light: "#FFFFFF" },
  });

  assert.match(svg, /width="1080" height="1350"/);
  assert.match(svg, /#161d26/);
  assert.match(svg, /#ff9900/);
  assert.match(svg, /From Classroom/);
  assert.match(svg, /04 JANUARY 2027/);
  assert.match(svg, /McDonald&apos;s, Kothrud Depot/);
  assert.match(svg, /Ada &lt;Lovelace&gt; &amp; Co/);
  assert.doesNotMatch(svg, /Ada <Lovelace>/);
  assert.match(svg, /AWS Student Builder Group/);
  assert.match(svg, /COMMUNITY PARTNER/);
  assert.match(svg, /VENUE PARTNER/);
  assert.match(svg, /STREAMING PARTNER/);
  assert.match(svg, /clip-path="url\(#photo-clip\)"/);
  assert.match(svg, /CNC-2027-44444444-4444-4444-8444-444444444444/);
  assert.ok(svg.includes(qrSvg.replace("<svg ", '<svg x="844" y="749" ')));
  assert.doesNotMatch(svg, /ada@example\.com/);
  assert.doesNotMatch(svg, /opaque-verification-token/);
  assert.doesNotMatch(svg, /NOT PROVIDED/);
  assert.doesNotMatch(svg, /ada@example\.com/);
});
