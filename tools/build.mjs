#!/usr/bin/env node
// index.html をつくる。src/ のモジュールと src/style.css を dev.html に埋め込んで、1ファイルで動く形にする。
//   node tools/build.mjs          index.html を書き出す
//   node tools/build.mjs --check  index.html が src/ と合っているかだけ確かめる（合っていなければ終了コード 1）
// 依存ライブラリなし。モジュールはブラウザが読む順（import を上から深さ優先）に並べ、import / export を外して
// ひとつの関数スコープに入れる。そのため、トップレベルの名前は全モジュールで重ならないようにする。
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const fail = (msg) => {
  console.error('build: ' + msg);
  process.exit(1);
};

const IMPORT = /^import\s+(?:\{([^}]*)\}\s+from\s+)?'([^']+)';?[ \t]*\n?/gm;
const EXPORT = /^export\s+(?=(?:async\s+)?function\b|class\b|const\b|let\b|var\b)/gm;

function bundle(entry) {
  const order = [],
    seen = new Set(),
    sources = new Map(),
    exportsOf = new Map(),
    wanted = [];
  (function visit(file, from) {
    if (seen.has(file)) return;
    seen.add(file);
    let code;
    try {
      code = read(file);
    } catch {
      fail(`${from} が読み込む ${file} が見つかりません`);
    }
    sources.set(file, code);
    exportsOf.set(
      file,
      new Set([...code.matchAll(/^export\s+(?:async\s+)?(?:function\*?|class|const|let|var)\s+([\w$]+)/gm)].map((m) => m[1])),
    );
    for (const m of code.matchAll(IMPORT)) {
      const dep = path.posix.join(path.posix.dirname(file), m[2]);
      if (m[1])
        wanted.push([
          file,
          dep,
          m[1]
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        ]);
      visit(dep, file);
    }
    order.push(file);
  })(entry, 'dev.html');

  for (const [file, dep, names] of wanted)
    for (const n of names) {
      if (/\sas\s/.test(n)) fail(`${file}: 「import { a as b }」は使えません（${n}）`);
      if (!exportsOf.get(dep).has(n)) fail(`${file}: ${dep} は ${n} を export していません`);
    }

  let out = '',
    fnSeen = new Map();
  for (const file of order) {
    let code = sources.get(file).replace(IMPORT, '');
    if (/^\s*import[\s{*'"(]/m.test(code)) fail(`${file}: この形の import には対応していません（import { 名前 } from '相対パス' だけ）`);
    if (/^export\s+(default\b|\{|\*)/m.test(code)) fail(`${file}: export default / export { } / export * は使えません`);
    code = code.replace(EXPORT, '');
    for (const m of code.matchAll(/^(?:async\s+)?function\*?\s+([\w$]+)/gm)) {
      if (fnSeen.has(m[1])) fail(`関数 ${m[1]} が ${fnSeen.get(m[1])} と ${file} の両方にあります`);
      fnSeen.set(m[1], file);
    }
    out += `\n/* ---- ${file} ---- */\n${code.trim()}\n`;
  }
  const js = `(() => {\n'use strict';\n${out}})();\n`;
  try {
    new vm.Script(js, { filename: 'bundle.js' });
  } catch (e) {
    fail(`まとめたスクリプトが構文エラーです（同じ名前が2つのモジュールにあるかもしれません）: ${e.message}`);
  }
  if (/<\/script/i.test(js)) fail('スクリプトの中に </script という文字列があります');
  return { js, order };
}

const dev = read('dev.html');
const CSS_TAG = '<link rel="stylesheet" href="src/style.css">';
const JS_TAG = '<script type="module" src="src/main.js"></script>';
if (!dev.includes(CSS_TAG) || !dev.includes(JS_TAG)) fail('dev.html に style.css か main.js の読み込みが見つかりません');
const { js, order } = bundle('src/main.js');
const css = read('src/style.css');
const html = dev
  .replace(
    '<!doctype html>',
    '<!doctype html>\n<!-- このファイルは生成物です。直すのは dev.html と src/ で、そのあと node tools/build.mjs を実行します。 -->',
  )
  .replace(CSS_TAG, () => `<style>\n${css.trimEnd()}\n</style>`)
  .replace(JS_TAG, () => `<script>\n${js}</script>`);

const target = path.join(root, 'index.html');
if (process.argv.includes('--check')) {
  const cur = fs.existsSync(target) ? fs.readFileSync(target, 'utf8') : '';
  if (cur !== html) fail('index.html が src/ と合っていません。node tools/build.mjs を実行してください');
  console.log('index.html は最新です');
} else {
  fs.writeFileSync(target, html);
  console.log(`index.html を書き出しました（${order.length} モジュール、${(html.length / 1024).toFixed(0)} KB）`);
}
