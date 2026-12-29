const { test } = require('node:test');
const assert = require('node:assert/strict');
const { inspect } = require('./policy.cjs');
const hosts = require('./hosts.json');
const check = html => inspect(html, hosts, 'test').links;

test('only exact approved HTTPS origins, including niche stores', () => {
  for (const host of Object.keys(hosts)) {
    const [entry] = check('<a href="https://' + host + '/?a=1&amp;b=2">商品</a>');
    assert.equal(entry.name, hosts[host]);
    assert.equal(entry.url, 'https://' + host + '/?a=1&b=2');
  }
});
test('unknown hosts and indirect destinations require correction', () => {
  for (const href of ['https://new-shop.example/', 'http://ec.geo-online.co.jp/',
    'https://amzn.asia/d/demo', 'https://www.amazon.co.jp.example/',
    'https://user@www.amazon.co.jp/', 'https://www.amazon.co.jp:8443/',
    '//www.amazon.co.jp/', 'https://www.amazon.co.jp/?next=https%3A%2F%2Fexample.org']) {
    assert.throws(() => check('<a href="' + href + '">商品</a>'));
  }
});
test('PNG downloads and hub navigation stay internal', () => {
  assert.deepEqual(check('<a href="modules/01-overview.png" download>下载</a><a href="/bonus/p4re/#finder">筛选</a>'), []);
});
