/*
  Shared ASCII Mograph Engine — Bright Daylight Ultra-Detailed Edition.
  Powers index.html and all showcases/* subpages:
  1. Bright cinematic ASCII preloader (canvas ASCII sweep -> title lock -> horizontal wipe)
  2. Continuous daylight parallax ASCII background with cobalt/coral cursor ripple
  3. Ultra-detailed (~150+ col) color-sampled Image-to-ASCII <canvas> renderer on white paper
  4. High-density ASCII-built typography: every display/section heading rasterized into tiny ASCII chars
  5. Single-camera horizontal scroll track (wheel, keys, nav links, scrubber drag, focus sync, touch)
*/
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const touchMode = matchMedia("(max-width: 640px)");
// Dark-ink-on-bright-paper ramp: darkest pixels -> densest ASCII glyph, white -> blank space
const ASCII_RAMP_LIGHT = "@%#MW8&B0QOZmwqpdbkhao*+=~-;:,. ";
const GLYPH_POOL = "0123456789ABCDEF@#$%&*+=-:/";

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

// ---------- 1. Cinematic Bright ASCII Loading Screen ----------
function runLoader() {
  const overlay = document.querySelector(".ascii-loader");
  if (!overlay) return;
  if (reducedMotion.matches) {
    overlay.remove();
    return;
  }

  const canvas = overlay.querySelector("canvas");
  const ctx = canvas.getContext("2d");
  const title = (overlay.dataset.loaderTitle || document.title.split("·")[0] || "GOKUL D").trim().toUpperCase();
  const codes = [...title].map((c) => `${c}:${c.charCodeAt(0)}`).join("  ");
  const subpage = location.pathname.includes("/showcases/");
  const duration = subpage ? 820 : 1550;

  let w = 0, h = 0, cols = 0, rows = 0;
  const cellW = 16, cellH = 20;
  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = innerWidth; h = innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cols = Math.ceil(w / cellW);
    rows = Math.ceil(h / cellH);
  };
  resize();

  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    overlay.classList.add("is-done");
    setTimeout(() => overlay.remove(), 900);
  };

  overlay.querySelector(".loader-skip")?.addEventListener("click", finish);
  const onKey = (e) => { if (e.key === "Escape" || e.key === "Enter" || e.key === " ") finish(); };
  window.addEventListener("keydown", onKey, { once: true });

  const start = performance.now();
  function frame(now) {
    if (done) return;
    if (reducedMotion.matches) return finish();
    const t = clamp((now - start) / duration, 0, 1);
    const ease = 1 - Math.pow(1 - t, 3);

    ctx.fillStyle = "#f6f8fb";
    ctx.fillRect(0, 0, w, h);

    // Sweeping ASCII value wave on sunlit alabaster background
    ctx.font = '500 12px "IBM Plex Mono", monospace';
    ctx.textBaseline = "middle";
    const sweepCol = ease * (cols + 8);
    for (let r = 0; r < rows; r += 2) {
      for (let c = 0; c < cols; c += 3) {
        const dist = c - sweepCol;
        if (Math.abs(dist) > 20 && (r + c) % 5 !== 0) continue;
        const val = 33 + ((r * 31 + c * 17 + Math.floor(now / 45)) % 93);
        const ch = dist < 0 ? String.fromCharCode(val) : val.toString(16).toUpperCase();
        const alpha = dist < 0 ? 0.14 : Math.max(0.06, 0.55 - Math.abs(dist) / 34);
        ctx.fillStyle = Math.abs(dist) < 3
          ? `rgba(22, 93, 255, ${(alpha + 0.35).toFixed(2)})`
          : `rgba(75, 98, 125, ${alpha.toFixed(2)})`;
        ctx.fillText(ch, c * cellW, r * cellH);
      }
    }

    const cx = w / 2, cy = h / 2;
    ctx.textAlign = "center";
    const locked = Math.floor(ease * title.length);
    const display = [...title].map((ch, i) =>
      i < locked || ch === " " ? ch : String.fromCharCode(33 + ((Math.floor(now / 35) + i * 13) % 90))
    ).join("");

    ctx.fillStyle = "#ff3b6b";
    ctx.font = '700 13px "IBM Plex Mono", monospace';
    ctx.fillText("[ ASCII CAMERA BOOT // 0x00 -> 0x7F ]", cx, cy - 58);

    ctx.fillStyle = "#0f1d32";
    ctx.font = `700 ${clamp(w * 0.055, 28, 66)}px "IBM Plex Mono", monospace`;
    ctx.fillText(display, cx, cy, w * .94);

    ctx.fillStyle = "#165dff";
    ctx.font = '600 12px "IBM Plex Mono", monospace';
    ctx.fillText(codes.slice(0, Math.floor(ease * codes.length + 12)), cx, cy + 44, w * .94);

    const slots = 24;
    const filled = Math.round(ease * slots);
    const bar = `[${"█".repeat(filled)}${"░".repeat(slots - filled)}] ${String(Math.round(ease * 100)).padStart(3, "0")}%`;
    ctx.fillStyle = "#0f1d32";
    ctx.font = '600 13px "IBM Plex Mono", monospace';
    ctx.fillText(bar, cx, cy + 78);
    ctx.textAlign = "left";

    if (t < 1) requestAnimationFrame(frame);
    else setTimeout(finish, 160);
  }
  requestAnimationFrame(frame);
}

