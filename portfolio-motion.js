const motion = matchMedia("(prefers-reduced-motion: no-preference)");
const finePointer = matchMedia("(any-hover: hover) and (any-pointer: fine)");
const parallaxScreen = matchMedia("(min-width: 781px)");
const header = document.querySelector(".site-header");
const progressBar = header.querySelector(".scroll-progress");
const heroMedia = document.querySelector(".hero-image");
const pointer = document.querySelector(".pointer-tracker");
const sectionLinks = [...header.querySelectorAll('a[href^="#"]')].map((link) => ({
  link,
  section: document.getElementById(link.hash.slice(1)),
}));
const revealTargets = [...document.querySelectorAll("[data-scroll-reveal]")];

let scrollFrame;
let activeLink;
let pointerFrame;
let pointerSurface;
let updateSurface = false;
const cursor = { x: 0, y: 0 };
const destination = { x: 0, y: 0 };

function clearSurface() {
  if (!pointerSurface) return;
  pointerSurface.classList.remove("pointer-over");
  for (const property of ["--media-x", "--media-y", "--light-x", "--light-y"]) {
    pointerSurface.style.removeProperty(property);
  }
  pointerSurface = undefined;
}

function hidePointer() {
  pointer.hidden = true;
  clearSurface();
  cancelAnimationFrame(pointerFrame);
  pointerFrame = undefined;
}

function renderPointer() {
  pointerFrame = undefined;
  if (pointerSurface && updateSurface) {
    const rect = pointerSurface.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (destination.x - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (destination.y - rect.top) / rect.height));
    pointerSurface.style.setProperty("--media-x", `${(x - .5) * -8}px`);
    pointerSurface.style.setProperty("--media-y", `${(y - .5) * -8}px`);
    pointerSurface.style.setProperty("--light-x", `${x * 100}%`);
    pointerSurface.style.setProperty("--light-y", `${y * 100}%`);
  }
  updateSurface = false;
  const dx = destination.x - cursor.x;
  const dy = destination.y - cursor.y;
  const moving = Math.abs(dx) > .35 || Math.abs(dy) > .35;
  cursor.x = moving ? cursor.x + dx * .34 : destination.x;
  cursor.y = moving ? cursor.y + dy * .34 : destination.y;
  pointer.style.transform = `translate3d(${cursor.x}px, ${cursor.y}px, 0)`;
  if (moving) pointerFrame = requestAnimationFrame(renderPointer);
}

function updatePointerTarget(target) {
  if (!(target instanceof Element) || target.closest("input, textarea, select, [contenteditable]")) {
    hidePointer();
    return;
  }

  if (pointer.hidden) {
    cursor.x = destination.x;
    cursor.y = destination.y;
    pointer.hidden = false;
  }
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

document.addEventListener("pointermove", (event) => {
  if (!motion.matches || !finePointer.matches || event.pointerType !== "mouse") return;
  destination.x = event.clientX;
  destination.y = event.clientY;
  updatePointerTarget(event.target);
}, { passive: true });

document.addEventListener("pointerout", (event) => {
  if (event.relatedTarget === null) hidePointer();
});
document.addEventListener("pointerdown", (event) => {
  if (event.pointerType !== "mouse") hidePointer();
}, { passive: true });
window.addEventListener("blur", hidePointer);
finePointer.addEventListener("change", hidePointer);

function updateScroll() {
  scrollFrame = undefined;
  const offset = window.scrollY;
  const travel = document.documentElement.scrollHeight - innerHeight;
  const progress = travel > 0 ? Math.min(1, Math.max(0, offset / travel)) : 0;
  const headerHeight = header.offsetHeight;
  const readingLine = headerHeight + 30;
  const heroVisible = heroMedia.getBoundingClientRect().bottom > headerHeight;
  const current = sectionLinks.findLast(({ section }) => section.getBoundingClientRect().top <= readingLine);
  const nextLink = progress >= .995 ? sectionLinks.at(-1).link : current?.link;
  const parallax = motion.matches && parallaxScreen.matches && heroVisible;
  const pointerTarget = pointer.hidden ? null : document.elementFromPoint(destination.x, destination.y);

  header.classList.toggle("is-scrolled", offset > 4);
  progressBar.style.transform = `scaleX(${motion.matches ? progress : 0})`;
  heroMedia.classList.toggle("has-parallax", parallax);
  heroMedia.style.setProperty("--scroll-y", parallax ? `${Math.min(6, Math.max(0, offset * .024))}px` : "0px");

  if (activeLink !== nextLink) {
    activeLink?.removeAttribute("aria-current");
    nextLink?.setAttribute("aria-current", "location");
    activeLink = nextLink;
  }
  if (!pointer.hidden) updatePointerTarget(pointerTarget);
}

function scheduleScroll() {
  if (scrollFrame === undefined) scrollFrame = requestAnimationFrame(updateScroll);
}

window.addEventListener("scroll", scheduleScroll, { passive: true });
window.addEventListener("resize", scheduleScroll, { passive: true });
window.addEventListener("load", scheduleScroll);
parallaxScreen.addEventListener("change", scheduleScroll);

const revealed = new WeakSet();
const running = new Set();

function reveal(element, delay, rise, startOpacity = .5) {
  const animation = element.animate(
    [{ opacity: startOpacity, transform: `translateY(${rise}px)` }, { opacity: 1, transform: "none" }],
    { duration: 580, delay, fill: "backwards", easing: "cubic-bezier(.2,.7,.25,1)" }
  );
  running.add(animation);
  animation.finished.then(() => running.delete(animation), () => running.delete(animation));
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
    hidePointer();
    for (const animation of running) animation.cancel();
  }
  scheduleScroll();
}

document.addEventListener("focusin", (event) => {
  if (event.target.matches(":focus-visible")) {
    hidePointer();
    for (const animation of running) {
      if (animation.effect.target.contains(event.target)) animation.cancel();
    }
  }
});

motion.addEventListener("change", syncMotion);
syncMotion();

if (motion.matches && scrollY < 8) {
  document.querySelectorAll(".intro > *, .hero-project").forEach((element, index) => {
    reveal(element, index * 38, 14, .8);
  });
}
