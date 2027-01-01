'use strict';

// Hash routes work from a static copy at any directory depth.
const db = window.QIULU;
const archive = $('#archive');
const originalTitle = document.title;
const tabIcon = $('link[rel="icon"]');
const originalIcon = tabIcon.getAttribute('href');
const editorTemplate = $('#editor-template');
const editor = editorTemplate.content.querySelector('iframe');
const places = new Map(db.places.map(p => [p.id, p]));
const events = new Map(db.events.map(e => [e.id, e]));
const pages = Object.fromEntries(all('.database-links a:not(.extra)').map(a => [a.hash.slice(1), a.querySelector('strong').textContent]));
pages.issues = '秋鹿月刊';
const issueMonths = Object.keys(db.issues).sort().reverse();
const monthLabel = month => month.slice(0, 4) + ' 年 ' + Number(month.slice(5)) + ' 月';
const issueRoute = month => 'issues?month=' + month;
const issueFormat = issue => issue.pages ? '图文' : '短片';
$('#latest-issue').textContent = monthLabel(issueMonths[0]);
const sections = { event: 'history', place: 'atlas', member: 'members', region: 'regions', product: 'shop', bank: 'banks' };
const joinHTML = (items, fn) => items.map(fn).join('');
const unique = items => [...new Set(items)];
const dateLabel = day => day.replaceAll('-', '.');
const searchText = (...parts) => parts.flat().join(' ').toLowerCase();
const placeText = p => searchText(p.name, p.alias, p.sub, p.note, p.cat, p.x, p.y, p.z, Object.values(p.ports || {}).flat());
const projectText = p => searchText(p.name, p.aliases, p.text, p.status, p.group);
const eventText = e => searchText(e.title, e.category, e.date, e.text, e.sources,
  e.places.map(id => places.get(id).name + ' ' + places.get(id).alias));
const placeLink = id => `<a class="spot" href="#place-${id}">${places.get(id).name}</a>`;
const crosslinks = ids => ids.length ? `<div class="crosslinks">${joinHTML(ids, placeLink)}</div>` : '';
const relatedPhotos = {
  galleryPrinted: ['gallery-halls.jpg', 'gallery-halls-preview.webp', '巡丘艺术馆 · 舟山双馆方案图', 795],
  ql2Reach: ['ql2-20261128.webp', 'ql2-20261128-preview.webp', '鹿幻线通车合影 · 11 月 28 日', 750],
  museumMonth: ['exhibition-20261129.webp', 'exhibition-20261129-preview.webp', '重建后的城建展览馆 · 11 月 29 日', 750],
  artShell: ['xunqiu-20261210.webp', 'xunqiu-20261210-preview.webp', '艺术馆早期方案 · 12 月 10 日', 750],
};

function figure(key) {
  if (!Object.hasOwn(relatedPhotos, key)) return '';
  const [full, preview, caption, height] = relatedPhotos[key];
  return `<figure><a href="images/${full}" data-photo="${caption}">
    <img src="images/${preview}" alt="${caption}" width="1200" height="${height}" loading="lazy" decoding="async">
  </a><figcaption>${caption}</figcaption></figure>`;
}

function eventList(records) {
  if (!records.length) return '';
  return `<div class="event-list">${joinHTML(records, e => `
    <a href="#event-${e.id}"><time datetime="${e.date}">${dateLabel(e.date)}</time><span>${e.title}</span></a>`)}</div>`;
}

