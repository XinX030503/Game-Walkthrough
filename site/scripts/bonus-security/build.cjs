'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { inspect } = require('./policy.cjs');
const hosts = require('./hosts.json');
const root = fs.existsSync('dist/client') ? 'dist/client' : 'dist';
const out = path.join(root, 'bonus-out');
const folder = path.join(root, 'bonus');
const pages = ['index.html', ...fs.readdirSync(folder, { withFileTypes: true })
  .filter(e => e.isDirectory()).map(e => e.name + '/index.html')];
const destinations = {};
const hashes = new Set();
let total = 0;

for (const page of pages) {
  const file = path.join(folder, page);
  const html = fs.readFileSync(file, 'utf8');
  const { links, scripts } = inspect(html, hosts, page);
  for (const script of scripts) {
    hashes.add("'sha256-" + createHash('sha256').update(script).digest('base64') + "'");
  }
  if (!links.length) continue;
  let cursor = 0;
  let guarded = '';
  for (const { startOffset, endOffset, id, url, name } of links.sort((a,b) => a.startOffset - b.startOffset)) {
    if (startOffset < cursor) throw new Error('重复外链 ' + page);
    destinations[id] = { name, url };
    guarded += html.slice(cursor, startOffset) + 'href="/bonus-out/#' + id + '"';
    cursor = endOffset;
  }
  total += links.length;
  guarded += html.slice(cursor);
  const head = guarded.indexOf('</head>');
  if (head < 0) throw new Error('缺少 head ' + page);
  const ui = '<link rel="stylesheet" href="/bonus-out/confirm.css"><script defer src="/bonus-out/confirm.js"></script>';
  fs.writeFileSync(file, guarded.slice(0, head) + ui + guarded.slice(head));
}
if (!total) throw new Error('未检测到特典外链，请核对输出目录。');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'links.json'), JSON.stringify(destinations));
for (const file of ['index.html', 'confirm.css', 'confirm.js']) {
  fs.copyFileSync(path.join(__dirname, file), path.join(out, file));
}
const headers = (route, scripts) => [
  route,
  '  Content-Security-Policy: base-uri \'none\'; object-src \'none\'; frame-ancestors \'none\'; form-action \'none\'; connect-src \'self\'; script-src \'self\' ' + scripts,
  '  Referrer-Policy: no-referrer',
  '  X-Content-Type-Options: nosniff',
  ''
].join('\n');
fs.appendFileSync(path.join(root, '_headers'), '\n' + headers('/bonus/*', [...hashes].join(' ')) + headers('/bonus-out/*', ''));
console.log('Checked', total, 'links across', pages.length, 'pages,', Object.keys(destinations).length, 'destinations.');
