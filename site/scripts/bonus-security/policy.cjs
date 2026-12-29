'use strict';
const { parse } = require('parse5');
const { createHash } = require('node:crypto');

// Only permit the guide's own navigation and same-directory image downloads.
const internal = /^(?:\/(?:bonus\/(?:[a-z0-9-]+\/(?:#(?:downloads|finder))?)?)?|#[\w-]*|(?:modules\/[\w-]+|[\w-]+-shop-bonus-long)\.(?:webp|png))$/;

function destination(raw, hosts) {
  if (!/^https:\/\/[a-z0-9.-]+(?=\/|$|[?#])/i.test(raw) || /[\x00-\x1f\x7f\\]/.test(raw)) {
    throw new Error('请使用 HTTPS 直链，禁止账号、端口、控制字符或其他协议');
  }
  const url = new URL(raw);
  if (!Object.hasOwn(hosts, url.hostname)) throw new Error('待核对的新域名 ' + url.hostname);
  for (const value of url.searchParams.values()) {
    if (/^\s*(?:[a-z]+:)?\/\//i.test(value)) throw new Error('请移除嵌套跳转地址');
  }
  return {
    name: hosts[url.hostname], url: url.href,
    id: createHash('sha256').update(url.href).digest('hex').slice(0, 32)
  };
}

function inspect(html, hosts, source) {
  const links = [];
  const errors = new Set();
  const scripts = [];
  const doc = parse(html, { sourceCodeLocationInfo: true });
  function visit(node) {
    const tag = node.tagName;
    if (tag) {
      const attrs = Object.fromEntries(node.attrs.map(a => [a.name, a.value]));
      const classes = (attrs.class || '').split(/\s+/);
      const loc = node.sourceCodeLocation;
      if (['base', 'form', 'iframe', 'object', 'embed'].includes(tag) ||
          (tag === 'meta' && attrs['http-equiv']?.toLowerCase() === 'refresh') ||
          node.attrs.some(a => /^on/i.test(a.name) || a.name === 'ping')) {
        errors.add('不允许的导航或事件属性 ' + tag + ' @' + loc?.startLine);
      }
      if (tag === 'script') {
        if ('src' in attrs) errors.add('特典页不允许自行加载外部脚本');
        else scripts.push(node.childNodes.map(n => n.value).join(''));
      }
      if ((tag === 'a' || tag === 'area') && 'href' in attrs) {
        const raw = attrs.href;
        const shop = classes.includes('source-link') || classes.includes('bw-plat-pill');
        if (shop || !internal.test(raw)) {
          try {
            const entry = destination(raw, hosts);
            const { startOffset, endOffset } = loc.attrs.href;
            links.push({ ...entry, startOffset, endOffset });
          } catch (e) {
            errors.add(e.message + ' @' + loc?.startLine);
          }
        }
      }
    }
    for (const child of node.childNodes || []) visit(child);
    if (node.content) visit(node.content);
  }
  visit(doc);
  if (errors.size) throw new Error(source + ' 外链校验失败\n' + [...errors].join('\n'));
  return { links, scripts };
}
module.exports = { inspect, destination };