function visitLinks(key) {
  const projects = db.projects.filter(p => p.events.includes(key));
  const lines = db.lines.filter(l => l.events.includes(key));
  const offices = db.banks.filter(b => b.event === key || (key === 'renamePlain' && b.id === 'pingyechuan'));
  const month = issueMonths.find(m => db.issues[m].event === key);
  return `<nav class="further">
    ${joinHTML(projects, project => `<a href="#history?topic=${project.id}">相关纪事 · ${project.name}</a>`)}
    ${joinHTML(lines, line => `<a href="#rail-${line.id}">${line.id} · ${line.name}</a>`)}
    ${['cloudSigns', 'cloudNow'].includes(key) ? '<a href="#shop">查询全部商品</a>' : ''}
    ${joinHTML(offices, b => `<a href="#bank-${b.id}">银行网点 · ${bankName(b)}</a>`)}
    ${['townStatus', 'joinButton'].includes(key) ? '<a href="#atlas?point=-6543,59,5228">入镇按钮位置</a><a href="#joinus">加入秋鹿</a>' : ''}
    ${key === 'kemoCheck' ? '<a href="#bank-kemono">东南（凯莫诺）分行</a>' : ''}
    ${['bankCheck', 'snowJoin', 'moscowOpen', 'bankFloors'].includes(key) ? '<a href="#banks">银行网点</a>' : ''}
    ${['rail2', 'rail3', 'rail4'].includes(key) ? '<a href="#railway">打开秋鹿铁道</a>' : ''}
    ${month ? `<a href="#${issueRoute(month)}">秋鹿月刊 · ${monthLabel(month)}（${issueFormat(db.issues[month])}）</a>` : ''}
  </nav>`;
}

function choices(values, label) {
  return `<option value="">${label}</option>${joinHTML(unique(values), v => `<option>${v}</option>`)}`;
}

// Remember each list's filters while following links into a record and back.
const listState = new Map();
function collection(placeholder, filters, draw) {
  const panel = $('#collection');
  const page = archive.dataset.page;
  panel.innerHTML = `<div class="filters">
    <label><svg aria-hidden="true"><use href="#glass"/></svg>
      <input type="search" aria-label="${placeholder}" placeholder="${placeholder}" autocomplete="off"></label>
    ${joinHTML(filters, ([title, options]) => `<select aria-label="${title}">${options}</select>`)}
    <button type="button" class="reset">重置</button></div>
    <p class="tally" role="status"></p><div class="items"></div>`;
  const controls = all('#collection input, #collection select');
  const saved = listState.get(page);
  if (saved) controls.forEach((input, i) => { input.value = saved[i]; });
  const redraw = () => {
    const values = controls.map(input => input.value);
    listState.set(page, values);
    const [count, markup] = draw(...values);
    panel.querySelector('.tally').textContent = count;
    panel.querySelector('.items').innerHTML = markup || '<p class="no-match">没有符合条件的记录，试试其他关键词或重置筛选。</p>';
  };
  controls.forEach(input => { input.oninput = redraw; });
  panel.querySelector('.reset').onclick = () => {
    controls.forEach(input => { input.value = input.options ? input.options[0].value : ''; });
    redraw();
    controls[0].focus();
  };
  redraw();
}

function railways(key) {
  const line = db.lines.find(l => l.id === key) || db.lines[0];
  const badge = l => `<b class="line-code" style="--route:${l.color}">${l.id}</b>`;
  const stops = joinHTML(line.stops, s => {
    const routes = db.lines.filter(l => l !== line && l.stops.some(t => t.name === s.name && ['停靠', '越行'].includes(t.status)));
    const running = ['停靠', '越行'].includes(s.status);
    const station = s.point ? places.get(s.point) : null;
    const port = station?.ports[line.id];
    return `<div class="stop ${running ? 'in-use' : ''}">
      <div><strong>${station ? `<a href="#place-${s.point}">${s.name}</a>` : s.name}</strong>
        <small>${s.en}</small></div>
      <div class="transfers">${running ? joinHTML(routes, l => `<a href="#rail-${l.id}" title="换乘${l.name}">${badge(l)}</a>`) : ''}
        ${running && s.name === '秋鹿' ? '<a href="#transport" class="s6">S6</a>' : ''}
        ${s.status !== '停靠' ? `<span class="tag">${s.status}</span>` : ''}</div>
      ${port ? `<a href="#place-${s.point}" class="port" title="查看地图">${port.join('　')}</a>` : ''}
    </div>`;
  });
  const total = new Set(db.lines.flatMap(l => l.stops.map(s => s.name))).size;
  const planned = line.stops.every(s => s.status === '规划');
  show('rail', pages.rail, `${db.lines.length} 条线路，${total} 个站点，含在建和规划站。点击站名查坐标，点击线路编号查看换乘线路。`, `
    <nav class="rail-tabs">${joinHTML(db.lines, l => `<a href="#rail-${l.id}" ${l === line ? 'aria-current="page"' : ''}>${badge(l)} ${l.name}</a>`)}</nav>
    <div class="rail-layout" style="--route:${line.color}">
      <div class="station-list">${stops}${line.loop ? `<p class="return-stop">↳ 回到${line.stops[0].name}站</p>` : ''}</div>
      <div class="rail-info"><h2>${line.id}　${line.name}</h2><p>${line.note}</p>
        <p class="subtle">${planned?'规划线路暂无实测站台坐标。':'坐标依次为 X、Y、Z。'}${planned?'':line.id==='QL2'?'白鹿原为越行站，停靠请看游戏内指示。':line.id==='QL15'?'香杨山站已建成，有轨线路尚未通车。':'停靠请看游戏内指示。'}</p>
        <nav class="further"><a href="#atlas?line=${line.id}">${planned ? "查看规划说明" : "在地图上查看 " + line.id} →</a><a href="#history?q=${line.id}">线路纪事 →</a></nav>
        ${eventList(db.events.filter(e => line.events.includes(e.id)).reverse())}
      </div>
    </div>`);
}

