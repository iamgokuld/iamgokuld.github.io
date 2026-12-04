const motion = matchMedia("(prefers-reduced-motion: no-preference)");
const finePointer = matchMedia("(any-hover: hover) and (any-pointer: fine)");
const header = document.querySelector(".site-header");
const progressBar = header?.querySelector(".scroll-progress");
const heroMedia = document.querySelector(".hero-image");
const pointer = document.querySelector(".pointer-tracker");
const sectionLinks = [...(header?.querySelectorAll('a[href^="#"]') ?? [])]
  .map((link) => ({ link, section: document.getElementById(link.hash.slice(1)) }))
  .filter(({ section }) => section);
const revealTargets = [...document.querySelectorAll("[data-scroll-reveal]")];

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const lerp = (a, b, t) => a + (b - a) * t;

function observeVisible(el, onChange) {
  const io = new IntersectionObserver((entries) => {
    onChange(Boolean(entries[0]?.isIntersecting));
  }, { rootMargin: "120px 0px" });
  io.observe(el);
}

function sizeCanvas(canvas) {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(1, Math.round(rect.width * dpr));
  const h = Math.max(1, Math.round(rect.height * dpr));
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  return { w, h, dpr };
}

/* Pointer tracker (stays pinned across scroll & clicks) */
let scrollFrame, activeLink, pointerFrame, pointerSurface, updateSurface = false;
const cursor = { x: 0, y: 0 }, destination = { x: 0, y: 0 };

function clearSurface() {
  if (!pointerSurface) return;
  pointerSurface.classList.remove("pointer-over");
  for (const prop of ["--media-x", "--media-y", "--light-x", "--light-y"]) pointerSurface.style.removeProperty(prop);
  pointerSurface = undefined;
}
function hidePointer() {
  if (!pointer) return;
  pointer.hidden = true;
  clearSurface();
  cancelAnimationFrame(pointerFrame);
  pointerFrame = undefined;
}
function renderPointer() {
  pointerFrame = undefined;
  if (pointerSurface && updateSurface) {
    const rect = pointerSurface.getBoundingClientRect();
    const x = clamp((destination.x - rect.left) / rect.width, 0, 1);
    const y = clamp((destination.y - rect.top) / rect.height, 0, 1);
    pointerSurface.style.setProperty("--media-x", `${(x - .5) * -8}px`);
    pointerSurface.style.setProperty("--media-y", `${(y - .5) * -8}px`);
    pointerSurface.style.setProperty("--light-x", `${x * 100}%`);
    pointerSurface.style.setProperty("--light-y", `${y * 100}%`);
  }
  updateSurface = false;
  const dx = destination.x - cursor.x, dy = destination.y - cursor.y;
  const moving = Math.abs(dx) > .35 || Math.abs(dy) > .35;
  cursor.x = moving ? cursor.x + dx * .34 : destination.x;
  cursor.y = moving ? cursor.y + dy * .34 : destination.y;
  pointer.style.transform = `translate3d(${cursor.x}px, ${cursor.y}px, 0)`;
  if (moving) pointerFrame = requestAnimationFrame(renderPointer);
}
function updatePointerTarget(target) {
  if (!pointer) return;
  if (!(target instanceof Element) || target.closest("input, textarea, select, [contenteditable]")) { hidePointer(); return; }
  if (pointer.hidden) { cursor.x = destination.x; cursor.y = destination.y; pointer.hidden = false; }
  const media = target.closest("[data-pointer-surface]");
  if (media !== pointerSurface) {
    clearSurface();
    pointerSurface = media;
    pointerSurface?.classList.add("pointer-over");
  }
  updateSurface = Boolean(media);
  const mode = media === heroMedia ? "feature" : target.closest("a, button:enabled") ? "link" : "default";
  const side = destination.x > innerWidth - 105 ? "left" : "right";
  if (pointer.dataset.mode !== mode) pointer.dataset.mode = mode;
  if (pointer.dataset.side !== side) pointer.dataset.side = side;
  if (pointerFrame === undefined) pointerFrame = requestAnimationFrame(renderPointer);
}

document.addEventListener("pointermove", (e) => {
  if (!motion.matches || !finePointer.matches || e.pointerType !== "mouse") return;
  destination.x = e.clientX; destination.y = e.clientY;
  updatePointerTarget(e.target);
}, { passive: true });
document.documentElement.addEventListener("mouseleave", hidePointer);
document.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") hidePointer(); }, { passive: true });
window.addEventListener("blur", hidePointer);
finePointer.addEventListener("change", hidePointer);

