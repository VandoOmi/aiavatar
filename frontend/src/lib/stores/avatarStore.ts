import { writable } from "svelte/store";
import type { LipSyncFrame } from "../api/ttsApi";

export type MouthShape = "closed" | "small" | "medium" | "open";
export type Emotion = "neutral" | "happy" | "sad" | "surprised" | "thinking";

export const currentEmotion = writable<Emotion>("neutral");
export const currentMouthShape = writable<MouthShape>("closed");
export const isSpeaking = writable(false);
export const isBlinking = writable(false);

let lipSyncTimer: ReturnType<typeof setTimeout> | null = null;

export function playLipSync(frames: LipSyncFrame[]) {
  stopLipSync();
  if (frames.length === 0) return;

  isSpeaking.set(true);
  let index = 0;

  function nextFrame() {
    if (index >= frames.length) {
      currentMouthShape.set("closed");
      isSpeaking.set(false);
      return;
    }

    const frame = frames[index];
    currentMouthShape.set(frame.mouth_shape as MouthShape);
    index++;

    const nextTime =
      index < frames.length ? frames[index].time_ms - frame.time_ms : 100;
    lipSyncTimer = setTimeout(nextFrame, nextTime);
  }

  nextFrame();
}

export function stopLipSync() {
  if (lipSyncTimer) {
    clearTimeout(lipSyncTimer);
    lipSyncTimer = null;
  }
  currentMouthShape.set("closed");
  isSpeaking.set(false);
}

export function triggerBlink() {
  isBlinking.set(true);
  setTimeout(() => isBlinking.set(false), 150);
}

// Random blink interval
let blinkInterval: ReturnType<typeof setInterval> | null = null;

export function startBlinkLoop() {
  stopBlinkLoop();
  function scheduleBlink() {
    const delay = 2000 + Math.random() * 4000;
    blinkInterval = setTimeout(() => {
      triggerBlink();
      scheduleBlink();
    }, delay);
  }
  scheduleBlink();
}

export function stopBlinkLoop() {
  if (blinkInterval) {
    clearTimeout(blinkInterval);
    blinkInterval = null;
  }
}