// Preserve sign wording while also accepting common Chinese translations and spelling variants.
function productText(p) {
  const dictionary = { Crimson: '绯红', Warped: '诡异', Button: '按钮', Door: '门', Fence: '栅栏', Gate: '门',
    Hyphae: '菌核', Planks: '木板', Pressure: '压力', Plate: '板', Sign: '告示牌', Slab: '台阶',
    Stairs: '楼梯', Stem: '菌柄', Trapdoor: '活板门', Fungus: '菌', Wart: '疣', Block: '块' };
  const alias = p.name.split(' ').map(word => dictionary[word] || word).join('').replace('从林', '丛林').replace('压力版', '压力板');
  return searchText(p.name, alias, alias.replace(/悬挂式(.+)告示牌/, '$1悬挂告示牌'), alias.replace(/^(绯红|诡异)/, '$1木'));
}

const stockDate = events.get('cloudNow').date;
const stockLabel = monthLabel(stockDate.slice(0, 7)) + ' ' + Number(stockDate.slice(-2)) + ' 日';
const saleSigns = db.products.reduce((sum, p) => sum + p.offers.length, 0);
const price = value => value.toFixed(2) + ' ₦';
const lowPrice = p => Math.min(...p.offers.map(o => o[0]));
function market(key) {
  const product = db.products.find(p => encodeURIComponent(p.name) === key);
  if (product) {
    show('shop', product.name, `云廊商贸 · ${stockLabel}挂牌记录，价格以游戏内货牌为准。`, `
      <div class="reading"><p class="lead"><a href="#place-23">月海大道 3 号</a>　·　${product.offers.length} 块同名货牌</p>
      <div class="price-list">${joinHTML([...product.offers].sort((a,b) => a[0] - b[0]), ([amount, ...xyz]) => `
        <div><strong>${price(amount)}</strong><span><a href="#atlas?point=${xyz.join(',')}" title="在地图定位货牌">${xyz.join('　')} ↗</a></span>
        <button type="button" data-copy="${xyz.join(' ')}">复制坐标</button></div>`)}</div>
      <a class="more" href="#shop">返回全部货牌 →</a></div>`);
    return;
  }
  show('shop', pages.shop, `月海大道 3 号 · ${stockLabel}的 ${saleSigns} 块出售牌。同名合并，单价单位为游戏内牛币，库存和售价请到店确认。`,
    '<nav class="further"><a href="#place-23">地图上的云廊商贸</a><a href="#history?topic=cloudSigns">从秋鹿商贸到云廊商贸</a></nav><div id="collection"></div>');
  collection('搜货名，如橡木、栅栏、绯红', [['排序', '<option>按品名</option><option>价格从低到高</option><option>价格从高到低</option>']],
    (term, sort) => {
      const items = db.products.filter(p => matchesText(productText(p), term));
      items.sort((a,b) => (sort === '按品名' ? 0 : (lowPrice(a) - lowPrice(b)) * (sort === '价格从低到高' ? 1 : -1))
          || a.name.localeCompare(b.name, 'zh-CN'));
      return [`${items.length} / ${db.products.length} 个品名　·　点击品名查看每块牌的坐标`,
        items.length ? `<div class="price-list">${joinHTML(items, p => {
          const [amount,...xyz] = p.offers[0];
          const count = p.offers.length;
          return `<a href="#product-${encodeURIComponent(p.name)}"><strong>${p.name}</strong>
            <span>${count > 1 ? count + ' 块货牌' : xyz.join('　')}</span>
            <b>${count > 1 ? price(lowPrice(p)) + ' 起' : price(amount)}</b></a>`;
        })}</div>` : ''];
    });
}

