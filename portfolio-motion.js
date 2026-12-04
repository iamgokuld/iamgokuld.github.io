const motion = matchMedia("(prefers-reduced-motion: no-preference)");
const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
const wideViewport = matchMedia("(min-width: 781px)");
const root = document.documentElement;

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const approach = (value, target, blend, tolerance) =>
  Math.abs(target - value) <= tolerance ? target : value + (target - value) * blend;

function initPointer() {
  const cursor = document.querySelector(".motion-cursor");
  const mediaSelector = ".feature-image, a.project-media";
  const magnets = [...document.querySelectorAll(".motion-magnet")];

  let frame = 0;
  let previousTime;
  let active = false;
  let x = 0;
  let y = 0;
  let targetX = 0;
  let targetY = 0;
  let surface;
  let magnet;

  const offsets = new Map();

  function schedule() {
    if (!frame) frame = requestAnimationFrame(render);
  }

  function render(time) {
    frame = 0;
    const blend = 1 - Math.exp(-(time - (previousTime ?? time - 16.7)) / 43);
    previousTime = time;

    const surfaceBox = surface?.getBoundingClientRect();
    const magnetBox = magnet?.getBoundingClientRect();

    x = approach(x, targetX, blend, .2);
    y = approach(y, targetY, blend, .2);
    if (active) cursor.style.transform = `translate3d(${x}px, ${y}px, 0)`;

    if (surfaceBox) {
      surface.style.setProperty("--spot-x", `${clamp(x - surfaceBox.left, 0, surfaceBox.width)}px`);
      surface.style.setProperty("--spot-y", `${clamp(y - surfaceBox.top, 0, surfaceBox.height)}px`);
    }

    let moving = active && (x !== targetX || y !== targetY);
    for (const [button, offset] of offsets) {
      const box = button === magnet ? magnetBox : null;
      const pullX = box ? clamp((targetX - box.left - box.width / 2) * .16, -8, 8) : 0;
      const pullY = box ? clamp((targetY - box.top - box.height / 2) * .18, -5, 5) : 0;
      offset.x = approach(offset.x, pullX, blend, .15);
      offset.y = approach(offset.y, pullY, blend, .15);
      button.style.setProperty("--magnet-x", `${offset.x}px`);
      button.style.setProperty("--magnet-y", `${offset.y}px`);
      if (offset.x !== pullX || offset.y !== pullY) moving = true;
      if (!box && offset.x === 0 && offset.y === 0) offsets.delete(button);
    }

    if (moving) schedule();
    else previousTime = undefined;
  }

  function setTarget(target) {
    if (!target || target.closest("input, textarea, select, [contenteditable]")) {
      hidePointer();
      return;
    }

    const nextSurface = target.closest(mediaSelector);
    if (surface !== nextSurface) {
      surface?.classList.remove("motion-spotlit");
      surface = nextSurface;
      surface?.classList.add("motion-spotlit");
    }

    magnet = target.closest(".motion-magnet");
    if (magnet && !offsets.has(magnet)) offsets.set(magnet, { x: 0, y: 0 });

    cursor.dataset.mode = surface ? "media" : target.closest("a[href], button:enabled") ? "link" : "default";
    schedule();
  }

  function hidePointer() {
    active = false;
    cursor.hidden = true;
    surface?.classList.remove("motion-spotlit");
    surface = null;
    magnet = null;
    if (offsets.size) schedule();
  }

  function reset() {
    hidePointer();
    cancelAnimationFrame(frame);
    frame = 0;
    previousTime = undefined;
    offsets.clear();
    for (const button of magnets) {
      button.style.removeProperty("--magnet-x");
      button.style.removeProperty("--magnet-y");
    }
  }

  document.addEventListener("pointermove", (event) => {
    if (!motion.matches || !finePointer.matches || event.pointerType !== "mouse") return;
    targetX = event.clientX;
    targetY = event.clientY;
    if (!active) {
      x = targetX;
      y = targetY;
      active = true;
      cursor.hidden = false;
    }
    setTarget(event.target);
  }, { passive: true });

  function refreshHover() {
    if (active) setTarget(document.elementFromPoint(targetX, targetY));
  }

  window.addEventListener("scroll", refreshHover, { passive: true });
  window.addEventListener("resize", refreshHover, { passive: true });
  document.addEventListener("pointerout", (event) => {
    if (event.pointerType === "mouse" && !event.relatedTarget) hidePointer();
  });
  document.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "mouse") reset();
  }, { passive: true });
  document.addEventListener("focusin", (event) => {
    if (event.target.matches(":focus-visible")) reset();
  });
  window.addEventListener("blur", reset);
  motion.addEventListener("change", reset);
  finePointer.addEventListener("change", reset);
}