// ---------- 2. Continuous Daylight Parallax ASCII Background ----------
function initAsciiBackground(getCamX) {
  const canvas = document.querySelector(".ascii-bg");
  if (!canvas) return () => {};
  const ctx = canvas.getContext("2d");
  const glyphs = ["·", ":", "+", "0", "1", "x", "-", "·", "·", "·"];
  let w = 0, h = 0;
  const step = 34;
  const pointer = { x: -999, y: -999, active: false };

  const resize = () => {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    w = innerWidth; h = innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener("resize", resize, { passive: true });

  const byteReadout = document.querySelector(".cam-byte");
  window.addEventListener("pointermove", (e) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
    pointer.active = true;
    if (byteReadout) {
      const code = 33 + ((Math.floor(e.clientX / 8) + Math.floor(e.clientY / 8)) % 93);
      const ch = String.fromCharCode(code);
      byteReadout.textContent = `CHAR:'${ch}' DEC:${code} HEX:0x${code.toString(16).toUpperCase()}`;
    }
  }, { passive: true });

  return function drawBg() {
    ctx.clearRect(0, 0, w, h);
    const shift = getCamX() * Number(canvas.dataset.depth);
    const columnOffset = Math.floor(shift / step);
    const parallax = -shift % step;
    const cols = Math.ceil(w / step) + 2;
    const rows = Math.ceil(h / step) + 1;
    ctx.font = '500 11px "IBM Plex Mono", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    for (let r = 0; r < rows; r++) {
      const y = r * step + step * 0.5;
      for (let c = -1; c < cols; c++) {
        const x = c * step + parallax;
        const dx = pointer.active ? x - pointer.x : 999;
        const dy = pointer.active ? y - pointer.y : 999;
        const dist = Math.hypot(dx, dy);
        if (dist < 135 && !reducedMotion.matches) {
          const intensity = 1 - dist / 135;
          const code = 48 + (Math.abs(r * 7 + c * 13 + Math.floor(getCamX() / 22)) % 74);
          ctx.fillStyle = intensity > 0.55
            ? `rgba(255, 59, 107, ${(0.35 + intensity * 0.55).toFixed(2)})`
            : `rgba(22, 93, 255, ${(0.2 + intensity * 0.55).toFixed(2)})`;
          ctx.fillText(String.fromCharCode(code), x, y);
        } else {
          const worldCol = c + columnOffset;
          const idx = Math.abs(r * 5 + worldCol * 3) % glyphs.length;
          ctx.fillStyle = "rgba(75, 98, 125, 0.13)";
          ctx.fillText(glyphs[idx], x, y);
        }
      }
    }
  };
}

