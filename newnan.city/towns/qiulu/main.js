'use strict';

const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
$('#year').textContent = new Date().getFullYear();

let noticeTimer;
async function copyText(value, label) {
  try {
    await navigator.clipboard.writeText(value);
    $('#notice').textContent = label + '已复制';
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => { $('#notice').textContent = ''; }, 2000);
  } catch {
    window.prompt('请手动复制' + label, value);
  }
}

const qqNumber = $('#qq-number').textContent.trim();
$('#copy-qq').onclick = () => copyText(qqNumber, '群号');
// 官方邀请页始终是主入口。只有用户再次点击时，才用群号唤起手机 QQ。
$('#join-qq').addEventListener('click', () => {
  const app = $('#qq-app');
  app.href = 'mqqapi://card/show_pslcard?src_type=internal&version=1&uin=' +
    encodeURIComponent(qqNumber) + '&card_type=group&source=qrcode';
  app.hidden = false;
}, { once: true });
$('#share-link').onclick = () => {
  const url = location.protocol === 'file:' ? $('link[rel="canonical"]').href + location.hash : location.href;
  copyText(url, '页面链接');
};

// Reuse the home page's links in the directory and global search.
for (const block of all('#whyus li')) {
  const link = document.createElement('a');
  link.href = '#' + block.id;
  link.textContent = block.querySelector('h3').textContent;
  $('#districts').append(link);
}
for (const nav of all('.tool-nav, .database-links, .foot-links nav')) {
  const section = document.createElement('section');
  const tool = nav.matches('.tool-nav');
  const heading = document.createElement('h2');
  heading.textContent = nav.getAttribute('aria-label');
  section.append(heading);
  for (const a of nav.querySelectorAll('a:not(.extra)')) {
    if (!tool && a.hash === '#atlas') continue;
    const item = a.cloneNode(tool);
    if (!tool) item.textContent = (a.querySelector('strong') || a).textContent;
    section.append(item);
  }
  $('#tree').append(section);
}

const drawer = $('#sidebar');
const toggle = $('#sidebar-toggle');
const filter = $('#page-filter');
const menu = $('.guide-menu');
function showSidebar(open) {
  menu.open = false;
  document.body.classList.toggle('drawer-open', open);
  toggle.setAttribute('aria-expanded', String(open));
  $('.workspace').inert = open;
  drawer.inert = !open;
  drawer.setAttribute('aria-hidden', String(!open));
  if (open) $('#close-menu').focus();
  else toggle.focus({preventScroll:true});
}
toggle.onclick = () => showSidebar(true);
$('#backdrop').onclick = $('#close-menu').onclick = () => showSidebar(false);
document.addEventListener('click', e => {
  if (!menu.contains(e.target) || e.target.closest('a')) menu.open = false;
});
document.addEventListener('focusin', e => {
  if (!menu.contains(e.target)) menu.open = false;
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (!drawer.inert) showSidebar(false);
    if (menu.open) {
      menu.open = false;
      menu.querySelector('summary').focus();
    }
  }
});

function expand(button, open) {
  button.setAttribute('aria-expanded', String(open));
  document.getElementById(button.getAttribute('aria-controls')).hidden = !open;
}
for (const button of all('.disclosure')) {
  button.onclick = () => expand(button, button.getAttribute('aria-expanded') !== 'true');
}

const treeLinks = all('#tree a');
filter.oninput = () => {
  const term = filter.value.trim().toLowerCase();
  for (const link of treeLinks) link.hidden = !matchesText(link.textContent + ' ' + link.title, term);
  for (const branch of all('.branch')) {
    const parent = branch.querySelector('a');
    const childMatch = !!branch.querySelector('.children a:not([hidden])');
    branch.hidden = parent.hidden && !childMatch;
    if (!parent.hidden) {
      for (const child of branch.querySelectorAll('.children a')) child.hidden = false;
    }
    parent.hidden = false;
    expand(branch.querySelector('button'), !!term && childMatch);
  }
  for (const section of all('#tree section')) {
    section.hidden = !section.querySelector(':scope > a:not([hidden]), .branch:not([hidden])');
  }
  $('#empty-tree').hidden = !!$('#tree section:not([hidden])');
};