/* Exclusive Effect #8: Clip-path reveal opening curtain */
function initClipReveal() {
  const curtain = document.getElementById("clip-curtain");
  if (!curtain || !motion.matches || window.scrollY > 40) return;
  curtain.hidden = false;
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    curtain.classList.add("is-opening");
    setTimeout(() => { curtain.hidden = true; }, 880);
  };
  curtain.addEventListener("click", finish, { once: true });
  requestAnimationFrame(() => {
    setTimeout(() => curtain.classList.add("is-slit"), 160);
    setTimeout(finish, 420);
  });
}

/* Above-the-fold Hero polish: subtle coordinate field + 3D tilt */
function initHeroFirstImpression() {
  const band = document.querySelector(".hero-band");
  const canvas = document.getElementById("hero-ambient");
  const card = document.getElementById("hero-card");

  if (card) {
    card.addEventListener("pointermove", (e) => {
      if (!motion.matches || e.pointerType !== "mouse") return;
      const r = card.getBoundingClientRect();
      const nx = clamp((e.clientX - r.left) / r.width, 0, 1) - .5;
      const ny = clamp((e.clientY - r.top) / r.height, 0, 1) - .5;
      card.style.setProperty("--hero-rx", `${(-ny * 6.5).toFixed(2)}deg`);
      card.style.setProperty("--hero-ry", `${(nx * 7.5).toFixed(2)}deg`);
    }, { passive: true });
    card.addEventListener("pointerleave", () => {
      card.style.removeProperty("--hero-rx");
      card.style.removeProperty("--hero-ry");
    });
  }

  if (!band || !canvas) return;
  const ctx = canvas.getContext("2d");
  const ptr = { x: -999, y: -999, active: false };
  let isVisible = true, raf;

  band.addEventListener("pointermove", (e) => {
    if (!motion.matches || e.pointerType !== "mouse") return;
    const r = band.getBoundingClientRect();
    ptr.x = e.clientX - r.left; ptr.y = e.clientY - r.top; ptr.active = true;
  }, { passive: true });
  band.addEventListener("pointerleave", () => { ptr.active = false; });

  function tick() {
    raf = undefined;
    if (!isVisible) return;
    const { w, h, dpr } = sizeCanvas(canvas);
    ctx.clearRect(0, 0, w, h);

    const step = 46 * dpr;
    const mx = ptr.x * dpr, my = ptr.y * dpr;
    const t = performance.now() * .0009;
    const reach = 155 * dpr;

    for (let x = step * .6; x < w; x += step) {
      for (let y = step * .6; y < h; y += step) {
        let ox = Math.sin(t + x * .004 + y * .003) * 1.4 * dpr;
        let oy = Math.cos(t + y * .004) * 1.4 * dpr;
        let hot = 0;
        if (ptr.active) {
          const dx = x - mx, dy = y - my, d = Math.hypot(dx, dy);
          if (d < reach && d > 1) {
            hot = 1 - d / reach;
            ox += (dx / d) * hot * hot * 14 * dpr;
            oy += (dy / d) * hot * hot * 14 * dpr;
          }
        }
        ctx.fillStyle = hot > .22
          ? `rgba(164, 60, 40, ${(0.22 + hot * 0.55).toFixed(2)})`
          : "rgba(40, 57, 43, 0.16)";
        const sz = (1.6 + hot * 2.1) * dpr;
        ctx.fillRect(x + ox - sz * .5, y + oy - sz * .5, sz, sz);
      }
    }
    if (motion.matches) raf = requestAnimationFrame(tick);
  }

  observeVisible(band, (vis) => {
    isVisible = vis;
    if (vis && !raf) raf = requestAnimationFrame(tick);
  });
}

