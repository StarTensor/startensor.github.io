'use strict';

// Linked by player ID so a new entry in the register cannot shift another person's profile.
const profiles = {
  Dawmin: {
    role:'创建者、市长 · 香雪区长', focus:'红石与轨道交通',
    intro:'道明从 S6 香雪站下车，在站南搭起雪屋和第一座小桥。7 月 8 日，他创立了秋鹿，后来又用书与笔写下《秋鹿发展史》。2027 年元旦，秋鹿正式建镇，牛腩名册登记他为镇长。',
    work:'他还在手记中记下了第一版赛马机的设计日期。今天，维加斯城地下的红石电路仍是赛马大亨的核心。12 月，他在江月路南侧建成了 QL15 的第一座有轨站。',
    links:['horseDesign','tramBuild','townStatus']
  },
  niko201011: {
    role:'早期成员', focus:'香雪路与尼科园',
    intro:'7 月 24 日，niko 先于星矢加入秋鹿。从那天起，聚落从一个人变成了三个人。四天后，道明腾出桥南的小楼，niko 搬进了香雪路 1 号。',
    work:'小楼东边的栈道沿坡向南，一直通到麦田旁的木台。niko 后来还建了自己的住宅尼科园。搬离以后，园子保留下来，规划中的 QL6 内环线在这里分列尼科园南、尼科园北两站。',
    links:['newcomer','nikoMove']
  },
  StarTensor: {
    role:'月海区长', focus:'市区建设与制图',
    intro:'星矢负责嫦娥江东岸的月海区，参与商务区建设、轨交规划和线路制图。8 月 30 日，他创办秋鹿建设银行，第一家支行开在香雪路的上腩大厦。',
    work:'12 月，他以区块数据为底图整理建筑轮廓，又把巡丘艺术馆从单人存档里的底座做成跨街相连的南北两馆。跨年夜，他又为秋鹿环画出潮汐会堂的新设计，和大家一起改建。',
    links:['mapsShared','galleryPrinted','hallRush']
  },
  yefff: {
    role:'汉堡区长', focus:'汉堡区与小彼得堡',
    intro:'叶子是秋鹿的第四位成员。加入的第二天，他选定了建设地块。9 月 20 日，他为南面的项目提出「小彼得堡」这个名字。',
    work:'六天后，叶子为自己负责的片区取名「汉堡区」。他也参与了小彼得堡的建设。QL2 已铺轨经过这里，元旦方案也将这里列为 QL3 西延终点。本站尚未开放。站位东北侧的两组白色框架用途待考。',
    links:['peterChoice','burger']
  },
  ovoqwq121113: {
    role:'湾华区长', focus:'站北建设与湾华线',
    intro:'ovo 是秋鹿的第五位成员。他在 11 月 28 日加入聚落，次日提出了「站北一路」这个名字。12 月 5 日湾华区成立，他成为区长。',
    work:'站北一路以北的长楼是他建的站北宾馆。12 月 27 日竣工，当天就开门迎客。元旦，他为潮汐会堂主体收尾。他规划的 QL9 湾华线从秋鹿出发，经过体育馆和滑雪场。',
    links:['hotelOpen','bayRoute','hallWork']
  }
};
const districts = {
  80: { date:'8 月 1 日设区', event:'districtStart', stops:[40,17,47,84,41,99],
    text:'从香雪路小桥往南是最早的一批住宅和店铺。沿雪月路向东能走到维加斯城，地下是红石赛马场。QL2 和 QL3 在香雪路站交会，往南是白鹿原站，B 口指示牌就在江月塔楼东侧。' },
  81: { date:'8 月 1 日设区', event:'districtStart', stops:[37,20,22,23,100,87,28],
    text:'从行政中心站出站，顺着月海大道依次能找到 1 号市政府、2 号城建展览馆和 3 号云廊商贸。建设大厦南侧是莫斯科银行秋鹿分行。往南可见巡丘艺术馆的连廊，沿海印路向东可到改建后的秋鹿环。' },
  83: { date:'9 月 26 日定名', event:'burger', stops:[52,51,50],
    text:'小彼得堡是叶子参与建设的南部项目。QL2 从白鹿原向南进入这一带，再向西通往幻想乡。元旦的 QL3 方案也从香杨山转向这里。现有铺轨属于 QL2，车站尚未开放。' },
  82: { date:'12 月 5 日设区', event:'bayLead', stops:[36,61,1,89,93,94],
    text:'站北一路南侧是城际铁路，路北有两栋沿街小楼。找宾馆要继续向北，从东侧可认准站北一路 5 号门牌，西侧有大堂导向牌。「站北一路 1 号」的门牌在另一处。规划中的 QL9 湾华线将经过这里。' }
};
const memberURL = p => '#member-'+p.player;
const leader = r => db.people.find(p=>p.district===r.name);
const areaFor = p => db.regions.find(r=>r.name===p.district);
const yearDate = stamp => stamp.replaceAll('-','.');
const nextArrow = '<svg aria-hidden="true"><use href="#arrow"/></svg>';
$('.crew').innerHTML=joinHTML(db.people,p=>`<a href="${memberURL(p)}">
  <strong>${p.name}</strong><small>${p.player}</small><span>${profiles[p.player].focus}</span></a>`);
