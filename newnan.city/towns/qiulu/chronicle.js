'use strict';

// Only the public summaries and associations in the city register are indexed.
const monthOf = e => e.date.slice(0, 7);
const months = unique(db.events.map(monthOf));
const normalizeText = text => text.normalize('NFKC').toLowerCase().replace(/\s+/g, '');
const relatedPeople = e => db.people.filter(p => p.events.includes(e.id) ||
  [p.name, p.player].some(name => searchText(e.title, e.text).includes(name.toLowerCase())));
const relatedRegions = e => db.regions.filter(r => r.events.includes(e.id) ||
  e.places.includes(r.id) || [e.title,e.text,...e.places.map(id => places.get(id).sub)].some(text => text.includes(r.name)));
const chronicle = db.events.map(e => {
  const people = relatedPeople(e);
  const regions = relatedRegions(e);
  const topics = db.projects.filter(t => t.events.includes(e.id));
  const lines = db.lines.filter(l => l.events.includes(e.id));
  const labels = [...people.map(p=>p.name), ...regions.map(r=>r.name), ...topics.map(p=>p.name)];
  const fullText = searchText(eventText(e), labels, people.map(p=>p.player),
    topics.flatMap(t=>t.aliases), lines.flatMap(l=>[l.id, l.name]));
  return {e, people, regions, topics, labels, fullText, text:normalizeText(fullText)};
});
for(const {e,fullText} of chronicle.slice().reverse()) {
  addResult('event-' + e.id, e.title, e.date + ' · ' + e.category, fullText);
}