// ---------- 3. Ultra-Detailed High-Density Image-to-ASCII Renderer ----------
function initAsciiMedia() {
  const frames = [...document.querySelectorAll(".ascii-media")];
  const off = document.createElement("canvas");
  const octx = off.getContext("2d", { willReadFrequently: true });

  frames.forEach((frame) => {
    const img = frame.querySelector("img.ascii-source");
    const canvas = frame.querySelector("canvas.ascii-canvas");
    if (!img || !canvas) return;
    const ctx = canvas.getContext("2d");
    const campus = img.src.endsWith("dduc-campus-3d.jpg");

    const render = () => {
      if (!img.complete || !img.naturalWidth) return;
      const cw = frame.clientWidth, ch = frame.clientHeight;
      if (!cw || !ch) return;
      const dpr = 2.5;
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);
      ctx.scale(dpr, dpr);
      const cols = Math.max(240, Math.ceil(cw / 2.35));
      const charW = cw / cols, charH = charW * 1.42;
      const rows = Math.ceil(ch / charH);

      off.width = cols;
      off.height = rows;
      const imgRatio = img.naturalWidth / img.naturalHeight;
      const boxRatio = cw / ch;
      let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
      if (imgRatio > boxRatio) {
        sw = img.naturalHeight * boxRatio;
        sx = (img.naturalWidth - sw) / 2;
      } else {
        sh = img.naturalWidth / boxRatio;
        sy = (img.naturalHeight - sh) / 2;
      }
      octx.drawImage(img, sx, sy, sw, sh, 0, 0, cols, rows);
      const data = octx.getImageData(0, 0, cols, rows).data;

      ctx.font = `700 ${charW * 1.82}px "IBM Plex Mono", monospace`;
      ctx.textBaseline = "top";

      const maxIdx = ASCII_RAMP_LIGHT.length - 1;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const i = (r * cols + c) * 4;
          const R = data[i], G = data[i + 1], B = data[i + 2];
          const lum = (0.299 * R + 0.587 * G + 0.114 * B) / 255;
          // Scatter the outer glyphs into the paper, clearing sky and lawn in the orbit view.
          const x = c / cols, y = r / rows;
          const noise = ((c * 137 + r * 71 + c * r * 13) % 257) / 257;
          const edge = Math.min(x, 1 - x, y, 1 - y);
          if (edge < noise * (campus ? .15 : .045)) continue;
          if (campus && (y < .14 || (G > 230 && G - R > 39 && B > 115) || (y < .28 && B > R + 20))) continue;
          const chOut = ASCII_RAMP_LIGHT[Math.floor(lum * maxIdx)];
          if (chOut === " ") continue;
          const tone = campus ? .64 : .67;
          ctx.fillStyle = 'rgb(' + [R,G,B].map(v => Math.round(v * tone)).join(',') + ')';
          ctx.fillText(chOut, c * charW, r * charH);
        }
      }
    };

    img.addEventListener("load", render);
    new ResizeObserver(render).observe(frame);
  });
}

// ---------- 4. High-Density ASCII-Built Typography (Every Letter Made of ASCII) ----------
const textOff = document.createElement("canvas");
const textOffCtx = textOff.getContext("2d", { willReadFrequently: true });

