'use strict';

// Same-document routes keep links usable under file:// and under the GitHub Pages subdirectory.
const db = window.QIULU;
const archive = $('#archive');
const originalTitle = document.title;
const places = new Map(db.places.map(p => [p.id, p]));
const events = new Map(db.events.map(e => [e.id, e]));
const pages = Object.fromEntries(all('.database-links a').map(a => [a.hash.slice(1), a.lastChild.textContent.trim()]));
const sections = { event: 'history', place: 'atlas', project: 'projects', product: 'shop' };
const joinHTML = (items, fn) => items.map(fn).join('');
const unique = items => [...new Set(items)];
const dateLabel = day => day.slice(5).replace('-', ' / ');
const searchText = (...parts) => parts.flat().join(' ').toLowerCase();
const placeText = p => searchText(p.name, p.alias, p.sub, p.note, p.cat, p.x, p.y, p.z, Object.values(p.ports || {}).flat());
const projectText = p => searchText(p.name, p.aliases, p.text, p.status, p.group);
const eventText = e => searchText(e.title, e.category, e.date, e.text, e.sources,
  e.places.map(id => places.get(id).name + ' ' + places.get(id).alias));
const placeLink = id => `<a class="spot" href="#place-${id}">${places.get(id).name}</a>`;
const crosslinks = ids => ids.length ? `<div class="crosslinks">${joinHTML(ids, placeLink)}</div>` : '';
const storyLink = story => `<a href="#read-${story.id}">${story.title}</a>`;
const photo = (file, caption) => `<a href="images/${file}" data-photo="${caption}">
  <img src="images/${file}" alt="${caption}" loading="lazy"></a>`;
const relatedPhotos = {
  galleryPrinted: ['gallery-halls.jpg', '巡丘艺术馆 · 舟山双馆方案图'],
  ql2Reach: ['ql2-20261128.webp', '鹿幻线通车合影 · 11 月 28 日'],
  museumMonth: ['exhibition-20261129.webp', '重建后的城建展览馆 · 11 月 29 日'],
  artShell: ['xunqiu-20261210.webp', '艺术馆早期方案 · 12 月 10 日'],
  bridgeBuilt: ['PAGE3.webp', '后来建成的公铁大桥与行政中心'],
  vegasOpen: ['PAGE4.webp', '游戏设备与红石电路'],
  qmap: ['QLRT.webp', '秋鹿轨道交通线路图 · 12 月 1 日版'],
  entry: ['PAGE1.webp', '早期的城际车站与下山道路'],
  snowHouse: ['PAGE2.webp', '腩雪雅筑与街景'],
};

function figure(key) {
  const pair = relatedPhotos[key];
  return pair ? `<figure>${photo(...pair)}<figcaption>${pair[1]}</figcaption></figure>` : '';
}

function eventList(records) {
  if (!records.length) return '';
  return `<div class="event-list">${joinHTML(records, e => `
    <a href="#event-${e.id}"><time datetime="${e.date}">${dateLabel(e.date)}</time><span>${e.title}</span></a>`)}</div>`;
}

function visitLinks(key) {
  const project = db.projects.find(p => p.events.includes(key));
  const story = stories.find(s => s.records.includes(key));
  const line = db.lines.find(l => l.events.includes(key));
  return `<nav class="further">
    ${project ? `<a href="#project-${project.id}">工程 · ${project.name}</a>` : ''}
    ${story ? storyLink(story) : ''}
    ${line ? `<a href="#rail-${line.id}">${line.id} · ${line.name}</a>` : ''}
    ${key === 'cloudSigns' ? '<a href="#shop">查询全部商品</a>' : ''}
    ${key === 'edition' ? '<a href="issues/2026-11.pdf" target="_blank" rel="noopener">阅读十一月刊 ↗</a>' : ''}
  </nav>`;
}

