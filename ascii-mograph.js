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

// ---------- 2. Continuous Daylight Parallax ASCII Background (Calm — no cursor ripple) ----------
const mouse = { x: -9999, y: -9999, active: false };
const asciiFields = new Set();
let fieldRaf = 0;

function wakeAsciiFields() {
  if (reducedMotion.matches || fieldRaf) return;
  fieldRaf = requestAnimationFrame(stepAsciiFields);
}

function stepAsciiFields() {
  fieldRaf = 0;
  let anyActive = false;
  for (const field of asciiFields) {
    if (field.tick()) anyActive = true;
  }
  if (anyActive) fieldRaf = requestAnimationFrame(stepAsciiFields);
}

function attachAsciiDisplacement(el, canvas, getState) {
  let sx = -9999, sy = -9999, power = 0, dirty = false;
  const radius = 84;
  const field = {
    tick() {
      const state = getState();
      if (!state || !state.base) return false;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return false;

      const lx = (mouse.x - rect.left) * (state.cw / rect.width);
      const ly = (mouse.y - rect.top) * (state.ch / rect.height);
      const near = mouse.active &&
        lx > -radius && lx < state.cw + radius &&
        ly > -radius && ly < state.ch + radius;

      const targetPower = near ? 1 : 0;
      if (!near && power < 0.015) {
        if (dirty) {
          const ctx = canvas.getContext("2d");
          ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
          ctx.clearRect(0, 0, state.cw, state.ch);
          ctx.drawImage(state.base, 0, 0, state.cw, state.ch);
          dirty = false;
        }
        power = 0;
        return false;
      }

      if (near) {
        if (power < 0.02) { sx = lx; sy = ly; }
        else { sx += (lx - sx) * 0.28; sy += (ly - sy) * 0.28; }
      }
      power += (targetPower - power) * 0.16;

      const ctx = canvas.getContext("2d");
      ctx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
      ctx.clearRect(0, 0, state.cw, state.ch);
      ctx.drawImage(state.base, 0, 0, state.cw, state.ch);

      const pad = radius + 20;
      ctx.save();
      ctx.beginPath();
      ctx.arc(sx, sy, pad, 0, Math.PI * 2);
      ctx.clip();
      ctx.clearRect(sx - pad, sy - pad, pad * 2, pad * 2);

      ctx.font = state.font;
      ctx.textBaseline = "top";
      const minX = sx - pad, maxX = sx + pad, minY = sy - pad, maxY = sy + pad;
      const rSq = radius * radius;
      const glyphs = state.glyphs;
      for (let i = 0; i < glyphs.length; i++) {
        const g = glyphs[i];
        if (g.x < minX || g.x > maxX || g.y < minY || g.y > maxY) continue;
        const dx = g.x - sx;
        const dy = g.y - sy;
        const dSq = dx * dx + dy * dy;
        let ox = 0, oy = 0, col = g.c;
        if (dSq < rSq && dSq > 0.01) {
          const d = Math.sqrt(dSq);
          const f = (1 - d / radius);
          const push = f * f * 18 * power;
          ox = (dx / d) * push;
          oy = (dy / d) * push;
          if (f > 0.45) col = f > 0.7 ? "#ff3b6b" : "#165dff";
        }
        ctx.fillStyle = col;
        ctx.fillText(g.ch, g.x + ox, g.y + oy);
      }
      ctx.restore();
      dirty = true;
      return true;
    }
  };
  asciiFields.add(field);
  return field;
}

function initAsciiBackground(getCamX) {
  const canvas = document.querySelector(".ascii-bg");
  if (!canvas) return () => {};
  const ctx = canvas.getContext("2d");
  const glyphs = ["·", ":", "+", "0", "1", "x", "-", "·", "·", "·"];
  let w = 0, h = 0;
  const step = 34;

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
    mouse.x = e.clientX;
    mouse.y = e.clientY;
    mouse.active = true;
    wakeAsciiFields();
    if (byteReadout) {
      const code = 33 + ((Math.floor(e.clientX / 8) + Math.floor(e.clientY / 8)) % 93);
      const ch = String.fromCharCode(code);
      byteReadout.textContent = `CHAR:'${ch}' DEC:${code} HEX:0x${code.toString(16).toUpperCase()}`;
    }
  }, { passive: true });
  document.documentElement.addEventListener("pointerleave", () => {
    mouse.active = false;
    wakeAsciiFields();
  });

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
    ctx.fillStyle = "rgba(75, 98, 125, 0.13)";

    for (let r = 0; r < rows; r++) {
      const y = r * step + step * 0.5;
      for (let c = -1; c < cols; c++) {
        const x = c * step + parallax;
        const worldCol = c + columnOffset;
        const idx = Math.abs(r * 5 + worldCol * 3) % glyphs.length;
        ctx.fillText(glyphs[idx], x, y);
      }
    }
  };
}

