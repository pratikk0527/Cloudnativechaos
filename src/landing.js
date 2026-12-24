import { EVENT } from "./event.js";

const VIRTUAL_RSVP_URL = "https://app.xchangehub.in/?event=75a29de6-45e4-4232-942e-04ff5e5b736b";

export function renderLandingPage(root) {
  document.title = `${EVENT.name} | ${EVENT.title}`;
  root.innerHTML = `
    <div class="ev-page">
      <div class="ev-backdrop" aria-hidden="true">
        <canvas id="ev-3d-canvas"></canvas>
        <div class="ev-cursor-light"></div>
      </div>

      <header class="ev-nav ev-glass">
        <a class="ev-brand" href="/" aria-label="Cloudnativechaos home">
          <img src="/assets/brand/cnc-header.jpg" alt="Cloud Native Chaos Pune" />
          <img src="/assets/brand/tag.png" alt="Cloudnativechaos — From Classroom to Production" />
        </a>
        <nav class="ev-nav-links" aria-label="Primary">
          <a href="#journey">Agenda</a>
          <a href="#xchangehub">XchangeHub</a>
          <a href="#partners">Partners</a>
          <a class="ev-rsvp-link" href="${VIRTUAL_RSVP_URL}" target="_blank" rel="noopener noreferrer">Virtual RSVP ↗</a>
          <a class="ev-btn-primary ev-btn-sm" href="/pass">Create Your Attendee Pass ↗</a>
        </nav>
      </header>

      <main class="ev-main">
        <section class="ev-hero">
          <div class="ev-hero-copy">
            <div class="ev-badge ev-glass">
              <span class="ev-badge-dot"></span>
              <span>CLOUDNATIVECHAOS · PUNE 2027</span>
            </div>
            <h1>From Classroom<br /><em>to Production</em></h1>
            <p class="ev-lead">${EVENT.tagline} Join student builders, cloud architects, and community leaders in Pune—or stream live from anywhere with XchangeHub.</p>

            <div class="ev-facts">
              <article class="ev-glass ev-tilt">
                <span class="ev-fact-label">DATE</span>
                <strong>${EVENT.date}</strong>
                <small>${EVENT.weekday}</small>
              </article>
              <article class="ev-glass ev-tilt">
                <span class="ev-fact-label">TIME</span>
                <strong>${EVENT.time}</strong>
                <small>In-Person &amp; Live Stream</small>
              </article>
              <article class="ev-glass ev-tilt">
                <span class="ev-fact-label">VENUE</span>
                <strong>${EVENT.venue}</strong>
                <small>${EVENT.location}</small>
              </article>
            </div>

            <div class="ev-hero-cta">
              <a class="ev-btn-primary" href="/pass">Create Your Attendee Pass <span aria-hidden="true">↗</span></a>
              <a class="ev-btn-glass ev-glass" href="${VIRTUAL_RSVP_URL}" target="_blank" rel="noopener noreferrer">RSVP for Virtual Event <span aria-hidden="true">↗</span></a>
            </div>
          </div>

          <aside class="ev-stage" aria-label="Event Pass 3D Showcase">
            <div class="ev-stage-shadow" aria-hidden="true"></div>
            <div class="ev-cube ev-cube-a" aria-hidden="true"></div>
            <div class="ev-cube ev-cube-b" aria-hidden="true"></div>
            <div class="ev-pass-3d">
              <div class="ev-pass-backplate" aria-hidden="true"></div>
              <div class="ev-pass-card">
                <div class="ev-pass-header">
                  <div class="ev-pass-org">
                    <img src="/assets/brand/sbg.png" alt="AWS Student Builder Group" />
                    <span>AWS Student Builder Group</span>
                  </div>
                  <span class="ev-pass-chip">LIVE · 4:5 PASS</span>
                </div>

                <div class="ev-pass-hero-text">
                  <span>OFFICIAL EVENT PASS</span>
                  <h2>From Classroom<br /><em>to Production</em></h2>
                  <p>Personalized with your name, portrait &amp; unique QR verification.</p>
                </div>

                <div class="ev-pass-details">
                  <div>
                    <small>DATE</small>
                    <strong>04 JAN 2027</strong>
                  </div>
                  <div>
                    <small>VENUE</small>
                    <strong>Kothrud Depot, Pune</strong>
                  </div>
                </div>

                <div class="ev-pass-footer">
                  <div class="ev-pass-stream">
                    <img src="/assets/brand/xch.png" alt="XchangeHub" />
                    <div>
                      <small>STREAMING PARTNER</small>
                      <strong>XchangeHub</strong>
                    </div>
                  </div>
                  <a class="ev-pass-go" href="/pass">Get Pass ↗</a>
                </div>
              </div>
            </div>
          </aside>
        </section>

        <section id="journey" class="ev-section">
          <div class="ev-section-head">
            <p class="eyebrow">EVENT JOURNEY</p>
            <h2>Three steps from learning to shipping</h2>
          </div>
          <div class="ev-journey-grid">
            <article class="ev-journey-card ev-glass ev-tilt">
              <span class="ev-step">01 · CLASSROOM</span>
              <h3>Core Cloud Foundations</h3>
              <p>Connect fundamental computer science concepts with modern cloud-native tooling, containers, and resilient system design.</p>
            </article>
            <article class="ev-journey-card ev-glass ev-tilt">
              <span class="ev-step">02 · BUILDERS</span>
              <h3>Hands-On Architecture</h3>
              <p>Learn directly from AWS Student Builder Group and Cloud Native Chaos Pune practitioners solving real deployment challenges.</p>
            </article>
            <article class="ev-journey-card ev-glass ev-tilt">
              <span class="ev-step">03 · PRODUCTION</span>
              <h3>Live Community &amp; Pass</h3>
              <p>Check in with your personalized 1080 × 1350 QR pass in Pune or join the live interactive broadcast on XchangeHub.</p>
            </article>
          </div>
        </section>

        <section id="xchangehub" class="ev-stream-section">
          <div class="ev-stream-card">
            <div class="ev-stream-logo-wrap">
              <div class="ev-stream-logo">
                <img src="/assets/brand/xch.png" alt="XchangeHub logo" />
              </div>
              <span>OFFICIAL STREAMING PARTNER</span>
            </div>
            <div class="ev-stream-copy">
              <p class="eyebrow">INTRODUCING OUR STREAMING PARTNER</p>
              <h2>XchangeHub</h2>
              <p>Can't make it to Kothrud Depot in person? <strong>XchangeHub</strong> is powering the official live virtual stream for Cloudnativechaos: From Classroom to Production—bringing every talk, demo, and community conversation straight to your screen.</p>
              <div class="ev-stream-tags">
                <span>Live HD Event Broadcast</span>
                <span>Remote Builder Access</span>
                <span>Interactive Virtual RSVP</span>
              </div>
              <div class="ev-stream-actions">
                <a class="ev-btn-primary" href="${VIRTUAL_RSVP_URL}" target="_blank" rel="noopener noreferrer">RSVP for Virtual Event on XchangeHub <span aria-hidden="true">↗</span></a>
              </div>
            </div>
          </div>
        </section>

        <section id="partners" class="ev-section">
          <div class="ev-section-head">
            <p class="eyebrow">PARTNERS &amp; COMMUNITY</p>
            <h2>The teams making Cloudnativechaos happen</h2>
          </div>
          <div class="ev-partners-grid">
            <article class="ev-partner-card ev-glass ev-tilt">
              <div class="ev-partner-logo"><img src="/assets/brand/sbg.png" alt="AWS Student Builder Group" /></div>
              <span class="ev-partner-role">ORGANIZER</span>
              <h3>AWS Student Builder Group</h3>
              <p>Empowering student builders to learn, build, and ship in the cloud.</p>
            </article>
            <article class="ev-partner-card ev-glass ev-tilt">
              <div class="ev-partner-logo"><img src="/assets/brand/cnc.png" alt="Cloud Native Chaos Pune" /></div>
              <span class="ev-partner-role">COMMUNITY PARTNER</span>
              <h3>Cloud Native Chaos Pune</h3>
              <p>Pune's cloud-native engineering community and practitioner network.</p>
            </article>
            <article class="ev-partner-card ev-glass ev-tilt">
              <div class="ev-partner-logo"><img src="/assets/brand/mcd.png" alt="McDonald's" /></div>
              <span class="ev-partner-role">VENUE PARTNER</span>
              <h3>McDonald's</h3>
              <p>Hosting our in-person meetup at Kothrud Depot, Pune.</p>
            </article>
            <article class="ev-partner-card ev-partner-highlight ev-glass ev-tilt">
              <div class="ev-partner-logo"><img src="/assets/brand/xch.png" alt="XchangeHub" /></div>
              <span class="ev-partner-role">STREAMING PARTNER</span>
              <h3>XchangeHub</h3>
              <p>Powering the live virtual stream for remote attendees.</p>
            </article>
          </div>
        </section>

        <section class="ev-bottom-cta ev-glass">
          <div>
            <p class="eyebrow">GET YOUR PASS</p>
            <h2>Ready for Cloudnativechaos 2027?</h2>
            <p>Create your personalized 4:5 attendee pass with your name and photo, or reserve your virtual seat on XchangeHub.</p>
          </div>
          <div class="ev-bottom-actions">
            <a class="ev-btn-primary" href="/pass">Create Your Attendee Pass <span aria-hidden="true">↗</span></a>
            <a class="ev-btn-glass ev-glass" href="${VIRTUAL_RSVP_URL}" target="_blank" rel="noopener noreferrer">Virtual Event RSVP ↗</a>
          </div>
        </section>
      </main>

      <footer class="ev-footer">
        <span>Cloudnativechaos · ${EVENT.title} · ${EVENT.date}</span>
        <div>
          <a href="/pass">Create Attendee Pass</a>
          <a href="${VIRTUAL_RSVP_URL}" target="_blank" rel="noopener noreferrer">Virtual Event RSVP</a>
        </div>
      </footer>
    </div>
  `;

  initIsometric3DBackdrop(root);
  initCursorAnimations(root);
}

