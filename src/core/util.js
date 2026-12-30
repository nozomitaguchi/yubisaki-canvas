// Small maths, colour and path helpers.

export const TAU = Math.PI * 2;
export const INK = '#2b2745';
export const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const FONT = '"Zen Maru Gothic","Hiragino Maru Gothic ProN","Hiragino Sans",sans-serif';
export const rand = (a, b) => a + Math.random() * (b - a);
export const rint = (a, b) => Math.floor(rand(a, b + 1));
export const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const dist = (a, b, c, d) => Math.hypot(c - a, d - b);
export const easeBack = (t) => {
  t = clamp(t, 0, 1) - 1;
  const c = 1.8;
  return 1 + t * t * ((c + 1) * t + c);
};
export const angNorm = (a) => {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
};
export function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}
export function rgba(hex, a) {
  const [r, g, b] = rgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}
export function mix(hex, amt) {
  const [r, g, b] = rgb(hex),
    t = amt < 0 ? 0 : 255,
    p = Math.abs(amt);
  return `rgb(${Math.round(r + (t - r) * p)},${Math.round(g + (t - g) * p)},${Math.round(b + (t - b) * p)})`;
}
export function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