function parseTerm(word) {
  const token = normalizeText(word);
  // Full dates, month/day and Chinese shorthand match the record date exactly.
  const date = /^(?:(\d{4})[年./-])?(\d{1,2})(?:月|[./-])(\d{1,2})?日?$/.exec(token);
  if (date) return row => {
    const [y,m,d] = row.e.date.split('-');
    return (!date[1] || date[1] === y) && +date[2] === +m && (!date[3] || +date[3] === +d);
  };
  if (/^\d{4}[-./]\d{1,2}$/.test(token)) {
    const [year,month] = token.split(/[-./]/);
    return row => monthOf(row.e) === year + '-' + month.padStart(2,'0');
  }
  if (/^\d{4}年?$/.test(token)) return row => row.e.date.startsWith(token.slice(0,4));
  if (/^ql\d+$/.test(token)) {
    const code = new RegExp(token + '(?!\\d)');
    return row => code.test(row.text);
  }
  return row => row.text.includes(token);
}
function filterRecords(params, ignoreMonth=false) {
  const {q='',category,month,from,to,member,region,topic,source,place,order} = Object.fromEntries(params);
  const tests = q.trim().split(/\s+/).filter(Boolean).map(parseTerm);
  const hits = chronicle.filter(row => {
    const {e,people,regions,topics} = row;
    return (ignoreMonth || !month || monthOf(e) === month)
      && (!category || category === e.category)
      && (!from || from <= e.date) && (!to || e.date <= to)
      && (!source || e.sources.includes(source))
      && (!member || people.some(p => p.player === member))
      && (!region || regions.some(r => String(r.id) === region))
      && (!topic || topics.some(t => t.id === topic))
      && (!place || e.places.includes(Number(place)))
      && tests.every(test => test(row));
  });
  return order === 'asc' ? hits : hits.reverse();
}
const querySuffix = params => params.size ? '?' + params.toString() : '';
const historyRoute = params => '#history' + querySuffix(params);
const recordRoute = (e,params) => '#event-' + e.id + querySuffix(params);
const optionsFor = (rows,key) => joinHTML(rows,p=>`<option value="${p[key]}">${p.name}</option>`);
const escapeText = value => value.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function markTerms(value, words) {
  if (!words.length) return escapeText(value);
  const tokens = words.filter(w=>w.length<=80).slice(0,16).map(w=>w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (!tokens.length) return escapeText(value);
  return value.split(new RegExp('('+tokens.join('|')+')','ig'))
    .map((v,i)=>i%2?`<mark>${escapeText(v)}</mark>`:escapeText(v)).join('');
}
function timeline(params=new URLSearchParams()) {
  const first = db.events[0].date, last = db.events.at(-1).date;
  const datedPlaces = db.places.filter(p=>db.events.some(e=>e.places.includes(p.id)));
  show('history', pages.history, '从车站南侧的第一座雪屋，到秋鹿市正式建镇。选择月份，或按关键词、成员和区域查找记录。', `
    <div id="collection" class="chronicle">
      <form id="chronicle-search" role="search" aria-label="秋鹿纪事">
        <div class="search-line">
          <label class="chronicle-input"><svg aria-hidden="true"><use href="#glass"/></svg>
            <input name="q" type="search" aria-label="搜索秋鹿纪事" placeholder="搜索事件、旧称或线路，空格分隔关键词" autocomplete="off" maxlength="200"></label>
          <select name="category" aria-label="分类">${choices(db.events.map(e=>e.category),'全部分类')}</select>
          <select name="member" aria-label="成员"><option value="">全部成员</option>${optionsFor(db.people,'player')}</select>
          <select name="region" aria-label="区域"><option value="">全部区域</option>${optionsFor(db.regions,'id')}</select>
          <button type="button" class="extend" aria-expanded="false" aria-controls="advanced">更多筛选 <svg aria-hidden="true"><use href="#chevron"/></svg></button>
          <button type="reset" class="reset">重置</button>
        </div>
        <div id="advanced" hidden>
          <label>起始日期<input type="date" min="${first}" max="${last}" name="from"></label>
          <label>截止日期<input type="date" min="${first}" max="${last}" name="to"></label>
          <label>地图地点<select name="place"><option value="">全部地点</option>${optionsFor(datedPlaces,'id')}</select></label>
          <label>相关项目<select name="topic"><option value="">全部项目</option>${optionsFor(db.projects,'id')}</select></label>
          <label>资料依据<select name="source">${choices(db.events.flatMap(e=>e.sources),'全部依据')}</select></label>
        </div>
        <input type="hidden" name="month">
        <div class="results-line"><div role="status" aria-live="polite" id="hit-count"></div>
          <select name="order" aria-label="排序"><option value="">从近到远</option><option value="asc">从远到近</option></select>
        </div>
      </form>
      <div id="matches"></div>
    </div>`);
  const form=$('#chronicle-search');
  const toolbar=$('#advanced');
  const toggleMore=form.querySelector('.extend');
  const monthInput=form.elements.namedItem('month');
  const keyword=form.elements.namedItem('q');
  const chart=document.createElement('nav');
  chart.className='month-index';
  chart.setAttribute('aria-label','按月份筛选');
  chart.innerHTML=joinHTML(['',...months],m=>`<button type="button" data-month="${m}" title="${m?monthLabel(m):'全部月份'}" aria-pressed="false"><b></b><span>${m?Number(m.slice(5))+' 月':'全部'}</span></button>`);
  const title=archive.querySelector('.book-title');
  title.classList.add('chronicle-heading');
  title.append(chart);
  const displayMore = open => {
    toolbar.hidden=!open;
    toggleMore.setAttribute('aria-expanded',String(open));
  };
  for (const field of form.elements) {
    if (field.name && params.has(field.name)) {
      field.value=params.get(field.name).slice(0,200);
      if(field.selectedIndex===-1) field.selectedIndex=0;
    }
  }
  if (!months.includes(monthInput.value)) monthInput.value='';
  displayMore([...toolbar.querySelectorAll('input,select')].some(el=>el.value));
  toggleMore.onclick=()=>displayMore(toolbar.hidden);
  function redraw() {
    const values=new URLSearchParams();
    for(const [key,value] of new FormData(form)) if(value.trim()) values.set(key,value.trim());
    const target=historyRoute(values);
    if(location.hash!==target) history.replaceState(history.state,'',target);
    const matches=filterRecords(values,true);
    const rows=matches.filter(({e})=>!monthInput.value||monthOf(e)===monthInput.value);
    const count=month=>matches.filter(({e})=>!month||monthOf(e)===month).length;
    const high=Math.max(1,...months.map(count));
    for (const button of chart.children) {
      const m=button.dataset.month, n=count(m);
      button.setAttribute('aria-pressed',String(monthInput.value===m));
      button.querySelector('b').textContent=n;
      button.style.setProperty('--bar-size',m?(n/high*100)+'%':'100%');
    }
    const selected=[...toolbar.querySelectorAll('select,input')].filter(el=>el.value);
    toggleMore.firstChild.nodeValue='更多筛选'+(selected.length?' ('+selected.length+')':'')+' ';
    const words=keyword.value.trim().split(/\s+/).filter(Boolean);
    const active=values.size-(values.has('order')?1:0);
    const limits = values.has('from') || values.has('to')
      ? dateLabel(values.get('from') || first) + ' — ' + dateLabel(values.get('to') || last)
      : monthLabel(months[0]) + ' — ' + monthLabel(months.at(-1));
    $('#hit-count').innerHTML=`<strong>${rows.length}</strong> / ${db.events.length} 条纪事　<span>${monthInput.value ? monthLabel(monthInput.value) : limits}</span>`;
    const project=db.projects.find(p=>p.id===values.get('topic')) ||
      (!rows.length && words.length && db.projects.find(p=>!p.events.length &&
        [p.name,...p.aliases].some(a=>normalizeText(a)===normalizeText(keyword.value))));
    const summary=project?`<aside class="topic-summary"><strong>${project.name} · ${project.status}</strong>　${project.text}
      ${project.point?placeLink(project.point):''}</aside>`:'';
    const hint=values.get('from')>values.get('to')&&values.has('to')&&values.has('from')?
      '起始日期晚于截止日期，请调整日期范围。':project&&!project.events.length?
      '此项目只有进度说明，暂时没有可确定日期的公开纪事。':'没有符合条件的纪事。可以减少关键词或放宽日期范围。';
    const activePerson=db.people.find(p=>p.player===values.get('member'));
    const activeRegion=db.regions.find(r=>String(r.id)===values.get('region'));
    const output=joinHTML(rows,({e,labels,people},i)=>{
      const period=monthOf(e);
      const start=i===0||monthOf(rows[i-1].e)!==period;
      const refs=unique(labels.filter(name=>!e.text.includes(name)&&!e.title.includes(name)
        && (name===activePerson?.name || name===activeRegion?.name ||
          words.some(w=>normalizeText(name).includes(normalizeText(w)) ||
          people.some(p=>p.name===name&&normalizeText(p.player).includes(normalizeText(w)))))));
      return `${start?`<h2 class="month">${monthLabel(period)} <small>${count(period)} 条</small></h2>`:''}
        <article class="moment">
          <div><time datetime="${e.date}">${e.date.slice(5).replace('-', ' / ')}</time><button type="button" data-category="${e.category}">${e.category}</button></div>
          <div><h3><a href="${recordRoute(e,values)}">${markTerms(e.title,words)}</a></h3>
          <p>${markTerms(e.text,words)}</p>${refs.length?`<small>名录关联　${refs.join(' · ')}</small>`:''}</div>
          ${crosslinks(e.places)}
        </article>`;
    });
    $('#matches').innerHTML=summary+(output||`<p class="no-match">${hint} ${active?'<button type="button" data-clear>清除筛选</button>':''}</p>`);
  }
  chart.onclick=e=>{
    const button=e.target.closest('[data-month]');
    if(!button)return;
    monthInput.value=button.dataset.month===monthInput.value?'':button.dataset.month;
    redraw();
  };
  $('#matches').onclick=e=>{
    if(e.target.hasAttribute('data-clear'))form.reset();
    if(e.target.dataset.category){
      form.elements.namedItem('category').value=e.target.dataset.category;
      redraw();
      form.scrollIntoView({block:'start'});
    }
  };
  form.oninput=e=>{if(!e.isComposing)redraw()};
  form.oncompositionend=redraw;
  form.onsubmit=e=>{e.preventDefault();redraw()};
  form.onreset=event=>{
    event.preventDefault();
    for(const field of form.elements) if(field.name)field.value='';
    displayMore(false);
    redraw();
    keyword.focus({preventScroll:true});
  };
  redraw();
}

function detail(key,params) {
  const e = events.get(key);
  if (!e) return timeline(params);
  const subset = filterRecords(params);
  const position = subset.findIndex(item=>item.e===e);
  const adjacent = position<0 ? [] : [subset[position-1],subset[position+1]].filter(Boolean);
  const links=adjacent.map(({e:other})=>`<a href="${recordRoute(other,params)}"><time datetime="${other.date}">${dateLabel(other.date)}</time>${other.title}</a>`).join('');
  const {people,regions}=chronicle.find(row=>row.e===e);
  const back=historyRoute(params);
  show('history', e.title, `${monthLabel(monthOf(e))} ${Number(e.date.slice(-2))} 日　·　${e.category}`,
    `<div class="reading">
      <p class="lead">${e.text}</p>${crosslinks(e.places)}${figure(key)}
      <p class="source-note">资料依据　${e.sources.join(' · ')}</p>
      <nav class="further">${people.length||regions.length?'<small>名录关联</small>':''}${joinHTML(people,p=>`<a href="#member-${p.player}">${p.name}</a>`)}
        ${joinHTML(regions,r=>`<a href="#region-${r.id}">${r.name}</a>`)}</nav>
      ${db.town.some(t=>t.event===key)?`<nav class="further">${joinHTML(db.town.filter(t=>t.event!==key), t=>`<a href="#event-${t.event}">${dateLabel(t.day)} · ${events.get(t.event).title}</a>`)}</nav>`:''}
      ${visitLinks(key)}
      ${links?`<h2>${params.size?'相邻结果':'前后纪事'}</h2><div class="event-list">${links}</div>`:''}
      <a class="more" href="${back}">${params.size?'返回查询结果':'全部纪事'} →</a>
    </div>`);
  const link=archive.querySelector('.back-link');
  if(link&&params.size){link.href=back;link.textContent='← 返回查询结果'}
}