export function initIsometric3DBackdrop(root) {
  const canvas = root.querySelector("#ev-3d-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  let w = 0;
  let h = 0;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let mx = 0.5;
  let my = 0.35;
  let t = 0;

  function resize() {
    w = window.innerWidth;
    h = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener("resize", resize);

  window.addEventListener("mousemove", (e) => {
    mx = e.clientX / w;
    my = e.clientY / h;
  }, { passive: true });

  const tileW = 74;
  const tileH = 38;

  function drawIsoBlock(cx, cy, height, highlight) {
    const hw = tileW * 0.44;
    const hh = tileH * 0.44;

    // Top face
    ctx.beginPath();
    ctx.moveTo(cx, cy - height - hh);
    ctx.lineTo(cx + hw, cy - height);
    ctx.lineTo(cx, cy - height + hh);
    ctx.lineTo(cx - hw, cy - height);
    ctx.closePath();
    ctx.fillStyle = highlight > 0.35
      ? `rgba(255, 153, 0, ${(0.22 + highlight * 0.35).toFixed(2)})`
      : "rgba(255, 255, 255, 0.58)";
    ctx.fill();
    ctx.strokeStyle = highlight > 0.35
      ? "rgba(232, 93, 4, 0.42)"
      : "rgba(28, 25, 23, 0.08)";
    ctx.lineWidth = 1;
    ctx.stroke();

    if (height <= 2) return;

    // Left face
    ctx.beginPath();
    ctx.moveTo(cx - hw, cy - height);
    ctx.lineTo(cx, cy - height + hh);
    ctx.lineTo(cx, cy + hh);
    ctx.lineTo(cx - hw, cy);
    ctx.closePath();
    ctx.fillStyle = highlight > 0.35
      ? `rgba(232, 93, 4, ${(0.14 + highlight * 0.2).toFixed(2)})`
      : "rgba(214, 203, 189, 0.36)";
    ctx.fill();

    // Right face
    ctx.beginPath();
    ctx.moveTo(cx + hw, cy - height);
    ctx.lineTo(cx, cy - height + hh);
    ctx.lineTo(cx, cy + hh);
    ctx.lineTo(cx + hw, cy);
    ctx.closePath();
    ctx.fillStyle = highlight > 0.35
      ? `rgba(180, 83, 9, ${(0.18 + highlight * 0.22).toFixed(2)})`
      : "rgba(189, 175, 158, 0.32)";
    ctx.fill();
  }

  function frame() {
    t += 0.018;
    ctx.clearRect(0, 0, w, h);

    const cols = Math.ceil(w / tileW) + 4;
    const rows = Math.ceil(h / (tileH * 0.6)) + 4;
    const cursorPxX = mx * w;
    const cursorPxY = my * h;

    for (let r = -1; r < rows; r++) {
      for (let c = -1; c < cols; c++) {
        const cx = c * tileW + (r % 2 === 0 ? 0 : tileW * 0.5);
        const cy = r * (tileH * 0.58);
        const dist = Math.hypot(cx - cursorPxX, cy - cursorPxY);
        const influence = Math.max(0, 1 - dist / 240);
        const wave = (Math.sin(c * 0.5 + t) * Math.cos(r * 0.45 - t * 0.8) + 1) * 0.5;
        const height = 4 + wave * 14 + influence * 46;
        drawIsoBlock(cx, cy, height, influence);
      }
    }

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

export function initCursorAnimations(root) {
  const cursorLight = root.querySelector(".ev-cursor-light");
  if (cursorLight && window.matchMedia("(pointer: fine)").matches) {
    let tx = window.innerWidth * 0.5;
    let ty = window.innerHeight * 0.35;
    let cx = tx;
    let cy = ty;
    let raf = 0;

    const animate = () => {
      cx += (tx - cx) * 0.14;
      cy += (ty - cy) * 0.14;
      cursorLight.style.transform = `translate3d(${cx}px, ${cy}px, 0) translate(-50%, -50%)`;
      if (Math.abs(tx - cx) > 0.4 || Math.abs(ty - cy) > 0.4) {
        raf = requestAnimationFrame(animate);
      } else {
        raf = 0;
      }
    };

    window.addEventListener("mousemove", (e) => {
      tx = e.clientX;
      ty = e.clientY;
      cursorLight.classList.add("is-active");
      if (!raf) raf = requestAnimationFrame(animate);
    }, { passive: true });
  }

  const stage = root.querySelector(".ev-stage");
  const pass3d = root.querySelector(".ev-pass-3d");
  const cubeA = root.querySelector(".ev-cube-a");
  const cubeB = root.querySelector(".ev-cube-b");
  if (stage && pass3d) {
    stage.addEventListener("mousemove", (e) => {
      const r = stage.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      pass3d.style.transform = `rotateY(${(-12 + x * 22).toFixed(2)}deg) rotateX(${(8 - y * 18).toFixed(2)}deg)`;
      pass3d.style.setProperty("--mx", `${((x + 0.5) * 100).toFixed(1)}%`);
      pass3d.style.setProperty("--my", `${((y + 0.5) * 100).toFixed(1)}%`);
      if (cubeA) cubeA.style.transform = `translate3d(${(-x * 24).toFixed(1)}px, ${(-y * 24).toFixed(1)}px, 40px) rotate(18deg)`;
      if (cubeB) cubeB.style.transform = `translate3d(${(x * 20).toFixed(1)}px, ${(y * 20).toFixed(1)}px, 30px) rotate(-14deg)`;
    });
    stage.addEventListener("mouseleave", () => {
      pass3d.style.transform = "";
      if (cubeA) cubeA.style.transform = "";
      if (cubeB) cubeB.style.transform = "";
    });
  }

  for (const card of root.querySelectorAll(".ev-tilt")) {
    card.addEventListener("mousemove", (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      card.style.transform = `perspective(800px) rotateX(${(-y * 9).toFixed(2)}deg) rotateY(${(x * 9).toFixed(2)}deg) translateY(-5px)`;
      card.style.setProperty("--mx", `${((x + 0.5) * 100).toFixed(1)}%`);
      card.style.setProperty("--my", `${((y + 0.5) * 100).toFixed(1)}%`);
    });
    card.addEventListener("mouseleave", () => {
      card.style.transform = "";
    });
  }
}
