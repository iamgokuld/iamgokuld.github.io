const field = document.querySelector("#rhythm-input");
const reset = document.querySelector("#rhythm-reset");
const plot = document.querySelector(".scope-plot");
const meanHold = document.querySelector("#mean-hold");
const meanGap = document.querySelector("#mean-gap");
const keyCount = document.querySelector("#key-count");
const down = new Map();
const sampleScale = 260;
const maxGap = 1500;
const chartLimit = 60;

let lastEntry = null;
let count = 0;
let holds = 0;
let gaps = 0;
let holdTotal = 0;
let gapTotal = 0;

function chartHeight(duration) {
  return duration === null ? "0%" : `${Math.min(100, duration / sampleScale * 100)}%`;
}

function addSample(hold, gap) {
  count++;
  if (hold !== null) {
    holds++;
    holdTotal += hold;
  }
  if (gap !== null) {
    gaps++;
    gapTotal += gap;
  }

  const sample = document.createElement("span");
  sample.className = "sample";
  const holdBar = document.createElement("span");
  holdBar.className = "sample-hold";
  holdBar.style.height = chartHeight(hold);
  const gapBar = document.createElement("span");
  gapBar.className = "sample-gap";
  gapBar.style.height = chartHeight(gap);
  sample.append(holdBar, gapBar);
  plot.append(sample);
  if (plot.childElementCount > chartLimit) plot.firstElementChild.remove();

  meanHold.textContent = holds ? `${Math.round(holdTotal / holds)} ms` : "—";
  meanGap.textContent = gaps ? `${Math.round(gapTotal / gaps)} ms` : "—";
  keyCount.textContent = String(count);
  reset.disabled = false;
}

function gapAt(time) {
  if (lastEntry === null || time - lastEntry >= maxGap) return null;
  return Math.max(0, time - lastEntry);
}

field.addEventListener("keydown", (event) => {
  if (event.repeat || event.isComposing || event.key.length !== 1 || event.ctrlKey || event.metaKey) return;
  down.set(event.code, { time: event.timeStamp, gap: gapAt(event.timeStamp) });
});

field.addEventListener("keyup", (event) => {
  const start = down.get(event.code);
  if (!start) return;
  down.delete(event.code);
  lastEntry = event.timeStamp;
  addSample(event.timeStamp - start.time, start.gap);
});

field.addEventListener("input", (event) => {
  reset.disabled = field.value.length === 0 && count === 0;
  // On-screen keyboards can insert text without sending measurable key events.
  if (down.size || event.isComposing || event.inputType !== "insertText") return;
  const gap = gapAt(event.timeStamp);
  lastEntry = event.timeStamp;
  addSample(null, gap);
});

field.addEventListener("blur", () => {
  down.clear();
  lastEntry = null;
});

reset.addEventListener("click", () => {
  field.value = "";
  down.clear();
  lastEntry = null;
  count = holds = gaps = holdTotal = gapTotal = 0;
  plot.replaceChildren();
  meanHold.textContent = meanGap.textContent = "—";
  keyCount.textContent = "0";
  reset.disabled = true;
  field.focus();
});

document.querySelector(".demo-controls").hidden = false;
document.querySelector(".scope").hidden = false;