function detail(key) {
  const e = events.get(key);
  if (!e) return timeline();
  const position = db.events.indexOf(e);
  const near = db.events.slice(Math.max(0, position - 2), position + 3).filter(o => o !== e);
  show('history', e.title, `2026 年 ${Number(e.date.slice(5, 7))} 月 ${Number(e.date.slice(-2))} 日　·　${e.category}`,
    `<div class="reading">
      <p class="lead">${e.text}</p>${crosslinks(e.places)}${figure(key)}
      <p class="source-note">资料依据　${e.sources.join(' · ')}</p>${visitLinks(key)}
      <h2>同一时期</h2>${eventList(near)}
      <a class="more" href="#history">全部纪事 →</a>
    </div>`);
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
    <p class="tally" role="status"></p><div class="records"></div>`;
  const controls = all('#collection input, #collection select');
  const saved = listState.get(page);
  if (saved) controls.forEach((input, i) => { input.value = saved[i]; });
  const redraw = () => {
    const values = controls.map(input => input.value);
    listState.set(page, values);
    const [count, markup] = draw(...values);
    panel.querySelector('.tally').textContent = count;
    panel.querySelector('.records').innerHTML = markup || '<p class="no-match">没有符合条件的记录，试试其他关键词或重置筛选。</p>';
  };
  controls.forEach(input => { input.oninput = redraw; });
  panel.querySelector('.reset').onclick = () => {
    controls.forEach(input => { input.value = input.options ? input.options[0].value : ''; });
    redraw();
    controls[0].focus();
  };
  redraw();
}

function timeline() {
  show('history', pages.history, '从站南的雪屋到四区的街道。日期按事件、设计或实地记录发生的时间编排。', '<div id="collection"></div>');
  const month = e => Number(e.date.slice(5, 7)) + ' 月';
  collection('搜纪事、地点或旧称', [
    ['月份', choices(db.events.map(month), '全部月份')],
    ['分类', choices(db.events.map(e => e.category), '全部分类')],
    ['顺序', '<option>从近到远</option><option>从远到近</option>'],
  ], (term, m, category, order) => {
    const rows = db.events.filter(e => (!m || m === month(e)) &&
      (!category || e.category === category) && matchesText(eventText(e), term));
    if (order === '从近到远') rows.reverse();
    return [`2026 年 · ${rows.length} / ${db.events.length} 条纪事`, joinHTML(rows, (e, i) => {
      const first = !i || month(rows[i - 1]) !== month(e);
      return `${first ? `<h2 class="month">${month(e)}</h2>` : ''}
        <section class="moment">
          <div><time datetime="${e.date}">${dateLabel(e.date)}</time><span class="tag">${e.category}</span></div>
          <div><h3><a href="#event-${e.id}">${e.title}</a></h3>
          <p>${e.text}</p>${crosslinks(e.places)}</div>
        </section>`;
    })];
  });
}

function buildings(key) {
  const p = db.projects.find(item => item.id === key);
  if (p) {
    const story = stories.find(s => s.records.some(id => p.events.includes(id)));
    show('projects', p.name, p.status, `<div class="reading">
      <p class="lead">${p.text}</p>${crosslinks(key === 'galleryPrinted' ? [87, 88] : p.point ? [p.point] : [])}
      ${figure(key)}
      ${p.events.length ? '<h2>建设记录</h2>' + eventList(p.events.map(id => events.get(id))) : ''}
      <nav class="further">
        ${story ? storyLink(story) : ''}
        ${p.point === 23 ? '<a href="#shop">云廊货牌 →</a>' : ''}
        ${/QL[0-9]/.test(p.name) ? `<a href="#rail-${p.name.split(' ')[0]}">查阅线路 →</a>` : ''}
        <a href="#projects">全部工程 →</a>
      </nav></div>`);
    return;
  }
  show('projects', pages.projects, '建筑有时换名，有时拆除重建。这里分别记下旧楼、设计稿、施工进度与开门营业的日子。',
    `<a class="feature" href="#read-halls"><img src="images/gallery-halls.jpg" alt="双馆鸟瞰设计图">
    <span><small>专题读本　/　建筑方案</small><strong>走进巡丘艺术馆</strong>从单人存档的第一块底座，到雪地里的南北双馆 →</span></a><div id="collection"></div>`);
  collection('建筑、项目或曾用名', [['进度', choices(db.projects.map(p => p.group), '全部进度')]], (term, status) => {
    const rows = db.projects.filter(p => (!status || p.group === status) && matchesText(projectText(p), term));
    return [`${rows.length} / ${db.projects.length} 项工程`, joinHTML(rows, p => `
      <section class="project-item"><div><h3><a href="#project-${p.id}">${p.name}</a></h3>
        <span class="tag" data-status="${p.group}">${p.status}</span></div>
        <p>${p.text}</p><nav class="further">
        ${p.events.length ? `<a href="#project-${p.id}">${p.events.length} 条阶段记录 →</a>` : ''}
        ${p.point ? placeLink(p.point) : ''}
        ${p.id === 'galleryPrinted' ? placeLink(88) : ''}</nav>
      </section>`)];
  });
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
  show('rail', pages.rail, '五条线路包含通车段、在建段和规划站。点击有下划线的站名查坐标，点击线路编号换乘。', `
    <nav class="rail-tabs">${joinHTML(db.lines, l => `<a href="#rail-${l.id}" ${l === line ? 'aria-current="page"' : ''}>${badge(l)} ${l.name}</a>`)}</nav>
    <div class="rail-layout" style="--route:${line.color}">
      <div class="station-list">${stops}</div>
      <div class="rail-info"><h2>${line.id}　${line.name}</h2><p>${line.note}</p>
        <p class="subtle">坐标依次为 X、Y、Z。白鹿原为越行站，停靠请看游戏内指示。</p>
        ${eventList(line.events.map(id => events.get(id)))}
        <figure>${photo('QLRT.webp', '秋鹿轨道交通线路图 · 2026 年 12 月 1 日版')}
        <figcaption>12 月 1 日版原图，含后来删去的江月站。本站已按 12 月 23 日版更新站序。</figcaption></figure>
      </div>
    </div>`);
}

function citizens() {
  const districtList = [[80, '8 月 1 日设区', [72, 47, 17, 84]], [81, '8 月 1 日设区', [20, 22, 23, 87]],
    [83, '9 月 26 日定名', [51, 52]], [82, '12 月 5 日设区', [60, 61, 89]]];
  const roles = ['市长，创建秋鹿，负责香雪老城与市内建设。', '较星矢先加入，曾住香雪路 1 号，也建了尼科园。',
    '参与月海商务区、轨交建设和线路制图，创办秋鹿建设银行。', '为汉堡区取名，参与小彼得堡建设。', '负责站北新区，建成站北宾馆，规划湾华线。'];
  show('citizens', pages.citizens, '2026 年 7 月 8 日秋鹿聚落成立，12 月 5 日改称秋鹿市。12 月 22 日所见牛腩官网名册仍列作「秋鹿镇」，登记类型为聚落。',
    `<h2>沿河与铁路划分的四区</h2>
      <div class="district-list">${joinHTML(districtList, ([id, when, spots]) => {
        const p = places.get(id);
        const lead = db.people.find(person => person.district === p.name);
        return `<section><h3><a href="#place-${id}">${p.name}</a></h3>
          <small>${when}　·　区长 ${lead.name}</small>
          <p>${p.note.replace(/^(8 月 1 日设区。|与香雪区同日设立。|12 月 5 日设区，ovo 任区长。)/, '')}</p>${crosslinks(spots)}</section>`;
      })}</div>
    <h2>五位成员</h2><p class="subtle">按创建或加入聚落的日期排列。入服、加入交流群、担任区长另有时间。</p>
    <div class="people">${joinHTML(db.people, (person, i) => `
      <div><a href="#event-${person.event}">${dateLabel(person.date)}</a>
        <div><strong>${person.name}</strong><small>${person.player}</small></div>
        <p>${roles[i]}</p></div>`)}</div>
    <nav class="further"><a href="#read-names">从旧地名找今天的秋鹿 →</a><a href="#event-rename">更名记录</a><a href="#joinus">加入秋鹿</a></nav>`);
}

// Preserve sign wording while also accepting common Chinese translations and spelling variants.
function productText(p) {
  const dictionary = { Crimson: '绯红', Warped: '诡异', Button: '按钮', Door: '门', Fence: '栅栏', Gate: '门',
    Hyphae: '菌核', Planks: '木板', Pressure: '压力', Plate: '板', Sign: '告示牌', Slab: '台阶',
    Stairs: '楼梯', Stem: '菌柄', Trapdoor: '活板门' };
  const alias = p.name.split(' ').map(word => dictionary[word] || word).join('').replace('从林', '丛林').replace('压力版', '压力板');
  return searchText(p.name, alias, alias.replace(/^(绯红|诡异)/, '$1木'));
}

const price = value => value.toFixed(2) + ' ₦';
const lowPrice = p => Math.min(...p.offers.map(o => o[0]));
function market(key) {
  const product = db.products.find(p => encodeURIComponent(p.name) === key);
  if (product) {
    show('shop', product.name, '云廊商贸 · 2026 年 12 月 28 日挂牌记录，价格以游戏内货牌为准。', `
      <div class="reading"><p class="lead"><a href="#place-23">月海大道 3 号</a>　·　${product.offers.length} 块同名货牌</p>
      <div class="price-list">${joinHTML([...product.offers].sort((a,b) => a[0] - b[0]), ([amount, ...xyz]) => `
        <div><strong>${price(amount)}</strong><span>${xyz.join('　')}</span>
        <button type="button" data-copy="${xyz.join(' ')}">复制坐标</button></div>`)}</div>
      <a class="more" href="#shop">返回全部货牌 →</a></div>`);
    return;
  }
  show('shop', pages.shop, '月海大道 3 号 · 2026 年 12 月 28 日的 150 块出售牌。同名合并，单价单位为游戏内牛币，库存和售价请到店确认。',
    '<nav class="further"><a href="#place-23">地图上的云廊商贸</a><a href="#project-cloudSigns">从秋鹿商贸到云廊商贸</a></nav><div id="collection"></div>');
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

// The reader links narrative passages to the same places and dated entries as the indexes.
const stories = [
  {
    id: 'walk', title: '从秋鹿站出发，走一趟老城', image: 'PAGE1.webp', caption: '早期的城际车站与下山道路',
    brief: '从第一座小桥走到冰河街，在图书馆挑一本书，再从地下穿过嫦娥江。',
    records: ['bridge0', 'firstHome', 'cafeIce', 'upperWalk', 'lowerWalk', 'bookShelf'],
    text: `
      <h2>第一站　香雪路小桥</h2><p>到秋鹿站先别急着换乘。出 A 口沿迎宾路走，找秋鹿大桥西端往南的那座小桥。道明第一次来牛腩，就在这片雪地上搭了雪屋、架了桥。雪屋没留下来，桥还在。往下看，桥下的石英柱是 11 月迁建 QL1 站台时添的。</p>
      ${crosslinks([36, 42, 72, 2])}
      <h2>第二站　拐进冰河街</h2><p>沿香雪路往南，白色小楼是 1 号。往 2 号的方向找，可以看见樱木唱片店的箭头。到冰河街向东走，在步行街口认准圆顶，冰河咖啡店就在那里。若想绕去河面看船，从冰河街口沿金鹿小道下木阶，尽头是皇家鹦鹉号的登船点。</p>
      ${crosslinks([3, 64, 8, 70, 19])}
      <h2>第三站　街道在这里换名字</h2><p>从咖啡店往南，经过海腩之家和意莉亚家庭餐厅。穿过雪月路，刚才的上腩路就成了下腩路。东侧是图书馆，西侧是康腩药店。12 月底的书架上，能找到《清月随记》《牛腩异闻录》《泥沼》和《海沟》。</p>
      ${crosslinks([47, 9, 10, 11, 12])}
      <h2>下一程　月海港岸</h2><p>在香雪路站上 QL3，往会展中心方向坐。想去维加斯城就坐一站，去市政厅则坐到行政中心，从 C 口出去。坐到终点，从会展岛上的圆环沿海边栈道折返，路上有红白棚顶的海鲜大排档。</p>
      ${crosslinks([40, 39, 37, 38, 45, 27])}`,
  },
  {
    id: 'halls', title: '从底座到双馆，巡丘的二十一天', image: 'gallery-halls.jpg', caption: '巡丘艺术馆 · 舟山双馆版鸟瞰方案图',
    brief: '12 月 6 日刚打好底座，27 日双馆建进了牛腩。沿着展廊去找南馆过街口。',
    records: ['artBase', 'artShell', 'galleryOutline', 'galleryPrinted', 'galleryMeasured'],
    text: `
      <h2>从夜景到雪地里的白墙</h2><p>12 月 6 日，星矢的单人存档里还只有底座。四天后，跨过街道的玻璃连廊已经亮起灯。到 26 日，施工者开始在牛腩的雪地上放样。27 日平好地，两座馆之间的转弯路、白色外墙和临时挡雪棚都成了现实。</p>
      <div class="plates">${photo('xunqiu-20261210.webp','12 月 10 日 · 早期方案夜景')}${photo('gallery-north.jpg','北馆街景 · 方案图')}</div>
      <p class="subtle">早期夜景与双馆版北馆街景。文中的设计图展示规划效果。</p>
      <h2>从北馆到南馆</h2><p>北馆入口在雪月路高架南侧。到南馆，先找坡地画廊一层的「全景长卷」牌，再沿过街口走。双馆主体已经建好，但部分外墙和展面还要调整。截至 12 月 29 日中午，未见开馆记录。</p>
      ${crosslinks([87, 88])}
      <div class="plates">${photo('gallery-atrium.jpg','挑空展厅 · 方案图')}${photo('gallery-south.jpg','南馆临窗展廊 · 方案图')}</div>
      <p class="subtle">挑空展厅与南馆临窗展廊方案。</p>
      <h2>为什么图纸上差一格</h2><p>施工表列了 68 处导视牌。12 月 28 日逐一找过去，62 处比设计坐标偏东一格，南馆过街口那块还向北偏了一格。余下五处所在的区块，最后保存时双馆尚未建成。所以看图时，空白处只能说明那一带的地表记录偏早。</p>
      <p><a href="#project-galleryPrinted">查阅双馆工程档案 →</a></p>`,
  },
  {
    id: 'names', title: '旧照片里的秋鹿，今天叫什么', image: 'PAGE3.webp', caption: '公铁大桥与行政中心',
    brief: '香雪站、迎宾大桥、秋鹿一路、喜港街道，沿旧名找回今天的地点。',
    records: ['renameAsk', 'bridgeRename', 'xiStreet', 'roadChoice2', 'rename', 'settlement'],
    text: `
      <h2>香雪站和香雪路站，差了一个字</h2><p>8 月 14 日更名前，城际 S6 的秋鹿站叫香雪站。今天仍在运营的香雪路站位于雪月路和香雪路交会处，在那里换乘的是 QL2 和 QL3。若要搭城际，请沿 QL2 再坐到秋鹿站。</p>
      ${crosslinks([36,40])}
      <h2>8 月 31 日，桥与路一起改名</h2><p>旧照片里的迎宾大桥就是秋鹿大桥，桥东的月海路也在同一天改称月海大道。迎宾这个名字还在，秋鹿站西侧是迎宾路，站北四车道则叫迎宾大道。</p>
      ${crosslinks([42,68,62,60])}
      <h2>从一路、二路到雪月、冬枫</h2><p>沿着今日的雪月路找，可以对上秋鹿一路的旧门牌。与它相交的冬枫路曾有秋鹿二路、南北快速路的叫法。旧名曾分段换牌，留意照片的方向和时间。</p>
      ${crosslinks([49,66])}
      <h2>地名也会合并</h2><p>11 月 3 日，月海设立喜港街道。第二天，喜港并入巡丘街道。12 月 5 日，更名轮到了整个聚落。秋鹿市政府的牌子挂在月海大道 1 号，牛腩的名册仍以秋鹿镇列出这个聚落。</p>
      ${crosslinks([81,20])}`,
  },
  {
    id: 'bell', title: '小铃口袋里的枫叶', image: 'xiaoling.webp', caption: '秋鹿市看板娘 · 鹿小铃',
    brief: '她的名字来自领口的金铃。披风里藏着一颗金星，右口袋里还有一片枫叶。',
    records: ['characters','appearance','bellOnline','shortFilm','bellOffline'],
    text: `
      <h2>给新朋友留一片枫叶</h2><p>2026 年 12 月 12 日，秋鹿有了自己的看板娘。「鹿」来自城名，「小铃」来自领口的金铃。设定里的她有点怕生，却喜欢陪来客散步。看到好看的枫叶，她会先挑一片，放在右边的口袋里。</p>
      <p>小铃和导览角色星矢的游戏皮肤里还有一对小细节。她的披风上绣着金铃，内衬藏着星矢的金星。翻过星矢的披风，里面有小铃送的一片红枫叶。</p>
      <h2>站台上等你</h2><p>在短片《叮铃，秋鹿见！》冬日篇里，小铃先在秋鹿站等人，后来在雪里递出了枫叶。镜头里那趟列车走的是 QL2 鹿幻线，越过白鹿原站，下一段画面已经在幻想乡的人间之里。</p>
      ${crosslinks([36,41,53])}
      <h2>从第一声问候到最后一天</h2><p>最早的群聊机器人只会回应早安和晚安，欢迎词里有河边的长椅和对岸渐次亮起的灯。12 月 29 日中午 12 时，机器人按告示停止全部群聊服务，开发维护同时结束。鹿小铃作为秋鹿的看板娘保留，秋鹿数据库继续独立整理城市档案。</p>`,
  },
  {
    id: 'banks', title: '从上腩大厦到末地的八处柜台', image: 'PAGE2.webp', caption: '香雪老城的沿街建筑',
    brief: '从香雪区第一家支行出发，按开业日读秋鹿建设银行的游戏内网点沿革。',
    records: ['bank0','outlets','lb','bifang','snowJoin','gensoOpen','cloudSetup','endOpen','renamePlain','bankCheck'],
    text: `
      <h2>最早的支行就在香雪路</h2><p>8 月 30 日，星矢创办秋鹿建设银行。上腩大厦西侧，隔着四格的两块招牌都写着香雪区支行。附近还能找到岚雪银行秋鹿办事处，后者隶属雪稻的岚雪银行。</p>
      ${crosslinks([4,30,6])}
      <h2>八个网点的开业日</h2>
      <div class="event-list">${joinHTML(db.banks, b => `<div><time datetime="${b.date}">${dateLabel(b.date)}</time>${b.name}</div>`)}</div>
      <p>凯莫诺网点开业的次日改设东南分行。平野川支行开业时当地还叫陆南，12 月 2 日地名变更，4 日已有新招牌。幻想乡的用房先建成，又过三天才开业。</p>
      <h2>哪些地点没有列入</h2><p>影京分行有过选址，未曾开业。建设大厦曾考虑安排总行，营业情况待考。表中记录的是曾经开业的日期，今天能否办理业务请看游戏内柜台。</p>`,
  },
  {
    id: 'newnan', title: '秋鹿与牛腩，沿着城际回望', image: 'ql2-20261128.webp', caption: '鹿幻线通车合影 · 2026 年 11 月 28 日',
    brief: '从 2020 年第一段城际通车，到西南雪原出现秋鹿。把两段年表接在一起读。',
    records: ['entry','founding','paper','ql2Reach','photo','ovo','rename','hotelOpen'],
    text: `
      <h2>在秋鹿出现之前</h2><p>早在道明从 S6 下车的六年前，新城南和松原南之间就有了第一段城际。那一年，牛腩广场建成，《牛腩时报》也出了第一期。以下节选自《秋鹿与牛腩》，保留只记到月份的条目。</p>
      <div class="event-list years">${joinHTML(db.newnan, entry => `<div><time datetime="${entry.date}">${entry.date}</time>${entry.title}</div>`)}</div>
      <h2>后来，S6 沿线多了一处聚落</h2><p>2026 年 6 月，道明在车站南侧留下第一座小桥。8 月，《牛腩时报》第 32 期上册把秋鹿列进 S6 沿线聚落。11 月，从秋鹿通往幻想乡的鹿幻线开通，月末的市政厅合影为这件事留下一张照片。</p>
      <p><a href="issues/2026-11.pdf" target="_blank" rel="noopener">阅读《秋鹿月刊》十一月刊 ↗</a></p>`,
  },
];

function reader(key) {
  const story = stories.find(s => s.id === key);
  if (!story) {
    show('read', pages.read, '从一条路线、一个名字或一张照片读起。篇末附地点与纪事，可接着查阅。', `
      <div class="essays">${joinHTML(stories, s => `
        <a href="#read-${s.id}"><img src="images/${s.image}" alt="" loading="lazy">
        <div><h2>${s.title}</h2><p>${s.brief}</p></div></a>`)}</div>`);
    return;
  }
  const next = stories[(stories.indexOf(story) + 1) % stories.length];
  show('read', story.title, story.brief, `
    <div class="reading prose ${story.id}"><figure>${photo(story.image, story.caption)}
    <figcaption>${story.caption}</figcaption></figure>
    ${story.text}<h2>相关纪事</h2>${eventList(story.records.map(id => events.get(id)))}
    <nav class="further"><a href="#read">返回专题读本</a>下一篇　${storyLink(next)}</nav></div>`);
}

function addResult(url, title, detail, body) {
  index.push({url: '#' + url, title, detail, text: searchText(title, detail, body)});
}
for (const p of db.places) addResult('place-' + p.id, p.name, '地图 · ' + p.sub, placeText(p));
for (const p of db.projects) addResult('project-' + p.id, p.name, '建设沿革 · ' + p.status, projectText(p));
for (const l of db.lines) {
  addResult('rail-' + l.id, l.id + ' ' + l.name, '线路与车站', searchText(l.note, l.stops.map(s => s.name)));
  for (const s of l.stops.filter(s => !s.point)) {
    addResult('rail-' + l.id, s.name + '站', l.id + ' · ' + s.status, [s.en, l.name]);
  }
}
for (const p of db.people) addResult('citizens', p.name + ' · ' + p.player, '成员 · ' + p.date, p.district);
for (const s of stories) {
  const article = document.createElement('div');
  article.innerHTML = s.text;
  addResult('read-' + s.id, s.title, '专题读本', [s.brief, article.textContent]);
}
for (const e of db.events.slice().reverse()) addResult('event-' + e.id, e.title, e.date + ' · ' + e.category, eventText(e));
db.products.forEach(p => addResult('product-' + encodeURIComponent(p.name), p.name, '云廊货牌 · ' + price(lowPrice(p)) + (p.offers.length > 1 ? ' 起' : ''), productText(p)));
for (const el of all('[data-count]')) el.textContent = db[el.dataset.count].length;

function show(page, title, explanation, markup) {
  document.title = title + ' | 秋鹿市';
  archive.dataset.page = page;
  archive.innerHTML = `
    <nav class="book-nav" aria-label="数据库导航">
      <a href="#top"><span class="town-icon" aria-hidden="true"></span>秋鹿市</a>
      ${joinHTML(Object.keys(pages), key => `<a href="#${key}" ${key === page ? 'aria-current="page"' : ''}>${pages[key]}</a>`)}
    </nav>
    <header class="book-title">
      ${title !== pages[page] ? `<a href="#${page}">← ${pages[page]}</a>` : ''}
      <h1 tabindex="-1">${title}</h1><p>${explanation}</p>
    </header>
    ${markup}
    <footer>秋鹿数据库 · 公开选编　/　资料截至 ${db.cutoff}（北京时间）<br>
    <a href="#top">秋鹿市首页</a>　·　<a href="#joinus">加入秋鹿</a></footer>`;
  $('.breadcrumb .truncate').textContent = '秋鹿市 / ' + title;
  for (const navItem of all('#archive nav [aria-current]')) {
    navItem.scrollIntoView({block:'nearest', inline:'nearest'});
  }
}

archive.addEventListener('click', event => {
  const copy = event.target.closest('[data-copy]');
  if (copy) copyText(copy.dataset.copy, '坐标');
});

let atlasView;
function route(change) {
  const hash = location.hash;
  const [part, ...pieces] = hash.slice(1).split('-');
  const key = pieces.join('-');
  const page = Object.hasOwn(sections, part) ? sections[part] : part;
  const inBook = Object.hasOwn(pages, page);
  const wasHome = archive.hidden;
  const home = $('#home');
  updateSelection(inBook ? '#' + page : hash);
  if (page === 'atlas' && atlasView) {
    atlasView.select(Number(key));
    return;
  }
  atlasView?.destroy();
  atlasView = null;
  home.hidden = inBook;
  archive.hidden = !inBook;
  if (!inBook) {
    archive.replaceChildren();
    document.title = $('.breadcrumb .truncate').textContent = originalTitle;
    revealPhoto(hash);
    if (!wasHome || hash) {
      const dest = document.getElementById(hash.slice(1));
      if (dest && dest !== document.body && dest !== $('#main')) dest.scrollIntoView();
      else window.scrollTo(0, 0);
    }
    return;
  }
  switch (page) {
    case 'history': part === 'event' ? detail(key) : timeline(); break;
    case 'projects': buildings(key); break;
    case 'atlas': atlasView = buildAtlas(Number(key)); break;
    case 'rail': railways(key); break;
    case 'citizens': citizens(); break;
    case 'shop': market(key); break;
    case 'read': reader(key); break;
  }
  window.scrollTo(0,0);
  $('#archive h1').focus({preventScroll: true});
  // Return readers to the item they just left, even in the middle of a long list.
  if (change?.oldURL && page === part && !key) {
    const previous = new URL(change.oldURL).hash;
    const origin = all('#collection a, .essays a').find(a => a.hash === previous);
    if (origin) {
      origin.focus({preventScroll: true});
      if (origin.getBoundingClientRect().bottom > innerHeight - 60) {
        origin.scrollIntoView({block: 'center'});
      }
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
