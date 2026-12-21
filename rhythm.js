// Only paired physical key events contribute measurements. Never store typed text.
const field = document.querySelector("#rhythm-input");
const reset = document.querySelector("#rhythm-reset");
const plot = document.querySelector(".plot");
const hold = document.querySelector("#mean-hold");
const gap = document.querySelector("#mean-gap");
const count = document.querySelector("#key-count");
const note = document.querySelector("#note");
const instructions = note.textContent;
const down = new Map();
let release = null;
let keys = 0,
  holds = 0,
  gaps = 0,
  gapCount = 0;

function interrupt() {
  release = null;
  down.clear();
}

function unavailable() {
  interrupt();
  note.textContent =
    "This input didn’t report individual key timings. Only measured keystrokes are shown. Try a physical keyboard.";
}

field.addEventListener("keydown", (event) => {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.isComposing || event.keyCode === 229 || !event.code || event.code === "Unidentified") {
    unavailable();
    return;
  }
  if (event.key.length !== 1) return;
  const interval = release === null || down.size ? null : event.timeStamp - release;
  down.set(event.code, {
    start: event.timeStamp,
    interval: interval > 0 && interval < 1500 ? interval : null,
  });
});

field.addEventListener("keyup", (event) => {
  const press = down.get(event.code);
  if (!press) return;
  down.delete(event.code);
  const duration = event.timeStamp - press.start;
  if (duration <= 0 || event.isComposing) return unavailable();
  release = event.timeStamp;
  keys++;
  holds += duration;
  if (press.interval !== null) {
    gaps += press.interval;
    gapCount++;
  }
  if (note.textContent !== instructions) note.textContent = instructions;
  count.textContent = keys;
  hold.textContent = Math.round(holds / keys) + " ms";
  gap.textContent = gapCount ? Math.round(gaps / gapCount) + " ms" : "—";
  reset.disabled = false;

  const sample = document.createElement("span");
  sample.className = "sample";
  for (const value of [duration, press.interval]) {
    const bar = document.createElement("i");
    bar.style.height = Math.min(100, value / 5) + "%";
    sample.append(bar);
  }
  plot.append(sample);
  if (plot.childElementCount > 20) plot.firstElementChild.remove();
});

field.addEventListener("input", (event) => {
  reset.disabled = !field.value && !keys;
  if (event.inputType?.startsWith("delete")) interrupt();
  else if (event.isComposing || !down.size || event.inputType !== "insertText") unavailable();
});
field.addEventListener("blur", interrupt);
window.addEventListener("blur", interrupt);
reset.onclick = () => {
  interrupt();
  field.value = "";
  keys = holds = gaps = gapCount = 0;
  plot.replaceChildren();
  hold.textContent = gap.textContent = "—";
  count.textContent = "0";
  if (note.textContent !== instructions) note.textContent = instructions;
  reset.disabled = true;
  field.focus();
};
document.querySelector(".instrument").hidden = false;
