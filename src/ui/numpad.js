// Number pad of the counting world.
import { ensureAudio, sfx } from '../core/audio.js';
import { kz, pressNumber } from '../worlds/kazu.js';

export const numpadEl = document.getElementById('numpad');
export function setSign(sg) {
  kz.sign = sg;
  numpadEl.classList.toggle('minus', sg < 0);
  const b = document.getElementById('np-sign');
  if (b) b.textContent = sg < 0 ? '−' : '＋';
}
(function buildNumpad() {
  const sb = document.createElement('button');
  sb.type = 'button';
  sb.className = 'np-sign';
  sb.id = 'np-sign';
  sb.textContent = '＋';
  sb.setAttribute('aria-label', 'たす と ひく を きりかえる');
  sb.addEventListener('click', () => {
    ensureAudio();
    setSign(-kz.sign);
    sfx.plip();
  });
  numpadEl.appendChild(sb);
  for (let n = 1; n <= 10; n++) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'np-n' + (n === 10 ? ' ten' : '');
    b.id = 'np-' + n;
    b.textContent = n;
    b.addEventListener('click', () => {
      ensureAudio();
      pressNumber(n);
    });
    numpadEl.appendChild(b);
  }
})();
