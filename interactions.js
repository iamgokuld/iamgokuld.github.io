const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");

if ("IntersectionObserver" in window && "animate" in Element.prototype) {
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;

      observer.unobserve(entry.target);
      // Keep initially visible content and focused links stationary.
      if (motion.matches && window.scrollY > 0 && entry.boundingClientRect.top > 0 &&
          !entry.target.matches(":focus-within")) {
        const animation = entry.target.animate(
          [{ transform: "translateY(14px)" }, { transform: "translateY(0)" }],
          { duration: 380, easing: "ease-out" },
        );
        const cancel = () => animation.cancel();
        motion.addEventListener("change", cancel, { once: true });
        entry.target.addEventListener("focusin", cancel, { once: true });
        const cleanup = () => {
          motion.removeEventListener("change", cancel);
          entry.target.removeEventListener("focusin", cancel);
        };
        animation.finished.then(cleanup, cleanup);
      }
    }
  }, { threshold: 0.12 });

  document.querySelectorAll("[data-reveal]").forEach((section) => observer.observe(section));
}

document.querySelectorAll(".card").forEach((card) => {
  const arrow = card.querySelector(".arrow");

  function resetArrow() {
    arrow.style.removeProperty("--arrow-x");
    arrow.style.removeProperty("--arrow-y");
  }

  card.addEventListener("pointermove", (event) => {
    if (!motion.matches || !finePointer.matches || event.pointerType !== "mouse") return;

    const { left, top, width, height } = arrow.getBoundingClientRect();
    const offsetX = event.clientX - left - width / 2;
    const offsetY = event.clientY - top - height / 2;
    const distance = Math.hypot(offsetX, offsetY);
    if (distance > 80) {
      resetArrow();
      return;
    }

    const influence = 0.15 * (1 - distance / 80);
    arrow.style.setProperty("--arrow-x", `${offsetX * influence}px`);
    arrow.style.setProperty("--arrow-y", `${offsetY * influence}px`);
  }, { passive: true });

  card.addEventListener("pointerleave", resetArrow);
  motion.addEventListener("change", resetArrow);
  finePointer.addEventListener("change", resetArrow);
});
