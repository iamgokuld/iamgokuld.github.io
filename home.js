// ==== gokul.d ==== home page interactions. Everything here is decoration:
// the page reads fine with this file blocked.
const root = document.documentElement;
root.classList.add("js");

const motionOK = matchMedia("(prefers-reduced-motion: no-preference)");
const mouse = matchMedia("(hover: hover) and (pointer: fine)");
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

/* ---------- scroll reveals ---------- */
const reveals = $$("[data-reveal]");
if ("IntersectionObserver" in window) {
  // stagger siblings that enter together
  const io = new IntersectionObserver((entries) => {
    entries.filter((e) => e.isIntersecting).forEach((e, i) => {
      e.target.style.setProperty("--d", `${i * 0.08}s`);
      e.target.classList.add("in");
      io.unobserve(e.target);
    });
  }, { threshold: 0.15, rootMargin: "0px 0px -8% 0px" });
  reveals.forEach((el) => io.observe(el));
} else {
  reveals.forEach((el) => el.classList.add("in"));
}

/* ---------- name: letters swell toward the pointer ---------- */
const letters = [];
$$("[data-morph]").forEach((row) => {
  for (const node of [...row.childNodes]) {
    if (node.nodeType !== 3) continue;
    const frag = document.createDocumentFragment();
    for (const c of node.textContent) {
      if (c === " ") { frag.append(" "); continue; }   // a whitespace-only inline-block collapses to zero width
      const s = document.createElement("span");
      s.className = "ch";
      s.setAttribute("aria-hidden", "true");
      s.textContent = c;
      frag.append(s);
      letters.push(s);
    }
    node.replaceWith(frag);
  }
});
let centers = [];
const measure = () => {
  centers = letters.map((l) => {
    const r = l.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2 + scrollY];
  });
};

/* ---------- pointer state ---------- */
const px = { x: innerWidth / 2, y: innerHeight / 2 };   // target
const lag = { x: px.x, y: px.y };                       // ring follows with lag
let pointerSeen = false;
const cursor = $(".cursor");
const dot = $(".dot"), ring = $(".ring"), ringLabel = $(".ring-label");
const hairX = $(".hair-x"), hairY = $(".hair-y");
const outX = $(".js-x"), outY = $(".js-y");
const preview = $(".preview"), previewImg = $(".preview img");
const pv = { x: 0, y: 0, on: false };

const useCursor = () => mouse.matches;
const syncCursorMode = () => root.classList.toggle("has-cursor", useCursor());
syncCursorMode();
mouse.addEventListener("change", syncCursorMode);

addEventListener("pointermove", (e) => {
  if (e.pointerType !== "mouse") return;
  px.x = e.clientX; px.y = e.clientY;
  if (!pointerSeen) { pointerSeen = true; lag.x = px.x; lag.y = px.y; pv.x = px.x; pv.y = px.y; }
  cursor.classList.remove("is-off");
}, { passive: true });
document.documentElement.addEventListener("mouseleave", () => cursor.classList.add("is-off"));

// label the ring with whatever the hovered thing does
document.addEventListener("pointerover", (e) => {
  const t = e.target.closest("[data-cursor]");
  cursor.classList.toggle("is-label", !!t);
  ringLabel.textContent = t ? t.dataset.cursor : "";
  const row = e.target.closest(".row[data-img]");
  if (row && mouse.matches) {
    if (!previewImg.src.endsWith(row.dataset.img)) previewImg.src = row.dataset.img;
    pv.on = true;
  } else pv.on = false;
  preview.classList.toggle("on", pv.on);
});