const bankName = b => b.name.replace('(', '（').replace(')', '）');
const bankText = b => searchText('秋鹿建设银行' + bankName(b), '秋鹿建行' + bankName(b), b.name, b.aliases,
  b.location, b.world, b.xyz.join(' '), b.xyz.join(','), b.date, b.date.replaceAll('-', '.'));

function bankRow(b) {
  const map = b.id === 'xiangxue' ? '#place-30' :
    b.id === 'huanxiangxiang' ? '#atlas?' + new URLSearchParams({point: b.xyz.join(',')}) : '';
  const title = bankName(b);
  return `<tr tabindex="-1" id="bank-${b.id}">
    <th scope="row">${title}</th>
    <td class="bank-location">${map ? `<a href="${map}" title="在秋鹿地图中定位${title}">${b.location} ↗</a>` : b.location}</td>
    <td class="bank-date"><a href="#event-${b.event}" aria-label="${title}开业纪事，${b.date}" title="查看开业纪事">
      <time datetime="${b.date}">${b.date.replaceAll('-', '.')}</time> ↗</a></td>
    <td class="bank-world">${b.world}</td>
    <td class="bank-xyz"><span>${joinHTML(b.xyz, n => `<span>${n}</span>`)}</span></td>
    <td class="bank-copy"><button type="button" data-copy="${b.xyz.join(' ')}" aria-label="复制坐标，${title}">复制坐标</button></td>
  </tr>`;
}

function bankDirectory(key) {
  const target = db.banks.find(b => b.id === key);
  if (target) listState.delete('banks');
  show('banks', pages.banks, '秋鹿建设银行 · 按开业日期排列。点击日期查看开业纪事，坐标取自各网点门牌。', `
    <div id="collection"></div>
    <div class="bank-notes">
      <p>影京分行未开业，建设大厦总行的营业状态尚未确认。<a href="#event-bankCheck">查看相关纪事</a></p>
      <p>市内其他银行　<a href="#place-6">岚雪银行秋鹿办事处 ↗</a>　<a href="#place-100">莫斯科银行秋鹿分行 ↗</a>　<a href="#event-moscowOpen">开业纪事</a></p>
    </div>`);
  collection('搜索网点、地名、旧称或坐标', [
    ['网点类型', choices(['分行', '支行'], '全部类型')],
    ['所在维度', choices(['主世界', '末地'], '全部维度')]
  ], (term, kind, world) => {
    // A new query replaces the previously highlighted branch, including its share link.
    if (target && archive.querySelector('tr.is-selected')) {
      history.replaceState(history.state, '', '#banks');
      document.title = pages.banks + ' | 秋鹿市';
    }
    const rows = db.banks.filter(b => b.name.endsWith(kind) && (!world || b.world === world)
      && matchesText(bankText(b), term.replaceAll('−', '-').replaceAll(/[，,]/g, ' ')));
    const count = rows.filter(b => b.name.endsWith('分行')).length;
    const tally = `${rows.length} / ${db.banks.length} 处网点　·　分行 ${count} 处　支行 ${rows.length - count} 处`;
    return [tally, rows.length ? `<table class="bank-list" aria-label="秋鹿建设银行网点">
      <thead><tr><th scope="col">网点名称</th><th scope="col">所在地</th><th scope="col">开业日期</th>
        <th scope="col">维度</th><th scope="col">门牌坐标（X / Y / Z）</th><th scope="col" aria-label="操作"></th></tr></thead>
      <tbody>${joinHTML(rows, bankRow)}</tbody>
    </table>` : ''];
  });
  if (target) {
    document.title = bankName(target) + ' · 银行网点 | 秋鹿市';
    return document.getElementById('bank-' + target.id);
  }
}

