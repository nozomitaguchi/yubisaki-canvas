// Button icons, drawn with the same line-art as the canvas.
import { TAU, INK, FONT, rgba } from '../core/util.js';
import { Fig, renderFig } from '../gfx/fig.js';
import { FIG } from '../gfx/figures.js';
import { drawBead } from '../worlds/kazu.js';

const FIG_ICON = {
  mame: { k: 2.6, x: 0.5, y: 0.94, accent: '#ff8fb1' },
  penguin: { k: 1.9, x: 0.5, y: 0.92 },
  ant: { k: 3.4, x: 0.48, y: 0.78 },
  giraffe: { k: 0.95, x: 0.42, y: 0.98 },
  trex: { k: 1.05, x: 0.56, y: 0.9 },
  octopus: { k: 2, x: 0.5, y: 0.45, center: true },
  elephant: { k: 1.35, x: 0.42, y: 0.86 },
  fish: { k: 1.25, x: 0.58, y: 0.5, center: true, fish: true },
  astronaut: { k: 1.7, x: 0.48, y: 0.93 },
};
const iconCache = {};
export function figIcon(name) {
  if (iconCache[name]) return iconCache[name];
  const S2 = 96,
    c = document.createElement('canvas');
  c.width = c.height = S2;
  const g = c.getContext('2d'),
    o = FIG_ICON[name],
    f = new Fig(o.k);
  if (o.fish) FIG.fish(f, { z: 26, ph: 0, color: '#2f80ed' });
  else FIG[name](f, { k: o.k, ph: 0.6, t: 0, moving: false, air: false, puff: 0, accent: o.accent || '#7b5cff' });
  renderFig(g, f, o.x * S2, o.y * S2, 1, 0, 1, 1, o.halo, o.ink);
  return (iconCache[name] = c.toDataURL());
}
/* ---------- hand-drawn UI icons (same line-art as the creatures) ---------- */
function part(g, fn, x, y, rot = 0, k = 1) {
  const f = new Fig(k);
  fn(f);
  renderFig(g, f, x, y, 1, rot, 1);
}
const drop = (f, x, y, c) => f.shape(c, 1.8, ['M', x, y - 8, 'Q', x + 6.5, y + 2, x, y + 5.5, 'Q', x - 6.5, y + 2, x, y - 8, 'Z']);
const ICONS = {
  pencil: (g) =>
    part(
      g,
      (f) => {
        f.poly(
          [
            [-18, -7],
            [22, -7],
            [22, 7],
            [-18, 7],
          ],
          '#ffd24a',
        );
        f.line(
          [
            [-18, 0],
            [22, 0],
          ],
          1.2,
          '#d9a300',
        );
        f.poly(
          [
            [22, -7],
            [28, -7],
            [28, 7],
            [22, 7],
          ],
          '#c5d1e8',
          2.2,
        );
        f.shape('#ff8fb1', 2.2, ['M', 28, -7, 'L', 31, -7, 'Q', 36, -7, 36, 0, 'Q', 36, 7, 31, 7, 'L', 28, 7, 'Z']);
        f.poly(
          [
            [-18, -7],
            [-32, 0],
            [-18, 7],
          ],
          '#f6d9b5',
          2.2,
        );
        f.poly(
          [
            [-27, -2.6],
            [-32, 0],
            [-27, 2.6],
          ],
          INK,
          1,
        );
      },
      48,
      48,
      -0.78,
    ),
  crayon: (g) => {
    part(
      g,
      (f) => {
        f.curve([-34, 20], [-18, -4], [-4, 18], 4, '#ff5c8a');
        f.curve([-4, 18], [8, 34], [18, 10], 4, '#ff5c8a');
      },
      48,
      50,
    );
    part(
      g,
      (f) => {
        f.poly(
          [
            [-14, -8],
            [20, -8],
            [20, 8],
            [-14, 8],
          ],
          '#7b5cff',
        );
        f.poly(
          [
            [-6, -8],
            [10, -8],
            [10, 8],
            [-6, 8],
          ],
          '#fff',
          1.6,
        );
        f.line(
          [
            [-2, -3],
            [6, -3],
          ],
          1.2,
        );
        f.line(
          [
            [-2, 2],
            [6, 2],
          ],
          1.2,
        );
        f.poly(
          [
            [-14, -8],
            [-26, -4],
            [-26, 4],
            [-14, 8],
          ],
          '#7b5cff',
        );
      },
      58,
      36,
      -0.8,
    );
  },
  rail: (g) =>
    part(
      g,
      (f) => {
        for (let x = -30; x <= 30; x += 12)
          f.line(
            [
              [x, -13],
              [x, 13],
            ],
            4.5,
            '#a07a5a',
          );
        f.line(
          [
            [-38, -6],
            [38, -6],
          ],
          3.2,
        );
        f.line(
          [
            [-38, 6],
            [38, 6],
          ],
          3.2,
        );
      },
      48,
      48,
      -0.6,
    ),
  wave: (g) =>
    part(
      g,
      (f) => {
        const c = '#2f80ed';
        f.curve([-36, 6], [-27, -14], [-18, 6], 5, c);
        f.curve([-18, 6], [-9, 26], [0, 6], 5, c);
        f.curve([0, 6], [9, -14], [18, 6], 5, c);
        f.curve([18, 6], [27, 26], [36, 6], 5, c);
        f.circ(-22, -22, 4, 'rgba(160,215,255,.5)', 1.6);
        f.circ(-12, -30, 2.6, 'rgba(160,215,255,.5)', 1.4);
      },
      48,
      50,
    ),
  vine: (g) =>
    part(
      g,
      (f) => {
        const c = '#4f9a55';
        f.curve([-26, 30], [-22, -2], [0, -2], 4, c);
        f.curve([0, -2], [24, -2], [20, -24], 4, c);
        f.ell(-15, 10, 9, 4.5, -0.9, '#72c06b', 1.8);
        f.ell(8, 6, 9, 4.5, 0.5, '#72c06b', 1.8);
        f.ell(-8, -10, 8, 4, -2.4, '#72c06b', 1.8);
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * TAU;
          f.ell(20 + Math.cos(a) * 6, -28 + Math.sin(a) * 6, 5, 4, a, '#ff8fb1', 1.4);
        }
        f.circ(20, -28, 3.2, '#ffd24a', 1.2);
      },
      48,
      50,
    ),
  sparkle: (g) =>
    part(
      g,
      (f) => {
        f.star(-6, 6, 26, 8, 4, '#ffd24a');
        f.star(22, -20, 11, 3.5, 4, '#fff3a8', 1.8);
        f.star(24, 22, 7, 2.4, 4, '#ffb3c8', 1.6);
        f.dot(-3, 4, 1.6);
        f.dot(-9, 4, 1.6);
      },
      48,
      48,
    ),
  palette: (g) =>
    part(
      g,
      (f) => {
        f.shape('#f6d9b5', 2.4, [
          'M',
          -34,
          2,
          'Q',
          -34,
          -30,
          2,
          -30,
          'Q',
          36,
          -30,
          35,
          -2,
          'Q',
          34,
          13,
          18,
          10,
          'Q',
          6,
          8,
          8,
          20,
          'Q',
          8,
          32,
          -10,
          30,
          'Q',
          -34,
          28,
          -34,
          2,
          'Z',
        ]);
        f.circ(-12, 14, 5.5, '#fff', 2);
        [
          [-20, -8, '#ff5c8a'],
          [-4, -18, '#f2b705'],
          [13, -17, '#16b5a3'],
          [24, -3, '#2f80ed'],
          [-22, 6, '#7b5cff'],
        ].forEach(([x, y, c]) => f.circ(x, y, 5.5, c, 1.6));
      },
      48,
      48,
    ),
  apple: (g) =>
    part(
      g,
      (f) => {
        f.line(
          [
            [0, -18],
            [3, -30],
          ],
          3,
        );
        f.ell(12, -27, 9, 4.5, -0.5, '#7cc47f');
        f.circ(0, 4, 24, '#ff6b6b');
        f.ell(-9, -6, 5, 3, -0.6, 'rgba(255,255,255,.85)', 1, true);
      },
      48,
      50,
    ),
  ball: (g) =>
    part(
      g,
      (f) => {
        f.circ(0, 0, 30, '#fff', 2.4, true);
        f.wedge(30, 0, TAU / 6, '#ff5c8a');
        f.wedge(30, TAU / 3, TAU / 3 + TAU / 6, '#f2b705');
        f.wedge(30, (TAU * 2) / 3, (TAU * 2) / 3 + TAU / 6, '#16b5a3');
        f.circ(0, 0, 30, null, 2.6);
        f.circ(0, 0, 6, '#fff', 1.6);
      },
      48,
      48,
    ),
  egg: (g) =>
    part(
      g,
      (f) => {
        f.ell(0, 3, 23, 29, 0, '#fff8e6');
        [
          [-8, -8, 4],
          [9, 1, 4.5],
          [-3, 15, 3.5],
          [9, -15, 3],
        ].forEach(([x, y, r]) => f.dot(x, y, r, '#9ccf8a'));
      },
      48,
      48,
    ),
  rock: (g) =>
    part(
      g,
      (f) => {
        f.poly(
          [
            [-30, 14],
            [-26, -8],
            [-10, -24],
            [12, -22],
            [28, -6],
            [32, 14],
            [14, 26],
            [-14, 26],
          ],
          '#9a93a8',
        );
        f.line(
          [
            [-8, -6],
            [4, 2],
            [2, 14],
          ],
          1.8,
        );
        f.ell(-12, -12, 6, 3, -0.6, 'rgba(255,255,255,.5)', 1, true);
      },
      48,
      50,
    ),
  volcano: (g) =>
    part(
      g,
      (f) => {
        f.circ(-2, -28, 7, '#e8e4f0', 1.8);
        f.circ(10, -35, 9, '#e8e4f0', 1.8);
        f.poly(
          [
            [-38, 30],
            [-11, -14],
            [11, -14],
            [38, 30],
          ],
          '#c99a86',
        );
        f.poly(
          [
            [-11, -14],
            [11, -14],
            [7, 2],
            [3, -4],
            [-1, 8],
            [-6, -2],
            [-8, 4],
          ],
          '#e4604a',
          1.8,
        );
        f.dot(-16, -22, 3, '#ff7a2e');
        f.dot(18, -20, 2.6, '#ffb347');
      },
      48,
      50,
    ),
  car: (g) =>
    part(
      g,
      (f) => {
        f.shape('#ff5c8a', 2.4, [
          'M',
          -36,
          10,
          'L',
          -36,
          -2,
          'Q',
          -35,
          -7,
          -27,
          -7,
          'L',
          -17,
          -7,
          'L',
          -9,
          -19,
          'L',
          13,
          -19,
          'L',
          23,
          -7,
          'L',
          31,
          -6,
          'Q',
          37,
          -5,
          37,
          4,
          'L',
          37,
          10,
          'Z',
        ]);
        f.poly(
          [
            [-13, -8],
            [-7, -16],
            [1, -16],
            [1, -8],
          ],
          '#e8f4ff',
          1.4,
        );
        f.poly(
          [
            [5, -8],
            [5, -16],
            [11, -16],
            [18, -8],
          ],
          '#e8f4ff',
          1.4,
        );
        f.circ(-21, 11, 8, '#34324a');
        f.circ(21, 11, 8, '#34324a');
        f.dot(-21, 11, 3, '#e9e6f5');
        f.dot(21, 11, 3, '#e9e6f5');
        f.dot(33, 1, 2.5, '#fff3a8');
      },
      48,
      50,
    ),
  plane: (g) =>
    part(
      g,
      (f) => {
        f.poly(
          [
            [-4, -2],
            [6, -2],
            [-6, -18],
            [-14, -18],
          ],
          '#8fb8f5',
          2,
        );
        f.poly(
          [
            [-28, -4],
            [-20, -4],
            [-30, -22],
            [-37, -22],
          ],
          '#2f80ed',
          2,
        );
        f.ell(0, 0, 36, 9.5, 0, '#2f80ed');
        for (let i = 0; i < 5; i++) f.dot(-15 + i * 7, -2, 2, '#e8f4ff');
        f.ell(27, -2.5, 5, 3, -0.3, '#e8f4ff', 1, true);
        f.poly(
          [
            [-6, 2],
            [8, 2],
            [-8, 24],
            [-18, 24],
          ],
          '#2465c2',
          2,
        );
      },
      48,
      50,
      -0.28,
    ),
  balloon: (g) =>
    part(
      g,
      (f) => {
        const r = 24,
          c = '#ff5c8a';
        f.line(
          [
            [-r * 0.55, r * 0.72 - 8],
            [-r * 0.28, r * 1.35 - 8],
          ],
          1.6,
        );
        f.line(
          [
            [r * 0.55, r * 0.72 - 8],
            [r * 0.28, r * 1.35 - 8],
          ],
          1.6,
        );
        f.poly(
          [
            [-r * 0.32, r * 1.32 - 8],
            [r * 0.32, r * 1.32 - 8],
            [r * 0.26, r * 1.62 - 8],
            [-r * 0.26, r * 1.62 - 8],
          ],
          '#c98a4a',
          1.8,
        );
        f.shape(c, 2.4, [
          'M',
          0,
          -r - 8,
          'Q',
          r * 1.15,
          -r - 8,
          r * 0.9,
          r * 0.1 - 8,
          'Q',
          r * 0.7,
          r * 0.6 - 8,
          r * 0.35,
          r * 0.8 - 8,
          'L',
          -r * 0.35,
          r * 0.8 - 8,
          'Q',
          -r * 0.7,
          r * 0.6 - 8,
          -r * 0.9,
          r * 0.1 - 8,
          'Q',
          -r * 1.15,
          -r - 8,
          0,
          -r - 8,
          'Z',
        ]);
        f.shape('#ffd1e0', 1.4, [
          'M',
          0,
          -r - 8,
          'Q',
          r * 0.45,
          -r * 0.3 - 8,
          r * 0.15,
          r * 0.8 - 8,
          'L',
          -r * 0.15,
          r * 0.8 - 8,
          'Q',
          -r * 0.45,
          -r * 0.3 - 8,
          0,
          -r - 8,
          'Z',
        ]);
      },
      48,
      48,
    ),
  bubble: (g) =>
    part(
      g,
      (f) => {
        f.circ(-6, 6, 22, 'rgba(160,215,255,.4)');
        f.ell(-14, -3, 5, 3, -0.7, '#fff', 1, true);
        f.circ(20, -16, 9, 'rgba(160,215,255,.4)', 2);
        f.circ(22, 16, 6, 'rgba(160,215,255,.4)', 1.8);
      },
      48,
      48,
    ),
  food: (g) =>
    part(
      g,
      (f) => {
        f.poly(
          [
            [-17, -6],
            [17, -6],
            [14, 30],
            [-14, 30],
          ],
          '#ffd27a',
        );
        f.poly(
          [
            [-19, -15],
            [19, -15],
            [19, -6],
            [-19, -6],
          ],
          '#ff7a2e',
        );
        f.circ(0, 12, 8, '#fff', 1.6);
        f.dot(-2, 12, 1.4);
        f.ell(-8, -25, 3.5, 2.2, 0.3, '#f2b705', 1.2);
        f.ell(4, -30, 3.5, 2.2, -0.4, '#ffb347', 1.2);
        f.ell(12, -23, 3.5, 2.2, 0.6, '#f2b705', 1.2);
      },
      48,
      50,
    ),
  seed: (g) =>
    part(
      g,
      (f) => {
        f.curve([0, 8], [-2, -6], [0, -16], 3.2, '#4f9a55');
        f.ell(-10, -20, 10, 5, 0.5, '#7cc47f');
        f.ell(10, -22, 10, 5, -0.5, '#7cc47f');
        f.ell(0, 18, 11, 13, 0, '#9a6a3a');
        f.ell(-3, 13, 3, 6, 0, '#c99a62', 1, true);
      },
      48,
      48,
    ),
  rain: (g) =>
    part(
      g,
      (f) => {
        drop(f, -16, 24, '#6fa8ff');
        drop(f, 0, 30, '#6fa8ff');
        drop(f, 16, 24, '#6fa8ff');
        f.shape('#fff', 2.4, [
          'M',
          -30,
          10,
          'Q',
          -40,
          -6,
          -22,
          -10,
          'Q',
          -18,
          -28,
          2,
          -24,
          'Q',
          16,
          -34,
          27,
          -16,
          'Q',
          42,
          -10,
          32,
          10,
          'Z',
        ]);
        f.dot(-8, -4, 2.2);
        f.dot(8, -4, 2.2);
        f.curve([-4, 2], [0, 6], [4, 2], 1.6);
        f.dot(-16, 1, 3, 'rgba(255,140,170,.55)');
        f.dot(16, 1, 3, 'rgba(255,140,170,.55)');
      },
      48,
      44,
    ),
  wind: (g) =>
    part(
      g,
      (f) => {
        const c = '#16b5a3';
        f.curve([-34, -12], [0, -20], [16, -12], 4.5, c);
        f.curve([16, -12], [30, -6], [22, 2], 4.5, c);
        f.curve([22, 2], [14, 6], [12, -2], 4.5, c);
        f.curve([-30, 4], [4, 0], [28, 8], 4.5, c);
        f.curve([-24, 18], [0, 22], [12, 18], 4.5, c);
        f.ell(26, 26, 8, 4, -0.6, '#8cc97a');
      },
      48,
      48,
    ),
  planet: (g) =>
    part(
      g,
      (f) => {
        f.arcE(0, 0, 40, 12, -0.35, Math.PI, TAU, 5, '#ffd24a');
        f.circ(0, 0, 23, '#ff9f6b');
        f.dot(-9, -9, 4, '#f5875a');
        f.dot(10, 8, 3, '#f5875a');
        f.dot(-6, 2, 1.8);
        f.dot(6, 2, 1.8);
        f.curve([-3, 7], [0, 10], [3, 7], 1.4);
        f.arcE(0, 0, 40, 12, -0.35, 0, Math.PI, 5, '#ffd24a');
      },
      48,
      48,
    ),
  star: (g) =>
    part(
      g,
      (f) => {
        f.star(0, 2, 32, 14, 5, '#ffd24a');
        f.dot(-5, 2, 2);
        f.dot(5, 2, 2);
        f.curve([-3, 8], [0, 11], [3, 8], 1.4);
      },
      48,
      48,
    ),
  bean: (g) =>
    part(
      g,
      (f) => {
        [
          [-14, 10, -0.3],
          [13, 12, 0.35],
          [0, -10, 0],
        ].forEach(([x, y, r]) => {
          f.ell(x, y, 13, 10, r, '#f2c14e');
          f.ell(x - 4, y - 4, 4, 2.4, r - 0.5, 'rgba(255,255,255,.85)', 1, true);
        });
      },
      48,
      48,
    ),
  ladder: (g) =>
    part(
      g,
      (f) => {
        f.line(
          [
            [-12, -36],
            [-12, 36],
          ],
          3.4,
        );
        f.line(
          [
            [12, -36],
            [12, 36],
          ],
          3.4,
        );
        for (let y = -26; y <= 28; y += 13)
          f.line(
            [
              [-12, y],
              [12, y],
            ],
            3,
          );
      },
      48,
      48,
      0.12,
    ),
  train: (g) =>
    part(
      g,
      (f) => {
        f.shape('#2f80ed', 2.4, [
          'M',
          -34,
          16,
          'L',
          -34,
          -16,
          'Q',
          -34,
          -24,
          -26,
          -24,
          'L',
          18,
          -24,
          'Q',
          36,
          -24,
          36,
          -4,
          'L',
          36,
          16,
          'Z',
        ]);
        f.poly(
          [
            [-34, 2],
            [36, 2],
            [36, 7],
            [-34, 7],
          ],
          '#fff',
          1,
          true,
        );
        for (let i = 0; i < 3; i++)
          f.poly(
            [
              [-28 + i * 14, -17],
              [-18 + i * 14, -17],
              [-18 + i * 14, -6],
              [-28 + i * 14, -6],
            ],
            '#e8f4ff',
            1.6,
          );
        f.poly(
          [
            [16, -17],
            [28, -17],
            [31, -6],
            [16, -6],
          ],
          '#e8f4ff',
          1.6,
        );
        f.circ(-20, 18, 7, '#34324a');
        f.circ(20, 18, 7, '#34324a');
        f.dot(33, 10, 2.4, '#fff3a8');
      },
      48,
      46,
    ),
  beads: (g) => {
    drawBead(g, 30, 62, 1, 1, 0.78, 1);
    drawBead(g, 56, 66, 1, 1, 0.78, 1);
    drawBead(g, 42, 42, 1, 1, 0.78, 1);
    drawBead(g, 64, 36, 10, 1, 0.92, 1);
  },
  bead1: (g) => drawBead(g, 48, 48, 1, 1, 1.6, 1),
  bead10: (g) => drawBead(g, 48, 48, 10, 1, 1.32, 1),
  bowl: (g) => {
    g.lineCap = 'round';
    const arc = () => {
      g.beginPath();
      g.ellipse(48, 42, 36, 30, 0, 0, Math.PI);
    };
    arc();
    g.strokeStyle = 'rgba(43,39,69,.35)';
    g.lineWidth = 11;
    g.stroke();
    arc();
    g.strokeStyle = '#8fd0ea';
    g.lineWidth = 8;
    g.stroke();
    arc();
    g.strokeStyle = '#fff';
    g.lineWidth = 2.5;
    g.stroke();
    part(
      g,
      (f) => {
        f.star(0, 0, 9, 3, 4, '#fff3a8', 1.6);
      },
      70,
      26,
    );
    part(
      g,
      (f) => {
        f.star(0, 0, 6, 2, 4, '#fff3a8', 1.4);
      },
      30,
      20,
    );
  },
  marble: (g) =>
    part(
      g,
      (f) => {
        f.circ(0, 0, 28, rgba('#2f80ed', 0.82));
        f.curve([-20, 4], [0, -26], [18, 8], 4, '#bfe3ff');
        f.ell(-10, -12, 8, 4.5, -0.6, 'rgba(255,255,255,.9)', 1, true);
        f.circ(22, 22, 9, rgba('#ff5c8a', 0.85), 1.8);
      },
      44,
      44,
    ),
  bell: (g) => part(g, (f) => FIG.bell(f, { r: 26 }), 48, 50),
  cup: (g) =>
    part(
      g,
      (f) => {
        f.shape('#ffe08a', 2.4, ['M', -26, -20, 'L', -26, 2, 'Q', -26, 26, 0, 26, 'Q', 26, 26, 26, 2, 'L', 26, -20, 'Z']);
        f.star(0, 2, 11, 4.5, 5, '#ff5c8a', 1.6);
        f.circ(-12, -26, 6, rgba('#2f80ed', 0.85), 1.6);
      },
      48,
      50,
    ),
  note: (g) =>
    part(
      g,
      (f) => {
        f.ell(-8, 18, 10, 7.5, -0.4, '#7b5cff');
        f.line(
          [
            [1, 15],
            [1, -26],
          ],
          3.4,
        );
        f.curve([1, -26], [20, -18], [16, -2], 3.4);
      },
      44,
      48,
    ),
  notes: (g) =>
    part(
      g,
      (f) => {
        f.circ(-16, 12, 11, '#ff5c8a');
        f.circ(8, 18, 11, '#2f80ed');
        f.circ(14, -12, 11, '#f2b705');
        f.ell(-19, 8, 3, 2, -0.5, 'rgba(255,255,255,.85)', 1, true);
      },
      48,
      48,
    ),
  dropper: (g) =>
    part(
      g,
      (f) => {
        f.poly(
          [
            [-26, -24],
            [26, -24],
            [10, 6],
            [10, 20],
            [-10, 20],
            [-10, 6],
          ],
          '#c5d1e8',
        );
        f.circ(0, -6, 8, '#f2b705', 1.6);
        f.circ(0, 34, 6, '#ff5c8a', 1.6);
      },
      48,
      40,
    ),
  drum: (g) => part(g, (f) => FIG.drum(f, { r: 28 }), 48, 50),
  snowflake: (g) =>
    part(
      g,
      (f) => {
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU,
            c = Math.cos(a),
            sn = Math.sin(a);
          f.line(
            [
              [0, 0],
              [c * 30, sn * 30],
            ],
            3.4,
            '#6fa8ff',
          );
          f.line(
            [
              [c * 18, sn * 18],
              [c * 18 + Math.cos(a + 0.8) * 9, sn * 18 + Math.sin(a + 0.8) * 9],
            ],
            2.6,
            '#6fa8ff',
          );
          f.line(
            [
              [c * 18, sn * 18],
              [c * 18 + Math.cos(a - 0.8) * 9, sn * 18 + Math.sin(a - 0.8) * 9],
            ],
            2.6,
            '#6fa8ff',
          );
        }
        f.circ(0, 0, 5, '#fff', 2);
      },
      48,
      48,
    ),
  snowball: (g) =>
    part(
      g,
      (f) => {
        f.circ(0, 0, 28, '#fbfdff');
        f.dot(-9, 8, 3.5, 'rgba(150,190,230,.6)');
        f.dot(10, -4, 3, 'rgba(150,190,230,.6)');
        f.dot(2, 16, 2.6, 'rgba(150,190,230,.6)');
      },
      48,
      48,
    ),
  snowman: (g) => part(g, (f) => FIG.snowman(f, { r: 17 }), 48, 74),
  candy: (g) => part(g, (f) => FIG.candy(f, { r: 20, c: '#ff5c8a', t: 'wrap' }), 48, 48),
  donut: (g) => part(g, (f) => FIG.donut(f, { r: 30, c: '#ff8fb1' }), 48, 48),
  clock: (g) =>
    part(
      g,
      (f) => {
        f.circ(0, 0, 32, '#fffdf6', 3);
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * TAU;
          f.line(
            [
              [Math.cos(a) * 25, Math.sin(a) * 25],
              [Math.cos(a) * 29, Math.sin(a) * 29],
            ],
            i % 3 ? 1.6 : 2.6,
          );
        }
        f.line(
          [
            [0, 0],
            [0, -22],
          ],
          3,
          '#2f80ed',
        );
        f.line(
          [
            [0, 0],
            [14, 6],
          ],
          4,
        );
        f.dot(0, 0, 3.2);
      },
      48,
      48,
    ),
  plus1: (g) => {
    part(
      g,
      (f) => {
        f.circ(0, 0, 28, '#fffdf6', 2.6);
        f.line(
          [
            [0, 0],
            [0, -18],
          ],
          3,
          '#2f80ed',
        );
        f.line(
          [
            [0, 0],
            [12, 4],
          ],
          3.4,
        );
      },
      40,
      50,
    );
    g.font = `900 30px ${FONT}`;
    g.textAlign = 'center';
    g.lineWidth = 6;
    g.strokeStyle = '#fff';
    g.strokeText('+1', 70, 30);
    g.fillStyle = '#ff7a2e';
    g.fillText('+1', 70, 30);
  },
  mins: (g) => {
    part(
      g,
      (f) => {
        f.circ(0, 0, 30, '#fffdf6', 2.6);
      },
      48,
      48,
    );
    g.font = `900 17px ${FONT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#2f80ed';
    [
      ['0', 48, 26],
      ['15', 70, 49],
      ['30', 48, 71],
      ['45', 26, 49],
    ].forEach(([t, x, y]) => g.fillText(t, x, y));
  },
  tri: (g) =>
    part(
      g,
      (f) =>
        f.poly(
          [
            [0, -30],
            [30, 24],
            [-30, 24],
          ],
          rgba('#ff7a2e', 0.35),
          3.4,
        ),
      48,
      50,
    ),
  sq: (g) =>
    part(
      g,
      (f) =>
        f.poly(
          [
            [-26, -26],
            [26, -26],
            [26, 26],
            [-26, 26],
          ],
          rgba('#2f80ed', 0.3),
          3.4,
        ),
      48,
      48,
    ),
  circ: (g) => part(g, (f) => f.circ(0, 0, 29, rgba('#16b5a3', 0.3), 3.4), 48, 48),
  shapes: (g) =>
    part(
      g,
      (f) => {
        f.poly(
          [
            [-16, -30],
            [4, 2],
            [-36, 2],
          ],
          rgba('#ff7a2e', 0.35),
          2.8,
        );
        f.poly(
          [
            [6, -12],
            [32, -12],
            [32, 14],
            [6, 14],
          ],
          rgba('#2f80ed', 0.3),
          2.8,
        );
        f.circ(-8, 22, 14, rgba('#16b5a3', 0.3), 2.8);
      },
      50,
      50,
    ),
  eraser: (g) =>
    part(
      g,
      (f) => {
        f.poly(
          [
            [-30, -12],
            [14, -12],
            [14, 14],
            [-30, 14],
          ],
          '#ff8fb1',
        );
        f.poly(
          [
            [2, -12],
            [30, -12],
            [30, 14],
            [2, 14],
          ],
          '#7cc3ff',
        );
        f.poly(
          [
            [-8, -12],
            [2, -12],
            [2, 14],
            [-8, 14],
          ],
          '#fff',
          2,
        );
        f.dot(-34, 22, 2.4, 'rgba(43,39,69,.35)');
        f.dot(-26, 26, 1.8, 'rgba(43,39,69,.35)');
        f.dot(-38, 30, 1.6, 'rgba(43,39,69,.35)');
      },
      50,
      46,
      -0.5,
    ),
  sun: (g) =>
    part(
      g,
      (f) => {
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU;
          f.line(
            [
              [Math.cos(a) * 24, Math.sin(a) * 24],
              [Math.cos(a) * 34, Math.sin(a) * 34],
            ],
            3.6,
            '#f2a900',
          );
        }
        f.circ(0, 0, 17, '#ffd24a');
        f.dot(-6, -2, 2);
        f.dot(6, -2, 2);
        f.curve([-5, 5], [0, 9], [5, 5], 1.6);
      },
      48,
      48,
    ),
  moon: (g) =>
    part(
      g,
      (f) => {
        f.shape('#ffe27a', 2.4, [
          'M',
          4,
          -30,
          'Q',
          -30,
          -26,
          -26,
          4,
          'Q',
          -20,
          30,
          12,
          28,
          'Q',
          22,
          26,
          28,
          18,
          'Q',
          -2,
          20,
          -6,
          -4,
          'Q',
          -8,
          -22,
          4,
          -30,
          'Z',
        ]);
        f.star(20, -16, 8, 3, 4, '#fff3a8', 1.6);
        f.star(26, 4, 5, 2, 4, '#fff3a8', 1.4);
        f.dot(-14, 0, 1.8);
        f.curve([-16, 8], [-12, 11], [-8, 8], 1.4);
      },
      48,
      48,
    ),
  wake: (g) =>
    part(
      g,
      (f) => {
        for (let i = 0; i < 5; i++) {
          const a = Math.PI + ((i + 1) / 6) * Math.PI;
          f.line(
            [
              [Math.cos(a) * 26, 10 + Math.sin(a) * 26],
              [Math.cos(a) * 36, 10 + Math.sin(a) * 36],
            ],
            3.4,
            '#f2a900',
          );
        }
        f.shape('#ffb347', 2.4, ['M', -20, 10, 'Q', -20, -12, 0, -12, 'Q', 20, -12, 20, 10, 'Z']);
        f.line(
          [
            [-38, 12],
            [38, 12],
          ],
          3.4,
        );
        f.line(
          [
            [-24, 22],
            [24, 22],
          ],
          2.4,
          '#8fbf77',
        );
      },
      48,
      50,
    ),
  meal: (g) =>
    part(
      g,
      (f) => {
        f.line(
          [
            [4, -30],
            [34, -8],
          ],
          3,
          '#c98a4a',
        );
        f.line(
          [
            [12, -34],
            [38, -16],
          ],
          3,
          '#c98a4a',
        );
        f.shape('#fffdf6', 2, ['M', -24, -2, 'Q', -22, -20, 0, -20, 'Q', 22, -20, 24, -2, 'Z']);
        f.shape('#fff', 2.4, ['M', -30, -2, 'L', 30, -2, 'Q', 28, 28, 0, 28, 'Q', -28, 28, -30, -2, 'Z']);
        f.line(
          [
            [-24, 10],
            [24, 10],
          ],
          2.6,
          '#ff8fb1',
        );
      },
      48,
      50,
    ),
  go: (g) =>
    part(
      g,
      (f) => {
        f.curve([-8, -26], [0, -38], [8, -26], 3);
        f.shape('#ff5c8a', 2.4, [
          'M',
          -22,
          -14,
          'Q',
          -22,
          -28,
          0,
          -28,
          'Q',
          22,
          -28,
          22,
          -14,
          'L',
          22,
          24,
          'Q',
          22,
          30,
          16,
          30,
          'L',
          -16,
          30,
          'Q',
          -22,
          30,
          -22,
          24,
          'Z',
        ]);
        f.shape('#ff8fb1', 2, ['M', -22, -12, 'Q', 0, -2, 22, -12, 'L', 22, 2, 'Q', 0, 12, -22, 2, 'Z']);
        f.dot(0, 6, 3.2, '#ffd24a');
      },
      48,
      48,
    ),
  home: (g) =>
    part(
      g,
      (f) => {
        f.poly(
          [
            [-24, -2],
            [24, -2],
            [24, 28],
            [-24, 28],
          ],
          '#fff3dc',
        );
        f.poly(
          [
            [-32, 0],
            [0, -28],
            [32, 0],
          ],
          '#ff8a8a',
        );
        f.poly(
          [
            [-7, 10],
            [7, 10],
            [7, 28],
            [-7, 28],
          ],
          '#c98a4a',
          1.8,
        );
        f.poly(
          [
            [12, 5],
            [20, 5],
            [20, 13],
            [12, 13],
          ],
          '#9fd3ff',
          1.6,
        );
      },
      48,
      50,
    ),
  bath: (g) =>
    part(
      g,
      (f) => {
        f.circ(-12, -8, 7, 'rgba(160,215,255,.6)', 1.8);
        f.circ(4, -16, 9, 'rgba(160,215,255,.6)', 1.8);
        f.circ(18, -6, 6, 'rgba(160,215,255,.6)', 1.8);
        f.shape('#fff', 2.4, ['M', -34, 0, 'L', 34, 0, 'Q', 32, 24, 14, 24, 'L', -14, 24, 'Q', -32, 24, -34, 0, 'Z']);
        f.line(
          [
            [-30, 5],
            [30, 5],
          ],
          3,
          '#6fa8ff',
        );
        f.line(
          [
            [-18, 25],
            [-21, 32],
          ],
          3,
        );
        f.line(
          [
            [18, 25],
            [21, 32],
          ],
          3,
        );
      },
      48,
      48,
    ),
  tulip: (g) =>
    part(
      g,
      (f) => {
        f.curve([0, 36], [2, 12], [0, -6], 3.4, '#4f9a55');
        f.ell(-10, 20, 11, 4.5, -0.9, '#72c06b');
        f.ell(10, 14, 10, 4, 0.8, '#72c06b');
        f.ell(-9, -14, 9, 15, -0.3, '#e84a7a');
        f.ell(9, -14, 9, 15, 0.3, '#e84a7a');
        f.ell(0, -16, 9, 17, 0, '#ff8fb1');
      },
      48,
      44,
    ),
};
export function iconCanvas(name) {
  if (iconCache['c:' + name]) return iconCache['c:' + name];
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  (ICONS[name] || ICONS.star)(c.getContext('2d'));
  return (iconCache['c:' + name] = c);
}
function iconImg(name) {
  if (iconCache['i:' + name]) return iconCache['i:' + name];
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const g = c.getContext('2d');
  (ICONS[name] || ICONS.star)(g);
  return (iconCache['i:' + name] = c.toDataURL());
}
export const iconHTML = (fig, ic) => `<span class="ic" aria-hidden="true"><img alt="" src="${fig ? figIcon(fig) : iconImg(ic)}"></span>`;