function renderAsciiHeading(el) {
  const rect = { width: el.offsetWidth, height: el.offsetHeight };
  if (rect.width < 20 || rect.height < 16) return;

  let canvas = el.querySelector(":scope > canvas.ascii-text-canvas");
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.className = "ascii-text-canvas";
    canvas.setAttribute("aria-hidden", "true");
    el.appendChild(canvas);
    el.classList.add("has-ascii-glyphs");
  }

  const cs = getComputedStyle(el);
  const fontSize = parseFloat(cs.fontSize);

  const text = (el.dataset.ascii || el.textContent || "").trim();
  const dpr = 2;
  const cw = Math.ceil(rect.width);
  const ch = Math.ceil(rect.height);

  canvas.width = cw * dpr;
  canvas.height = ch * dpr;
  const scramble = el.querySelector(".decode") || canvas.cloneNode();
  scramble.className = "decode ascii-text-canvas";
  scramble.width = canvas.width;
  scramble.height = canvas.height;
  if (!scramble.parentNode) el.append(scramble);
  const preview = scramble.getContext("2d");
  preview.scale(dpr, dpr);
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Rasterize wrapped text onto offscreen mask at exact computed typography
  textOff.width = cw;
  textOff.height = ch;
  textOffCtx.clearRect(0, 0, cw, ch);
  textOffCtx.font = cs.fontWeight + " " + fontSize + "px " + cs.fontFamily;
  textOffCtx.letterSpacing = cs.letterSpacing;
  textOffCtx.textBaseline = "middle";
  textOffCtx.lineWidth = fontSize * .035;
  // Follow actual DOM line breaks, including balanced wrapping and inline accents.
  const bounds = el.getBoundingClientRect();
  const range = document.createRange();
  let periodX = Infinity, periodY = Infinity;
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    for (const word of node.data.matchAll(/\S+/g)) {
      range.setStart(node, word.index);
      range.setEnd(node, word.index + word[0].length);
      const box = range.getBoundingClientRect();
      const x = (box.left - bounds.left) * cw / bounds.width;
      const y = (box.top + box.height / 2 - bounds.top) * ch / bounds.height;
      textOffCtx.strokeText(word[0], x, y);
      textOffCtx.fillText(word[0], x, y);
      if (word[0].endsWith(".")) {
        periodX = x + textOffCtx.measureText(word[0]).width - fontSize * .52;
        periodY = y;
      }
    }
  }

  const mask = textOffCtx.getImageData(0, 0, cw, ch).data;
  ctx.clearRect(0, 0, cw, ch);

  // Fill every stroke of every letter with ultra-dense tiny ASCII values
  const cellW = fontSize > 48 ? 2.1 : 1.85;
  const cellH = fontSize > 48 ? 2.9 : 2.55;
  const cols = Math.floor(cw / cellW);
  const rows = Math.floor(ch / cellH);
  const chars = [...text].filter((c) => c !== " ");
  const asciiCodes = chars.map((c) => String(c.charCodeAt(0))).join("");
  const glyphStr = asciiCodes + text.replace(/\s+/g, "") + "@#%+01";

  ctx.font = `700 ${(cellH + 0.65).toFixed(1)}px "IBM Plex Mono", monospace`;
  ctx.textBaseline = "top";


  preview.font = ctx.font;
  preview.textBaseline = ctx.textBaseline;
  preview.fillStyle = "#165dff";
  for (let r = 0; r < rows; r++) {
    const sy = Math.min(ch - 1, Math.floor((r + 0.5) * cellH));
    for (let c = 0; c < cols; c++) {
      const sx = Math.min(cw - 1, Math.floor((c + 0.5) * cellW));
      const alpha = mask[(sy * cw + sx) * 4 + 3];
      if (alpha < 36) continue;

      const glyph = glyphStr[(r * 13 + c * 7) % glyphStr.length];
      ctx.fillStyle = text.endsWith(".") && c * cellW > periodX && r * cellH > periodY
        ? "#ff3b6b" : alpha < 175 || el.id === "work-title" ? "#165dff" : "#0f1d32";
      preview.fillText(GLYPH_POOL[(r * 11 + c * 5) % GLYPH_POOL.length], c * cellW, r * cellH);
      ctx.fillText(glyph, c * cellW, r * cellH);
    }
  }
}

function initAsciiHeadings() {
  const headings = [...document.querySelectorAll("[data-ascii]")];
  const observer = new ResizeObserver(entries => {
    for (const entry of entries) renderAsciiHeading(entry.target);
  });
  headings.forEach(el => observer.observe(el));
  document.fonts.ready.then(() => headings.forEach(renderAsciiHeading));
}

function populateByteStrips() {
  document.querySelectorAll("[data-bytes]").forEach((el) => {
    const src = el.dataset.bytes || "";
    el.textContent = [...src].slice(0, 14).map((c) => `${c}=${c.charCodeAt(0)}`).join(" ");
  });
}