/* Exclusive Effect #1: Liquid cursor reveal on featured DDUC Campus 3D image */
function initLiquidReveal() {
  const stage = document.querySelector("[data-liquid-stage]");
  if (!stage) return;
  const canvas = stage.querySelector(".liquid-canvas");
  const revealSrc = stage.querySelector(".liquid-reveal-src");
  const cue = document.getElementById("hero-cue");
  if (!canvas || !revealSrc) return;

  const ctx = canvas.getContext("2d");
  const maskCanvas = document.createElement("canvas");
  const mCtx = maskCanvas.getContext("2d");
  const underImg = new Image();
  underImg.src = revealSrc.getAttribute("src");
  let imgReady = underImg.complete && underImg.naturalWidth > 0;
  underImg.addEventListener("load", () => { imgReady = true; });

  const drops = [];
  let prev = null, raf, isVisible = true;

  function addDrop(x, y, vx, vy, r = 54) {
    drops.push({ x, y, vx: clamp(vx, -18, 18), vy: clamp(vy, -18, 18), r, life: 1, curl: (Math.random() - .5) * .12 });
    if (drops.length > 70) drops.shift();
    if (!raf && isVisible && motion.matches) raf = requestAnimationFrame(tick);
  }

  stage.addEventListener("pointermove", (e) => {
    if (!motion.matches) return;
    cue?.classList.add("is-seen");
    const rect = stage.getBoundingClientRect();
    const x = e.clientX - rect.left, y = e.clientY - rect.top;
    const vx = prev ? (x - prev.x) * .28 : 0, vy = prev ? (y - prev.y) * .28 : 0;
    addDrop(x, y, vx, vy, clamp(34 + Math.hypot(vx, vy) * 2.4, 34, 86));
    prev = { x, y };
  }, { passive: true });
  stage.addEventListener("pointerleave", () => { prev = null; });

  function drawCover(context, img, w, h) {
    const ir = img.naturalWidth / img.naturalHeight, cr = w / h;
    let dw = w, dh = h, dx = 0, dy = 0;
    if (ir > cr) { dw = h * ir; dx = (w - dw) / 2; }
    else { dh = w / ir; dy = (h - dh) / 2; }
    context.drawImage(img, dx, dy, dw, dh);
  }

  function tick() {
    raf = undefined;
    if (!isVisible || !motion.matches) return;
    const { w, h, dpr } = sizeCanvas(canvas);
    if (maskCanvas.width !== w || maskCanvas.height !== h) { maskCanvas.width = w; maskCanvas.height = h; }

    mCtx.clearRect(0, 0, w, h);
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i];
      const c = Math.cos(d.curl), s = Math.sin(d.curl);
      const nvx = d.vx * c - d.vy * s, nvy = d.vx * s + d.vy * c;
      d.vx = nvx * .93; d.vy = nvy * .93;
      d.x += d.vx; d.y += d.vy; d.r += .55; d.life -= .015;
      if (d.life <= 0) { drops.splice(i, 1); continue; }
      const gx = d.x * dpr, gy = d.y * dpr, gr = d.r * dpr;
      const grad = mCtx.createRadialGradient(gx, gy, gr * .15, gx, gy, gr);
      const a = Math.min(1, d.life * 1.35);
      grad.addColorStop(0, `rgba(255,255,255,${a})`);
      grad.addColorStop(.72, `rgba(255,255,255,${a * .82})`);
      grad.addColorStop(1, "rgba(255,255,255,0)");
      mCtx.fillStyle = grad;
      mCtx.beginPath(); mCtx.arc(gx, gy, gr, 0, Math.PI * 2); mCtx.fill();
    }

    ctx.clearRect(0, 0, w, h);
    if (drops.length && imgReady) {
      ctx.save();
      ctx.drawImage(maskCanvas, 0, 0);
      ctx.globalCompositeOperation = "source-in";
      drawCover(ctx, underImg, w, h);
      ctx.restore();
    }
    if (drops.length) raf = requestAnimationFrame(tick);
  }

  observeVisible(stage, (vis) => {
    isVisible = vis;
    if (vis && drops.length && !raf) raf = requestAnimationFrame(tick);
  });

  if (motion.matches) {
    const startSweep = () => {
      const r = stage.getBoundingClientRect();
      if (r.width < 40) return;
      for (let i = 0; i < 8; i++) {
        setTimeout(() => {
          const t = i / 7;
          addDrop(r.width * (.28 + t * .46), r.height * (.62 - t * .28), 3.2, -1.6, 56 + t * 18);
        }, 700 + i * 75);
      }
    };
    if (imgReady) startSweep();
    else underImg.addEventListener("load", startSweep, { once: true });
  }
}

/* Exclusive Effect #5: Genie Scroll on Selected Work cards */
const genieCards = [...document.querySelectorAll("[data-genie-card]")];
let lastScrollY = window.scrollY, genieVel = 0, genieRaf;