function addResult(url, title, detail, body) {
  index.push({url: '#' + url, title, detail, text: searchText(title, detail, body)});
}
for (const month of issueMonths) {
  const issue = db.issues[month];
  const date = monthLabel(month);
  const name = new Date(month + '-01T12:00:00').toLocaleDateString('zh-CN', {month:'long'});
  const title = issue.title.startsWith(pages.issues) ? issue.title : pages.issues + ' · ' + issue.title;
  addResult(issueRoute(month), title, `${date} · ${issueFormat(issue)}`,
    [month, date.replaceAll(' ', '') + '刊', name + '刊', issue.intro,
      ...(issue.pages || []).map(p => p.title), events.get(issue.event).text]);
}
for (const b of db.banks) addResult('bank-' + b.id, bankName(b),
  '银行网点 · ' + b.world + ' · ' + b.xyz.join(' '), bankText(b));
for (const p of db.places) addResult('place-' + p.id, p.name, '地图 · ' + p.sub, placeText(p));
for (const p of db.projects) addResult('history?topic=' + p.id, p.name, '秋鹿纪事 · ' + p.status, projectText(p));
for (const l of db.lines) {
  addResult('rail-' + l.id, l.id + ' ' + l.name, '线路与车站', searchText(l.note, l.stops.map(s => s.name)));
  for (const s of l.stops.filter(s => !s.point)) {
    addResult('rail-' + l.id, s.name + '站', l.id + ' · ' + s.status, [s.en, l.name]);
  }
}
db.products.forEach(p => addResult('product-' + encodeURIComponent(p.name), p.name, '云廊货牌 · ' + price(lowPrice(p)) + (p.offers.length > 1 ? ' 起' : ''), productText(p)));
for (const el of all('[data-count]')) el.textContent = db[el.dataset.count].length;

function show(page, title, explanation, markup, headingNav = '') {
  document.title = title + ' | 秋鹿市';
  archive.dataset.page = page;
  archive.innerHTML = `
    <nav class="book-nav" aria-label="数据库导航">
      ${joinHTML(Object.keys(pages), key => `<a href="#${key}" ${key === page ? 'aria-current="page"' : ''}>${pages[key]}</a>`)}
      <a href="#joinus" class="extra">加入秋鹿</a>
    </nav>
    <header class="book-title">
      ${title !== pages[page] ? `<a class="back-link" href="#${page}">← ${pages[page]}</a>` : ''}
      <h1 tabindex="-1">${title}</h1>${explanation ? `<p>${explanation}</p>` : ''}${headingNav}
    </header>
    ${markup}
    <footer class="record-footer">秋鹿数据库 · 公开选编　/　资料截至 ${db.cutoff}（北京时间）<br>
    <a href="#top">秋鹿市首页</a>　·　<a href="#joinus">加入秋鹿</a></footer>`;
  for (const navItem of all('#archive nav [aria-current]')) {
    navItem.scrollIntoView({block:'nearest', inline:'nearest'});
  }
}

