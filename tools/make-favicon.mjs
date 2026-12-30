#!/usr/bin/env node
// favicon.ico をつくる。ブラウザのタブに出る小さなアイコン（16・32・48px）。
//   node tools/make-favicon.mjs
// ホーム画面用の icon-192.png などをそのまま縮めると、きりんの線が細すぎて見えなくなる。そこで、アプリと同じ
// 描き方（src/gfx/figures.js のきりん）で、線を少し太く、小さい大きさ向けに描き直す。きりんの絵や色を変えたら実行する。
// Playwright と Chrome が要る。Playwright は環境変数 PLAYWRIGHT_FROM のフォルダとこのフォルダから、Chrome は
// CHROME_PATH とよくある場所から探す。
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function loadPlaywright() {
  const places = [process.env.PLAYWRIGHT_FROM, root].filter(Boolean);
  for (const place of places) {
    try {
      return createRequire(path.join(place, 'package.json'))('playwright');
    } catch {
      // not there: try the next place
    }
  }
  console.error(`make-favicon: Playwright が ${places.join('、')} に見つかりません。PLAYWRIGHT_FROM で場所を指定してください`);
  process.exit(1);
}
const chromePath = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((candidate) => candidate && fs.existsSync(candidate));

// dev.html loads the modules from src/ as they are, which a browser only does over http.
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const server = http.createServer((request, response) => {
  const file = path.join(root, decodeURIComponent(new URL(request.url, 'http://localhost').pathname));
  if (!file.startsWith(root) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(response);
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

// Runs in the page. The same scene as the large icons: a sky, two circles, grass and the giraffe. `K` shrinks the
// giraffe and `SCALE` enlarges the drawing again, so the lines (whose width `K` leaves alone) come out bolder.
async function drawIcon(size) {
  const { Fig, renderFig } = await import('./src/gfx/fig.js');
  const { FIG } = await import('./src/gfx/figures.js');
  const K = 0.78;
  const SCALE = 1.25;
  // drawn four times as large and then reduced, for smooth edges
  const S = size * 4;
  const big = document.createElement('canvas');
  big.width = big.height = S;
  const g = big.getContext('2d');
  g.beginPath();
  g.roundRect(0, 0, S, S, S * 0.22);
  g.clip();
  const sky = g.createLinearGradient(0, 0, 0, S * 0.72);
  sky.addColorStop(0, '#eaeefd');
  sky.addColorStop(1, '#f6effa');
  g.fillStyle = sky;
  g.fillRect(0, 0, S, S);
  g.fillStyle = '#cec5fd';
  g.beginPath();
  g.arc(S * 0.24, S * 0.3, S * 0.13, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#bdd2f8';
  g.beginPath();
  g.arc(S * 0.8, S * 0.2, S * 0.1, 0, Math.PI * 2);
  g.fill();
  const grass = g.createLinearGradient(0, S * 0.72, 0, S);
  grass.addColorStop(0, '#b5dc9e');
  grass.addColorStop(1, '#a9d690');
  g.fillStyle = grass;
  g.fillRect(0, S * 0.72, S, S);
  const fig = new Fig(K);
  FIG.giraffe(fig, { k: K, ph: 0.6, t: 0, moving: false, air: false, puff: 0, accent: '#7b5cff' });
  renderFig(g, fig, S * 0.41, S * 0.93, 1, 0, (SCALE * S) / 96);

  const icon = document.createElement('canvas');
  icon.width = icon.height = size;
  const small = icon.getContext('2d');
  small.imageSmoothingQuality = 'high';
  small.drawImage(big, 0, 0, size, size);
  return icon.toDataURL('image/png');
}

// An .ico file that holds PNG pictures, which every current browser reads.
function packIco(pictures) {
  const header = Buffer.alloc(6 + 16 * pictures.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pictures.length, 4);
  let offset = header.length;
  pictures.forEach(({ size, png }, i) => {
    const entry = 6 + 16 * i;
    header.writeUInt8(size, entry);
    header.writeUInt8(size, entry + 1);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(png.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  });
  return Buffer.concat([header, ...pictures.map(({ png }) => png)]);
}

const { chromium } = loadPlaywright();
const browser = await chromium.launch({ executablePath: chromePath, headless: true });
const page = await browser.newPage();
await page.goto(`http://127.0.0.1:${server.address().port}/dev.html`, { waitUntil: 'load' });
const pictures = [];
for (const size of [16, 32, 48]) {
  const url = await page.evaluate(drawIcon, size);
  pictures.push({ size, png: Buffer.from(url.split(',')[1], 'base64') });
}
await browser.close();
server.close();

fs.writeFileSync(path.join(root, 'favicon.ico'), packIco(pictures));
console.log('favicon.ico を書き出しました（16・32・48px）');
