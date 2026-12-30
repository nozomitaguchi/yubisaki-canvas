// Sound: tiny synthesised tones, no audio files.
import { GY } from './screen.js';
import { clock } from './clock.js';
import { rand, clamp } from './util.js';

let AC = null;
export let muted = false;
export function setMuted(v) {
  return (muted = v);
}
export function ensureAudio() {
  if (!AC) {
    try {
      AC = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      AC = null;
    }
  }
  if (AC && AC.state === 'suspended') AC.resume().catch(() => {});
}
export function tone(f, dur = 0.25, type = 'sine', vol = 0.12, slide = 0) {
  if (!AC || muted || demoQuiet) return;
  const t = AC.currentTime,
    o = AC.createOscillator(),
    g = AC.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(AC.destination);
  o.start(t);
  o.stop(t + dur + 0.03);
}
export const PENTA = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568];
export let lastBonk = 0;
export const sfx = {
  pop() {
    tone(rand(300, 460), 0.18, 'sine', 0.16, 2.3);
  },
  boing() {
    tone(220, 0.32, 'sine', 0.18, 2.6);
  },
  honk() {
    tone(392, 0.13, 'square', 0.045);
    setTimeout(() => tone(392, 0.22, 'square', 0.045), 160);
  },
  whistle() {
    tone(988, 0.5, 'triangle', 0.07, 1.03);
    setTimeout(() => tone(1175, 0.4, 'triangle', 0.06), 180);
  },
  munch() {
    tone(rand(140, 190), 0.08, 'triangle', 0.12, 0.7);
  },
  note(y) {
    const i = clamp(Math.floor((1 - y / Math.max(1, GY)) * PENTA.length), 0, PENTA.length - 1);
    tone(PENTA[i], 0.5, 'triangle', 0.06);
  },
  arp() {
    [0, 2, 4, 7].forEach((k, j) => setTimeout(() => tone(PENTA[k], 0.45, 'triangle', 0.06), j * 90));
  },
  whoosh() {
    tone(700, 0.55, 'sine', 0.06, 0.35);
  },
  thud(v = 1) {
    if (clock - lastBonk < 0.06) return;
    lastBonk = clock;
    tone(rand(110, 150), 0.14, 'sine', 0.14 * clamp(v, 0.2, 1), 0.5);
  },
  plip() {
    tone(rand(700, 900), 0.12, 'sine', 0.1, 1.6);
  },
  boom() {
    tone(70, 0.9, 'sawtooth', 0.08, 0.4);
    tone(110, 0.5, 'triangle', 0.1, 0.5);
  },
  zap() {
    tone(1400, 0.35, 'sine', 0.05, 0.3);
  },
};
export const PENTA2 = [262, 294, 330, 392, 440, 523, 587, 659, 784, 880, 1047, 1175];
export const pitchByY = (y) => PENTA2[clamp(Math.round((1 - y / Math.max(1, GY)) * 11), 0, 11)];
export let demoQuiet = false;
export function setDemoQuiet(v) {
  return (demoQuiet = v);
}