const searchDialog = $('#search-dialog');
const query = $('#query');
const results = $('#results');
const index = [];
if (/Mac|iPhone|iPad/.test(navigator.platform)) $('#search kbd').textContent = '⌘ K';
for (const link of treeLinks) {
  const section = link.hash ? document.getElementById(link.hash.slice(1)) : null;
  const body = section && section !== document.body ? section.textContent : '';
  const title = link.dataset.photo || link.textContent.trim();
  const detail = link.querySelector('.tool-mark') ? link.title.split(' · ')[1] : '';
  const text = [title, body, link.title].join(' ').toLowerCase();
  index.push({ link, title, text, detail });
}

function matchesText(value, input) {
  const text = value.toLowerCase();
  return input.trim().toLowerCase().split(/\s+/).every(word => text.includes(word));
}

function search() {
  const term = query.value.trim().toLowerCase();
  results.replaceChildren();
  const matches = term ? index.filter(item => matchesText(item.text, term)) :
    index.filter(item => item.link && ['#history','#atlas','#railway','#members','#regions','#rail','#shop','#banks','#issues'].includes(item.link.hash));
  $('.search-heading').textContent = term ? '找到 ' + matches.length + ' 项结果' : '快捷访问';
  if (term) {
    const relevance = item => item.title.toLowerCase() === term ? 0 : matchesText(item.title, term) ? 1 : 2;
    matches.sort((a, b) => relevance(a) - relevance(b));
  }
  for (const item of matches) {
    const link = item.link ? item.link.cloneNode(false) : document.createElement('a');
    if (item.url) link.href = item.url;
    link.removeAttribute('id');
    link.removeAttribute('aria-current');
    link.className = '';
    link.hidden = false;
    link.textContent = item.title;
    const mark = item.link?.querySelector('.tool-mark');
    if (mark) link.prepend(mark.cloneNode(true));
    if (item.detail) {
      const hint = document.createElement('small');
      hint.textContent = item.detail;
      link.append(hint);
    }
    results.append(link);
  }
  results.scrollTop = 0;
  if (!matches.length) {
    const message = document.createElement('p');
    message.textContent = '没有找到相关内容，试试地名、旧称或线路编号。';
    results.append(message);
  }
}

document.addEventListener('keydown', event => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k' && !$('dialog[open]')) {
    event.preventDefault();
    if (document.body.classList.contains('drawer-open')) showSidebar(false);
    $('#search').click();
  }
});
$('#search').onclick = () => {
  query.value = '';
  search();
  searchDialog.showModal();
  query.focus();
};
query.oninput = search;
query.onkeydown = event => {
  if (event.key === 'Enter' && !event.isComposing) results.querySelector('a')?.click();
};
$('#search-dialog button').onclick = () => searchDialog.close();
searchDialog.onclick = event => {
  if (event.target === searchDialog || event.target.closest('a')) searchDialog.close();
};

function updateSelection(hash) {
  const active = treeLinks.find(link => hash && link.hash === hash);
  for (const link of treeLinks) {
    if (link === active) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
  let selected = hash || '#top';
  if (['#intro','#news','#whyus','#transport','#joinus','#main'].includes(selected) ||
      all('#districts a').some(a => a.hash === selected)) selected = '#top';
  if (['#quick-title','#related-title','#portal-title','#shop','#banks','#issues'].includes(selected)) selected = '#quick-title';
  for (const link of all('.primary > a, .guide-menu summary, .tool-nav a')) {
    if ((link.hash || '#quick-title') === selected) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
}


const viewer = $('#viewer');
function openViewer(link) {
  $('#viewer img').src = link.href;
  $('#viewer img').alt = link.dataset.photo;
  $('#viewer a').href = link.href;
  $('#photo-title').textContent = link.dataset.photo;
  if (!viewer.open) viewer.showModal();
}
$('#dismiss').onclick = () => viewer.close();
viewer.onclick = event => {
  if (event.target === viewer) viewer.close();
};

document.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  if (link.closest('#sidebar')) showSidebar(false);
  if (link.dataset.photo) {
    event.preventDefault();
    openViewer(link);
  }
});
