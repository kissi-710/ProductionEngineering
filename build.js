// src/ の HTML・CSS・JS を1つの HTML にまとめる。使い方: node build.js
'use strict';
const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, 'src');
const OUT = path.join(__dirname, 'dist', '生産工学計算問題ジェネレータ.html');

// 改行は LF にそろえ、BOM は取り除く
const read = name => fs.readFileSync(path.join(SRC, name), 'utf8').replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');

// 中身に閉じタグがあると、埋め込んだ HTML がそこで切れる
const inline = (tag, name) => {
  let body = read(name);
  if (new RegExp('</' + tag, 'i').test(body)) throw new Error(`${name} に </${tag} が含まれています。<\\/${tag} と書いてください。`);
  if (!body.endsWith('\n')) body += '\n';
  return `<${tag}>\n${body}</${tag}>`;
};

let count = 0;
const html = read('index.html')
  .replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, name) => (count++, inline('style', name)))
  .replace(/<script src="([^"]+)"><\/script>/g, (_, name) => (count++, inline('script', name)));

if (/<link[^>]+stylesheet|<script[^>]+src=/i.test(html)) {
  throw new Error('埋め込めていないタグがあります。index.html の書き方を README に合わせてください。');
}

fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, html);
console.log(`${count} 個のファイルを埋め込みました: ${path.relative(__dirname, OUT)} (${Buffer.byteLength(html)} バイト)`);
