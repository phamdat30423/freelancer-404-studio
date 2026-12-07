"use strict";

const root = document.documentElement;
const preview = document.querySelector("#preview-shell");
const scene = document.querySelector("#preview-window");
const panel = document.querySelector("#art-panel");
const replay = document.querySelector("#replay-intro");
const hint = document.querySelector(".art-hint");
const toast = document.querySelector("#bid-toast");
const confetti = document.querySelector(".confetti");
const bidMessage = document.querySelector("#bid-message").content.textContent.trim();
const beforeStamp = document.querySelectorAll("[data-before-stamp]");
const afterStamp = document.querySelectorAll("[data-after-stamp]");
const motionButtons = document.querySelectorAll("[data-motion-choice]");
const animatedButton = document.querySelector('[data-motion-choice="animated"]');
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const desktopPointer = window.matchMedia("(min-width: 768px) and (any-hover: hover) and (any-pointer: fine)");

const introDuration = 6000;
const stampImpact = 340;
const stampDuration = 850;
const confettiDuration = 1400;
const brandColors = ["#E60278", "#1772EB", "#FFD747", "#E1B000"];
const sequenceTimers = new Set();

let motionChoice = "animated";
let blinkTimer;
let pointerFrame;
let pointerPosition;

function setPressed(buttons, value, attribute) {
  buttons.forEach((button) => {
    button.setAttribute("aria-pressed", String(button.dataset[attribute] === value));
  });
}

function after(delay, callback) {
  const timer = window.setTimeout(() => {
    sequenceTimers.delete(timer);
    callback();
  }, delay);
  sequenceTimers.add(timer);
}

function stopSequence() {
  sequenceTimers.forEach((timer) => window.clearTimeout(timer));
  sequenceTimers.clear();
  window.clearInterval(blinkTimer);
  scene.classList.remove("is-intro", "is-idle", "is-blinking");
  panel.classList.remove("is-stamping");
  confetti.replaceChildren();
}

function startIdle() {
  scene.classList.remove("is-intro");
  scene.classList.add("is-idle");
  blinkTimer = window.setInterval(() => scene.classList.add("is-blinking"), 5100);
}

function updateAward(awarded) {
  beforeStamp.forEach((item) => { item.hidden = awarded; });
  afterStamp.forEach((item) => { item.hidden = !awarded; });
  scene.classList.toggle("is-awarded", awarded);
  toast.textContent = awarded ? bidMessage : "";
}

function replayIntro() {
  stopSequence();
  scene.classList.remove("has-timeline");
  panel.classList.remove("is-stamped");
  updateAward(false);
  resetParallax();

  if (root.dataset.motion === "animated") {
    // Flush the scene as well as the artwork so every part of the timeline resets.
    void scene.offsetWidth;
    scene.classList.add("has-timeline", "is-intro");
    after(introDuration, startIdle);
  }
}

function updateMotion() {
  const motion = reducedMotion.matches ? "still" : motionChoice;
  animatedButton.disabled = reducedMotion.matches;
  setPressed(motionButtons, motion, "motionChoice");

  if (root.dataset.motion === motion) return;

  root.dataset.motion = motion;
  if (panel.classList.contains("is-stamped")) {
    stopSequence();
    scene.classList.remove("has-timeline");
    resetParallax();
    updateAward(true);
    if (motion === "animated") startIdle();
  } else {
    replayIntro();
  }
}