for(const p of db.people) {
  const info=profiles[p.player];
  addResult(memberURL(p).slice(1), p.name+' · '+p.player, '成员介绍 · '+info.role, [p.district,info.intro,info.work,info.focus]);
}
for(const r of db.regions) {
  addResult('region-'+r.id,r.name,'区域介绍 · 区长 '+leader(r).name,[places.get(r.id).note,districts[r.id].text]);
}

function members(selected) {
  show('members',pages.members,'2026 年 7 月，道明在车站南侧创立秋鹿。到 11 月，聚落已有五位成员。以下按创建或加入聚落的日期排列。',`
    <div class="member-list">${joinHTML(db.people,p=>{
      const info=profiles[p.player], region=areaFor(p);
      return `<article class="profile" data-profile="${p.player}" tabindex="-1">
        <div class="identity-col">
          <h2><a href="${memberURL(p)}">${p.name}</a></h2>
          <code>${p.player}</code>
          <strong>${info.role}</strong>
          <a class="when" href="#event-${p.event}">${yearDate(p.date)} ${p.event==='founding'?'创建':'加入'}</a>
        </div>
        <div class="profile-text"><h3>${info.focus}</h3><p>${info.intro}</p><p>${info.work}</p>
          <nav class="further">
            <a href="#history?member=${p.player}">相关纪事 ${filterRecords(new URLSearchParams({member:p.player})).length} 条 ${nextArrow}</a>
            ${region?`<a href="#region-${region.id}">${region.name}</a>`:'<a href="#rail-QL3">QL3 规划站序</a>'}
            ${joinHTML(info.links,key=>`<a href="#event-${key}">${events.get(key).title}</a>`)}
          </nav>
        </div>
        <div class="member-skin">
          <canvas width="384" height="592" tabindex="0" role="img" aria-label="${p.name}（${p.player}）的 Minecraft 皮肤"
            aria-description="拖动或用方向键旋转，双击或按 Home 键复位" title="拖动旋转，双击复位"></canvas>
          <svg aria-hidden="true" viewBox="0 0 144 24">
            <path d="M14 5C-21 24 165 24 130 5M14 5l-9 1m9-1-3 8M130 5l9 1m-9-1 3 8"/>
          </svg>
        </div>
      </article>`;
    })}</div>
    <nav class="further"><a href="#regions">区域介绍</a><a href="#history?category=成员">成员纪事</a><a href="#joinus">加入秋鹿 ${nextArrow}</a></nav>`);
  const rows = all('.member-list .profile');
  for (const row of rows) {
    mountSkin(row.querySelector('canvas'), window.QIULU_SKINS[row.dataset.profile]);
  }
  return rows.find(el=>el.dataset.profile===selected);
}