/* magnetic contact buttons */
$$(".magnet").forEach((m) => {
  m.addEventListener("pointermove", (e) => {
    if (!motionOK.matches || e.pointerType !== "mouse") return;
    const r = m.getBoundingClientRect();
    m.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.25}px, ${(e.clientY - r.top - r.height / 2) * 0.35}px)`;
  });
  m.addEventListener("pointerleave", () => { m.style.transform = ""; });
});

/* ---------- scroll: margin curve, progress, ticker speed ---------- */
const curve = $(".curve-line");
curve?.setAttribute("pathLength", "1");
const outP = $(".js-p");
const ticker = $(".ticker-track");
let lastY = scrollY, velocity = 0;

/* ---------- one frame loop for everything ---------- */
const W_MIN = 62, W_MAX = 125, G_MIN = 800, G_MAX = 300, RADIUS = 260;
let prevMorph = "";
function frame() {
  const moving = motionOK.matches;

  if (useCursor()) {
    const k = moving ? 0.18 : 1;
    lag.x += (px.x - lag.x) * k; lag.y += (px.y - lag.y) * k;
    dot.style.transform = `translate3d(${px.x}px, ${px.y}px, 0)`;
    ring.style.transform = `translate3d(${lag.x}px, ${lag.y}px, 0)`;
    hairX.style.transform = `translate3d(0, ${px.y}px, 0)`;
    hairY.style.transform = `translate3d(${px.x}px, 0, 0)`;
    // plotted relative to the page, like a coordinate sheet
    outX.textContent = String(Math.round(px.x)).padStart(4, "0");
    outY.textContent = String(Math.round(px.y + scrollY)).padStart(4, "0");

    if (pv.on) {
      pv.x += (px.x - pv.x) * (moving ? 0.12 : 1);
      pv.y += (px.y - pv.y) * (moving ? 0.12 : 1);
      const tilt = moving ? Math.max(-8, Math.min(8, (px.x - pv.x) * 0.06)) : 0;
      preview.style.transform = `translate3d(${pv.x + 28}px, ${pv.y + 20}px, 0) rotate(${tilt}deg)`;
    }
  }

  // name morph: wide + light near the pointer, condensed + heavy elsewhere
  if (moving && useCursor() && pointerSeen && centers.length) {
    const py = px.y + scrollY;
    const parts = letters.map((l, i) => {
      const d = Math.hypot(px.x - centers[i][0], py - centers[i][1]);
      const t = Math.max(0, 1 - d / RADIUS) ** 2;
      return `"wdth" ${(W_MIN + (W_MAX - W_MIN) * t).toFixed(1)}, "wght" ${(G_MIN + (G_MAX - G_MIN) * t).toFixed(0)}`;
    });
    const key = parts.join("|");
    if (key !== prevMorph) {
      letters.forEach((l, i) => { l.style.fontVariationSettings = parts[i]; });
      prevMorph = key;
    }
  }

  // scroll progress
  const max = document.documentElement.scrollHeight - innerHeight;
  const p = max > 0 ? Math.min(1, scrollY / max) : 0;
  if (moving && curve) curve.style.strokeDashoffset = String(1 - p);
  if (outP) outP.textContent = p.toFixed(2);

  // ticker runs faster (and backwards) with scroll velocity
  velocity += ((scrollY - lastY) - velocity) * 0.1;
  lastY = scrollY;
  const anim = ticker && ticker.getAnimations ? ticker.getAnimations()[0] : null;
  if (anim && moving) anim.playbackRate = Math.max(-6, Math.min(6, 1 + velocity * 0.15)) || 1;

  requestAnimationFrame(frame);
}

const settle = () => { measure(); };
addEventListener("resize", settle, { passive: true });
document.fonts ? document.fonts.ready.then(settle) : addEventListener("load", settle);
motionOK.addEventListener("change", () => { letters.forEach((l) => { l.style.fontVariationSettings = ""; }); prevMorph = ""; });
settle();
requestAnimationFrame(frame);

/* ---------- §2 rhythm scope: hold (up) and flight (down), local only ---------- */
const input = $("#rhythm-input");
if (input) {
const plot = $(".scope-plot");
const outHold = $(".js-hold"), outFlight = $(".js-flight"), outKeys = $(".js-keys");
const down = new Map();          // key code -> keydown time
let lastUp = 0;
const holds = [], flights = [];
const SCALE = 260;               // ms that fills half the plot
const mean = (a) => a.length ? Math.round(a.reduce((s, v) => s + v, 0) / a.length) : null;

input.addEventListener("keydown", (e) => {
  if (e.repeat || e.key.length !== 1) return;
  down.set(e.code, { t: e.timeStamp, flight: lastUp ? e.timeStamp - lastUp : null });
});
input.addEventListener("keyup", (e) => {
  const d = down.get(e.code);
  if (!d) return;
  down.delete(e.code);
  const hold = e.timeStamp - d.t;
  lastUp = e.timeStamp;
  holds.push(hold);
  // a pause longer than 1.5 s is thinking, not rhythm
  const flight = d.flight != null && d.flight < 1500 ? Math.max(0, d.flight) : null;
  if (flight != null) flights.push(flight);

  const k = document.createElement("span");
  k.className = "k";
  const up = document.createElement("i"), dn = document.createElement("i");
  up.style.height = `${Math.min(100, (hold / SCALE) * 100)}%`;
  dn.style.height = `${flight == null ? 0 : Math.min(100, (flight / SCALE) * 100)}%`;
  k.title = `${e.key}: hold ${Math.round(hold)} ms${flight == null ? "" : `, flight ${Math.round(flight)} ms`}`;
  k.append(up, dn);
  plot.append(k);
  while (plot.children.length > 60) plot.firstChild.remove();

  outHold.textContent = `${mean(holds)} ms`;
  const mf = mean(flights);
  outFlight.textContent = mf == null ? "— ms" : `${mf} ms`;
  outKeys.textContent = String(holds.length);
});
input.addEventListener("blur", () => { down.clear(); });

// phone keyboards often send key "Unidentified": time the gaps between inputs instead
let lastSoft = 0;
input.addEventListener("input", (e) => {
  if (down.size || (holds.length && !lastSoft)) return;   // a real keyboard is handling it
  if (e.inputType && !e.inputType.startsWith("insert")) return;
  const now = e.timeStamp;
  const gap = lastSoft && now - lastSoft < 1500 ? now - lastSoft : null;
  lastSoft = now;
  if (gap != null) flights.push(gap);
  holds.push(0);
  const k = document.createElement("span");
  k.className = "k";
  const up = document.createElement("i"), dn = document.createElement("i");
  dn.style.height = `${gap == null ? 0 : Math.min(100, (gap / SCALE) * 100)}%`;
  k.append(up, dn);
  plot.append(k);
  while (plot.children.length > 60) plot.firstChild.remove();
  outHold.textContent = "n/a on touch";
  const mf = mean(flights);
  outFlight.textContent = mf == null ? "— ms" : `${mf} ms`;
  outKeys.textContent = String(holds.length);
});
}
