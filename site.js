const menu = document.querySelector("#menu");
const links = document.querySelector("#links");
function toggleMenu(open) {
  menu.setAttribute("aria-expanded", String(open));
  menu.textContent = open ? "Close" : "Menu";
}
menu.hidden = false;
menu.onclick = () => toggleMenu(menu.getAttribute("aria-expanded") !== "true");
links.onclick = () => toggleMenu(false);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
    toggleMenu(false);
    menu.focus();
  }
});

const filters = document.querySelector(".filters");
const projects = document.querySelectorAll(".feature");
function filter(id) {
  for (const button of filters.children)
    button.setAttribute("aria-pressed", button.dataset.filter === id);
  for (const project of projects) project.hidden = id !== "all" && project.id !== id;
  document.querySelector("#results").textContent =
    id === "all"
      ? "Showing all three projects"
      : "Showing " + document.querySelector("#" + id + " h3").textContent;
}
filters.hidden = false;
for (const button of filters.children) button.onclick = () => filter(button.dataset.filter);
window.addEventListener("hashchange", () => {
  const target = document.getElementById(location.hash.slice(1));
  if (target?.matches(".feature[hidden]")) {
    filter("all");
    target.scrollIntoView();
  }
});

const views = document.querySelector(".switch");
const campus = document.querySelector("#campus-view");
const aerial = { src: campus.src, srcset: campus.srcset, alt: campus.alt };
views.hidden = false;
for (const button of views.children)
  button.onclick = () => {
    for (const item of views.children) item.setAttribute("aria-pressed", item === button);
    Object.assign(
      campus,
      button === views.firstElementChild
        ? aerial
        : {
            src: "assets/dduc-campus-floors.webp",
            srcset: "",
            alt: "Explore the academic block with its labelled floors separated vertically.",
          },
    );
  };

const iris = document.querySelector("#iris");
const motion = matchMedia("(prefers-reduced-motion: reduce)");
if (!navigator.connection?.saveData && !(navigator.deviceMemory <= 2)) {
  const center = () => (iris.style.transform = "");
  const look = (event) => {
    if (motion.matches) return;
    const box = iris.parentElement.getBoundingClientRect();
    if (box.bottom < 0) return;
    const x = (event.clientX - box.left) / box.width - 0.5;
    const y = (event.clientY - box.top) / box.height - 0.5;
    iris.style.transform = "translate(" + 11 * Math.tanh(3 * x) + "%, " + 5 * Math.tanh(3 * y) + "%)";
  };
  document.addEventListener("pointermove", look);
  iris.parentElement.addEventListener("pointerdown", look);
  document.documentElement.addEventListener("pointerleave", (event) => {
    if (event.pointerType === "mouse") center();
  });
  document.addEventListener("pointercancel", center);
  motion.addEventListener("change", center);
}
