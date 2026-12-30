// Background painting helpers.
import { W, H, GY } from '../core/screen.js';
import { TAU, rand } from '../core/util.js';

export function paper(g, dark) {
  const n = Math.floor((W * H) / 900);
  for (let i = 0; i < n; i++) {
    g.fillStyle = dark
      ? Math.random() < 0.5
        ? 'rgba(255,255,255,.035)'
        : 'rgba(0,0,0,.05)'
      : Math.random() < 0.5
        ? 'rgba(255,255,255,.07)'
        : 'rgba(70,50,120,.035)';
    g.fillRect(rand(0, W), rand(0, H), rand(1, 2.5), rand(1, 2.5));
  }
}
export function sky(g, stops, to = GY + 2) {
  const gr = g.createLinearGradient(0, 0, 0, to);
  stops.forEach(([o, c]) => gr.addColorStop(o, c));
  g.fillStyle = gr;
  g.fillRect(0, 0, W, to);
}
export function hill(g, base, amp, freq, ph, c) {
  g.fillStyle = c;
  g.beginPath();
  g.moveTo(0, GY + 2);
  for (let x = 0; x <= W + 20; x += 20) g.lineTo(x, base + Math.sin(x * freq + ph) * amp + Math.sin(x * freq * 2.3 + ph * 2) * amp * 0.35);
  g.lineTo(W, GY + 2);
  g.closePath();
  g.fill();
}
export function puffCloud(g, x, y, s, c) {
  g.fillStyle = c;
  for (const [dx, dy, r] of [
    [-1, 0.2, 0.7],
    [0, -0.25, 1],
    [1, 0.2, 0.75],
    [0.3, 0.35, 0.7],
    [-0.4, 0.35, 0.6],
  ]) {
    g.beginPath();
    g.arc(x + dx * s, y + dy * s, r * s, 0, TAU);
    g.fill();
  }
}
export function grassBand(g, top, fill, edge) {
  g.fillStyle = fill;
  g.fillRect(0, GY, W, H - GY);
  g.fillStyle = edge;
  g.beginPath();
  g.moveTo(0, GY + 4);
  for (let x = 0; x <= W; x += 14) g.lineTo(x, GY + ((x / 14) % 2 ? -3 : 5));
  g.lineTo(W, GY + 10);
  g.lineTo(0, GY + 10);
  g.fill();
}