function clearGenie() {
  for (const card of genieCards) {
    if (card.dataset.genieActive === "true") {
      card.dataset.genieActive = "false";
      for (const p of ["--genie-sx", "--genie-sy", "--genie-skew", "--genie-rx", "--genie-tl", "--genie-tr", "--genie-bl", "--genie-br"]) {
        card.style.removeProperty(p);
      }
    }
  }
}
function tickGenie() {
  genieRaf = undefined;
  const dy = window.scrollY - lastScrollY;
  lastScrollY = window.scrollY;
  genieVel = lerp(genieVel, clamp(dy, -90, 90), .32);

  if (Math.abs(genieVel) < .2) { genieVel = 0; clearGenie(); return; }
  const strength = clamp(Math.abs(genieVel) / 72, 0, 1);
  const dir = Math.sign(genieVel);
  const pinch = (strength * 7).toFixed(2), pinchR = (100 - strength * 7).toFixed(2);

  for (const card of genieCards) {
    const r = card.getBoundingClientRect();
    if (r.bottom < -80 || r.top > innerHeight + 80) continue;
    card.dataset.genieActive = "true";
    card.style.setProperty("--genie-sx", (1 - strength * .04).toFixed(4));
    card.style.setProperty("--genie-sy", (1 + strength * .03).toFixed(4));
    card.style.setProperty("--genie-skew", `${(dir * strength * 1.6).toFixed(2)}deg`);
    card.style.setProperty("--genie-rx", `${(-dir * strength * 6.5).toFixed(2)}deg`);
    card.style.setProperty("--genie-tl", dir > 0 ? `${pinch}%` : "0%");
    card.style.setProperty("--genie-tr", dir > 0 ? `${pinchR}%` : "100%");
    card.style.setProperty("--genie-bl", dir > 0 ? "0%" : `${pinch}%`);
    card.style.setProperty("--genie-br", dir > 0 ? "100%" : `${pinchR}%`);
  }
  genieRaf = requestAnimationFrame(tickGenie);
}

/* Exclusive Effect #6: 3D Product Flip on Pehle Aap Canteen Token */
function initTicketFlip() {
  const wrap = document.querySelector("[data-flip-ticket]");
  const ticket = document.getElementById("pehle-ticket");
  if (!wrap || !ticket) return;

  const topEl = ticket.querySelector("[data-ticket-top]");
  const codeEl = ticket.querySelector("[data-ticket-code]");
  const statusEl = ticket.querySelector("[data-ticket-status]");
  const states = [
    { top: "PEHLE AAP · CANTEEN", code: "A-07", status: "Ready for pickup" },
    { top: "UPI VERIFIED · LIVE", code: "A-07", status: "Kitchen · Counter 2" },
    { top: "REALTIME QUEUE · 0M", code: "B-14", status: "Preparing order" },
  ];
  let idx = 0, spins = 0;

  function applyState() {
    ticket.dataset.state = String(idx);
    wrap.dataset.edition = String(idx);
    topEl.textContent = states[idx].top;
    codeEl.textContent = states[idx].code;
    statusEl.textContent = states[idx].status;
  }

  function flip() {
    idx = (idx + 1) % states.length;
    if (!motion.matches) { applyState(); return; }
    spins++;
    ticket.style.transform = `rotateY(${spins * 360}deg) rotate(-5deg)`;
    setTimeout(applyState, 240);
  }

  wrap.addEventListener("click", flip);
  wrap.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(); }
  });
}