function burstConfetti() {
  const pieces = document.createDocumentFragment();
  const spread = Math.min(118, panel.clientWidth * .31);

  for (let index = 0; index < 24; index += 1) {
    const piece = document.createElement("span");
    const angle = index * Math.PI / 12 + Math.random() * .16;
    const distance = spread * (.52 + Math.random() * .48);
    const x = Math.cos(angle) * distance;
    const y = Math.sin(angle) * distance * .61;
    const spin = (index % 2 ? 1 : -1) * (160 + Math.random() * 230);

    piece.className = "confetti-piece";
    piece.style.setProperty("--confetti-color", brandColors[index % brandColors.length]);
    piece.style.setProperty("--size", 5 + Math.random() * 5 + "px");
    piece.style.setProperty("--fall", 990 + Math.random() * 410 + "ms");
    piece.style.setProperty("--mid-x", x + "px");
    piece.style.setProperty("--mid-y", y - 27 + "px");
    piece.style.setProperty("--end-x", x * 1.36 + "px");
    piece.style.setProperty("--end-y", y + 46 + "px");
    piece.style.setProperty("--mid-spin", spin * .58 + "deg");
    piece.style.setProperty("--end-spin", spin + "deg");
    pieces.append(piece);
  }

  confetti.append(pieces);
  after(confettiDuration, () => confetti.replaceChildren());
}

function stampBlueprint() {
  stopSequence();
  toast.textContent = "";
  panel.classList.add("is-stamped");

  if (root.dataset.motion === "animated") {
    // Flush a previous stamp before starting a replacement, including rapid clicks.
    void panel.offsetWidth;
    panel.classList.add("is-stamping");
    after(stampImpact, () => {
      updateAward(true);
      burstConfetti();
    });
    after(stampDuration, () => {
      panel.classList.remove("is-stamping");
      startIdle();
    });
  } else {
    updateAward(true);
  }
}

function resetParallax() {
  window.cancelAnimationFrame(pointerFrame);
  pointerFrame = undefined;
  pointerPosition = undefined;
  for (const layer of ["plan", "bird", "dust"]) {
    panel.style.removeProperty(`--${layer}-x`);
    panel.style.removeProperty(`--${layer}-y`);
  }
}

function moveParallax(event) {
  if (root.dataset.motion !== "animated" || preview.dataset.viewport !== "desktop") return;
  if (!desktopPointer.matches || event.pointerType !== "mouse") return;

  pointerPosition = { x: event.clientX, y: event.clientY };
  if (pointerFrame !== undefined) return;

  pointerFrame = window.requestAnimationFrame(() => {
    pointerFrame = undefined;
    const bounds = panel.getBoundingClientRect();
    const x = (pointerPosition.x - bounds.left) / bounds.width * 2 - 1;
    const y = (pointerPosition.y - bounds.top) / bounds.height * 2 - 1;
    for (const [layer, depth] of [["plan", -4], ["bird", 8], ["dust", 10]]) {
      panel.style.setProperty(`--${layer}-x`, x * depth + "px");
      panel.style.setProperty(`--${layer}-y`, y * depth + "px");
    }
  });
}

function connectChoices(attribute, choiceAttribute, onChoose) {
  const buttons = document.querySelectorAll(`[data-${attribute}-choice]`);
  buttons.forEach((button) => {
    button.addEventListener("click", () => {
      const value = button.dataset[choiceAttribute];
      setPressed(buttons, value, choiceAttribute);
      onChoose(value);
    });
  });
}

connectChoices("theme", "themeChoice", (theme) => {
  root.dataset.theme = theme;
});

motionButtons.forEach((button) => {
  button.addEventListener("click", () => {
    motionChoice = button.dataset.motionChoice;
    updateMotion();
  });
});

connectChoices("viewport", "viewportChoice", (viewport) => {
  preview.dataset.viewport = viewport;
  resetParallax();
});

reducedMotion.addEventListener("change", updateMotion);
desktopPointer.addEventListener("change", resetParallax);
panel.addEventListener("pointermove", moveParallax);
panel.addEventListener("pointerleave", resetParallax);
panel.addEventListener("pointercancel", resetParallax);
panel.addEventListener("animationend", (event) => {
  if (event.animationName === "blink") scene.classList.remove("is-blinking");
});

document.querySelectorAll("[data-stamp]").forEach((button) => {
  button.addEventListener("click", stampBlueprint);
  button.hidden = false;
});

replay.addEventListener("click", replayIntro);
hint.hidden = false;
document.querySelector(".judge-bar").hidden = false;
updateMotion();