function magazine(requestedMonth, requestedPage) {
  const month = Object.hasOwn(db.issues, requestedMonth) ? requestedMonth : issueMonths[0];
  const issue = db.issues[month];
  const format = issueFormat(issue);
  const film = !issue.pages;
  const picker = `<nav class="issue-picker" aria-label="选择刊期">
    ${joinHTML(issueMonths, m => `<a href="#${issueRoute(m)}" ${m === month ? 'aria-current="page"' : ''}>
      <time datetime="${m}">${monthLabel(m)}</time></a>`)}
  </nav>`;
  const media = film
    ? `<div class="issue-film">
        <video playsinline preload="none" width="1280" height="720" aria-label="${issue.title}"
          poster="${issue.cover}"></video>
        <button class="issue-play" type="button" aria-label="播放短片《${issue.title}》">
          <span><svg aria-hidden="true" viewBox="0 0 20 20"><path fill="currentColor" stroke="none" d="M4 2.5V17.5L17 10Z"/></svg>播放短片</span>
        </button>
        <p class="issue-error" role="status" hidden>暂时无法播放，<a href="${issue.file}" target="_blank" rel="noopener">打开视频文件</a></p>
      </div>`
    : readerMarkup(issue);
  show('issues', pages.issues, '', `
    <article class="issue${film ? '' : ' print-issue'}" aria-labelledby="issue-title">
      ${media}
      <div class="issue-copy">
        <p class="issue-format">${format}<span>${film ? issue.length : '正文 ' + issue.pages.length + ' 页'}</span></p>
        <h2 id="issue-title">${issue.title}</h2>
        <p>${issue.intro || events.get(issue.event).text}</p>
        ${issue.credits ? `<small>${issue.credits.join('<br>')}</small>` : ''}
        ${film ? '' : `<button type="button" class="issue-read"><span>开始阅读</span><svg aria-hidden="true"><use href="#arrow"/></svg></button>
        <nav class="reader-index" aria-label="本期目录">
          ${joinHTML(issue.pages, (p, i) => `<button type="button"><span>${String(i + 1).padStart(2, '0')}</span>${p.title}</button>`)}
        </nav>`}
      </div>
    </article>`, picker);
  document.title = (film ? issue.title + ' | ' : '') + '秋鹿月刊 · ' + monthLabel(month) + ' | 秋鹿市';
  if (!film) return startReader(month, issue, requestedPage);
  const video = archive.querySelector('video');
  const play = $('.issue-play');
  const fallback = () => {
    if (!video.isConnected) return;
    play.hidden = true;
    $('.issue-error').hidden = false;
  };
  video.addEventListener('error', fallback);
  play.onclick = () => {
    play.hidden = true;
    // Choose a single stream only when the visitor starts playback.
    const net = navigator.connection;
    const limited = net && (net.saveData || ['slow-2g', '2g', '3g'].includes(net.effectiveType)
      || (net.downlink > 0 && net.downlink < 3));
    video.src = limited && issue.lite ? issue.lite : issue.file;
    video.controls = true;
    video.focus({preventScroll:true});
    video.play().catch(fallback);
  };
}

archive.addEventListener('click', event => {
  const copy = event.target.closest('[data-copy]');
  if (copy) copyText(copy.dataset.copy, '坐标');
});

