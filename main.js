import {
  easeInOutCubic, scrollProgress, priceFor, formatMetric, counterValue, clamp01,
} from "./logic.js";

const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
// ?assembled pins the hero at progress=1 (finished dashboard) for verification.
const FORCE_ASSEMBLED = new URLSearchParams(location.search).has("assembled");
// The installer is hosted on a dedicated PUBLIC releases repo (source stays
// private); the site itself is on Firebase Hosting. This "latest release" URL
// is stable — it always resolves to the newest release's installer asset.
const DOWNLOAD_URL = "https://github.com/Codersden0/Animos-Releases/releases/latest/download/ANIMA-OS-Installer.exe";
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

// ─── NAV state (glass on scroll, light over dark sections) ────────────────────
const nav = $("#nav");
const darkZones = ["#hero", "#features", "#finalcta"];
function updateNav() {
  const y = window.scrollY;
  nav.classList.toggle("scrolled", y > 40);
  const onDark = darkZones.some((sel) => {
    const el = $(sel); if (!el) return false;
    const r = el.getBoundingClientRect();
    return r.top <= 64 && r.bottom >= 64;
  });
  nav.classList.toggle("on-dark", onDark);
}

// ─── HERO — particles swirl in and assemble a dashboard + rising graph ────────
const heroSection = $("#hero");
const canvas = $("#heroCanvas");
const ctx = canvas.getContext("2d");
let W = 0, H = 0, DPR = 1, particles = [], graphIdx = [];

function buildTargets(w, h) {
  // A dashboard panel with a rising bar graph + a rising line, centered.
  const pts = [], gi = [];
  const cx = w / 2, cy = h / 2;
  const pw = Math.min(w * 0.62, 720), ph = pw * 0.6;
  const x0 = cx - pw / 2, y0 = cy - ph / 2;

  const pushLine = (ax, ay, bx, by, n, isGraph = false) => {
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      pts.push({ x: ax + (bx - ax) * t, y: ay + (by - ay) * t });
      if (isGraph) gi.push(pts.length - 1);
    }
  };
  // panel outline
  pushLine(x0, y0, x0 + pw, y0, 60);
  pushLine(x0 + pw, y0, x0 + pw, y0 + ph, 40);
  pushLine(x0 + pw, y0 + ph, x0, y0 + ph, 60);
  pushLine(x0, y0 + ph, x0, y0, 40);
  // header divider
  pushLine(x0, y0 + ph * 0.2, x0 + pw, y0 + ph * 0.2, 40);
  // rising bars along the bottom
  const bars = 7, gap = pw * 0.72 / bars, bx0 = x0 + pw * 0.14;
  for (let b = 0; b < bars; b++) {
    const bx = bx0 + b * gap, bh = ph * (0.12 + 0.5 * (b / (bars - 1)));
    pushLine(bx, y0 + ph * 0.82, bx, y0 + ph * 0.82 - bh, 22);
  }
  // rising line (the heartbeat graph)
  const seg = 90;
  for (let i = 0; i < seg; i++) {
    const t = i / (seg - 1);
    const gx = x0 + pw * (0.14 + 0.72 * t);
    const gy = y0 + ph * (0.6 - 0.34 * t) - Math.sin(t * 7) * ph * 0.03;
    pts.push({ x: gx, y: gy }); gi.push(pts.length - 1);
  }
  return { pts, gi };
}

function initParticles() {
  const { pts, gi } = buildTargets(W, H);
  graphIdx = new Set(gi);
  particles = pts.map((p, i) => {
    const ang = Math.random() * Math.PI * 2;
    const rad = Math.max(W, H) * (0.3 + Math.random() * 0.5);
    return {
      tx: p.x, ty: p.y,
      sx: W / 2 + Math.cos(ang) * rad,
      sy: H / 2 + Math.sin(ang) * rad * 0.7,
      spin: (Math.random() - 0.5) * 2,
      delay: (i % 40) / 40 * 0.12,
      graph: graphIdx.has(i),
    };
  });
}

function resizeCanvas() {
  DPR = Math.min(devicePixelRatio || 1, 2);
  W = canvas.clientWidth; H = canvas.clientHeight;
  canvas.width = W * DPR; canvas.height = H * DPR;
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  initParticles();
}

function heroProgress() {
  if (FORCE_ASSEMBLED) return 1;
  const r = heroSection.getBoundingClientRect();
  return scrollProgress(r.top, heroSection.offsetHeight, innerHeight);
}