// ---------- 5. Single-Camera Horizontal Scroll Engine ----------
function initHorizontalCamera() {
  const viewport = document.querySelector(".cam-viewport");
  const track = document.querySelector(".cam-track");
  if (!viewport || !track) return;

  const scenes = [...track.querySelectorAll(".scene")];
  const navLinks = [...document.querySelectorAll(".cam-nav a[href^='#'], .cam-cta[href^='#'], .action-row a[href^='#']")];
  const hudBar = document.querySelector(".hud-bar");
  const hudPct = document.querySelector(".hud-pct");
  const hudX = document.querySelector(".hud-x");
  const hudScene = document.querySelector(".hud-scene");
  const scrubber = document.querySelector(".hud-scrubber");

  let camX = 0;
  let targetX = 0;
  let maxScroll = 0;
  const drawBg = initAsciiBackground(() => reducedMotion.matches ? 0 : camX);
  let beats = [], drag = null, previous = 0, speed = 0, active;
  let frame = 0, dirty = true;
  function requestFrame() {
    if (!frame) frame = requestAnimationFrame(tick);
  }
  function invalidate() {
    dirty = true;
    requestFrame();
  }
  function measure() {
    maxScroll = Math.max(0, track.offsetWidth - viewport.clientWidth);
    beats = scenes.filter(el => !el.hidden).map(el => ({
      el, center: el.offsetLeft + el.offsetWidth / 2,
      layers: [...el.querySelectorAll("[data-depth]")],
      title: el.querySelector("[data-ascii]")
    }));
    targetX = clamp(targetX, 0, maxScroll);
    camX = clamp(camX, 0, maxScroll);
    if (!touchMode.matches) viewport.scrollLeft = 0;
    invalidate();
  }
  measure();
  new ResizeObserver(measure).observe(track);
  window.addEventListener("resize", measure);
  window.addEventListener("pointermove", requestFrame);
  reducedMotion.addEventListener("change", invalidate);

  function move(x, instant = false) {
    targetX = clamp(x, 0, maxScroll);
    if (touchMode.matches) {
      viewport.scrollTo({left: targetX, behavior: instant || reducedMotion.matches ? "auto" : "smooth"});
    }
    requestFrame();
  }
  function jumpToId(id) {
    let el = document.getElementById(id);
    if (id === "work" && (!el || el.hidden)) {
      el = document.querySelector(".scene[data-category]:not([hidden])");
    }
    if (el && !el.hidden) move(el.offsetLeft);
  }
  document.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener("click", e => {
      e.preventDefault();
      jumpToId(link.hash.slice(1));
    });
  });
  if (location.hash) jumpToId(location.hash.slice(1));

  window.addEventListener("wheel", e => {
    if (touchMode.matches || e.ctrlKey) return;
    const scene = e.target.closest?.(".scene");
    if (scene && Math.abs(e.deltaY) > Math.abs(e.deltaX) &&
      (e.deltaY < 0 ? scene.scrollTop > 0 : scene.scrollTop + scene.clientHeight < scene.scrollHeight - 1)) return;
    e.preventDefault();
    const unit = [1, 18, innerWidth][e.deltaMode];
    move(targetX + (e.deltaX + e.deltaY) * unit * 1.18);
  }, {passive: false});

  window.addEventListener("keydown", e => {
    if (e.target.closest?.("input,textarea,select,[contenteditable]") || e.altKey || e.metaKey) return;
    const step = e.target === scrubber ? maxScroll / 50 : innerWidth * .62;
    const offsets = {ArrowRight: step, ArrowLeft: -step, PageDown: step, PageUp: -step,
      Home: -maxScroll, End: maxScroll};
    if (!Object.hasOwn(offsets, e.key)) return;
    e.preventDefault();
    move(targetX + offsets[e.key]);
  });

  viewport.addEventListener("dragstart", e => e.preventDefault());
  viewport.addEventListener("pointerdown", e => {
    if (touchMode.matches || e.button || !e.isPrimary ||
      e.target.closest?.("input,button,.copy > *,a:not(.ascii-media),.scope")) return;
    drag = {x: e.clientX, time: e.timeStamp, velocity: 0, id: e.pointerId};
    targetX = camX;
  });
  window.addEventListener("pointermove", e => {
    if (drag?.id !== e.pointerId) return;
    const dx = drag.x - e.clientX;
    if (!drag.moved && Math.abs(dx) < 5) return;
    if (!drag.moved) viewport.setPointerCapture(e.pointerId);
    drag.moved = true;
    drag.velocity = .5 * drag.velocity + .5 * dx / Math.max(8, e.timeStamp - drag.time);
    drag.time = e.timeStamp;
    drag.x = e.clientX;
    move(targetX + dx);
  });
  function release(e) {
    if (drag?.id !== e.pointerId) return;
    if (drag.moved && e.type === "pointerup" && !reducedMotion.matches && e.timeStamp - drag.time < 70)
      move(targetX + clamp(drag.velocity, -4, 4) * 145);
    drag = null;
    requestFrame();
  }
  window.addEventListener("pointerup", release);
  window.addEventListener("pointercancel", release);

  function scrub(e) {
    const rect = hudBar.getBoundingClientRect();
    move((e.clientX - rect.left) / rect.width * maxScroll, true);
  }
  scrubber.addEventListener("pointerdown", e => {
    scrubber.setPointerCapture(e.pointerId);
    scrub(e);
  });
  scrubber.addEventListener("pointerup", scrub);
  scrubber.addEventListener("pointermove", e => {
    if (scrubber.hasPointerCapture(e.pointerId)) scrub(e);
  });

  const filterBar = document.querySelector(".filter-bar");
  const filterStatus = document.querySelector("#filter-status");
  if (filterBar) {
    const projectScenes = [...document.querySelectorAll(".scene[data-category]")];
    filterBar.addEventListener("click", (e) => {
      const btn = e.target.closest("button[data-filter]");
      if (!btn) return;
      const selected = btn.dataset.filter;
      filterBar.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
      let count = 0;
      projectScenes.forEach((sc) => {
        sc.hidden = selected !== "all" && sc.dataset.category !== selected;
        if (!sc.hidden) count++;
      });
      if (filterStatus) filterStatus.textContent = `${count} ${count === 1 ? "project" : "projects"} shown.`;
      measure();
      const firstVisible = projectScenes.find((sc) => !sc.hidden);
      if (firstVisible) move(firstVisible.offsetLeft);
    });
  }

  // Keep browser focus-scrolling in sync with the horizontal camera track
  viewport.addEventListener("focusin", (e) => {
    if (touchMode.matches) return;
    if (viewport.scrollLeft !== 0) viewport.scrollLeft = 0;
    const sc = e.target.closest(".scene");
    if (sc && !sc.hidden && !drag) move(sc.offsetLeft);
  });
  viewport.addEventListener("scroll", () => {
    if (!touchMode.matches) viewport.scrollLeft = 0;
    else requestFrame();
  });

  function tick(now) {
    frame = 0;
    const dt = clamp(now - previous, 1, 34);
    previous = now;
    const start = camX;
    const native = touchMode.matches;
    const still = reducedMotion.matches;
    if (native) targetX = camX = viewport.scrollLeft;
    else if (still || Math.abs(targetX - camX) < .25) camX = targetX;
    else camX += (targetX - camX) * (1 - Math.exp(-dt / (drag ? 28 : 115)));
    speed += (clamp((camX - start) / dt / 4, -1, 1) - speed) * (1 - Math.exp(-dt / 105));
    if (still || native || Math.abs(speed) < .001) speed = 0;
    drawBg();
    if (!dirty && start === camX && !speed && !track.dataset.moving) return;
    dirty = false;
    if (speed || targetX !== camX) {
      track.dataset.moving = "1";
      requestFrame();
    } else delete track.dataset.moving;
    const center = camX + innerWidth / 2;
    track.style.transformOrigin = center + "px 50%";
    track.style.transform = native ? "" :
      `translate3d(${-camX}px,0,0) scale(${1 - Math.abs(speed) * .045}) skewX(${speed * -.95}deg)`;

    let nearest = beats[0];
    for (const beat of beats) {
      const distance = beat.center - center;
      if (Math.abs(distance) < Math.abs(nearest.center - center)) nearest = beat;
      const t = still ? 0 : clamp(distance / innerWidth, -1, 1);
      const fade = clamp((Math.abs(t) - .26) / .7, 0, 1);
      beat.el.style.opacity = 1 - fade * fade * .78;
      for (const layer of beat.layers) {
        const offset = t * innerWidth * Number(layer.dataset.depth);
        layer.style.transform = still ? "" :
          `translate3d(${offset}px,${fade * 14}px,0) scale(${1 - .045 * fade})`;
      }
      const decode = clamp((Math.abs(t) - .32) * 2, 0, 1);
      beat.title.style.setProperty("--decode", decode * 100 + "%");
    }
    if (active !== nearest.el) {
      active = nearest.el;
      const id = active.dataset.nav || active.id;
      document.body.classList.toggle("in-work", id === "work");
      navLinks.forEach(link => {
        if (link.hash === "#" + id) link.setAttribute("aria-current", "true");
        else link.removeAttribute("aria-current");
      });
      hudScene.textContent = active.dataset.label;
    }
    const pct = maxScroll ? 100 * camX / maxScroll : 0;
    hudBar.style.setProperty("--progress", pct + "%");
    scrubber.setAttribute("aria-valuenow", Math.round(pct));
    hudPct.textContent = Math.round(pct) + "%";
    hudX.textContent = String(Math.round(camX)).padStart(4, "0");
  }
}

populateByteStrips();
runLoader();
initAsciiMedia();
initAsciiHeadings();
initHorizontalCamera();
