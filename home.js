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

const useCursor = () => mouse.matches && pointerSeen && !cursor.classList.contains("is-off");
const syncCursorMode = () => root.classList.toggle("has-cursor", useCursor());
syncCursorMode();
mouse.addEventListener("change", syncCursorMode);

addEventListener("pointermove", (e) => {
  if (e.pointerType !== "mouse") return;
  px.x = e.clientX; px.y = e.clientY;
  if (!pointerSeen) { pointerSeen = true; lag.x = px.x; lag.y = px.y; pv.x = px.x; pv.y = px.y; }
  cursor.classList.remove("is-off");
  syncCursorMode();
}, { passive: true });
const releaseCursor = () => { cursor.classList.add("is-off"); syncCursorMode(); };
document.documentElement.addEventListener("mouseleave", releaseCursor);
addEventListener("blur", releaseCursor);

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

/* ---------- Exclusive project-sheet interactive effects (zero duplication) ---------- */
if (document.body.classList.contains("sheet")) {
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const sizeC = (c) => {
    const r = c.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    return { w, h, dpr, cssW: r.width, cssH: r.height };
  };
  const onVis = (el, cb) => {
    const io = new IntersectionObserver((e) => cb(Boolean(e[0]?.isIntersecting)), { rootMargin: "120px 0px" });
    io.observe(el);
  };

  // Exclusive Effect #2: 3D Page Flythrough (DDUC Campus 3D sheet only)
  const flyBtn = $(".bar-fly");
  if (flyBtn) {
    let flyOn = false;
    const setFly = (next) => {
      flyOn = Boolean(next) && motionOK.matches;
      document.body.classList.toggle("is-flythrough", flyOn);
      flyBtn.setAttribute("aria-pressed", String(flyOn));
    };
    flyBtn.addEventListener("click", () => setFly(!flyOn));
    addEventListener("keydown", (e) => { if (e.key === "Escape" && flyOn) setFly(false); });
    addEventListener("scroll", () => {
      if (!flyOn) return;
      const max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
      document.body.style.setProperty("--fly-tilt", `${(22 + (scrollY / max) * 7).toFixed(1)}deg`);
    }, { passive: true });
  }

  // Exclusive Effect #9: Cylinder Carousel toggle (DDUC Campus 3D sheet §1 only)
  const doesStage = $(".does-stage[data-sheet-cylinder]");
  const doesList = doesStage && $(".does", doesStage);
  const btnG = $(".js-does-grid"), btnC = $(".js-does-cyl");
  if (doesStage && doesList && btnG && btnC) {
    const doesItems = $$("li", doesList);
    const step = 360 / doesItems.length;
    let cylMode = false, cAngle = 0, cVel = 0, cDrag = false, cX = 0, cRaf;
    const layoutC = () => {
      if (!cylMode) return;
      const w = doesItems[0]?.offsetWidth || 240;
      const rad = Math.round((w / 2) / Math.tan(Math.PI / doesItems.length)) + 36;
      doesList.dataset.radius = String(rad);
      doesItems.forEach((li, i) => { li.style.transform = `rotateY(${i * step}deg) translateZ(${rad}px)`; });
    };
    const renderC = () => {
      cRaf = undefined;
      if (!cylMode) return;
      const rad = Number(doesList.dataset.radius) || 260;
      if (!cDrag) { cAngle += cVel; cVel *= .92; if (motionOK.matches && Math.abs(cVel) < .05) cAngle -= .09; }
      doesList.style.transform = `translateZ(${-rad + 35}px) rotateX(-7deg) rotateY(${cAngle.toFixed(2)}deg)`;
      doesItems.forEach((li, i) => {
        const face = Math.cos(((i * step + cAngle) * Math.PI) / 180);
        li.style.opacity = String(clamp(.4 + (face + 1) * .35, .34, 1));
      });
      if (cylMode && (motionOK.matches || Math.abs(cVel) > .05 || cDrag)) cRaf = requestAnimationFrame(renderC);
    };
    const setCyl = (on) => {
      cylMode = on;
      doesStage.classList.toggle("is-cylinder", on);
      btnG.setAttribute("aria-pressed", String(!on));
      btnC.setAttribute("aria-pressed", String(on));
      if (on) {
        doesItems.forEach((li) => li.classList.add("in"));
        layoutC(); if (!cRaf) cRaf = requestAnimationFrame(renderC);
      } else {
        cancelAnimationFrame(cRaf); cRaf = undefined;
        doesList.style.transform = "";
        doesItems.forEach((li) => { li.style.transform = ""; li.style.opacity = ""; });
      }
    };
    btnG.addEventListener("click", () => setCyl(false));
    btnC.addEventListener("click", () => setCyl(true));
    doesStage.addEventListener("pointerdown", (e) => {
      if (!cylMode) return;
      cDrag = true; cX = e.clientX; cVel = 0; doesStage.classList.add("is-dragging");
      doesStage.setPointerCapture(e.pointerId);
      if (!cRaf) cRaf = requestAnimationFrame(renderC);
    });
    doesStage.addEventListener("pointermove", (e) => { if (!cDrag) return; const dx = e.clientX - cX; cX = e.clientX; cAngle += dx * .36; cVel = dx * .22; });
    const stopC = () => { cDrag = false; doesStage.classList.remove("is-dragging"); };
    doesStage.addEventListener("pointerup", stopC); doesStage.addEventListener("pointercancel", stopC);
    addEventListener("resize", layoutC, { passive: true });
  }

  // Exclusive Effect #4: Particle Disintegration (KeyPrint sheet fig. 1 only)
  const partFrame = $("[data-sheet-particles]");
  if (partFrame) {
    const canvas = $(".p-fig-canvas", partFrame);
    const ctx = canvas.getContext("2d");
    const pts = Array.from({ length: 720 }, (_, i) => ({
      u: ((i % 48) + .5) / 48,
      v: (Math.floor(i / 48) + .5) / 15,
      ox: 0, oy: 0, vx: 0, vy: 0, red: i % 5 === 0,
    }));
    const ptr = { x: -999, y: -999, active: false };
    let raf, f = 0;
    partFrame.addEventListener("pointermove", (e) => {
      if (!motionOK.matches) return;
      const r = partFrame.getBoundingClientRect();
      ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top; ptr.active = true;
      if (!raf) raf = requestAnimationFrame(tickP);
    }, { passive: true });
    partFrame.addEventListener("pointerleave", () => { ptr.active = false; });
    function tickP() {
      raf = undefined; f++;
      const { w, h, dpr } = sizeC(canvas);
      ctx.clearRect(0, 0, w, h);
      const mx = ptr.x * dpr, my = ptr.y * dpr, rad = 96 * dpr;
      let energy = 0;
      for (const p of pts) {
        const tx = p.u * w, ty = p.v * h;
        if (ptr.active) {
          const dx = tx + p.ox - mx, dy = ty + p.oy - my, d2 = dx * dx + dy * dy;
          if (d2 < rad * rad && d2 > 1) {
            const d = Math.sqrt(d2), force = (1 - d / rad) * 9 * dpr;
            p.vx += (dx / d) * force; p.vy += (dy / d) * force;
          }
        }
        p.vx = (p.vx - p.ox * .065) * .83; p.vy = (p.vy - p.oy * .065) * .83;
        p.ox += p.vx; p.oy += p.vy;
        const disp = Math.hypot(p.ox, p.oy);
        energy += disp;
        if (disp > 1.2 * dpr) {
          const a = clamp(disp / (24 * dpr), .2, .9);
          ctx.fillStyle = p.red ? `rgba(226,64,27,${a})` : `rgba(20,20,19,${a})`;
          if (f % 2 === 0 && (Math.abs(p.vx) + Math.abs(p.vy)) > 2.4 * dpr) {
            ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 1.6 * dpr;
            ctx.beginPath(); ctx.moveTo(tx + p.ox, ty + p.oy); ctx.lineTo(tx + p.ox - p.vx * 2, ty + p.oy - p.vy * 2); ctx.stroke();
          } else {
            ctx.fillRect(tx + p.ox, ty + p.oy, 2.5 * dpr, 2.5 * dpr);
          }
        }
      }
      if (ptr.active || energy > 14) raf = requestAnimationFrame(tickP);
    }
    if (motionOK.matches) {
      setTimeout(() => {
        const r = partFrame.getBoundingClientRect();
        if (r.width < 40) return;
        for (let i = 0; i < 4; i++) {
          setTimeout(() => {
            ptr.x = r.width * (.25 + i * .16);
            ptr.y = r.height * (.45 + (i % 2) * .12);
            ptr.active = true;
            if (!raf) raf = requestAnimationFrame(tickP);
          }, i * 95);
        }
        setTimeout(() => { ptr.active = false; }, 440);
      }, 650);
    }
  }

  // Exclusive Effect #7: Hyperspace Tunnel transition (KeyPrint sheet next → only)
  const nextSec = $(".next.has-tunnel");
  const nextCanvas = nextSec && $(".next-tunnel", nextSec);
  if (nextSec && nextCanvas) {
    const ctx = nextCanvas.getContext("2d");
    let zOff = 0, warp = 1, nLastY = scrollY, vis = false, nRaf;
    const nextLink = $(".next-link", nextSec);
    let boost = false;
    nextLink?.addEventListener("pointerenter", () => { boost = true; });
    nextLink?.addEventListener("pointerleave", () => { boost = false; });
    function tickT() {
      nRaf = undefined;
      if (!vis) return;
      const { w, h, dpr } = sizeC(nextCanvas);
      ctx.clearRect(0, 0, w, h);
      const dy = Math.abs(scrollY - nLastY); nLastY = scrollY;
      warp = lerp(warp, motionOK.matches ? clamp((boost ? 2.6 : 1) + dy * .08, 1, 5) : 1, .14);
      zOff += motionOK.matches ? .014 * warp : 0;

      const cx = w * .76, cy = h * .54, maxR = Math.hypot(w, h) * .72;
      for (let r = 8; r >= 1; r--) {
        const z = (r - (zOff % 1)) / 8;
        const near = Math.pow(1 - z, 2.1);
        const far = Math.pow(1 - clamp(z + .09 * warp, 0, 1), 2.1);
        const rO = Math.max(8, near * maxR), rI = Math.max(4, far * maxR);
        const twist = (Math.floor(zOff) + r) * .15;
        for (let s = 0; s < 8; s++) {
          const a0 = twist + (s / 8) * Math.PI * 2, a1 = twist + ((s + .86) / 8) * Math.PI * 2;
          ctx.beginPath(); ctx.arc(cx, cy, rO, a0, a1); ctx.arc(cx, cy, rI, a1, a0, true); ctx.closePath();
          ctx.strokeStyle = s % 3 === 0 ? `rgba(226,64,27,${(near * .7).toFixed(2)})` : `rgba(20,20,19,${(near * .45).toFixed(2)})`;
          ctx.lineWidth = 1.15 * dpr; ctx.stroke();
        }
      }
      if (motionOK.matches) nRaf = requestAnimationFrame(tickT);
    }
    onVis(nextSec, (v) => { vis = v; if (v && !nRaf) nRaf = requestAnimationFrame(tickT); });
  }

  // Exclusive Effect #3: Object Click Momentum (Open Simulation Bench sheet fig. 1 only)
  const momFrame = $("[data-sheet-momentum]");
  if (momFrame) {
    const canvas = $(".p-fig-canvas", momFrame);
    const ctx = canvas.getContext("2d");
    const labels = ["01 WEIGH", "02 HEAT", "03 CAST", "04 DRY", "05 MEASURE"];
    const palette = ["#141413", "#e2401b", "#28392b", "#5d5a52", "#a43c28"];
    const objs = labels.map((label, i) => ({
      label, x: .16 + i * .17, y: .2 + (i % 2) * .56,
      vx: 0, vy: 0, rot: (i - 2) * .12, vrot: 0, c: i % palette.length,
    }));
    const shocks = [];
    const ptr = { x: -999, y: -999, vx: 0, vy: 0, active: false };
    let raf, vis = false, f = 0;
    momFrame.addEventListener("pointermove", (e) => {
      if (!motionOK.matches) return;
      const r = momFrame.getBoundingClientRect();
      const nx = e.clientX - r.left, ny = e.clientY - r.top;
      ptr.vx = ptr.active ? clamp(nx - ptr.x, -26, 26) : 0;
      ptr.vy = ptr.active ? clamp(ny - ptr.y, -26, 26) : 0;
      ptr.x = nx; ptr.y = ny; ptr.active = true;
      if (!raf) raf = requestAnimationFrame(tickM);
    }, { passive: true });
    momFrame.addEventListener("pointerleave", () => { ptr.active = false; });
    canvas.addEventListener("click", (e) => {
      if (!motionOK.matches) return;
      e.preventDefault(); e.stopPropagation();
    });
    canvas.addEventListener("pointerdown", (e) => {
      if (!motionOK.matches) return;
      e.preventDefault();
      const r = canvas.getBoundingClientRect();
      const cx = e.clientX - r.left, cy = e.clientY - r.top;
      shocks.push({ x: cx, y: cy, r: 8, life: 1 });
      for (const o of objs) {
        const dx = o.x * r.width - cx, dy = o.y * r.height - cy;
        const d = Math.max(20, Math.hypot(dx, dy));
        o.vx += (dx / d) * clamp(140 / d, 1, 5.5) / r.width * 3.5;
        o.vy += (dy / d) * clamp(140 / d, 1, 5.5) / r.height * 3.5;
        o.vrot += (Math.random() - .5) * .18;
        o.c = (o.c + 1) % palette.length;
      }
      if (!raf) raf = requestAnimationFrame(tickM);
    });
    function tickM() {
      raf = undefined; f++;
      if (!vis) return;
      const { w, h, dpr, cssW, cssH } = sizeC(canvas);
      ctx.clearRect(0, 0, w, h);
      let moving = shocks.length > 0 || ptr.active;
      for (const o of objs) {
        if (ptr.active) {
          const dx = o.x * cssW - ptr.x, dy = o.y * cssH - ptr.y, d = Math.hypot(dx, dy);
          if (d < 62 && d > 1) {
            o.vx += (dx / d) * .002 + ptr.vx * .00045;
            o.vy += (dy / d) * .002 + ptr.vy * .00045;
            o.vrot += ptr.vx * .0025;
          }
        }
        o.x += o.vx; o.y += o.vy; o.vx *= .94; o.vy *= .94;
        o.rot += o.vrot; o.vrot *= .95;
        if (o.x < .1) { o.x = .1; o.vx = Math.abs(o.vx) * .8; }
        if (o.x > .9) { o.x = .9; o.vx = -Math.abs(o.vx) * .8; }
        if (o.y < .12) { o.y = .12; o.vy = Math.abs(o.vy) * .8; }
        if (o.y > .88) { o.y = .88; o.vy = -Math.abs(o.vy) * .8; }
        if (Math.abs(o.vx) + Math.abs(o.vy) > .0003 || Math.abs(o.vrot) > .003) moving = true;

        ctx.save();
        ctx.translate(o.x * w, o.y * h);
        ctx.rotate(o.rot);
        ctx.fillStyle = palette[o.c];
        ctx.fillRect(-46 * dpr, -14 * dpr, 92 * dpr, 28 * dpr);
        ctx.strokeStyle = "#f2eee4";
        ctx.lineWidth = 1.2 * dpr;
        ctx.strokeRect(-46 * dpr, -14 * dpr, 92 * dpr, 28 * dpr);
        ctx.fillStyle = "#f2eee4";
        ctx.font = `500 ${11 * dpr}px "IBM Plex Mono", monospace`;
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(o.label, 0, 1 * dpr);
        ctx.restore();
      }
      for (let i = shocks.length - 1; i >= 0; i--) {
        const s = shocks[i];
        if (f % 2 === 0) { s.r += 12; s.life -= .14; }
        if (s.life <= 0) { shocks.splice(i, 1); continue; }
        ctx.strokeStyle = `rgba(226, 64, 27, ${(s.life * .75).toFixed(2)})`;
        ctx.lineWidth = 1.8 * dpr;
        ctx.beginPath(); ctx.arc(s.x * dpr, s.y * dpr, s.r * dpr, 0, Math.PI * 2); ctx.stroke();
      }
      ptr.vx *= .6; ptr.vy *= .6;
      if (moving && motionOK.matches) raf = requestAnimationFrame(tickM);
    }
    onVis(momFrame, (v) => { vis = v; if (v && !raf) raf = requestAnimationFrame(tickM); });
    if (motionOK.matches) {
      setTimeout(() => {
        const r = momFrame.getBoundingClientRect();
        if (r.width < 40) return;
        shocks.push({ x: r.width * .5, y: r.height * .5, r: 8, life: 1 });
        for (const o of objs) {
          o.vx += (Math.random() - .5) * .014;
          o.vy += (Math.random() - .5) * .014;
          o.vrot += (Math.random() - .5) * .09;
        }
        if (!raf) raf = requestAnimationFrame(tickM);
      }, 680);
    }
  }
}