const heroCopy = $(".hero-copy");
function renderHero(p, time, fadeCopy) {
  ctx.clearRect(0, 0, W, H);
  const settle = clamp01((p - 0.82) / 0.18); // heartbeat kicks in once assembled
  // Fade + lift the headline as the dashboard assembles, so the build is the
  // star of the second half of the scroll (not hidden behind the type).
  if (fadeCopy && heroCopy) {
    heroCopy.style.opacity = String(clamp01(1 - p * 1.7));
    heroCopy.style.transform = `translateY(${-p * 60}px)`;
  }
  for (const pt of particles) {
    const lp = clamp01((p - pt.delay) / (1 - pt.delay));
    const swirl = (1 - lp);
    const a = pt.spin * swirl * 2.2;
    let x = pt.sx + (pt.tx - pt.sx) * lp;
    let y = pt.sy + (pt.ty - pt.sy) * lp;
    // decaying orbital wobble while assembling
    x += Math.cos(a + time * 0.001) * swirl * 26;
    y += Math.sin(a + time * 0.001) * swirl * 26;
    if (pt.graph && settle > 0) y += Math.sin(time * 0.005 + pt.tx * 0.02) * 3.4 * settle;
    const glow = pt.graph ? 0.95 : 0.5 + 0.5 * lp;
    ctx.beginPath();
    ctx.arc(x, y, pt.graph ? 1.7 : 1.3, 0, Math.PI * 2);
    ctx.fillStyle = pt.graph
      ? `rgba(155,130,255,${glow})`
      : `rgba(180,170,235,${0.28 + 0.5 * lp})`;
    ctx.fill();
  }
}

function drawHero(time) { renderHero(easeInOutCubic(heroProgress()), time, true); }

let raf;
function loop(t) { updateNav(); if (!reduced) drawHero(t); updateSignal(); raf = requestAnimationFrame(loop); }

// ─── SIGNAL — reveal Predict / Explain / Prevent across the pinned scrub ──────
const signalSection = $("#features");
const steps = $$("#signalSteps li");
function updateSignal() {
  const r = signalSection.getBoundingClientRect();
  const p = scrollProgress(r.top, signalSection.offsetHeight, innerHeight);
  // Reveal Predict / Explain / Prevent one at a time across the scrub.
  steps.forEach((li, i) => li.classList.toggle("active", p * 3 >= i + 0.15));
}

// ─── SYSTEM SPEC STRIP (advertises requirements, not the AI internals) ────────
const specs = [
  { n: "Windows 10 / 11", d: "64-bit" },
  { n: "NVIDIA RTX", d: "8GB VRAM, for AI" },
  { n: "16GB RAM", d: "recommended" },
  { n: "~20GB disk", d: "with AI models" },
];
$("#logosRow").innerHTML = specs
  .map((e) => `<span class="logo-item"><span class="g"></span>${e.n}<span class="eng-d">${e.d}</span></span>`).join("");