// The map occupies its own viewport so its Canvas, keyboard shortcuts and UI
// can share the database map's coordinate system without affecting the page.
function showAtlas(place,params) {
  document.title=(places.get(place)?.name ? places.get(place).name+' · ' : '')+'电子地图 | 秋鹿市';
  archive.dataset.page='atlas';
  const frame=document.createElement('iframe');
  frame.className='atlas-window tool-window';
  frame.title='秋鹿电子地图';
  const args=new URLSearchParams(params);
  args.set('v','20270102'); // Refresh the embedded map when its theme or assets change.
  if (places.has(place)) args.set('id',place);
  frame.src='atlas.html'+querySuffix(args);
  archive.replaceChildren(frame);
}
window.addEventListener('message', e=>{
  if (!editor.hidden && e.source===editor.contentWindow && e.origin===location.origin && e.data==='railway:search') {
    $('#search').click();
    return;
  }
  const frame=archive.querySelector('.atlas-window');
  if (!frame || e.source!==frame.contentWindow || e.origin!==location.origin || !e.data) return;
  const {atlas,hash}=e.data;
  if (atlas==='search') { $('#search').click();return; }
  // Back can change the parent URL before the outgoing map posts its last viewport.
  if (typeof hash!=='string' || !/^#(?:atlas|place-\d+)(?:\?|$)/.test(location.hash)) return;
  if (atlas==='navigate' && /^#(?:atlas\?measure=|event-|rail(?:-|$)|regions?$|region-|member|history(?:\?|$)|shop$)/.test(hash)) {
    location.hash=hash;
  } else if (atlas==='state' && /^#(?:atlas|place-\d+)(?:\?|$)/.test(hash) && hash!==location.hash) {
    history.replaceState(history.state,'',hash);
    const name=places.get(Number(hash.split('?')[0].slice(7)))?.name;
    document.title=(name?name+' · ':'')+'电子地图 | 秋鹿市';
  }
});

// Preserve bookmarks to the former standalone sections without another index.
const redirects = new Map(Object.entries({
  projects:'history',citizens:'members',gallery:'history',twin:'event-galleryPrinted',xunqiu:'event-artShell',
  exhibition:'place-22','ql2-photo':'event-photo',satellite:'atlas',station:'place-36',
  street:'place-63',bridge:'place-42',games:'event-vegasOpen',snow:'regions'
}));
function route(change) {
  let slug = location.hash.slice(1).split('?')[0];
  if(redirects.has(slug) || slug.startsWith('project-')){
    const topic=db.projects.find(p=>'project-'+p.id===slug);
    const url=redirects.get(slug) || (topic?'history?topic='+topic.id:'history');
    history.replaceState(history.state,'','#'+url);
    slug=url.split('?')[0];
  }
  const params=new URLSearchParams(location.hash.slice(slug.length+2));
  const [part, ...pieces] = slug.split('-');
  const key = pieces.join('-');
  const page = Object.hasOwn(sections, part) ? sections[part] : part;
  const inBook = Object.hasOwn(pages, page);
  const currentIssue = archive.querySelector('.issue-picker [aria-current] time');
  if (currentIssue && page === 'issues' && archive.querySelector('video') &&
      currentIssue.dateTime === (params.get('month') || issueMonths[0])) {
    window.scrollTo(0, 0);
    return;
  }
  const video = archive.querySelector('video[src]');
  if (video) {
    video.pause();
    video.removeAttribute('src');
    video.load(); // Cancel outstanding range requests when leaving the issue.
  }
  const home = $('#home');
  const wasHome = !home.hidden;
  const editing = slug === 'railway';
  const icon = editing ? 'images/railway.svg' : page === 'atlas' ? 'images/atlas.svg' : originalIcon;
  if (tabIcon.getAttribute('href') !== icon) tabIcon.href = icon;
  updateSelection(inBook ? '#' + page : location.hash);
  home.hidden = inBook || editing;
  archive.hidden = !inBook;
  // Load the editor only on first visit. Keep its canvas and undo stack when
  // consulting the atlas or a station record in the same tab.
  editor.hidden = !editing;
  if (editing) {
    archive.replaceChildren();
    document.title = '秋鹿铁道 · 轨道线网编辑器 | 秋鹿市';
    if (!editor.isConnected) editorTemplate.after(editor);
    window.scrollTo(0, 0);
    editor.focus({preventScroll:true});
    return;
  }
  if (!inBook) {
    archive.replaceChildren();
    document.title = originalTitle;
    if (!wasHome || slug) {
      const dest = document.getElementById(slug);
      if (dest && dest !== document.body && dest !== $('#main')) dest.scrollIntoView();
      else window.scrollTo(0, 0);
    }
    return;
  }
  let selected;
  switch (page) {
    case 'history': part === 'event' ? detail(key,params) : timeline(params); break;
    case 'atlas': showAtlas(Number(key),params); break;
    case 'rail': railways(key); break;
    case 'members': selected=members(key); break;
    case 'regions': selected=regions(key); break;
    case 'shop': market(key); break;
    case 'banks': selected=bankDirectory(key); break;
    case 'issues': magazine(params.get('month'), params.get('page')); break;
  }
  window.scrollTo(0,0);
  if(selected){
    selected.classList.add('is-selected');
    selected.focus({preventScroll:true});
    selected.scrollIntoView({block:'start'});
  }else $('#archive h1')?.focus({preventScroll:true});
  if(change?.oldURL && page===part && !key && page!=='atlas'){
    const previous=new URL(change.oldURL).hash;
    const origin=all('#collection h3 a, .price-list a').find(a=>a.hash===previous);
    if(origin){
      origin.focus({preventScroll:true});
      if(origin.getBoundingClientRect().bottom>innerHeight-60)origin.scrollIntoView({block:'center'});
    }
  }
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]');
  if (a && a.hash === location.hash && !archive.hidden && !e.defaultPrevented && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
    e.preventDefault();
    route();
  }
});
window.addEventListener('hashchange', route);
document.addEventListener('DOMContentLoaded', route);
