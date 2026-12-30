'use strict';

function readerMarkup(issue) {
  return `<div class="reader">
    <button type="button" class="issue-cover" aria-label="翻开${issue.title}">
      <img alt="${issue.title}封面" decoding="async" draggable="false">
    </button>
    <div class="reader-bar" role="group" aria-label="翻页与缩放">
      <button type="button" class="reader-prev" aria-label="上一页" title="上一页（←）">
        <svg aria-hidden="true"><use href="#chevron"/></svg><span>上一页</span>
      </button>
      <span class="reader-count" role="status" aria-atomic="true"></span>
      <button type="button" class="reader-next" aria-label="下一页" title="下一页（→）">
        <span>下一页</span><svg aria-hidden="true"><use href="#chevron"/></svg>
      </button>
      <button type="button" class="reader-minus" aria-label="缩小" title="缩小">
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 12h16"/></svg>
      </button>
      <button type="button" class="reader-scale" title="适合宽度" aria-label="适合宽度"></button>
      <button type="button" class="reader-plus" aria-label="放大" title="放大">
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 12h16m-8-8v16"/></svg>
      </button>
    </div>
    <div class="reader-sheet" tabindex="0" role="region" aria-label="月刊正文">
      <img width="1800" height="2601" decoding="async" draggable="false" alt="">
    </div>
  </div>`;
}

function startReader(month, issue, requestedPage) {
  const cover = $('.issue-cover');
  const action = $('.issue-read');
  const sheet = $('.reader-sheet');
  const image = sheet.querySelector('img');
  const bar = $('.reader-bar');
  const prev = $('.reader-prev'), next = $('.reader-next');
  const smaller = $('.reader-minus'), larger = $('.reader-plus'), scale = $('.reader-scale');
  const contents = all('.reader-index button');
  const count = issue.pages.length;
  // The cover has its own view. The first printed page stays page 1.
  let page = -1;

  function turn(n) {
    if (n < 0 || n > count || page === n) return;
    const firstLoad = page === -1;
    const wasCover = page === 0;
    page = n;
    cover.hidden = n !== 0;
    sheet.hidden = bar.hidden = n === 0;
    action.querySelector('span').textContent = n ? '返回封面' : '开始阅读';
    action.classList.toggle('back', n !== 0);
    if (!n) {
      const artwork = cover.querySelector('img');
      if (!artwork.hasAttribute('src')) artwork.src = issue.cover;
    } else {
      const entry = issue.pages[n - 1];
      image.alt = `${issue.title}，第 ${n} 页，${entry.title}`;
      image.src = entry.src;
      $('.reader-count').textContent = `${n} / ${count}`;
    }
    prev.disabled = n === 0;
    prev.title = n === 1 ? '返回封面（←）' : '上一页（←）';
    next.disabled = n === count;
    contents.forEach((button, i) => {
      if (i === n - 1) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
    // Keep a shareable page address without adding a history entry for every turn.
    const hash = '#' + issueRoute(month) + (n ? '&page=' + n : '');
    if (location.hash !== hash) history.replaceState(history.state, '', hash);
    sheet.scrollLeft = 0;
    if (firstLoad) return;
    if (!n) {
      window.scrollTo(0, 0);
      cover.focus({preventScroll:true});
    } else if (wasCover || sheet.getBoundingClientRect().top < bar.getBoundingClientRect().bottom - 1) {
      bar.parentElement.scrollIntoView({block:'start'});
      if (wasCover) sheet.focus({preventScroll:true});
    }
  }
  action.onclick = () => turn(page ? 0 : 1);
  let coverStart;
  cover.onpointerdown = e => { coverStart = e.clientX; };
  cover.onclick = e => {
    if (!e.detail || e.clientX - coverStart < 42) turn(1);
  };
  prev.onclick = () => turn(page - 1);
  next.onclick = () => turn(page + 1);
  contents.forEach((button, i) => { button.onclick = () => turn(i + 1); });
  const initial = Number(requestedPage);
  turn(Number.isInteger(initial) && initial >= 1 && initial <= count ? initial : 0);

  // 100% fits the column. Keep the first visible line in place when zooming.
  const levels = [50, 75, 100, 125, 150, 200, 250, 300];
  let zoom = 100;
  function resize(value) {
    const ratio = value / zoom;
    const top = Math.max(0, bar.getBoundingClientRect().bottom - image.getBoundingClientRect().top);
    const left = sheet.scrollLeft;
    zoom = value;
    image.style.width = zoom + '%';
    scale.textContent = zoom + '%';
    smaller.disabled = zoom === levels[0];
    larger.disabled = zoom === levels[levels.length - 1];
    sheet.classList.toggle('zoomed', zoom > 100);
    sheet.scrollLeft = left * ratio;
    if (top) window.scrollBy(0, top * (ratio - 1));
  }
  smaller.onclick = () => resize(levels[levels.indexOf(zoom) - 1]);
  larger.onclick = () => resize(levels[levels.indexOf(zoom) + 1]);
  scale.onclick = () => resize(100);
  resize(100);

  // At reading width a horizontal swipe turns a page. After zooming it pans.
  let drag;
  sheet.onpointerdown = e => {
    if (e.button !== 0 || !e.isPrimary) { drag = null; return; }
    drag = {x:e.clientX, y:e.clientY, left:sheet.scrollLeft, top:window.scrollY};
    sheet.setPointerCapture(e.pointerId);
  };
  sheet.onpointermove = e => {
    if (!drag || zoom <= 100 || e.pointerType !== 'mouse') return;
    sheet.scrollLeft = drag.left + drag.x - e.clientX;
    window.scrollTo(0, drag.top + drag.y - e.clientY);
  };
  sheet.onpointercancel = () => { drag = null; };
  sheet.onpointerup = e => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag = null;
    if (zoom <= 100 && Math.abs(dx) > Math.max(42, 1.5 * Math.abs(dy))) {
      turn(page + (dx < 0 ? 1 : -1));
    }
  };
}

document.addEventListener('keydown', e => {
  if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
  if (e.target !== document.body && !archive.contains(e.target)) return;
  const button = archive.querySelector(e.key === 'ArrowLeft' ? '.reader-prev' : '.issue-cover:not([hidden]), .reader-next');
  if (!button) return;
  e.preventDefault();
  button.click();
});
