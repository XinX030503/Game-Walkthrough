(() => {
  'use strict';
  const root = document.getElementById('shop-exit-root');
  const dialog = document.createElement('dialog');
  dialog.id = 'shop-exit';
  dialog.lang = 'zh-CN';
  dialog.setAttribute('aria-labelledby', 'shop-exit-title');
  dialog.innerHTML = `
    <div class="exit-label">店铺特典 · 外部链接</div>
    <h2 id="shop-exit-title">正在核对目的地…</h2>
    <strong dir="ltr"></strong>
    <p>本站仅整理特典信息，不参与交易。登录或付款前，请再次核对地址栏中的最终域名和卖家。</p>
    <label><input type="checkbox">本标签页内不再提醒此域名</label>
    <footer><button type="button" autofocus>取消</button><a hidden rel="noopener noreferrer">继续前往 ↗</a></footer>`;
  document.body.append(dialog);
  const title = dialog.querySelector('h2');
  const host = dialog.querySelector('strong');
  const proceed = dialog.querySelector('a');
  const label = dialog.querySelector('label');
  const remember = dialog.querySelector('input');
  let key;
  let links;
  let request = 0;
  function cancel() {
    if (root) location.replace('/bonus/');
    else dialog.close();
  }
  dialog.querySelector('button').onclick = cancel;
  dialog.oncancel = () => { if (root) cancel(); };
  proceed.onclick = () => {
    if (remember.checked && !root) {
      try { sessionStorage.setItem(key, '1'); } catch {}
    }
    dialog.close();
  };
  async function show(hash) {
    const current = ++request;
    title.textContent = '正在核对目的地…';
    host.textContent = '';
    remember.checked = false;
    label.hidden = proceed.hidden = true;
    proceed.removeAttribute('href');
    try {
      if (!/^#[0-9a-f]{32}$/.test(hash)) throw Error();
      links ??= fetch('/bonus-out/links.json', { redirect: 'error' }).then(r => {
        if (!r.ok) throw Error();
        return r.json();
      });
      const entry = (await links)[hash.slice(1)];
      if (current !== request) return;
      const url = new URL(entry.url);
      if (url.protocol !== 'https:' || url.username || url.password || url.port) throw Error();
      key = 'bonus-confirm:' + url.hostname;
      if (!root) {
        let skip = false;
        try { skip = sessionStorage.getItem(key) === '1'; } catch {}
        if (skip) {
          window.open(url.href, '_blank', 'noopener,noreferrer');
          return;
        }
      }
      title.textContent = '即将前往 ' + entry.name;
      host.textContent = url.hostname;
      proceed.href = url.href;
      proceed.target = root ? '_self' : '_blank';
      proceed.hidden = false;
      label.hidden = Boolean(root);
    } catch {
      links = null;
      title.textContent = '无法核对链接，请刷新后重试';
      dialog.querySelector('p').hidden = true;
    }
    dialog.querySelector('p').hidden = proceed.hidden;
    if (!dialog.open) dialog.showModal();
  }
  if (root) {
    root.hidden = true;
    show(location.hash);
    window.addEventListener('hashchange', () => show(location.hash));
  } else if (typeof dialog.showModal === 'function') {
    document.addEventListener('click', event => {
      const a = event.target.closest('a[href^="/bonus-out/#"]');
      if (!a || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button) return;
      event.preventDefault();
      show(a.hash);
    }, true);
  }
})();