// ---------- 2b. Hero Interactive Cursor-Tracking Crimson ASCII Eye ----------
function initAsciiEye() {
  const canvas = document.querySelector(".ascii-eye-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const ramp = " .,:;+=cox08#@";
  let cw = 0, ch = 0, dpr = 2;
  let gazeX = 0, gazeY = 0;
  let nextBlink = performance.now() + 3400;
  let blinkStart = 0;

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    cw = Math.round(rect.width);
    ch = Math.round(rect.height);
    dpr = 2;
    canvas.width = cw * dpr;
    canvas.height = ch * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  new ResizeObserver(resize).observe(canvas);

  function drawEye(now) {
    requestAnimationFrame(drawEye);
    if (!cw || !ch) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.right < -80 || rect.left > innerWidth + 80) return;

    // Smooth 2D cursor gaze tracking across the viewport
    const cxScreen = rect.left + rect.width * 0.5;
    const cyScreen = rect.top + rect.height * 0.5;
    let tx = 0, ty = 0;
    if (mouse.active) {
      tx = clamp((mouse.x - cxScreen) / (innerWidth * 0.42), -1, 1);
      ty = clamp((mouse.y - cyScreen) / (innerHeight * 0.42), -1, 1);
    } else if (!reducedMotion.matches) {
      tx = Math.sin(now * 0.0007) * 0.22;
      ty = Math.cos(now * 0.0005) * 0.12;
    }
    gazeX += (tx - gazeX) * 0.12;
    gazeY += (ty - gazeY) * 0.12;

    // Natural periodic blink
    let openness = 1;
    if (!reducedMotion.matches) {
      if (!blinkStart && now > nextBlink) blinkStart = now;
      if (blinkStart) {
        const bt = (now - blinkStart) / 210;
        if (bt >= 1) {
          blinkStart = 0;
          nextBlink = now + 3200 + (now % 2400);
        } else {
          openness = Math.max(0.06, Math.abs(1 - bt * 2));
        }
      }
    }

    ctx.clearRect(0, 0, cw, ch);
    const cols = Math.max(108, Math.floor(cw / 5.4));
    const cellW = cw / cols;
    const cellH = cellW * 1.48;
    const rows = Math.floor(ch / cellH);
    const cx = cols * 0.5;
    const cy = rows * 0.5;
    const rx = cols * 0.43;
    const ry = rows * 0.36 * openness;

    const irisX = cx + gazeX * rx * 0.34;
    const irisY = cy + gazeY * (rows * 0.2) * openness;
    const irisR = Math.min(rx * 0.42, rows * 0.34 * 1.25);
    const pupilR = irisR * 0.46;

    // Local cursor position for subtle ASCII glyph repulsion when hovering right on the eye
    const lx = mouse.active ? (mouse.x - rect.left) * (cw / rect.width) : -9999;
    const ly = mouse.active ? (mouse.y - rect.top) * (ch / rect.height) : -9999;

    ctx.font = `700 ${(cellH * 0.96).toFixed(1)}px "IBM Plex Mono", monospace`;
    ctx.textBaseline = "top";

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const nx = (c - cx) / rx;
        const ny = (r - cy) / Math.max(0.5, ry);

        // Subtle vertical crosshair ticks above/below the eye (signature crimson-eye motif)
        if (Math.abs(c - cx) < 0.7 && Math.abs(r - cy) > ry + 1.2 && Math.abs(r - cy) < rows * 0.46) {
          const tickCh = (r % 3 === 0) ? "+" : "i";
          ctx.fillStyle = "rgba(255, 59, 107, 0.5)";
          ctx.fillText(tickCh, c * cellW, r * cellH);
          continue;
        }

        // Almond eye contour: |ny| <= (1 - nx^2)^0.78
        if (Math.abs(nx) >= 1) continue;
        const lid = Math.pow(Math.max(0, 1 - nx * nx), 0.78);
        const absNy = Math.abs(ny);

        let glyph = "";
        let color = "#0f1d32";

        if (absNy > lid) {
          // Soft dotted outer eyelid halo
          const halo = absNy - lid;
          if (halo < 0.24) {
            glyph = halo < 0.1 ? ":" : ".";
            color = "rgba(75, 98, 125, 0.36)";
          } else continue;
        } else {
          // Inside the eye: compute distance to cursor-tracked iris center (aspect-corrected)
          const idx = c - irisX;
          const idy = (r - irisY) * (cellH / cellW);
          const idist = Math.hypot(idx, idy);

          if (idist < pupilR) {
            // Deep obsidian/cobalt pupil with crisp bright specular catchlight
            const glint = Math.hypot(idx + pupilR * 0.42, idy + pupilR * 0.38);
            if (glint < pupilR * 0.28) {
              glyph = ".";
              color = "#f6f8fb";
            } else {
              glyph = idist < pupilR * 0.65 ? "@" : "#";
              color = "#0b1424";
            }
          } else if (idist < irisR) {
            // Vivid crimson-coral radial iris with limbal ring & fibrous striations
            const ring = idist / irisR;
            const angle = Math.atan2(idy, idx);
            const fiber = 0.5 + 0.5 * Math.sin(angle * 22 + ring * 6 + now * 0.0014);
            const limbal = ring > 0.86;
            const val = limbal ? 0.95 : clamp(0.45 + fiber * 0.45 + (1 - ring) * 0.15, 0, 1);
            glyph = ramp[Math.floor(val * (ramp.length - 1))];
            color = limbal ? "#8f112c" : fiber > 0.62 ? "#ff3b6b" : "#cc193f";
          } else {
            // 3D-shaded sclera with subtle lid shadow & crisp crimson corner veins
            const lidShadow = Math.pow(absNy / Math.max(0.05, lid), 2.1);
            const curveShade = Math.abs(nx) * 0.42 + lidShadow * 0.52;
            const vein = Math.abs(nx) > 0.62 && Math.sin(r * 1.3 + c * 0.4) > 0.86;
            const shade = clamp(0.18 + curveShade * 0.72, 0.12, 0.94);
            glyph = ramp[Math.floor(shade * (ramp.length - 1))];
            color = vein ? "rgba(255, 59, 107, 0.62)" : shade > 0.62 ? "#1e334d" : "#56708f";
          }
        }

        if (!glyph || glyph === " ") continue;
        let px = c * cellW, py = r * cellH;
        const mdx = px - lx, mdy = py - ly;
        const mdSq = mdx * mdx + mdy * mdy;
        if (mdSq < 5625 && mdSq > 0.1 && !reducedMotion.matches) {
          const md = Math.sqrt(mdSq);
          const push = (1 - md / 75) * (1 - md / 75) * 10;
          px += (mdx / md) * push;
          py += (mdy / md) * push;
        }
        ctx.fillStyle = color;
        ctx.fillText(glyph, px, py);
      }
    }
  }
  requestAnimationFrame(drawEye);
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
    let fieldState = null;
    attachAsciiDisplacement(frame, canvas, () => fieldState);

    const render = () => {
      if (!img.complete || !img.naturalWidth) return;
      const cw = frame.clientWidth, ch = frame.clientHeight;
      if (!cw || !ch) return;
      const dpr = 2.5;
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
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

      const font = `700 ${charW * 1.82}px "IBM Plex Mono", monospace`;
      ctx.font = font;
      ctx.textBaseline = "top";

      const maxIdx = ASCII_RAMP_LIGHT.length - 1;
      const glyphs = [];
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const i = (r * cols + c) * 4;
          const R = data[i], G = data[i + 1], B = data[i + 2];
          const lum = (0.299 * R + 0.587 * G + 0.114 * B) / 255;
          const x = c / cols, y = r / rows;
          const noise = ((c * 137 + r * 71 + c * r * 13) % 257) / 257;
          const edge = Math.min(x, 1 - x, y, 1 - y);
          if (edge < noise * (campus ? .15 : .045)) continue;
          if (campus && (y < .14 || (G > 230 && G - R > 39 && B > 115) || (y < .28 && B > R + 20))) continue;
          const chOut = ASCII_RAMP_LIGHT[Math.floor(lum * maxIdx)];
          if (chOut === " ") continue;
          const tone = campus ? .64 : .67;
          const colStr = 'rgb(' + [R,G,B].map(v => Math.round(v * tone)).join(',') + ')';
          const gx = c * charW, gy = r * charH;
          ctx.fillStyle = colStr;
          ctx.fillText(chOut, gx, gy);
          glyphs.push({ x: gx, y: gy, ch: chOut, c: colStr });
        }
      }
      const base = document.createElement("canvas");
      base.width = canvas.width;
      base.height = canvas.height;
      base.getContext("2d").drawImage(canvas, 0, 0);
      fieldState = { base, glyphs, cw, ch, dpr, font };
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
  const glyphs = [];
  for (let r = 0; r < rows; r++) {
    const sy = Math.min(ch - 1, Math.floor((r + 0.5) * cellH));
    for (let c = 0; c < cols; c++) {
      const sx = Math.min(cw - 1, Math.floor((c + 0.5) * cellW));
      const alpha = mask[(sy * cw + sx) * 4 + 3];
      if (alpha < 36) continue;

      const glyph = glyphStr[(r * 13 + c * 7) % glyphStr.length];
      const colStr = text.endsWith(".") && c * cellW > periodX && r * cellH > periodY
        ? "#ff3b6b" : alpha < 175 || el.id === "work-title" ? "#165dff" : "#0f1d32";
      const gx = c * cellW, gy = r * cellH;
      ctx.fillStyle = colStr;
      preview.fillText(GLYPH_POOL[(r * 11 + c * 5) % GLYPH_POOL.length], gx, gy);
      ctx.fillText(glyph, gx, gy);
      glyphs.push({ x: gx, y: gy, ch: glyph, c: colStr });
    }
  }
  const base = document.createElement("canvas");
  base.width = canvas.width;
  base.height = canvas.height;
  base.getContext("2d").drawImage(canvas, 0, 0);
  el._asciiFieldState = { base, glyphs, cw, ch, dpr, font: ctx.font };
  if (!el._asciiDisplacementBound) {
    el._asciiDisplacementBound = true;
    attachAsciiDisplacement(el, canvas, () => el._asciiFieldState);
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
initAsciiEye();
initAsciiMedia();
initAsciiHeadings();
initHorizontalCamera();
