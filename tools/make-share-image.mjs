#!/usr/bin/env node
// ogp.jpg をつくる。SNS や LINE にリンクを貼ったときに出る画像（1200×630）で、README の先頭の絵にも使う。
//   node tools/make-share-image.mjs
// 作った index.html を実際に開き、3つの世界で「遊び方を見せる手」が描き終わったところを写して、
// タイトルの横に並べる。世界の見た目を変えたら実行する（手の動きに乱数があるので、写るものは毎回少し違う）。
// 画像を変えたら、dev.html の og:image と twitter:image の ?v= も変える。古い画像を覚えているサービスが取り直す。
// Playwright と Chrome が要る（tools/make-favicon.mjs と同じ）。フォントを読むのでネットワークも要る。
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// The worlds on the card, back to front, and how long each is left to play before it is pictured (ms).
const SHOTS = [
  { world: 'ride', wait: 5500 },
  { world: 'garden', wait: 5500 },
  { world: 'space', wait: 5500 },
];
const SHOT_SIZE = { width: 1000, height: 700 };

function loadPlaywright() {
  const places = [process.env.PLAYWRIGHT_FROM, root].filter(Boolean);
  for (const place of places) {
    try {
      return createRequire(path.join(place, 'package.json'))('playwright');
    } catch {
      // not there: try the next place
    }
  }
  console.error(`make-share-image: Playwright が ${places.join('、')} に見つかりません。PLAYWRIGHT_FROM で場所を指定してください`);
  process.exit(1);
}
const chromePath = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((candidate) => candidate && fs.existsSync(candidate));

const server = http.createServer((request, response) => {
  const { pathname } = new URL(request.url, 'http://localhost');
  const file = path.join(root, decodeURIComponent(pathname), pathname.endsWith('/') ? 'index.html' : '');
  if (!file.startsWith(root) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, { 'content-type': file.endsWith('.html') ? 'text/html; charset=utf-8' : 'application/octet-stream' });
  fs.createReadStream(file).pipe(response);
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

const dataUrl = (buffer, type) => `data:${type};base64,${buffer.toString('base64')}`;

const card = ({ icon, shots }) => `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Zen+Maru+Gothic:wght@700;900&display=block">
<style>
  *{box-sizing:border-box;margin:0}
  html,body{width:1200px;height:630px;overflow:hidden}
  body{position:relative;background:linear-gradient(180deg,#e8ecfd 0%,#f3effb 55%,#f8f1f6 100%);color:#2b2745;
    font-family:"Zen Maru Gothic",sans-serif}
  /* the two circles of the app's icon, large and faint */
  .sun{position:absolute;border-radius:50%}
  .sun.a{left:-90px;top:-120px;width:420px;height:420px;background:#cec5fd;opacity:.5}
  .sun.b{left:330px;top:420px;width:300px;height:300px;background:#bdd2f8;opacity:.45}
  .words{position:absolute;left:72px;top:0;height:630px;width:470px;display:flex;flex-direction:column;justify-content:center;padding-bottom:36px}
  .icon{width:92px;height:92px;border-radius:22px;box-shadow:0 10px 26px rgba(43,39,69,.16);margin-bottom:30px}
  h1{font-size:86px;line-height:1.14;font-weight:900;letter-spacing:.02em}
  p{margin-top:22px;font-size:30px;font-weight:700;letter-spacing:.04em;color:#5d577c}
  .shot{position:absolute;border-radius:22px;box-shadow:0 26px 60px rgba(43,39,69,.24),0 2px 6px rgba(43,39,69,.1);object-fit:cover}
  .shot.back1{left:556px;top:36px;width:400px;height:280px;transform:rotate(-5deg)}
  .shot.back2{left:770px;top:352px;width:400px;height:280px;transform:rotate(4deg)}
  .shot.front{left:676px;top:172px;width:470px;height:329px}
</style>
</head>
<body>
  <div class="sun a"></div><div class="sun b"></div>
  <div class="words">
    <img class="icon" src="${icon}" alt="">
    <h1>ゆびさき<br>キャンバス</h1>
    <p>指で描くと、世界が動き出す。</p>
  </div>
  <img class="shot back1" src="${shots[0]}" alt="">
  <img class="shot back2" src="${shots[1]}" alt="">
  <img class="shot front" src="${shots[2]}" alt="">
</body>
</html>`;

const { chromium } = loadPlaywright();
const browser = await chromium.launch({ executablePath: chromePath, headless: true });
const address = `http://127.0.0.1:${server.address().port}/`;

const shots = [];
for (const { world, wait } of SHOTS) {
  // a fresh visitor each time: the hand only shows a world's game the first time the world is opened
  const context = await browser.newContext({ viewport: SHOT_SIZE, deviceScaleFactor: 1.5 });
  const page = await context.newPage();
  await page.goto(`${address}#${world}`, { waitUntil: 'load' });
  await page.waitForTimeout(wait);
  shots.push(dataUrl(await page.screenshot({ type: 'png' }), 'image/png'));
  await context.close();
}

const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.setContent(card({ icon: dataUrl(fs.readFileSync(path.join(root, 'icon-192.png')), 'image/png'), shots }), {
  waitUntil: 'networkidle',
});
await page.evaluate(() =>
  Promise.all(
    ['900 86px "Zen Maru Gothic"', '700 30px "Zen Maru Gothic"'].map((font) =>
      document.fonts.load(font, 'ゆびさきキャンバス指で描くと、世界が動き出す。'),
    ),
  ),
);
await page.screenshot({ path: path.join(root, 'ogp.jpg'), type: 'jpeg', quality: 90 });
await browser.close();
server.close();
console.log('ogp.jpg を書き出しました（1200×630）');