function initScroll() {
  const progressLine = document.querySelector(".scroll-progress");
  const progressWindow = progressLine.querySelector(".scroll-progress-window");
  const lineWidth = progressLine.viewBox.baseVal.width;
  const feature = document.querySelector(".feature-image");
  let progress = null;
  let frame = 0;
  let previousTime;

  function schedule() {
    if (!frame) frame = requestAnimationFrame(render);
  }

  function render(time) {
    frame = 0;
    const travel = root.scrollHeight - root.clientHeight;
    const target = travel > 0 ? clamp(window.scrollY / travel, 0, 1) : 0;
    const parallax = motion.matches && wideViewport.matches;
    const box = parallax ? feature.getBoundingClientRect() : null;
    const blend = 1 - Math.exp(-(time - (previousTime ?? time - 16.7)) / 65);
    previousTime = time;

    progress = progress === null || !motion.matches ? target : approach(progress, target, blend, .0005);
    progressWindow.setAttribute("width", String(progress * lineWidth));
    progressLine.toggleAttribute("hidden", travel <= 0);

    feature.classList.toggle("motion-parallax", parallax);
    if (box) {
      const exposure = clamp(window.scrollY / (box.bottom + window.scrollY), 0, 1);
      const offset = exposure * Math.min(18, box.height * .027);
      feature.style.setProperty("--feature-y", `${offset}px`);
      feature.style.setProperty("--feature-scale", String(1.06 + exposure * .02));
    }

    if (progress !== target) schedule();
    else previousTime = undefined;
  }

  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule, { passive: true });
  window.addEventListener("pageshow", schedule);
  motion.addEventListener("change", schedule);
  wideViewport.addEventListener("change", schedule);
  if ("ResizeObserver" in window) new ResizeObserver(schedule).observe(document.body);
  schedule();
}

function initReveals() {
  if (!("IntersectionObserver" in window) || !Element.prototype.animate) return;

  const targets = document.querySelectorAll(".section-intro, .project, .demo-panel, .about, .contact-inner");
  const seen = new WeakSet();
  const running = new Map();

  const observer = new IntersectionObserver((entries) => {
    if (!motion.matches) return;
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      observer.unobserve(target);
      seen.add(target);
      if (target.matches(":focus-within")) continue;

      const animation = target.animate([
        { opacity: .86, transform: "translateY(12px)" },
        { opacity: 1, transform: "translateY(0)" },
      ], {
        duration: 360,
        easing: "cubic-bezier(.2, .7, .25, 1)",
      });
      running.set(target, animation);
      const cleanup = () => running.delete(target);
      animation.finished.then(cleanup, cleanup);
    }
  }, { rootMargin: "0px 0px -12px 0px" });

  function sync() {
    observer.disconnect();
    for (const animation of running.values()) animation.cancel();
    if (!motion.matches) return;

    for (const target of targets) {
      if (seen.has(target)) continue;
      if (target.getBoundingClientRect().height && target.getBoundingClientRect().top < innerHeight) {
        seen.add(target);
      } else {
        observer.observe(target);
      }
    }
  }

  document.addEventListener("focusin", (event) => {
    for (const [target, animation] of running) {
      if (target.contains(event.target)) animation.cancel();
    }
  });
  motion.addEventListener("change", sync);
  sync();
}

initPointer();
initScroll();
initReveals();
