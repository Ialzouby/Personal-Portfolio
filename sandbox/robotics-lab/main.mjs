import { makeSequence, sample } from "./simulation.mjs";

const hero = document.querySelector("#hero-scene");
const lab = document.querySelector("#lab-scene");
const signal = document.querySelector("#signal-scene");
const chapters = [...document.querySelectorAll("[data-chapter]")];
const signalLabel = document.querySelector("#signal-label");
const signalOutput = document.querySelector("#signal-output");
const storyOutputs = [
  ["Model output", "Shape class"],
  ["Policy output", "Pick, lift, and place waypoints"],
  ["Controller output", "Joint angles and grip feedback"],
];
const runButton = document.querySelector("#run");
const resetButton = document.querySelector("#reset");
const motionButton = document.querySelector(".motion-toggle");
const messages = document.querySelector("#sequence-message");
const elapsed = document.querySelector("#elapsed");
const sceneStatus = document.querySelector("#scene-status");
const sceneReadout = document.querySelector("#scene-readout");
const fill = document.querySelector("#sequence-fill");
const phases = [...document.querySelectorAll("[data-phase]")];
const media = window.matchMedia("(prefers-reduced-motion: reduce)");

let sequence = makeSequence(document.querySelector("[name=task]:checked").value);
let running = false;
let started = false;
let seconds = 0;
let lastTime = null;
let activeFrame;
let motion = !media.matches;
let preferenceChanged = false;
const visible = new Set();
const views = new Map();
const pending = new Set();
let armModule;
let storyChapter = 0;
let storyScroll;
let storyHeight;

function phaseAt(time) {
  return sequence.phases.findLast(([start]) => start <= time);
}

function updateInterface() {
  const ready = !started;
  const done = seconds >= sequence.duration;
  const frame = ready ? null : phaseAt(seconds);
  if (frame !== activeFrame) {
    activeFrame = frame;
    for (const node of phases) {
      if (node.dataset.phase === frame?.[1]) node.setAttribute("aria-current", "step");
      else node.removeAttribute("aria-current");
    }
    messages.textContent = frame?.[2] ?? "Ready to run";
    sceneReadout.textContent = frame ? {
      perceive: "Shape classifier",
      plan: "Task policy",
      act: "Joint controller",
      feedback: "Grip sensor",
    }[frame[1]] : "Awaiting task";
  }

  const status = done ? "COMPLETE" : running ? "RUNNING" : ready ? "READY" : motion ? "PAUSED" : "STEP MODE";
  sceneStatus.textContent = `ARM / ${status}`;
  runButton.dataset.running = String(running);
  runButton.lastElementChild.textContent = motion
    ? running ? "Pause sequence" : done ? "Run again" : ready ? "Run sequence" : "Resume sequence"
    : done ? "Start again" : ready ? "Start sequence" : "Next step";
  fill.style.transform = `scaleX(${seconds / sequence.duration})`;
  const displayTime = seconds.toFixed(1);
  elapsed.textContent = `${displayTime} s`;
  elapsed.dateTime = `PT${displayTime}S`;
}

function drawTask() {
  const view = views.get(lab);
  if (!view) return;
  view.setState(sample(sequence, seconds));
  view.updateSignals(activeFrame?.[1] ?? null, seconds, sequence.goal, motion);
}

function reset() {
  running = false;
  started = false;
  seconds = 0;
  lastTime = null;
  activeFrame = undefined;
  views.get(lab)?.setTask(sequence);
  updateInterface();
  drawTask();
}

function refreshMotion() {
  document.documentElement.dataset.motion = motion ? "on" : "off";
  motionButton.setAttribute("aria-pressed", String(!motion));
  motionButton.lastElementChild.textContent = motion ? "Motion on" : "Motion off";
  if (!motion) {
    running = false;
    lastTime = null;
  }
  updateInterface();
  drawTask();
}

motionButton.addEventListener("click", () => {
  preferenceChanged = true;
  motion = !motion;
  refreshMotion();
});
media.addEventListener("change", ({ matches }) => {
  if (!preferenceChanged) {
    motion = !matches;
    refreshMotion();
  }
});

document.querySelectorAll("[name=task]").forEach((input) => {
  input.addEventListener("change", ({ target }) => {
    sequence = makeSequence(target.value);
    reset();
  });
});
resetButton.addEventListener("click", reset);

runButton.addEventListener("click", () => {
  if (seconds >= sequence.duration) reset();
  if (motion) {
    running = !running;
    lastTime = null;
  } else {
    const next = started ? sequence.phases.find(([time]) => time > seconds) : sequence.phases[0];
    seconds = next?.[0] ?? sequence.duration;
  }
  started = true;
  updateInterface();
  drawTask();
});

for (const button of document.querySelectorAll(".orbit-button")) {
  button.addEventListener("click", () => {
    const container = button.dataset.view === "hero" ? hero : lab;
    views.get(container)?.rotate();
  });
}

function updateStory() {
  const scroll = window.scrollY;
  const height = window.innerHeight;
  if (scroll === storyScroll && height === storyHeight) return;
  storyScroll = scroll;
  storyHeight = height;

  const readingLine = height * .53;
  const chapter = Math.max(0, chapters.findLastIndex((item) => item.getBoundingClientRect().top <= readingLine));
  if (chapter === storyChapter) return;
  storyChapter = chapter;
  chapters.forEach((item, index) => {
    if (index === chapter) item.setAttribute("aria-current", "step");
    else item.removeAttribute("aria-current");
  });
  [signalLabel.textContent, signalOutput.textContent] = storyOutputs[chapter];
  views.get(signal)?.select(chapter);
}

async function initialize(container) {
  if (pending.has(container) || views.has(container)) return;
  pending.add(container);
  try {
    if (container === signal) {
      const { createSignalView } = await import(/* webpackMode: "eager" */ "./signal.mjs");
      const view = createSignalView(container);
      views.set(container, view);
      view.select(storyChapter);
      return;
    }
    armModule ??= import(/* webpackMode: "eager" */ "./arm.mjs");
    const { createArmView } = await armModule;
    const view = createArmView(container, { hero: container === hero });
    views.set(container, view);
    view.setTask(container === hero ? makeSequence("sort") : sequence);
    if (container === lab) drawTask();
  } catch (error) {
    container.closest(".stage").classList.add("fallback");
    console.warn("The 3D view could not start.", error);
  }
}

const observer = new IntersectionObserver((entries) => {
  for (const { isIntersecting, target } of entries) {
    if (isIntersecting) {
      visible.add(target);
      initialize(target);
    } else {
      visible.delete(target);
    }
  }
}, { rootMargin: "100px 0px" });
observer.observe(hero);
observer.observe(lab);
observer.observe(signal);

let rendered = 0;
function animate(now) {
  requestAnimationFrame(animate);
  if (now - rendered < 25) return;
  rendered = now;

  if (running) {
    seconds = Math.min(sequence.duration, seconds + (lastTime === null ? 0 : (now - lastTime) / 1000));
    lastTime = now;
    if (seconds >= sequence.duration) running = false;
    updateInterface();
    drawTask();
  }
  const scroll = Math.min(window.scrollY / Math.max(1, hero.clientHeight), 1);
  for (const container of visible) {
    if (container === signal) {
      updateStory();
      views.get(signal)?.tick(now, motion);
    } else {
      views.get(container)?.moveCamera(now, motion, container === hero ? scroll : 0);
    }
  }
}

document.addEventListener("visibilitychange", () => { lastTime = null; });
refreshMotion();
requestAnimationFrame(animate);
