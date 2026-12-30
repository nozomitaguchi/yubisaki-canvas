// Tool buttons and the colour palette.
import { TAU } from '../core/util.js';
import { WHITE, UIPAL, POWER, POWER_NAME } from '../core/palette.js';
import { color, setColor, world, assignTool, tool } from '../core/state.js';
import { ensureAudio, tone, PENTA, sfx, PENTA2 } from '../core/audio.js';
import { INST } from '../worlds/music.js';
import { iconHTML } from './icons.js';
import { toolsEl, palEl, dockEl } from './dom.js';
import { openDrawer } from './drawer.js';

export function setTool(id) {
  assignTool(id);
  [...toolsEl.querySelectorAll('.tool[data-tool]')].forEach((c) => c.setAttribute('aria-pressed', c.dataset.tool === tool));
}
export function buildTools() {
  toolsEl.innerHTML = '';
  dockEl.classList.toggle('bare', !!world.bare); /* まるまる: only the bead buttons, nothing else to get in the way */
  const base = {
    pen: { id: 'pen', ic: world.penIc, label: world.penLabel },
    paint: { id: 'paint', ic: 'palette', label: 'いろ' },
    erase: { id: 'erase', ic: 'eraser', label: 'けしごむ' },
  };
  const list = [...(world.bare ? world.bareTools || [] : ['pen', 'paint', 'erase']).map((k) => base[k]), ...world.stamps];
  for (const t of list) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tool';
    b.id = 't-' + t.id;
    if (!t.act) {
      b.dataset.tool = t.id;
      b.setAttribute('aria-pressed', t.id === tool);
    }
    b.setAttribute('aria-label', t.label);
    b.innerHTML = iconHTML(t.fig, t.ic);
    b.addEventListener('click', () => {
      ensureAudio();
      if (t.act) {
        world.onStamp(t.id);
        b.classList.remove('bump');
        void b.offsetWidth;
        b.classList.add('bump');
        return;
      }
      setTool(t.id);
      sfx.plip();
    }); /* act: a button that just does its thing */
    toolsEl.appendChild(b);
  }
  if (world.bare) return;
  const own = document.createElement('button');
  own.type = 'button';
  own.className = 'tool own';
  own.id = 't-own';
  own.setAttribute('aria-label', 'おえかき');
  own.innerHTML = iconHTML(null, 'crayon');
  own.addEventListener('click', openDrawer);
  toolsEl.appendChild(own);
}
/* tiny pictures on each colour that show what the line does (no words) */
function powerGlyph(pw) {
  if (pw === 'normal') return null;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.strokeStyle = '#fff';
  g.fillStyle = '#fff';
  g.lineWidth = 6;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  if (pw === 'float') {
    g.beginPath();
    g.moveTo(32, 50);
    g.lineTo(32, 16);
    g.moveTo(20, 28);
    g.lineTo(32, 16);
    g.lineTo(44, 28);
    g.stroke();
  } else if (pw === 'slide') {
    g.beginPath();
    g.moveTo(10, 18);
    g.quadraticCurveTo(30, 22, 54, 50);
    g.stroke();
    g.beginPath();
    g.arc(22, 10, 6, 0, TAU);
    g.fill();
  } else if (pw === 'flow') {
    g.beginPath();
    g.moveTo(12, 18);
    g.lineTo(28, 32);
    g.lineTo(12, 46);
    g.moveTo(34, 18);
    g.lineTo(50, 32);
    g.lineTo(34, 46);
    g.stroke();
  } else if (pw === 'bounce') {
    g.beginPath();
    g.moveTo(10, 52);
    g.lineTo(54, 52);
    g.stroke();
    g.beginPath();
    g.moveTo(14, 46);
    g.quadraticCurveTo(32, 2, 50, 46);
    g.lineWidth = 4;
    g.setLineDash([2, 8]);
    g.stroke();
    g.setLineDash([]);
    g.beginPath();
    g.arc(32, 18, 6, 0, TAU);
    g.fill();
  } else if (pw === 'flower') {
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU - Math.PI / 2;
      g.beginPath();
      g.arc(32 + Math.cos(a) * 12, 32 + Math.sin(a) * 12, 8, 0, TAU);
      g.fill();
    }
    g.beginPath();
    g.arc(32, 32, 6, 0, TAU);
    g.fillStyle = '#ffd24a';
    g.fill();
  } else if (pw === 'zap') {
    g.beginPath();
    g.moveTo(36, 6);
    g.lineTo(16, 36);
    g.lineTo(30, 36);
    g.lineTo(26, 58);
    g.lineTo(48, 26);
    g.lineTo(34, 26);
    g.closePath();
    g.fill();
  }
  return c.toDataURL();
}
export function buildPalette() {
  palEl.innerHTML = '';
  UIPAL.forEach((c, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sw' + (c === WHITE ? ' white' : '');
    b.id = 'c-' + i;
    b.style.setProperty('--c', c);
    {
      const gl = powerGlyph(POWER[c]);
      if (gl) b.style.setProperty('--g', `url(${gl})`);
    }
    b.setAttribute('aria-label', POWER_NAME[POWER[c]]);
    b.title = POWER_NAME[POWER[c]];
    b.setAttribute('aria-pressed', c === color);
    b.addEventListener('click', () => {
      ensureAudio();
      setColor(c);
      if (tool !== 'pen' && tool !== 'paint' && document.getElementById('t-pen')) setTool('pen');
      /* a colour is a kind of line, so go back to drawing */ document.documentElement.style.setProperty(
        '--cur',
        c === WHITE ? '#8f86b8' : c,
      );
      [...palEl.children].forEach((x) => x.setAttribute('aria-pressed', x === b));
      if (world.id === 'music') INST[c][1](PENTA2[5]);
      else tone(PENTA[i + 1], 0.3, 'triangle', 0.06);
    });
    palEl.appendChild(b);
  });
  document.documentElement.style.setProperty('--cur', color === WHITE ? '#8f86b8' : color);
}
export function shake(el) {
  if (!el) return;
  el.classList.remove('shake');
  void el.offsetWidth;
  el.classList.add('shake');
  sfx.thud();
}