// Draw the same shorelines, islands and road alignments as the atlas.
// Use the surveyed boundary for 湾华 rather than outlining its cropped northern edge.
function regionMap() {
  const polyline = pts => pts.map(point=>point.join(',')).join(' ');
  const districtShapes = joinHTML(db.regions, r=>{
    const p=places.get(r.id);
    const shape=joinHTML([p.poly,...p.islands],ring=>`<polygon points="${polyline(ring)}"/>`);
    return `<a href="#region-${r.id}" aria-label="${p.name}" style="--area:${p.color}" data-area="${p.id}">
      <g fill="currentColor" stroke="${p.boundary?'none':'currentColor'}" stroke-dasharray="${p.rough?'7 5':'none'}">${shape}</g>
      ${p.boundary?`<polyline points="${polyline(p.boundary)}" fill="none" stroke="currentColor" stroke-dasharray="7 5"/>`:''}
    </a>`;
  });
  const roads=joinHTML(db.places.filter(p=>p.cat==='道路'),p=>`<polyline points="${polyline(p.p)}"/>`);
  const buildings=joinHTML(db.places.filter(p=>p.poly&&['建筑','地铁'].includes(p.cat)),p=>`<polygon points="${polyline(p.poly)}"/>`);
  const labels=joinHTML(db.regions,r=>{
    const p=places.get(r.id), [x,z]=p.caption;
    return `<a data-area="${r.id}" href="#region-${r.id}" style="--area:${p.color}" tabindex="-1" aria-hidden="true">
      <text x="${x}" y="${z}" text-anchor="middle">${r.name}</text></a>`;
  });
  return `<aside class="locator">
    <svg viewBox="-7160 4800 720 968" class="region-map" role="group" aria-label="四区示意图，选择区名阅读介绍">
      <defs><pattern id="axis-grid" width="64" height="64" patternUnits="userSpaceOnUse"><path d="M0 64V0H64" fill="none" stroke="var(--border)" stroke-width="1"/></pattern></defs>
      <rect x="-7160" y="4800" width="720" height="968" fill="url(#axis-grid)" stroke="none"/>
      ${districtShapes}
      <g class="road-lines">${roads}</g><g class="city-blocks">${buildings}</g>
      <g class="s6-line"><path d="M-7142 5110H-6470"/><circle cx="-6973" cy="5110" r="8"/>
      <text x="-6586" y="5093">S6 城际</text></g>
      ${labels}
    </svg>
    <a class="locator-link" href="#atlas?view=district">在电子地图中查看四区 ${nextArrow}</a>
    <p>正北朝上。虚线为示意界线，图幅边缘和填色范围不代表市界。</p>
  </aside>`;
}

function regions(selected) {
  show('regions',pages.regions,'从 S6 秋鹿站出发，向南进入香雪老城，向北是湾华。过嫦娥江可到月海，白鹿原半岛的西侧隔水望向汉堡。',`
    <div class="region-layout">${regionMap()}
    <div class="region-list">${joinHTML(db.regions,r=>{
      const p=places.get(r.id), head=leader(r), info=districts[r.id];
      const summary=p.note.replace(/^(8 月 1 日设区。|与香雪区同日设立。|12 月 5 日设区，ovo 任区长。)/,'');
      return `<article class="region" data-region="${p.id}" tabindex="-1" style="--area:${p.color}">
        <div class="region-title"><h2><a href="#region-${p.id}">${p.name}</a></h2>
        <a href="#event-${info.event}">${info.date}</a><a href="${memberURL(head)}">区长　${head.name}</a></div>
        <p>${summary}</p><p>${info.text}</p>${crosslinks(info.stops)}
        <nav class="further"><a href="#place-${p.id}">在地图上定位 ${nextArrow}</a>
          <a href="#history?region=${p.id}">区域纪事 ${nextArrow}</a></nav>
      </article>`;
    })}</div></div>
    <nav class="further"><a href="#event-boundaries">四区分界依据</a><a href="#members">成员介绍</a></nav>`);
  const sections=all('.region');
  const emphasize=id=>all('.locator [data-area]').forEach(a=>a.classList.toggle('highlight',a.dataset.area===id));
  for(const el of sections){
    el.onmouseenter=el.onfocusin=()=>emphasize(el.dataset.region);
    el.onmouseleave=el.onfocusout=()=>emphasize(selected);
  }
  emphasize(selected);
  return sections.find(el=>el.dataset.region===selected);
}