// ─── METRIC COUNTERS ──────────────────────────────────────────────────────────
function runCounter(el) {
  const target = +el.dataset.target, kind = el.dataset.kind, num = $(".metric-num", el);
  if (reduced) { num.textContent = formatMetric(target, kind); return; }
  const dur = 1800; const t0 = performance.now();
  const tick = (now) => {
    const t = clamp01((now - t0) / dur);
    num.textContent = formatMetric(counterValue(target, t), kind);
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
$$(".metric").forEach((m) => {
  new IntersectionObserver((entries, obs) => {
    entries.forEach((e) => { if (e.isIntersecting) { runCounter(m); obs.unobserve(m); } });
  }, { threshold: 0.6 }).observe(m);
});

// ─── PRODUCT — animation workspace mockup ─────────────────────────────────────
$("#dashMock").innerHTML = `
  <div class="ws">
    <div class="ws-tools">
      ${["✎","✐","▲","⬤","▦","⭘"].map((g, i) => `<span class="ws-tool ${i === 0 ? "on" : ""}">${g}</span>`).join("")}
    </div>
    <div class="ws-stage">
      <div class="ws-canvas">
        <svg viewBox="0 0 520 300" aria-hidden="true">
          <!-- onion-skin ghosts (previous = red, next = green) + a leaping figure on its motion arc -->
          <path d="M70 250 Q 260 40 450 250" fill="none" stroke="rgba(124,92,255,0.5)" stroke-width="2" stroke-dasharray="3 7"/>
          <g stroke-linecap="round" fill="none" stroke-width="9">
            <g stroke="rgba(255,84,112,0.35)" transform="translate(-70,26)"><circle cx="260" cy="120" r="20"/><path d="M260 140 L260 190 M260 155 L235 172 M260 155 L288 168 M260 190 L242 232 M260 190 L282 230"/></g>
            <g stroke="rgba(52,168,83,0.32)" transform="translate(70,26)"><circle cx="260" cy="120" r="20"/><path d="M260 140 L260 190 M260 155 L235 172 M260 155 L288 168 M260 190 L242 232 M260 190 L282 230"/></g>
            <g stroke="#eef" transform="translate(0,-8)"><circle cx="260" cy="112" r="21"/><path d="M260 133 L260 185 M260 148 L232 166 M260 148 L290 160 M260 185 L240 230 M260 185 L284 228"/></g>
          </g>
          <rect x="150" y="270" width="220" height="22" rx="5" fill="rgba(0,0,0,0.6)"/>
          <text x="260" y="286" text-anchor="middle" fill="#fff" font-size="12" font-family="Inter, sans-serif">…and he leaps.</text>
        </svg>
      </div>
      <div class="ws-timeline">
        ${Array.from({ length: 9 }, (_, i) => `<span class="ws-frame ${i === 4 ? "on" : ""} ${i % 3 === 0 ? "key" : ""}">${i + 1}</span>`).join("")}
        <span class="ws-add">+</span>
      </div>
    </div>
    <div class="ws-layers">
      <div class="ws-lh">Layers</div>
      ${[["Color", 100, false], ["Lines", 100, true], ["Sketch", 45, false]].map(([n, o, on]) => `
        <div class="ws-layer ${on ? "on" : ""}"><span class="eye">◉</span><span class="ln">${n}</span><span class="op">${o}%</span></div>`).join("")}
    </div>
  </div>`;

// ─── PRICING ──────────────────────────────────────────────────────────────────
const TIERS = [
  { name: "Free", monthly: 0, cta: "Download free", desc: "Everything you need to start animating.",
    feats: ["3 projects", "10 frames per project", "2 layers", "On-device AI chat", "All export formats", "Community access"] },
  { name: "Pro", monthly: 12, featured: true, cta: "Get Pro", desc: "For animators going all in.",
    feats: ["Unlimited projects", "Unlimited frames & layers", "AI assistant (50 msg/day)", "AI motion in-betweening", "Cloud sync", "Priority support"] },
  { name: "Studio", monthly: 38, cta: "Get Studio", desc: "For teams and studios.",
    feats: ["Everything in Pro", "Team collaboration", "Unlimited AI", "AI image generation queue", "Style Engine (custom model)", "SSO & audit logs"] },
];
let annual = false;
const tiersEl = $("#tiers");
function renderTiers() {
  tiersEl.innerHTML = TIERS.map((t) => {
    const price = priceFor(t.monthly, annual);
    const priceHtml = price === 0
      ? `<div class="tier-price"><span class="amt">Free</span></div>`
      : `<div class="tier-price"><span class="cur">$</span><span class="amt">${price}</span><span class="per">/mo${annual ? ", billed yearly" : ""}</span></div>`;
    return `<div class="tier ${t.featured ? "featured" : ""}">
      ${t.featured ? '<span class="tier-badge">Most popular</span>' : ""}
      <div class="tier-name">${t.name}</div>
      ${priceHtml}
      <p class="tier-desc">${t.desc}</p>
      <ul class="tier-feats">${t.feats.map((f) => `<li>${f}</li>`).join("")}</ul>
      <a href="${DOWNLOAD_URL}" download data-download class="btn ${t.featured ? "btn-solid" : "btn-ghost"}">${t.cta}</a>
    </div>`;
  }).join("");
}
renderTiers();
$$("#billingToggle .toggle-opt").forEach((btn) => {
  btn.addEventListener("click", () => {
    annual = btn.dataset.annual === "true";
    $$("#billingToggle .toggle-opt").forEach((b) => {
      const on = b === btn;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", String(on));
    });
    renderTiers();
  });
});

// ─── FAQ ──────────────────────────────────────────────────────────────────────
const FAQ = [
  { q: "Is Animos really free?", a: "Yes — download and animate for free, forever. Paid plans unlock unlimited projects, cloud sync, and more AI, but the core studio is free to use." },
  { q: "Do I need an internet connection?", a: "Only for sign-in and optional cloud sync. All drawing, animation, and the AI features run fully offline on your own machine." },
  { q: "Does the AI cost anything to run?", a: "No. Chat, image generation, motion in-betweening, and voices all run on your own hardware — there are no per-use API fees." },
  { q: "What are the system requirements?", a: "Windows 10 or 11. Drawing and AI chat run on modest hardware; image generation and the Style Engine use your GPU, so an NVIDIA card (RTX series) is recommended." },
  { q: "What can I export?", a: "WebM video (with audio), animated GIF, a single PNG frame, a numbered PNG sequence, or a sprite sheet for game engines." },
  { q: "Do I own what I make?", a: "Completely. Your projects and animations are yours to use however you like, including commercially." },
];
$("#faqList").innerHTML = FAQ.map((f, i) => `
  <div class="faq-item" data-i="${i}">
    <button class="faq-q" aria-expanded="false">${f.q}<span class="ic">+</span></button>
    <div class="faq-a"><p>${f.a}</p></div>
  </div>`).join("");
$$(".faq-item").forEach((item) => {
  const q = $(".faq-q", item), a = $(".faq-a", item);
  q.addEventListener("click", () => {
    const open = item.classList.toggle("open");
    q.setAttribute("aria-expanded", String(open));
    a.style.maxHeight = open ? a.scrollHeight + "px" : "0";
  });
});

// ─── DOWNLOAD wiring — static buttons (tier buttons carry it in-template) ──────
$$("[data-download]").forEach((a) => {
  a.setAttribute("href", DOWNLOAD_URL);
  a.setAttribute("download", "");
});

// ─── VIDEO wiring — attach generated clips when present ───────────────────────
function attachVideo(id, src, { show } = {}) {
  const v = document.getElementById(id);
  if (!v) return;
  v.src = src;
  v.addEventListener("loadeddata", () => { if (show) v.classList.add("show"); v.play().catch(() => {}); }, { once: true });
  v.addEventListener("error", () => { v.remove(); }, { once: true }); // fall back to CSS bg
  v.load();
}
attachVideo("heroVideo", "videos/hero.mp4", { show: true });
attachVideo("signalVideo", "videos/signal.mp4");
attachVideo("calmVideo", "videos/calm.mp4");

// ─── boot ─────────────────────────────────────────────────────────────────────
resizeCanvas();
addEventListener("resize", resizeCanvas);
// Debug: ?scroll=<px> jumps to a scroll position (used to screenshot the
// hero mid-assembly during verification). No effect without the param.
const _dbg = new URLSearchParams(location.search).get("scroll");
if (_dbg) setTimeout(() => scrollTo(0, +_dbg), 120);
updateNav();
// Reduced-motion (and not forcing the assembled view) → ambient starfield +
// readable copy. Otherwise the rAF loop drives the scrub — including the
// forced-assembled verification, so it redraws once layout is settled.
if (reduced && !FORCE_ASSEMBLED) renderHero(0.14, 0, false);
else raf = requestAnimationFrame(loop);

// ─── Self-test (?selftest) — drives the interactions in a real browser so
// "the scrub and toggle work" is verified, not asserted. Harmless in prod. ────
if (location.search.includes("selftest")) {
  const out = {};
  try {
    const annualBtn = $('#billingToggle .toggle-opt[data-annual="true"]');
    annualBtn.click();
    out.annualPro = $(".tier.featured .amt").textContent;    // 12 * 0.8 = 10
    out.annualActive = annualBtn.classList.contains("is-active");
    $('#billingToggle .toggle-opt[data-annual="false"]').click();
    out.monthlyPro = $(".tier.featured .amt").textContent;   // back to 12
    out.freeShown = [...document.querySelectorAll(".tier .amt")].some((e) => e.textContent === "Free");
    const fi = $(".faq-item");
    $(".faq-q", fi).click();
    out.faqOpen = fi.classList.contains("open");
    out.particles = particles.length;
    out.scrubTop = scrollProgress(0, 3200, 800);          // 0
    out.scrubBottom = scrollProgress(-2400, 3200, 800);   // 1
    // Download buttons resolve to the real installer.
    out.downloads = $$("[data-download]").length;
    out.downloadWired = $$("[data-download]").every((a) => (a.getAttribute("href") || "").includes("ANIMA-OS-Installer.exe"));
    out.ok =
      out.annualPro === "10" && out.annualActive === true &&
      out.monthlyPro === "12" && out.freeShown === true && out.faqOpen === true &&
      out.particles > 100 && out.scrubTop === 0 && out.scrubBottom === 1 &&
      out.downloads >= 5 && out.downloadWired === true;
  } catch (e) { out.error = String(e); out.ok = false; }
  const d = document.createElement("div");
  d.id = "selftest"; d.textContent = JSON.stringify(out);
  document.body.appendChild(d);
  document.title = "SELFTEST " + (out.ok ? "PASS" : "FAIL");
}