/* Exclusive Effect #10: Agentic Build on About me */
function initAgenticBuild() {
  const section = document.querySelector(".agentic-section");
  if (!section) return;
  const blocks = [...section.querySelectorAll(".agentic-block")];
  const cursors = [...section.querySelectorAll(".agent-cursor")];
  let played = false;

  function play() {
    if (!motion.matches) { blocks.forEach((b) => b.classList.add("is-built")); return; }
    section.classList.add("is-building");
    blocks.forEach((b) => b.classList.remove("is-wired", "is-built"));
    const sRect = section.getBoundingClientRect();

    cursors.forEach((c, i) => {
      c.style.transition = "none";
      c.style.transform = `translate3d(${40 + i * 70}px, ${(i % 2) * 80 + 16}px, 0)`;
    });

    blocks.forEach((block, i) => {
      const tWire = 100 + i * 280;
      setTimeout(() => {
        const bRect = block.getBoundingClientRect();
        const move = (idx, ox, oy) => {
          const c = cursors[idx];
          if (!c) return;
          const x = clamp(bRect.left - sRect.left + bRect.width * ox, 8, Math.max(20, sRect.width - 88));
          const y = clamp(bRect.top - sRect.top + bRect.height * oy, 8, Math.max(20, sRect.height - 28));
          c.style.transition = "transform 480ms cubic-bezier(.16, 1, .3, 1), opacity .25s ease";
          c.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
        };
        move(i % cursors.length, .22, .35);
        move((i + 1) % cursors.length, .72, .65);
        block.classList.add("is-wired");
      }, tWire);
      setTimeout(() => { block.classList.remove("is-wired"); block.classList.add("is-built"); }, tWire + 230);
    });

    setTimeout(() => section.classList.remove("is-building"), 100 + blocks.length * 280 + 480);
  }

  const io = new IntersectionObserver((entries) => {
    if (entries[0]?.isIntersecting && !played) { played = true; play(); io.disconnect(); }
  }, { threshold: .3 });
  io.observe(section);
}

/* Scroll Coordinator & Reveals */
function updateScroll() {
  scrollFrame = undefined;
  const offset = window.scrollY;
  const travel = document.documentElement.scrollHeight - innerHeight;
  const progress = travel > 0 ? clamp(offset / travel, 0, 1) : 0;
  const headerHeight = header?.offsetHeight || 68;
  const current = sectionLinks.findLast(({ section }) => section.getBoundingClientRect().top <= headerHeight + 36);
  const nextLink = progress >= .995 ? sectionLinks.at(-1)?.link : current?.link;
  const pointerTarget = (!pointer || pointer.hidden) ? null : document.elementFromPoint(destination.x, destination.y);

  header?.classList.toggle("is-scrolled", offset > 4);
  if (progressBar) progressBar.style.transform = `scaleX(${motion.matches ? progress : 0})`;
  if (activeLink !== nextLink) {
    activeLink?.removeAttribute("aria-current");
    nextLink?.setAttribute("aria-current", "location");
    activeLink = nextLink;
  }
  if (pointer && !pointer.hidden && pointerTarget) updatePointerTarget(pointerTarget);
  if (motion.matches && !genieRaf) genieRaf = requestAnimationFrame(tickGenie);
}
function scheduleScroll() { if (scrollFrame === undefined) scrollFrame = requestAnimationFrame(updateScroll); }

window.addEventListener("scroll", scheduleScroll, { passive: true });
window.addEventListener("resize", scheduleScroll, { passive: true });
window.addEventListener("load", scheduleScroll);

const revealed = new WeakSet(), running = new Set();
function reveal(el, delay, rise, startOpacity = .5) {
  const anim = el.animate(
    [{ opacity: startOpacity, transform: `translateY(${rise}px)` }, { opacity: 1, transform: "none" }],
    { duration: 580, delay, fill: "backwards", easing: "cubic-bezier(.2,.7,.25,1)" }
  );
  running.add(anim);
  anim.finished.then(() => running.delete(anim), () => running.delete(anim));
}
const observer = new IntersectionObserver((entries) => {
  if (!motion.matches) return;
  entries.filter(({ intersectionRatio }) => intersectionRatio >= .08).forEach(({ target }, index) => {
    observer.unobserve(target);
    revealed.add(target);
    if (!target.matches(":focus-within")) reveal(target, Math.min(index * 70, 140), 24);
  });
}, { threshold: .08, rootMargin: "0px 0px -20px 0px" });

function syncMotion() {
  observer.disconnect();
  if (motion.matches) {
    for (const target of revealTargets) {
      if (revealed.has(target)) continue;
      if (target.getBoundingClientRect().top < innerHeight - 64) revealed.add(target);
      else observer.observe(target);
    }
  } else {
    hidePointer(); clearGenie();
    for (const anim of running) anim.cancel();
  }
  scheduleScroll();
}
document.addEventListener("focusin", (event) => {
  if (event.target.matches(":focus-visible")) {
    for (const animation of running) {
      if (animation.effect?.target?.contains(event.target)) animation.cancel();
    }
  }
});
motion.addEventListener("change", syncMotion);
syncMotion();

initClipReveal();
initHeroFirstImpression();
initLiquidReveal();
initTicketFlip();
initAgenticBuild();
