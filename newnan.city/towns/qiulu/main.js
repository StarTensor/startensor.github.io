'use strict';

const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const root = document.documentElement;
$('#year').textContent = new Date().getFullYear();

function setTheme(dark) {
  root.classList.toggle('dark', dark);
  const label = dark ? '切换到日间模式' : '切换到夜间模式';
  $('#theme').title = label;
  $('#theme').setAttribute('aria-label', label);
  $('#theme use').setAttribute('href', dark ? '#sun' : '#moon');
}

try {
  setTheme(localStorage.getItem('qiulu-theme') === 'dark');
} catch { /* Storage is optional for the standalone page. */ }

$('#theme').onclick = () => {
  const dark = !root.classList.contains('dark');
  setTheme(dark);
  try {
    localStorage.setItem('qiulu-theme', dark ? 'dark' : 'light');
  } catch { /* The current tab still has the chosen theme. */ }
};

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

$('#copy-qq').onclick = () => copyText($('#qq-number').textContent, '群号');
$('#share-link').onclick = () => {
  const url = location.protocol === 'file:' ? $('link[rel="canonical"]').href + location.hash : location.href;
  copyText(url, '页面链接');
};

// Keep the directory and search entries in sync with the actual document.
for (const block of all('.gallery-items a, #whyus li')) {
  const link = document.createElement('a');
  link.className = 'page-link';
  link.href = '#' + block.id;
  link.textContent = block.dataset.photo || block.querySelector('h3').textContent;
  $(block.dataset.photo ? '#photos' : '#districts').append(link);
}
for (const link of all('.related a')) {
  if (link.matches('.database-links a:first-child') || link.getAttribute('href') === 'issues/2026-11.pdf') {
    const header = document.createElement('div');
    header.className = 'tree-heading';
    header.textContent = link.closest('.database-links') ? '秋鹿数据库' : '图册与资料';
    $('#tree').append(header);
  }
  $('#tree').append(link.cloneNode(true));
}

const narrow = matchMedia('(max-width: 760px)');
const toggle = $('#sidebar-toggle');
const filter = $('#page-filter');

function showSidebar(open) {
  const drawer = narrow.matches && open;
  document.body.classList.toggle('drawer-open', drawer);
  document.body.classList.toggle('sidebar-closed', !narrow.matches && !open);
  toggle.setAttribute('aria-expanded', String(open));
  $('.workspace').inert = drawer;
  $('#theme').inert = drawer;
  if (drawer) $('.tree-root a').focus();
}

showSidebar(!narrow.matches);
narrow.addEventListener('change', () => showSidebar(!narrow.matches));
toggle.onclick = () => showSidebar(toggle.getAttribute('aria-expanded') === 'false');
$('#backdrop').onclick = () => {
  showSidebar(false);
  toggle.focus();
};
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && document.body.classList.contains('drawer-open')) {
    $('#backdrop').click();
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
  expand($('.tree-root button'), true);
  for (const link of treeLinks) {
    link.hidden = !link.textContent.toLowerCase().includes(term);
  }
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
  for (const heading of all('.tree-heading')) heading.hidden = !!term;
  $('#empty-tree').hidden = !!$('#tree > a:not([hidden]), #tree > .branch:not([hidden])');
};

const searchDialog = $('#search-dialog');
const query = $('#query');
const results = $('#results');
const index = [];
for (const link of [$('.tree-root a'), ...treeLinks, ...all('.portal a')]) {
  const section = link.hash ? document.getElementById(link.hash.slice(1)) : null;
  const body = section && section !== document.body ? section.textContent : '';
  const title = link.dataset.photo || link.textContent.trim();
  const text = [title, body, section?.dataset.category, link.title].join(' ').toLowerCase();
  index.push({ link, title, text });
}

function matchesText(value, input) {
  const text = value.toLowerCase();
  return input.trim().toLowerCase().split(/\s+/).every(word => text.includes(word));
}

function search() {
  const term = query.value.trim().toLowerCase();
  results.replaceChildren();
  const matches = term ? index.filter(item => matchesText(item.text, term)) : index.filter(item => item.link);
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
};
query.oninput = search;
query.onkeydown = event => {
  if (event.key === 'Enter' && !event.isComposing) results.querySelector('a')?.click();
};
$('#search-dialog button').onclick = () => searchDialog.close();
searchDialog.onclick = event => {
  if (event.target === searchDialog || event.target.closest('a')) searchDialog.close();
};

// Gallery controls work on the same links that open the original WebP files.
const gallery = $('.gallery-items');
const category = $('#category');
function setListMode(list) {
  gallery.classList.toggle('list', list);
  $('#grid-view').setAttribute('aria-pressed', String(!list));
  $('#list-view').setAttribute('aria-pressed', String(list));
}
$('#grid-view').onclick = () => setListMode(false);
$('#list-view').onclick = () => setListMode(true);
$('#sort').onclick = () => {
  gallery.append(...all('.gallery-items a').reverse());
  $('#sort').setAttribute('aria-pressed', String($('#sort').getAttribute('aria-pressed') !== 'true'));
};
function filterGallery() {
  for (const link of gallery.children) link.hidden = !link.dataset.category.includes(category.value);
}
category.onchange = filterGallery;

function revealPhoto(hash) {
  const target = document.getElementById(hash.slice(1));
  if (!target?.hidden || !gallery.contains(target)) return;
  category.value = '';
  filterGallery();
  target.scrollIntoView();
}

function updateSelection(hash) {
  const active = treeLinks.find(link => hash && link.hash === hash);
  for (const link of treeLinks) {
    if (link === active) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}


const viewer = $('#viewer');
let slides = [];
let current = 0;

function showSlide(offset) {
  current = (current + offset + slides.length) % slides.length;
  const slide = slides[current];
  $('#viewer img').src = slide.href;
  $('#viewer img').alt = slide.dataset.photo;
  $('#viewer a').href = slide.href;
  const count = slides.length > 1 ? (current + 1) + ' / ' + slides.length + '　' : '';
  $('#photo-title').textContent = count + slide.dataset.photo;
  $('#prev').hidden = $('#next').hidden = slides.length < 2;
}

function openViewer(link) {
  slides = !link || gallery.contains(link) ? all('.gallery-items a:not([hidden])') : [link];
  current = link ? slides.indexOf(link) : 0;
  showSlide(0);
  viewer.showModal();
}

$('#present').onclick = $('#expand-gallery').onclick = () => openViewer();
$('#dismiss').onclick = () => viewer.close();
$('#prev').onclick = () => showSlide(-1);
$('#next').onclick = () => showSlide(1);
viewer.onkeydown = event => {
  if (event.key === 'ArrowLeft') showSlide(-1);
  if (event.key === 'ArrowRight') showSlide(1);
};
viewer.onclick = event => {
  if (event.target === viewer) viewer.close();
};

document.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link || event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  if (narrow.matches && link.closest('#sidebar')) showSidebar(false);
  if (link.hash && link.hash === location.hash && !link.dataset.photo) revealPhoto(link.hash);
  if (link.dataset.photo) {
    event.preventDefault();
    openViewer(link);
  }
});
