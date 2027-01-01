'use strict';
// 秋鹿电子地图的公开版。底图、轮廓及勘察索引由数据库的公开选编生成。
const records = window.QIULU;
const {shapes, lines, probe} = window.QIULU_ATLAS;
const ps = records.places.map(p => ({
 ...p, ...shapes[p.id],
 history: records.events.filter(e => e.places.includes(p.id)).reverse()
}));
for (const line of records.lines) {
 Object.assign(lines[line.id], line);
 if (line.path.length) lines[line.id].p = line.path;
}
const siteLink = (route, text) => '<a target="_parent" href="index.html#' + route + '">' + escAtlas(text) + '</a>';

const $=q=>document.querySelector(q),$$=q=>[...document.querySelectorAll(q)],on=(e,k,f,o)=>e.addEventListener(k,f,o);
const city=$('#city'),g=city.getContext('2d',{alpha:false}),drawer=$('#drawer'),pane=$('#pane'),query=$('#query'),hover=$('#hover'),south=$('#south');
const db=Object.fromEntries(ps.map(p=>[p.id,p])),builds=ps.filter(p=>['建筑','店铺','地标'].includes(p.cat)),roads=ps.filter(p=>p.cat==='道路'),dists=ps.filter(p=>p.cat==='行政区'),sts=ps.filter(p=>p.cat==='地铁');
const lineCodes=Object.keys(lines).filter(l=>lines[l].p),stops=l=>lines[l].order.map(n=>sts.find(s=>s.name===n+'站'&&s.ports[l])).filter(Boolean);
const stationColor=(p)=>lines[Object.keys(p.nums)[0]].color,icons={建筑:'bld',店铺:'bld',地标:'spot',道路:'path',地铁:'metro',行政区:'map',地理:'map',坐标:'nav'};
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>', tag=l=>'<span class="tag" style="--c:'+(lines[l]?.color||'#607779')+'">'+l+'</span>', pill=s=>s?'<b class="flag '+(['未开放','未通车'].includes(s)?'red':'')+'">'+s+'</b>':'';
const val=x=>String(x).replace('-','−'), clamp=(v,l,h)=>Math.max(l,Math.min(h,v)),xy=(x,z)=>[ox+(x-X)*k,oy+(z-Z)*k],uv=(px,py)=>[X+(px-ox)/k,Z+(py-oy)/k],inView=(x,y,pad=0)=>x>=-pad&&x<W+pad&&y>=-pad&&y<H+pad;
let W=0,H=0,pixel=1,ox=0,oy=0,aw=0,ah=0,edge=0,phone=false,dock=0;
let X=-6812,Z=5250,k=1.5,base='base',tab='layers',view='town',picked=null,mode='全部',focusLine='',openInfo=null,cursor=null,hot=null,busy=false,tipTimer,results=[],areas=[],boxes=[];
let layer={build:true,road:true,metro:true,district:true,grid:false};
const byCat={'建筑':'build','地标':'build','店铺':'build','道路':'road','行政区':'district','地理':'district','地铁':'metro'};
const fonts='"HarmonyOS Sans SC","PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
const frames={town:[-7064,4983,-6492,5490],district:[-7275,4814,-6467,5764],rail:[-7470,5025,-6450,6170]};
const terrain={base:'images/terrain-0101.webp',blocks:'images/terrain-0101-blocks.webp',
 obase:'images/terrain-1210.webp',oblocks:'images/terrain-1210-blocks.webp'};
const pics={base:new Image(),blocks:new Image(),obase:new Image(),oblocks:new Image()};
// 逐块核查、历史牌文、测距。这里的外部字符串一律按文本插入。
const indexSign=rows=>new Map(rows.map(v=>[v.slice(0,3).join(','),v])),
 datesGrid=new Map(probe.chunks.map(v=>[v[0]+','+v[1],v])),signmaps=[indexSign(probe.previous),indexSign(probe.current)];
let period=1,coverage=false,markSigns=false,ruler=false,points=[],lastQuery=null;
const escAtlas=v=>String(v??'').replace(/[<>&"']/g,m=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[m])),
  chronicleLink=(q,caption)=>siteLink('history?q='+encodeURIComponent(q),caption+' ↗'),
  showSign=r=>[r[3],r[4]?'背面 '+r[4]:''].filter(Boolean).join(' · '),
  hasChange=r=>{const o=signmaps[1-period].get(r.slice(0,3).join(','));return !o||r.slice(3).join('|')!==o.slice(3).join('|')},
  rankTime=tm=>!tm?0:tm>='2027-01-01'?3:tm>='2026-12-29'?2:1;
function sample(x,z){
 const cx=Math.floor(x/16),cz=Math.floor(z/16),row=datesGrid.get(cx+','+cz);
 return {cx,cz,tm:row?probe.dates[row[2+period]]:'',old:row?probe.dates[row[2]]:'',region:'r.'+Math.floor(cx/32)+'.'+Math.floor(cz/32)+'.mca'};
}
function shortStamp(x,z){
 const t=sample(x,z).tm;
 return t?t.slice(5,10).replace('-','.'):'无样本';
}
function compareButtons(){
 return '<div class="atlas-options"><button data-era="1" aria-pressed="'+!!period+'">逐块选新</button><button data-era="0" aria-pressed="'+!period+'">旧档底图</button></div>';
}
function probeLegend(){
 return '<div class="atlas-legend"><span><i></i>1 月 1 日</span><span><i></i>12 月 29 至 31 日</span><span><i></i>更早</span></div>';
}
function btnToggle(name,title,flag){
 return '<button class="probe-mode" data-probe="'+name+'" aria-pressed="'+flag+'">'+title+'</button>';
}
function probePane(){
 const recent=probe.chunks.filter(r=>rankTime(probe.dates[r[2+period]])===3).length,latest=probe.chunks.reduce((best,r)=>Math.max(best,r[2+period]),0);
 return '<section>'+head('底图时间','<span class="muted">'+probe.chunks.length.toLocaleString()+' 区块</span>')+compareButtons()+
 '<p class="muted">'+(period?'逐块选较新的有效缓存。1 月 1 日样本有 '+recent.toLocaleString()+' 块，最晚 '+probe.dates[latest].slice(11)+'。':'底图和牌面切换到旧档，主城多为 12 月 10 日记录。')+' 地名、区界和建设进度均截至 2027 年 1 月 2 日零时。存盘时刻不等于建成时刻。</p>'+
 '<div class="atlas-options">'+btnToggle('coverage','缓存日期',coverage)+btnToggle('signs','牌面点位',markSigns)+'</div>'+probeLegend()+'</section>'+
 '<section id="rulerBox">'+head('量两点之间的距离','')+rulerBody()+'</section>'+
 '<section>'+head('逐处核对','')+'<div class="spot-links"><button data-id="87">巡丘双馆 <small>实测 68 块导视牌</small></button><button data-id="89">站北宾馆 <small>从客房找回楼址</small></button><button data-id="23">云廊商贸 <small>186 块出售牌</small></button><button data-id="90">莫米题词 <small>查看两期牌文</small></button></div></section>'+
 '<section>'+head('建筑轮廓','<span class="muted">'+ps.filter(p=>p.cat==='建筑').length+' 条建筑记录</span>')+
 '<p class="muted">点楼体查看取样高度与形状。站北两栋临街楼按方位标注，正式楼名待核。建设大厦的楼名仍据路牌推定。小彼得堡站位东北两组框架的用途待核。</p>'+
 '<div class="spot-links">'+[[28,'跨年改建'],[99,'江月路 2 号'],[100,'建设大厦以南'],[93,'西栋 · 面包和药水牌'],[94,'东栋 · 浅绿条纹'],[34,'两个棚摊'],[97,'南北站棚'],[96,'QL15 · 未通车'],[2,'栈道和木台'],[51,'石英、白色混凝土框架'],[37,'地面两座站口']].map(([id,t])=>'<button data-id="'+id+'">'+db[id].name+'<small>'+t+'</small></button>').join('')+'</div></section>'+
 '<section><p class="muted">输入 X Z 或 X Y Z 查某块位置，也可以搜牌上的字。这里收录公开门牌、双馆导视牌和云廊货牌。两期记录按位置对照，橙点表示内容变化或仅一期有记录。</p>'+chronicleLink('','浏览秋鹿纪事')+'</section>'
}
function signButton(r,t=''){
 const triple=r.slice(0,3).join(','),changed=hasChange(r);
 return '<button class="sigrow" data-sign="'+triple+'"><small>'+(t?escAtlas(t)+'　':'')+r.slice(0,3).join('　')+'　'+shortStamp(r[0],r[2])+(changed?' · 有变化':'')+'</small><span>'+escAtlas(showSign(r))+'</span></button>';
}
function signHits(q){
 if(!q||Array.from(q).length<2)return '';
 const terms=q.split(/\s+/).map(norm).filter(Boolean);
 const matches=[...signmaps[period].values()].filter(r=>terms.every(t=>norm(showSign(r)).includes(t)));
 if(!terms.length||!matches.length)return '';
 return '<details class="sigresults" '+(results.length?'':'open')+'><summary>同文牌面　'+matches.length+' 处</summary>'+matches.map(r=>signButton(r)).join('')+
 '</details>';
}
function signInfo(p){
 const x=Math.round(p.x),z=Math.round(p.z),s=sample(x,z);
 let items=[...signmaps[period].values()].filter(r=>r[0]===x&&r[2]===z).sort((a,b)=>Math.abs((p.y??a[1])-a[1])-Math.abs((p.y??b[1])-b[1])||a[1]-b[1]);
 let line='<div class="source-sample"><div class="at-kicker">区块 '+s.cx+' / '+s.cz+'　·　'+(period?'逐块选新':'旧档')+'</div><b>'+escAtlas(s.tm||'此处无可用样本')+'</b><small>'+s.region+'　·　北京时间</small>';
 if(!period)line+='<small>底图与牌文为旧版，地名仍为现名。</small>';
 if(items.length){
  for(const r of items.slice(0,4)){
   const prev=signmaps[1-period].get(r.slice(0,3).join(','));
   line+='<div class="on-sign">Y '+r[1]+'　'+escAtlas(showSign(r))+'</div>';
   if(prev&&hasChange(r))line+='<div class="was-sign">'+(period?'旧牌':'续存')+'　'+escAtlas(showSign(prev))+'</div>';
  }
 }else line+='<small>当前选编未收录此列的牌文。</small>';
 line+=compareButtons()+'</div>';
 const around=[...signmaps[period].values()].map(r=>[r,Math.hypot(x-r[0],z-r[2])]).filter(a=>a[1]>0&&a[1]<=32).sort((a,b)=>a[1]-b[1]||a[0][1]-b[0][1]);
 if(around.length)line+='<details class="sigresults"><summary>附近 32 格内有字的牌　'+around.length+'</summary>'+around.slice(0,24).map(([r,d])=>signButton(r,d.toFixed(1)+' 格')).join('')+'</details>';
 return line
}
function pointExtras(p){
 let s='',name=p.name;
 if(p.id){
  const related = p.history.length;
  const links = [];
  if (related) links.push(siteLink('history?place='+p.id,'相关纪事 · '+related+' 条 ↗'));
  else links.push(chronicleLink(p.name,'搜索纪事'));
  if (p.cat==='行政区') links.push(siteLink('region-'+p.id,'区域介绍 ↗'));
  if (p.cat==='地铁') for (const code of Object.keys(p.nums)) links.push(siteLink('rail-'+code,code+' 站序 ↗'));
  if (p.id===23) links.push(siteLink('shop','查询云廊货牌 ↗'));
  if (p.id===28) links.push(siteLink('atlas?point=-6543,59,5228','定位入镇按钮 ↗'));
  if (p.id===100) links.push(siteLink('event-moscowOpen','分行开业纪事 ↗'));
  if (p.id===89) links.push(siteLink('member-ovoqwq121113','认识 ovo ↗'));
  s='<div class="probe-links">'+links.join('')+'</div>';
 }
 if(p.survey){
  const {levels:[lo,hi],cells,note}=eraShell(p).survey;
  s+='<div class="at-strong">方块取样　Y='+lo+(lo===hi?'':'–'+hi)+' · 投影 '+cells.toLocaleString()+' 格</div><p class="muted">'+note+'</p>';
 }
 if(p.container)s+='<p class="muted">共用'+db[p.container].name+'的楼体，图钉单独标出店铺位置。</p>';
 if([87,88].includes(p.id)){
  s+='<div class="at-strong">双馆导视牌</div><p class="muted">元旦逐处核对了施工表上的 68 块导视牌，南馆西侧五处已齐。67 块向东移一格，南馆过街口还向北移一格。</p><div class="probe-links"><button data-pair="87,88">量两馆入口距离</button></div>';
 }
 if(p.cat!=='行政区'){
  s+='<div class="atlas-options"><button data-start="'+p.x+','+p.z+'">从此测距</button>'+btnToggle('coverage','缓存日期',coverage)+'</div>'+signInfo(p)
 }
 if(points.length)s+=rulerBody();
 return s;
}
function setEra(v){
 period=Number(v);refreshProbe();
}
function refreshProbe(){
 const t=pane.scrollTop;
 render(t);redraw();
}
function selectSign(s){
 const [x,y,z]=s.split(',').map(Number);
 if(!signmaps[period].has([x,y,z].join(',')))return;
 let p=coordData(x,z);p.y=y;p.name='牌面定位';p.sub=coordName(x,y,z)+' · '+(district(x,z)?.name||'图面区划外');
 db[0]=p;
 pick(p,true);k=Math.max(5,k);redraw();
}
function rulerBody(){
 let s='<p class="muted">'+(ruler?(points[0]?'在图面选终点，或从下框选地点。':points[1]?'已选终点，请在图面选起点。':'依次点击图上两处，也可以从下框选择。'):'点击图面任选起点与终点。距离按 XZ 平面计算。')+'</p>';
 const options=i=>'<select data-pt="'+i+'" aria-label="'+(i?'终点':'起点')+'"><option value="">'+(i?'终点':'起点')+' · '+(points[i]?points[i].join(' / '):'请选择')+'</option>'+ps.filter(p=>!['地理','行政区'].includes(p.cat)).map(p=>'<option value="'+p.id+'" '+(points[i]&&p.x===points[i][0]&&p.z===points[i][1]?'selected':'')+'>'+escAtlas(p.name)+'</option>').join('')+'</select>';
 s+='<div class="atlas-options">'+options(0)+options(1)+'</div>';
 if(points.length===2&&points[0]&&points[1]){
   const dx=points[1][0]-points[0][0],dz=points[1][1]-points[0][1];
   const pairHash='index.html#atlas?measure='+points.flat().join(',');
   s+='<div class="source-sample"><b>直线 '+Math.hypot(dx,dz).toFixed(2)+' 格</b><small>ΔX '+dx+'　ΔZ '+dz+'　折线 '+(Math.abs(dx)+Math.abs(dz))+' 格</small><small>√(ΔX² + ΔZ²)，不含高度与绕行。</small><a target="_parent" href="'+pairHash+'">两点定位链接 ↗</a></div>'
 }
 return s+'<div class="atlas-options">'+btnToggle('ruler',ruler?'结束点选':'点选测距',ruler)+'<button data-probe="clear">清空</button>'+(points.length===2&&points[0]&&points[1]?'<button data-probe="fit">看两点</button>':'')+'</div>'
}
function plotProbes(){
 if(coverage){
  const tint=['#4557634d','#90643445','#edbf364d','#127e7039'];
  for(let row of probe.chunks){
   const [px,py]=xy(row[0]*16-.5,row[1]*16-.5);
   if(!inView(px,py,17*k))continue;
   g.fillStyle=tint[rankTime(probe.dates[row[2+period]])];
   g.fillRect(px,py,16*k,16*k);
  }
 }
 if(markSigns){
  const used=new Set();
  for(const r of signmaps[period].values()){
   const [x,z]=xy(r[0],r[2]);if(!inView(x,z))continue;
   const cell=Math.round(x/6)+','+Math.round(z/6);if(used.has(cell))continue;used.add(cell);
   circle(x,z,k>3?3:2,hasChange(r)?'#ba4d1f':'#186f75','white',.8)
  }
 }
}
function plotRuler(){
 const list=points.filter(Boolean);
 if(list.length===2){g.save();g.setLineDash([7,4]);g.lineWidth=3;g.strokeStyle='#bf452b';g.beginPath();g.moveTo(...xy(...list[0]));g.lineTo(...xy(...list[1]));g.stroke();g.restore()}
 for(const [i,pt] of points.entries()){
  if(!pt)continue
  let [x,z]=xy(...pt);circle(x,z,10,'#b8442b','white',2);g.save();g.font='bold 12px sans-serif';g.textAlign='center';g.fillStyle='#fff';g.fillText(i?'B':'A',x,z+4);g.restore()
 }
}
function revealRuler(){
 requestAnimationFrame(()=>{
  const box=pane.querySelector('#rulerBox');
  if(!box||tab!=='probe')return;
  const result=box.querySelector('.source-sample');
  const v=pane.getBoundingClientRect(),h=box.getBoundingClientRect();
  if(phone||h.top<v.top||(result&&result.getBoundingClientRect().bottom>v.bottom)){
    pane.scrollTop+=h.top-v.top-4
  }
 })
}
function fitPair(){
 if(points.length!==2||!points[0]||!points[1])return;
 const [x,z,u,v]=extent(points);view='';scaleTo([x-24,z-24,u+24,v+24],.92,7);setButtons();redraw();revealRuler()
}
function handleProbeClick(point,x,y){
 if(ruler){
  if(points[0]&&points[1])points=[];
  points[points[0]?1:0]=point.map(Math.round);ruler=!(points[0]&&points[1]);
  if(tab!=='probe'||picked)goTab('probe');else refreshProbe();
  revealRuler()
  if(points[0]&&points[1])notify('XZ 直线 '+Math.hypot(points[0][0]-points[1][0],points[0][1]-points[1][1]).toFixed(2)+' 格');
  return true;
 }
 if(markSigns){
  const b=[...signmaps[period].values()].map(r=>[r,Math.hypot(r[0]-point[0],r[2]-point[1])*k]).sort((a,b)=>a[1]-b[1])[0];
  if(b&&b[1]<8){selectSign(b[0].slice(0,3).join(','));return true}
 }
 return false
}
function probeButton(d){
 if(d.era!==undefined){setEra(d.era);return}
 if(d.sign){selectSign(d.sign);return}
 if(d.start){points=[d.start.split(',').map(Number)];ruler=true;goTab('probe');revealRuler();return}
 if(d.pair){points=d.pair.split(',').map(i=>[db[i].x,db[i].z]);ruler=false;goTab('probe');fitPair();return}
 if(d.probe==='ruler'){ruler=!ruler;if(ruler&&points[0]&&points[1])points=[]}
 if(d.probe==='coverage')coverage=!coverage;
 if(d.probe==='signs')markSigns=!markSigns;
 if(d.probe==='clear'){points=[];ruler=false}
 if(d.probe==='fit')fitPair();
 if(d.probe)refreshProbe()
}
on(document,'change',e=>{
 const el=e.target;if(!el.matches('[data-pt]'))return;
 if(!el.value){points[+el.dataset.pt]=null;refreshProbe();return}
 const pt=db[+el.value];if(!pt)return;
 points[+el.dataset.pt]=[pt.x,pt.z];
 if(points.length===2&&points[0]&&points[1]){ruler=false;fitPair()}
 refreshProbe()
});

function railUpdates(){
 return '<section class="at-stages">'+head('图面之后的修订')+probe.rail.map(([l,n,state,entry,t])=>{
   const route=records.events.some(e=>e.id===entry)?'event-'+entry:'rail-'+l;
   return '<div class="milestone">'+siteLink(route,l+' '+n+' · '+state+' ↗')+'<span>'+escAtlas(t)+'</span></div>';
 }).join('')+siteLink('history?category=轨交','更多轨交纪事 ↗')+'</section>';
}

function setButtons(){
 scheduleSync();
 for(const a of $$('[data-tab]'))a.setAttribute('aria-pressed',a.dataset.tab===tab&&!query.value.trim()&&!picked);
 for(const a of $$('[data-base]'))a.setAttribute('aria-pressed',a.dataset.base===base);
 for(const a of $$('[data-view]'))a.setAttribute('aria-pressed',a.dataset.view===view);
}
function layout(){
 let L=drawer.getBoundingClientRect(),a=phone?0:L.right+16,right=phone?0:12,top=phone?58:47;
 dock=phone?H-L.top:0;
 document.documentElement.style.setProperty('--dock',dock+'px');
 aw=W-a-right;ah=Math.max(85,H-top-dock-(phone?42:41));ox=a+aw/2;oy=top+ah/2;
}
function limit(){
 k=clamp(k,Math.max(.14,Math.min(aw,ah)/1700),23);
 X=clamp(X,-7679,-6145);Z=clamp(Z,4769,6303);
}
function scaleTo(r,m=0.95,max=16){
 const [x,z,u,v]=r;X=(x+u)/2;Z=(z+v)/2;
 k=Math.min(aw/Math.max(1,u-x),ah/Math.max(1,v-z))*m;k=Math.min(k,max);limit();
}
function extent(points){return [Math.min(...points.map(q=>q[0])),Math.min(...points.map(q=>q[1])),Math.max(...points.map(q=>q[0])),Math.max(...points.map(q=>q[1]))]}
function fit(v){layout();scaleTo(frames[v],phone?.91:.965);view=v;setButtons();redraw()}
function zoom(m,x=ox,y=oy){
 let [u,v]=uv(x,y);k*=m;limit();X=u-(x-ox)/k;Z=v-(y-oy)/k;manual();
}
function manual(){limit();if(view){view='';setButtons()}hot=null;hover.hidden=true;redraw()}
function resize(){
 let before=phone;phone=matchMedia('(max-width:740px)').matches;W=city.clientWidth;H=city.clientHeight;pixel=Math.min(devicePixelRatio||1,2.5);
 if((!city.dataset.ready||phone!==before)&&phone)fold(true);else if(phone!==before)fold(false);
 city.dataset.ready='1';city.width=Math.round(W*pixel);city.height=Math.round(H*pixel);layout();
 if(view)fit(view);else if(picked&&phone!==before)focusPicked();else{limit();redraw()}
}
function redraw(){if(!busy){busy=true;requestAnimationFrame(draw)}}
function notify(txt){clearTimeout(tipTimer);let n=$('#toast');n.textContent=txt;n.hidden=false;tipTimer=setTimeout(()=>n.hidden=true,2500)}
function inside(p,a){
 let ok=false;for(let i=0,j=a.length-1;i<a.length;j=i++){
 const [x,z]=a[i],[u,v]=a[j];if((z>p[1])!==(v>p[1])&&p[0]<(u-x)*(p[1]-z)/(v-z)+x)ok=!ok}
 return ok
}
function district(x,z){return dists.find(d=>(!d.boundary||(x>d.boundary[0][0]&&z<d.boundary[1][1]))&&[d.poly,...d.islands].some(r=>inside([x,z],r)))}
function coordName(x,y,z){return 'X '+val(x)+(y!=null?'　Y '+val(y):'')+'　Z '+val(z)}
function readPos(){
 const [x,z]=(cursor||[X,Z]).map(Math.round),d=layer.district&&district(x,z);
 let s=coordName(x,null,z);if(!phone)s+='　'+shortStamp(x,z);if(d&&!phone)s+='　'+(d.name+(d.rough?' · 示意':''));
 if($('#coords').textContent!==s)$('#coords').textContent=s;
}
function path(q,closed=false,dx=0,dy=0){
 const a=new Path2D();q.forEach(([x,z],i)=>{let [u,v]=xy(x,z);a[i?'lineTo':'moveTo'](u+dx,v+dy)});if(closed)a.closePath();return a;
}
function line(a,c,w,d=[]){g.strokeStyle=c;g.lineWidth=w;g.setLineDash(d);g.stroke(a);g.setLineDash([])}
function fill(a,c){g.fillStyle=c;g.fill(a)}
function circle(x,y,r,c,b='',w=0,d=[]){let a=new Path2D();a.arc(x,y,r,0,Math.PI*2);if(c)fill(a,c);if(b)line(a,b,w,d);return a}
function roundRect(x,y,w,h,r,c,b='',t=0){
 let a=new Path2D();a.roundRect(x,y,w,h,r);if(c)fill(a,c);if(b)line(a,b,t);return a;
}
function record(p,x,y,w,h){areas.push([p,x-w/2,y-h/2,w,h])}
function isBlock(){return base==='blocks'}
function plotDistricts(){
 for(let d of dists){
  let sel=picked===d||hot===d;
  for(let ring of [d.poly,...d.islands]){
   let a=path(ring,true),dash=d.rough?[6,6]:[];
   fill(a,d.color+(sel?'35':isBlock()?'0b':'17'));
   if(d.boundary){if(ring!==d.poly)continue;a=path(d.boundary)}
   line(a,'#ffffffc5',sel?4.6:3.3,dash);
   line(a,d.color+(sel?'f5':isBlock()?'d9':'a8'),sel?2.65:1.55,dash);
  }
 }
}
function plotGrid(){
 let step=k>2.8?16:k>1.2?64:k>.5?128:256;
 let [x,z]=uv(0,0),[u,v]=uv(W,H);
 g.font='11px monospace';g.textAlign='left';g.fillStyle='#274c56c9';
 for(let i=Math.ceil(x/step)*step;i<u;i+=step){
  line(path([[i,z],[i,v]]),'#31576142',.8);g.fillText(i,xy(i,0)[0]+3,13)
 }
 for(let i=Math.ceil(z/step)*step;i<v;i+=step){
  line(path([[x,i],[u,i]]),'#31576142',.8);g.fillText(i,W-36,xy(0,i)[1]-7)
 }
}
const featureStyle=p=>{
 if(p.id===46)return ['#a2cd98','#4f926a','#2f7754'];
 if(p.id===95)return ['#e2ce83','#ac984b','#796022'];
 if(p.id===98)return ['#f0efdf','#6a9da5','#225e6f'];
 if(p.id===96)return ['#f3d3df','#b97a92','#a3416c'];
 if([36,37,40,97].includes(p.id))return ['#d4e3e9','#7e9dac','#315668'];
 if([4,5,6,8,9,10,17,18,19,23,27,29,93,94,99,100].includes(p.id)||p.cat==='店铺')return ['#f4cfaa','#be8963','#945327'];
 if([11,14,15,16,20,21,22,24,25,28,87,88].includes(p.id))return ['#bfd8dd','#759ba7','#21596f'];
 return ['#e5dccc','#a29780','#595446'];
};
function buildingPoint(p){
 p=eraShell(p);
 if(p.labelAt)return p.labelAt;
 if(!p.poly||p.id===51)return [p.x,p.z];
 const [x,z,u,v]=extent(p.poly);return [(x+u)/2,(z+v)/2]
}
const isHall=p=>p.id===87||p.id===88;
const shells=ps.filter(p=>p.poly&&!p.sharedWith&&['建筑','店铺','地标','地铁'].includes(p.cat));
const paired=new Map(ps.filter(p=>p.sharedWith).map(p=>[p.sharedWith,p]));
const buildingVisible=p=>period||![87,88,89,96,99,100].includes(p.id)||picked===p;
const onShell=(p,q)=>q===p||q?.sharedWith===p.id||q?.container===p.id;
const eraShell=p=>!period&&p.oldShape?p.oldShape:p;
const shapeRings=p=>[eraShell(p).poly,...(p.parts||[])];
function buildingPath(p,dx=0,dy=0){
 const a=path(eraShell(p).poly,true,dx,dy);
 for(const r of [...(p.parts||[]),...(p.holes||[])])a.addPath(path(r,true,dx,dy));
 return a
}
function inBuilding(p,pt){
 const surfaces=p.frames?p.parts:[...shapeRings(p),...(p.annex||[])];
 return surfaces.some(r=>inside(pt,r))&&!(p.holes||[]).some(r=>inside(pt,r))
}
function nearestEntrance(p,pt){
 const q=paired.get(p.id);
 if(!q)return p;
 const dist=r=>Math.hypot(r.labelAt[0]-pt[0],r.labelAt[1]-pt[1]);
 return dist(q)<dist(p)?q:p
}
const roadTrace=p=>!period&&p.oldLength?p.p.slice(0,p.oldLength):p.p;
function roofDetails(p){
 const roof=eraShell(p);
 if(!roof.roofRuns||k<1.4)return;
 const a=new Path2D();
 for(const [z,l,r] of roof.roofRuns){
  const [x,y]=xy(l-.5,z-.5);
  a.rect(x,y,(r-l+1)*k,k)
 }
 const accent={9:'#6ab9cd9a',11:'#cb5347ba',12:'#4c979882',16:'#b5554070',25:'#f6f4ed',27:'#fffaf1db',28:'#749bac77',34:'#fffcf0b8',36:'#86aeba73',93:'#60989588',94:'#98b961ba',95:'#99bbc4',96:'#fffcf5a8',98:'#79bccc'};
 fill(a,accent[p.id]||(isHall(p)?'#629fa94f':featureStyle(p)[1]+'61'))
}
function galleryBridge(){
 if(!period||isBlock()||k<.85)return;
 const bridge=db[87].bridge,a=path(bridge,true);
 fill(path(bridge,true,0,k*.55),'#24455633');
 fill(a,'#e1edef');
 if(k>2.5){
  const [x,z,u,v]=extent(bridge);
  g.save();g.clip(a);g.fillStyle='#9ebec7';
  g.fillRect(...xy(x,z+1),(u-x)*k,(v-z-2)*k);g.restore();
 }
 line(a,'#688f9b',clamp(k*.28,.8,1.55))
}
function plotBuildings(){
 for(const p of shells)if(!isHall(p)&&![5,97].includes(p.id))plotBuilding(p);
}
function plotBuilding(p){
 if(!buildingVisible(p))return;
 const a=buildingPath(p),[f,b]=featureStyle(p),sel=onShell(p,picked)||onShell(p,hot);
 if(p.frames){
  line(path(p.poly,true),sel?'#894ea2':'#867292',1.8,[4,5]);
  if(!isBlock()||sel){
   const frames=new Path2D();
   for(const r of [...p.parts,...p.holes])frames.addPath(path(r,true));
   g.fillStyle=sel?'#598f82':'#fbf9ef';g.fill(frames,'evenodd');
   line(frames,sel?'#135e51':'#867292',clamp(k*.18,.5,1.5))
  }
  return
 }
 if(isBlock()&&!sel)return;
 const width=clamp(k*.35,.7,1.45);
 for(const ring of p.annex||[]){
  const walk=path(ring,true);
  if(!isBlock()){fill(walk,p.id===2?'#f4e8d2':p.id===20?'#85bdcc':'#dae5e4');line(walk,b,width)}
  if(sel){line(walk,'#ffffffdd',3.6);line(walk,'#267d69',1.8)}
 }
 if(!isBlock()){
  g.save();
  if(p.id===5)g.globalAlpha=.76;
  if(p.id!==95&&p.id!==5){g.fillStyle='#27474b20';g.fill(buildingPath(p,1.5,2.5),'evenodd')}
  g.fillStyle=f;g.fill(a,'evenodd');roofDetails(p);
  line(a,b,p.holes?Math.min(width,k*.2):width,p.id===5?[4,3]:[]);
  g.restore()
 }
 if(sel){
  // 镂空木架的小孔仍保持可见。
  const outline=p.holes?path(p.poly,true):a;
  line(outline,'white',5);line(outline,'#135e51',2.7);
  g.fillStyle='#11604a2a';g.fill(a,'evenodd')
 }
}
function plotRoads(){
 const sel=p=>picked===p||hot===p;
 const width=p=>clamp(p.w*k,.2,155)+clamp(3-k,0,2);
 let levels=[roads.filter(p=>p.style!=='步行'&&p.id!==49),roads.filter(p=>p.id===49)];
 for(const set of levels){
  for(const p of set){
   let a=path(roadTrace(p));if(!isBlock()||sel(p)){
    line(a,'#fffdf5d9',width(p)+3.2);line(a,sel(p)?'#197d62':p.w>=5?'#c6a671':'#b4ac93',width(p)+1.6);
   }
  }
  for(let p of set){
   let a=path(roadTrace(p)),w=width(p);
   line(a,sel(p)?'#82d8b8':isBlock()?'#ffebaf80':p.w>=5?'#ffe3a2':'#fffbee',isBlock()&&!sel(p)?2:w);
   if(k>3.4&&p.w>=5&&!isBlock())line(a,'#e8b763',1.1,[6,5])
  }
 }
 for(const p of roads.filter(p=>p.style==='步行')){
  let a=path(p.p);line(a,'#fffefa',clamp(p.w*k*.63,2.5,8));line(a,sel(p)?'#008568':'#b67940',clamp(.86*k,1.3,3.5),[1.5,3.5]);
 }
 for(const [id,u,v] of [[48,[-6848,5310],[-6848,5398]],[66,[-7006,5481],[-7006,5557]]]){
  const a=path([u,v]);line(a,isBlock()?'#ffffffe0':'#efeee1',isBlock()?3:width(db[id])+2);line(a,sel(db[id])?'#008568':'#ac8a59',clamp(1.5*k,1.6,4),[5,5]);
 }
}
const s6=[[-6145,5110],[-6973,5110],[-7093,5110],[-7103,5112],[-7113,5119],[-7119,5128],[-7121,5138],[-7121,6120],[-7125,6134],[-7133,6145],[-7147,6151],[-7394,6151]];
function plotMetro(){
 let thick=clamp(k*.7+2,2.55,5.5),sep=thick*.55+.45;
 let a=path(s6);line(a,'#fafaf9df',4.6);line(a,'#637477b5',2.6);line(a,'#f7f9f6d9',1.55,[6,5]);
 let travel=[[-7006,5135],[-6973,5110],[-6967,5141]];
 line(path(travel),'#ffffffec',3.6);line(path(travel),'#334954',1.7,[3,4]);
 let tracks=lineCodes.map(l=>{
  let a=new Path2D();
  lines[l].p.forEach(([x,z],i)=>{
   let [u,v]=xy(x,z);
   if(z===5317&&x>=-6940&&x<=-6847)v+=l==='QL2'?sep:-sep;
   if(x===-6656&&z>=5233&&z<=5269)u+=l==='QL1'?-sep:sep;
   if(l==='QL1'&&z===5155){a.lineTo(u,v);[u,v]=xy(x,5228);u-=sep}
   a[i?'lineTo':'moveTo'](u,v);
  });
  return [l,a]
 });
 for(let [l,a] of tracks)line(a,'#fffffff2',thick+2.9);
 for(let [l,a] of tracks)line(a,lines[l].color+(focusLine&&l!==focusLine?'56':'ff'),thick+(focusLine===l?.9:0));
}
function write(txt,x,y,font,clr,halo=3,bg='#fffeffeb',align='center'){
 g.font=font;g.textAlign=align;g.textBaseline='middle';g.lineWidth=halo;g.strokeStyle=bg;g.fillStyle=clr;
 if(halo)g.strokeText(txt,x,y);g.fillText(txt,x,y);
}
function box(x,y,w,h,force=false,margin=2){
 let l=x-w/2,r=x+w/2,t=y-h/2,b=y+h/2;
 if(!force){
  if(r>W-4||l<3||t<3||b>H-dock-3)return false;
  if(boxes.some(([u,v,a,c])=>u<r+margin&&v<b+margin&&a>l-margin&&c>t-margin))return false;
 }
 boxes.push([l,t,r,b]);return true;
}
function firstSlot(x,y,w,h,dirs='RTLBDU',m=10,force=false){
 const a=w/2+m,b=h/2+m;
 for(let pos of dirs){
  let [dx,dy]=({T:[0,-b],B:[0,b],R:[a,0],L:[-a,0],U:[a,-b],V:[a,b],D:[-a,b],A:[-a,-b],C:[0,0]})[pos];
  if(box(x+dx,y+dy,w,h))return [x+dx,y+dy]
 }if(force&&inView(x,y))return [x,y-b];
}
function symbol(p,x,y,r,color,multi=false){
 let sel=picked===p||hot===p;
 if(sel)circle(x,y,r+6,'#10594940','#115a4b',1.4);
 if(p.flag==='越行'){
  g.save();g.translate(x,y);g.rotate(Math.PI/4);
  roundRect(-r-1,-r-1,r*2+2,r*2+2,2,'white','white',3);
  roundRect(-r,-r,r*2,r*2,1.5,'white',color,2.7);g.restore();
 }else if(['未开放','未通车'].includes(p.flag)){
  circle(x,y,r+2,'#fff');circle(x,y,r,'#fff',color,2.9,[3,3]);circle(x,y,1.8,color);
 }else{
  circle(x,y,r+1.5,'#fff');circle(x,y,r-1,'#fff',multi?'#243c44':color,multi?2.25:2.8);
  if(multi){let cc=Object.keys(p.nums);circle(x-2.3,y,2,lines[cc[0]].color);circle(x+2.3,y,2,lines[cc[1]].color)}
 }
 box(x,y,r*2+4,r*2+4,true);record(p,x,y,r*2+10,r*2+10)
}
function stationMarks(){
 for(let p of sts){
  if(!buildingVisible(p))continue;
  let [x,y]=xy(p.x,p.z),multi=Object.keys(p.nums).length>1;
  if(p.id!==36&&!inView(x,y,150))continue;
  let r=clamp(5.2+k*.7,5.7,8)+(multi?1.4:0);
  if(p.id===36)for(let l of ['QL1','QL2']){
   let [u,_,v]=p.ports[l];symbol(p,...xy(u,v),r-1.8,lines[l].color);
  }
  symbol(p,x,y,r,stationColor(p),multi);
 }
}
function stationNames(){
 for(let n of [52,36,37,40,41,96,53,38,39]){
  let p=db[n],[x,y]=xy(p.x,p.z);
  if(!inView(x,y,110)||!buildingVisible(p))continue;
  let label=n===96&&k>=1.4?'QL15 '+p.name:p.name,compact=k<.72,fs=compact?11.5:(phone?12.5:clamp(12+k,13,15)),more=['未开放','未通车','越行','市外'].includes(p.flag)?p.flag:'';
  let fn='700 '+fs+'px '+fonts;
  g.font=fn;let tw=g.measureText(label).width, extra=more?more.length*10+14:0;
  let dirs={36:'RTLABDU',37:'RVULDATB',38:'RBTULVD',39:'BTRVDAL',40:'LDABTVR',41:'RULVAB',52:'BTUVADLR',53:'RTBUL',96:'BRLVUADT'}[n];
  if(compact&&n===37)dirs='TALUVRDB';
  let pt=firstSlot(x,y,tw+extra+7,fs+8,dirs,14,picked===p);if(!pt)continue;
  let [u,v]=pt;
  if(compact)roundRect(u-(tw+extra)/2-3,v-fs/2-3,tw+extra+6,fs+6,4,'#ffffffcc');
  write(label,u-extra/2,v,fn,'#172d38',4.5,'#fffffff5');
  if(more){
   let a=u+(tw+extra)/2-extra+5,w=extra-5;
   roundRect(a,v-8,w,16,4,n===53?'#3e6475':n===96?'#a3416c':n===52?'#b5404b':'#ac5337');
   write(more,a+w/2,v,'650 10px '+fonts,'white',0);
  }
  record(p,u,v,tw+extra+7,fs+9)
 }
}

function districtNames(){
 for(let p of dists){
 let [x,y]=xy(...p.caption);if(!inView(x,y,10))continue;
 let fs=Math.floor(clamp(13+3*k,13,23)),txt=p.name.split('').join(k>1?' ':'');
 let fn='750 '+fs+'px '+fonts;
 g.font=fn;let w=g.measureText(txt).width+6;
 let pt=firstSlot(x,y,w,fs+6,'CBTRL',5);if(!pt)continue;
 write(txt,...pt,fn,p.color,4,isBlock()?'#fffffff2':'#ffffffe0');record(p,...pt,w,fs+7);
 }
}
function geographyNames(){
 const place=db[84],river=db[85];
 if(k<.78&&picked!==place&&picked!==river)return;
 const fs=clamp(11+1.3*k,12,16),font='600 '+fs+'px '+fonts;
 for(let [a,b] of [[place.x,place.z],[-6810,5495],[-6820,5417]]){
  const [x,y]=xy(a,b),w=fs*5+6;
  if(!box(x,y,w,fs+5))continue;
  write(place.name,x,y,font,place.color,3.8,'#fffffff5');
  record(place,x,y,w,fs+5);break
 }
 for(let [a,b] of [[river.x,river.z],[-6732,5489],[-6766,5354]]){
  const [x,y]=xy(a,b),h=fs*3.5;
  if(!box(x,y,fs+10,h))continue;
  Array.from(river.name).forEach((c,i)=>write(c,x-(i-1)*2,y+(i-1)*fs*1.12,font,river.color,3.6,'#eafafffa'));
  record(river,x,y,fs+10,h);break
 }
}
function roadLabels(){
 if(k<.55)return;
 for(let id of [42,49,68,63,67,48,66,61,69,47,64,62,65,60,45,70,71,72]){
  let p=db[id];
  if(k<.75&&![42,61,67,68,66,48,49].includes(id))continue;
  if((id>=70&&k<2.5||p.style==='步行'&&k<1.6||p.id===60&&k<1.6)&&picked!==p)continue;
  for(let i=0;i<p.labels.length;i++){
   if(i>0&&k<1.92&&id!==47)continue;
   let [a,b,up,name]=p.labels[i],[x,y]=xy(a,b);if(!inView(x,y,48))continue;
   let text=name||p.name,size=clamp(10.3+k,11,14),fn='600 '+size+'px '+fonts;g.font=fn;
   let w=g.measureText(text).width+5,h=size+4,[ww,hh]=up?[h,w]:[w,h];
   let group=layer.metro&&([42,49].includes(id)),opts=group?[id===42?-14:14,id===42?15:-15]:[0,up?-12:12,up?12:-12];
   if(p.id===45){opts=[-12,12]}
   for(let ofs of opts){
    let u=x+(up?ofs:0),v=y+(up?0:ofs);
    if(!box(u,v,ww,hh,false,2))continue;
    g.save();g.translate(u,v);
    let color=picked===p?'#084a40':'#735126';
    if(up)Array.from(text).forEach((c,i)=>write(c,0,(i-(text.length-1)/2)*size*1.04,fn,color,3.25,'#fffae9fc'));
    else write(text,0,0,fn,color,3.4,'#fffae9fa');
    g.restore();record(p,u,v,ww,hh);break;
   }
  }
 }
}
function routeLabels(){
 if(k<.52)return;
 let placed={};
 for(let [l,a,b] of [['QL1',-6883,5141],['QL3',-6668,5317],['QL2',-6911,5533],['QL2',-7006,5238],['QL2',-7175,5886],['QL3',-6603,5228],['S6',-6750,5110],['QL1',-6656,5170],['QL2',-6834,5392]]){
  let [x,y]=xy(a,b);if(!inView(x,y,2)||focusLine&&focusLine!==l)continue;
  if(placed[l]&&Math.hypot(x-placed[l][0],y-placed[l][1])<285)continue;
  if(!box(x,y,32,17,false,3))continue;
  let c=lines[l]?.color||'#657e85';
  roundRect(x-15,y-8,30,16,4,c,'#ffffffed',1.3);
  write(l,x,y+.5,'bold 10.5px "Lato",sans-serif','#fff',0);
  placed[l]=[x,y];if(lines[l])record({line:l},x,y,34,19)
 }
}
const prio=[23,17,87,11,89,99,100,20,4,19,25,29,18,88,90,91,92,22,7,46,8,26,27,28,1,93,94,2,95,97,98,43,13,16,21,10,12,3,5,24,9,6,14,15,30,31,32,33,34,35,50,51,44];
function poiLabels(important){
 for(let idx=important?0:9;idx<(important?9:prio.length);idx++){
  let p=db[prio[idx]],sel=p===picked||p===hot;
  if(!buildingVisible(p))continue;
  if(!sel&&k<([50,51].includes(p.id)?.67:[93,94,95,97,98].includes(p.id)?2.6:idx<9?1.01:idx<20?1.39:p.cat==='店铺'?3.05:2.05))continue;
  let [x,y]=xy(...buildingPoint(p));
  if(!inView(x,y,45))continue;
  let name=isHall(p)&&k>=1.39?(k>=3?p.name:'艺术馆'+p.name.slice(-2)):p.mapLabel||p.alias||p.name;
  let fs=clamp(10.6+.88*k,11,14),fn=(idx<9?'650 ':'550 ')+fs+'px '+fonts;
  let [f,b,c]=featureStyle(p);
  if(p.id===43||p.id===44)c='#436469';
  let r=idx<9?3.45:2.9;
  g.font=fn;
  let w=g.measureText(name).width+5,h=fs+6;
  let dirs={17:'CTBLR',23:'BLDRAVT',4:'LARBDVT',11:'RBVLT',20:'TLBRU',19:'TBRL',7:'LABDRT',29:'LBTAD',28:'BTLR',46:'LTDBR',25:'RTBL',43:'BT',8:'RBTL',18:'LTRA',51:'TBLR',1:'CLBT',93:'CTBLR',94:'CRBTL',95:'CTRB',97:'RTLB',98:'CTBL',34:'TBLR',5:'RTBL',6:'LTBR',21:'CRTB'}[p.id]||'RTLBUDVA';
  let pt=firstSlot(x,y,w,h,isHall(p)?'CTBLR':dirs,5,sel&&!picked);
  if(!pt&&!p.poly&&!sel)continue;
  if(!(pt&&pt[0]===x&&pt[1]===y)&&!boxes.some(([l,t,u,v])=>x>l&&x<u&&y>t&&y<v)){
   circle(x,y,r+1.6,'white');circle(x,y,r,c);record(p,x,y,13,13)
  }
  if(pt){write(name,...pt,fn,sel?'#064b40':c,3.8,'#fffefbf6');record(p,...pt,w+4,h)}
 }
}
function smallLabels(){
 // 只在街区尺度标出与图钉相隔较远的附属结构。
 if(k<2.6)return;
 for(const [id,label,x,z] of [[51,'石英框架',-6960,5614],[51,'白色混凝土框架',-6940,5614],
     [37,'站口',-6666.5,5223],[37,'站口',-6645.5,5223],[40,'站口',-6943,5328],[2,'木台',-6918,5219],[20,'喷泉',-6668,5200]]){
  if(id!==51&&k<5.6)continue;
  const [u,v]=xy(x,z),font='550 11.5px '+fonts;
  if(!inView(u,v,32))continue;
  g.font=font;
  const w=g.measureText(label).width+6;
  const pt=firstSlot(u,v,w,16,id===51?'TLRB':'CBT',id===51?k*7+3:4,false);
  if(!pt)continue;
  write(label,...pt,font,id===51?'#775e80':'#486570',3.4);record(db[id],...pt,w,18)
 }
}
function drawPin(){
 if(!picked||picked.cat==='行政区'||picked.cat==='道路'||picked.frame)return;
 let [x,y]=xy(...(openInfo||[picked.x,picked.z]));
 if(!inView(x,y,45))return;
 circle(x,y,12,'#ffffff6b','#0b6d54',2.5);
 circle(x,y,17,'','#ffffff',1.7);
 if(picked.cat==='地铁')return;
 if(picked.cat==='坐标'||k>1.7){
  g.save();g.translate(x,y-3);
  let a=new Path2D('M0 1 Q-4 -3 -10 -13 A12 12 0 1 1 10 -13 Q4 -3 0 1Z');
  fill(a,'#115a4b');line(a,'#fff',2.1);circle(0,-19,4.4,'white');g.restore();record(picked,x,y-17,22,31);
 }
}
function screenAvoid(){
 let rects=[drawer,$('#views'),$('#north'),$('#tools'),$('#basemap'),$('#coordbox'),south];
 for(let el of rects)if(!el.hidden){
  let r=el.getBoundingClientRect();boxes.push([r.left-2,r.top-2,r.right+2,r.bottom+2])
 }
}
function draw(){
 busy=false;g.setTransform(pixel,0,0,pixel,0,0);
 g.fillStyle='#e3e8e7';g.fillRect(0,0,W,H);g.lineJoin='round';g.lineCap='round';g.imageSmoothingEnabled=!isBlock()||k<1;
 const key=(period?'':'o')+base;
 let im=pics[key];
 if (!im.getAttribute('src')) im.src=terrain[key];
 if(im.naturalWidth)g.drawImage(im,...xy(-7680.5,4767.5),1536*k,1536*k);
 areas=[];boxes=[];
 if(layer.district)plotDistricts();
 if(layer.build)plotBuildings();
 if(layer.road)plotRoads();
 // 月海大道从两馆之间穿过，屋檐和画桥位于路面之上。
 if(layer.build){plotBuilding(db[5]);plotBuilding(db[97]);plotBuilding(db[87]);plotBuilding(db[88]);galleryBridge()}
 if(layer.metro)plotMetro();
 if(layer.grid)plotGrid();
 plotProbes();
 const span=(phone?56:88)/k,step=[1,2,5,10,20,25,50,100,200,250,500,1000].filter(v=>v<=span).at(-1)||1;
 $('#scale').textContent=step+' 格';$('#scale').style.width=step*k+'px';
 const [,py]=xy(db[52].x,db[52].z),[tx,ty]=xy(-6911,5530);
 south.hidden=!(layer.metro&&py>H-dock-12&&ty<H-dock+320&&tx>ox-aw*.5-25&&tx<W-25&&k<2.9&&!picked&&!focusLine);
 if(!south.hidden){
  let lower=phone?100:ox-aw/2+380,upper=W-275;
  if(!phone&&lower<upper){south.style.bottom='var(--edge)';south.style.left=clamp(tx,lower,upper)+'px'}
  else{south.style.bottom='';south.style.left=clamp(tx,phone?100:ox-aw/2+100,W-139)+'px'}
 }
 screenAvoid();
 if(layer.metro){stationMarks();stationNames()}
 if(layer.district){districtNames();geographyNames()}
 if(layer.road)roadLabels();
 if(layer.metro)routeLabels();
 if(layer.build){poiLabels(true);poiLabels(false);smallLabels()}
 drawPin();plotRuler();readPos()
}
function distance(x,z,points){
 let d=Infinity;
 for(let i=1;i<points.length;i++){
 let [a,b]=points[i-1],[u,v]=points[i],c=u-a,e=v-b;
 let t=clamp(((x-a)*c+(z-b)*e)/(c*c+e*e||1),0,1);
 d=Math.min(d,Math.hypot(x-a-c*t,z-b-e*t));
 }
 return d;
}
function hit(x,y){
 for(let i=areas.length-1;i>=0;i--){let [q,l,t,w,h]=areas[i];if(l<=x&&l+w>=x&&t<=y&&t+h>=y)return q}
 let [a,b]=uv(x,y);
 if(layer.build)for(const q of shells)if(buildingVisible(q)&&inBuilding(q,[a,b]))return nearestEntrance(q,[a,b]);
 if(layer.road&&distance(a,b,db[72].p)*k<=Math.max(db[72].w/2*k+1,4.5))return db[72];
 if(layer.road)for(let q of roads)if(distance(a,b,roadTrace(q))*k<=Math.max(q.w/2*k+1,4.5))return q;
 if(layer.metro)for(let l of lineCodes)if(distance(a,b,lines[l].p)*k<5)return {line:l};
 return null;
}

const closeBtn='<button class="ic" data-act="back" aria-label="返回"><svg><use href="#close"/></svg></button>';
const head=(name,more='')=>'<div class="head"><h3>'+name+'</h3>'+more+'</div>';
function toggle(l,s,n,i){return '<button class="tog" data-layer="'+l+'" role="switch" aria-checked="'+layer[l]+'">'+icon(i)+s+'<span class="num">'+n+'</span><i class="switch"></i></button>'}
function layersPane(){
 return '<section>'+toggle('road','道路与步行街',roads.length+' 段','path')+toggle('build','建筑与地标',builds.length+' 处','bld')+toggle('district','行政区划','4 区','map')+toggle('metro','轨道线路与站点',sts.length+' 站','metro')+toggle('grid','坐标网格','X / Z','grid')+'</section>'+
 '<section>'+head('行政区', '<button class="link" data-view="district">查看全域'+icon('arr')+'</button>')+
 '<div class="chips">'+dists.map(p=>'<button class="'+(p.rough?'rough':'')+'" data-id="'+p.id+'" style="--c:'+p.color+'"><i></i>'+p.name+icon('arr')+'</button>').join('')+'</div><p class="small">按山路、河岸和 S6 线核订。虚线为示意，外围填色不表示市界。</p></section>'+
 '<section>'+head('轨道交通','<button class="link" data-tab="rail">站点表'+icon('arr')+'</button>')+
 lineCodes.map(l=>'<button class="ln" data-line="'+l+'">'+tag(l)+lines[l].name+'<span class="sub">'+(l==='QL2'?'含小彼得堡 · ':'')+stops(l).length+' 站</span>'+icon('arr')+'</button>').join('')+
 '<button class="ln" data-id="96">'+tag('QL15')+lines.QL15.name+'<span class="sub">香杨山 · 未通车</span>'+icon('arr')+'</button>'+
 '<div class="key"><span><i class="circle"></i>换乘</span><span><i class="circle through"></i>越行</span><span><i class="circle pending"></i>未开放</span><span>灰线 S6</span></div></section>'+
 '<div class="foot"><span>资料截至　'+records.cutoff.slice(0,10).replaceAll('-','.')+'</span><button data-act="info">'+icon('more')+'地图说明</button></div>'
}
function result(p){
 return '<button class="place" data-id="'+p.id+'"><i class="tile" '+(p.color?'style="background:'+p.color+'19;color:'+p.color+'"':'')+'>'+icon(icons[p.cat])+'</i><span>'+p.name+
 '<small class="sub">'+(p.cat==='地铁'?Object.keys(p.nums).join(' / ')+' · ':'')+p.sub+'</small></span>'+pill(p.flag)+icon('arr')+'</button>'
}
function placesPane(){
 let rows=ps.filter(p=>mode==='全部'||mode===p.cat||mode==='建筑'&&p.cat==='店铺');
 return '<section>'+head('地点索引','<span class="muted">'+rows.length+' 条记录</span>')+
 '<div class="filters">'+['全部','建筑','道路','地标','地铁','行政区','地理'].map(n=>'<button data-filter="'+n+'" aria-pressed="'+(mode===n)+'">'+(n==='地铁'?'轨交':n)+'</button>').join('')+'</div></section>'+
 '<div class="list">'+rows.map(result).join('')+'</div>';
}
function archiveStop(l,n){
 if(l==='QL15' && n==='香杨山')return '香杨山（已实装）';
 if(l==='QL3' && n==='香杨山')return '香杨山（西延在建）';
 return n
}
function railPane(){
 let s='<section>'+head('沿线站点','<button class="link" data-view="rail">查看全线'+icon('arr')+'</button>')+'<p class="muted">实测定位 '+sts.length+' 站，含 1 个市外站。全市轨交由市民共同商定。<a href="index.html#rail" target="_parent">线路与车站</a></p></section>';
 for(let l of lineCodes){
  let ln=lines[l];
  s+='<section style="--c:'+ln.color+'"><div class="rail-title">'+tag(l)+ln.name+'<button class="link" data-line="'+l+'">'+(focusLine===l?'显示全线':'定位线路')+icon('arr')+'</button></div><p class="muted">'+ln.note+' <a href="index.html#rail-'+l+'" target="_parent">线路资料</a>'+'</p><div class="rail-list">';
  s+=stops(l).map(p=>'<button class="stop" data-id="'+p.id+'"><i class="circle '+(p.id===41?'through':p.id===52?'pending':'')+'"></i><span class="mono">'+p.nums[l]+'</span>'+p.name.replace(/站$/,'')+(p.flag==='换乘'?'<span class="small">换乘 '+[...Object.keys(p.ports)].filter(c=>c!==l).join(' / ')+'</span>':pill(p.flag))+'</button>').join('')+'</div></section>';
 }
 for(const l of Object.keys(lines).filter(l=>!lines[l].p).sort((a,b)=>+a.slice(2)-b.slice(2))){
  const m=lines[l],k=l==='QL15'?'tramBuild':l==='QL6'?'ringPlan':'cargoEnd';
  const order=m.order.concat(m.loop?[m.order[0]]:[]).join(' → ');
  s+='<section id="planned-'+l+'"><div class="rail-title">'+tag(l)+m.name+'<a class="link" target="_parent" href="index.html#rail-'+l+'">站序 ↗</a></div><p class="muted">'+order+'</p><p class="muted">'+m.note+' <a target="_parent" href="index.html#event-'+k+'">查阅纪事</a></p>'+
     stops(l).map(p=>'<div class="rail-list"><button class="stop" data-id="'+p.id+'"><i class="circle pending"></i><span class="mono">'+p.nums[l]+'</span>'+p.name+pill(p.flag)+'</button></div>').join('')+'</section>';
 }
 return s+railUpdates()+'<section><details><summary>2027 年元旦版 · 待定位车站</summary><p class="muted">下列站点暂无实测坐标。规划中的同名站尚不能换乘。</p>'+Object.entries(lines).map(([l,m])=>[l,m.order.filter(n=>!sts.some(p=>p.name===n+'站'&&p.ports[l]))]).filter(([,v])=>v.length).map(([l,v])=>'<p class="muted">'+tag(l)+' '+lines[l].name+'　'+v.map(n=>archiveStop(l,n)).join('、')+'</p>').join('')+'</details></section>'
}
function xyTile(x,y,z,l=''){
 let t=coordName(x,y,z),val=[x,y,z].filter(n=>n!=null).join(' ');
 return '<div class="coord"><button class="loc" data-pos="'+x+','+z+'" title="定位到此坐标">'+(l?tag(l):icon('nav'))+'<span class="mono">'+t+'</span></button><button class="ic" data-copy="'+val+'" title="复制坐标" aria-label="复制坐标">'+icon('copy')+'</button></div>'
}
function coordData(a,b,y=null){
 let x=Math.round(a),z=Math.round(b),d=district(x,z);
 if(x===-6543 && z===5228 && (y===null || y===59)){
  return {id:0,x,y:59,z,cat:'坐标',name:'入镇按钮',kind:'秋鹿会展中心',sub:'月海区 · 海印路 5 号',
   note:'按钮四周有四块「入镇按钮 / 没事勿按」提示牌。请按现场提示操作。',
   history:records.events.filter(e=>['joinButton','townStatus'].includes(e.id)).reverse()};
 }
 return {id:0,x,z,cat:'坐标',name:'坐标定位',kind:'方块坐标',sub:(d?d.name+(d.rough?' · 示意范围':''):'未标注区属')+'　区块 '+Math.floor(x/16)+' / '+Math.floor(z/16),note:'区块文件 r.'+Math.floor(x/512)+'.'+Math.floor(z/512)+'.mca'}
}
function detail(p){
 let mode=p.cat,isD=mode==='行政区',isT=mode==='地铁',isR=mode==='道路';
 let out='<div class="detail">'+head('<span style="color:'+(p.color||'var(--pine)')+'">'+(p.id===96?'有轨电车':mode)+'</span>　<span class="muted">'+p.kind+'</span>',closeBtn)+
 '<h2>'+p.name+' '+pill(p.flag)+'</h2><div class="muted">'+p.sub+'</div>';
 if(isD)out+='<p class="muted"><a target="_parent" href="index.html#event-boundaries">四区分界纪事</a></p>';
 if(isT)out+='<div class="filters">'+Object.keys(p.nums).map(l=>'<button data-line="'+l+'">'+tag(l)+p.nums[l]+' · '+lines[l].name+'</button>').join('')+'</div>';
 out+='<p class="text">'+p.note+'</p>';
 if (p.history?.length) {
  out+='<div class="history-links">'+p.history.slice(0,3).map(e=>
    '<a target="_parent" href="index.html#event-'+e.id+'"><time>'+e.date.replaceAll('-','.')+'</time>'+escAtlas(e.title)+' ↗</a>'
  ).join('')+'</div>';
 }
 if(p.id===85)out+='<div class="milestone"><a target="_parent" href="index.html#event-peninsula">白鹿原街道区划依据 ↗</a></div>';
 if(isT){out+='<div class="small">各站台轨道中线 · 点击定位</div>'+Object.entries(p.ports).map(([l,pt])=>xyTile(...pt,l)).join('')}
 else if(isD){
  let ls=ps.filter(q=>['建筑','地铁'].includes(q.cat)&&district(q.x,q.z)===p);
  if(ls.length)out+='<div class="hint">范围内的部分地点</div><div class="filters">'+ls.sort((a,b)=>(b.cat==='地铁')-(a.cat==='地铁')).slice(0,7).map(q=>'<button data-id="'+q.id+'">'+q.name+'</button>').join('')+'</div>'
 }else if(p.frame){
  out+='<div class="muted">坐标取地图上的地名标注位置。</div>'+xyTile(p.x,null,p.z);
 }else{
 out+='<div class="small">'+(isR?'沿线参考点':p.id===29?'塔顶坐标':p.kind==='牌面'?'门牌或告示牌':'定位点')+'</div>'+xyTile(p.x,p.y,p.z);
 if(p.frames)out+='<div class="small">框架北角 · 点击放大</div>'+p.frames.map(t=>xyTile(t.bounds[0],t.levels[0],t.bounds[1])).join('');
 if(p.id===43)out+='<div class="small" style="margin-top:10px">双面界牌</div>'+xyTile(-6771,75,5317)+xyTile(-6752,75,5317);
 }
 out+=pointExtras(p);
 let sibling=({37:[37,20,21,23,24],87:[87,88,44],88:[87,88,44],89:[89,1,61,36],91:[91,90,23],41:[41,99,84,67,80],99:[99,41,67],100:[100,29,37],29:[29,100,22],84:[84,80,41,85,83],85:[85,84,81],80:[80,84],81:[81,85],83:[83,84]})[p.id]||([[1,93,94,89],[2,95,72],[4,30,31,32],[5,6],[7,33,34],[17,35,98,71],[18,96],[20,21,37],[28,38],[23,24,37],[52,51],[36,97,62,42],[48,64],[49,43,44],[50,66]]).find(a=>a.includes(p.id));
 if(sibling)out+='<div class="hint">相关地点</div><div class="filters">'+sibling.filter(i=>i!==p.id).map(i=>'<button data-id="'+i+'">'+db[i].name+'</button>').join('')+'</div>';
 out+='<div class="return"><button class="btn" data-act="refocus">'+icon('nav')+(isD?'全区范围':isR?'整条道路':'定位')+'</button><button class="btn light" data-act="back">返回'+(query.value.trim()?'搜索':({layers:'图层',places:'地点',rail:'站点表',probe:'实测'})[tab])+'</button></div>';
 return out+'</div>'
}
const norm=t=>String(t||'').toLowerCase().replace(/[\s_\-./・·　]/g,'').replaceAll('号线','');
const projectNotes=records.projects;
function findItems(q){
 results=[];let projectCount=0,a=q.replace(/[−－]/g,'-').replace(/([xzyXYZ])\s*[=：:]?\s*/g,' ').trim().split(/[ ,，/、]+/).map(Number),out='';
 let yy=null;if(a.length===3&&a.every(Number.isFinite))yy=a.splice(1,1)[0];
 if(a.length===2&&a.every(Number.isFinite)){
  if(a[0]>=-7680&&a[0]<-6144&&a[1]>=4768&&a[1]<6304){db[0]=coordData(...a,yy);if(yy!==null)db[0].y=yy;results.push(db[0])}
  else out='<p class="text">超出当前底图范围。X 为 −7680 至 −6145，Z 为 4768 至 6303。</p>'
 }else{
 let f=norm(q);
 if(f){
 let ls=Object.keys(lines).filter(l=>/^ql\d+$/.test(f)?l.toLowerCase()===f:
   norm(l+lines[l].name).includes(f)||lines[l].aliases.some(a=>norm(a).includes(f))||f==='地铁'+l.slice(2));
 if(ls.length)out=ls.map(l=>'<button class="ln" data-line="'+l+'">'+tag(l)+lines[l].name+icon('arr')+'</button>').join('');
 let scored=ps.map(p=>{
 let n=norm(p.name),score=n===f?100:n.startsWith(f)?70:n.includes(f)?60:(norm(p.alias).includes(f)||(p.alsoKnownAs||[]).some(n=>norm(n).includes(f)))?55:(p.nums&&Object.keys(p.nums).some(l=>ls.includes(l)))?45:norm(p.sub).includes(f)?35:(p.history||[]).some(h=>norm(h.title+' '+h.date+' '+h.text).includes(f))?27:norm(p.note).includes(f)?10:0;
 return [p,score]}).filter(a=>a[1]>0).sort((a,b)=>b[1]-a[1]);
 results=scored.map(a=>a[0]);
 let future=Object.entries(lines).map(([l,ln])=>[l,ln.order.filter(n=>!sts.some(p=>p.name===n+'站'&&p.ports[l])&&(norm(n+'站').includes(f)||!ln.p&&norm(l+ln.name).includes(f)))]).filter(a=>a[1].length);
 for(const pr of projectNotes){
  if(f.length<2||![pr.name,...pr.aliases].some(v=>norm(v).includes(f)))continue;
  const block=document.createElement('div'),a=document.createElement('a'),info=document.createElement('span');
  projectCount++;block.className='milestone';a.textContent=pr.name+' · '+pr.status+' ↗';a.href='index.html#history?topic='+pr.id;a.target='_parent';
  info.textContent=pr.text;block.append(a,info);out+=block.outerHTML;
 }
 if(future.length)out+='<p class="text">2027 年元旦版站序 · 无实测坐标</p>'+future.map(([l,n])=>'<p class="muted">'+tag(l)+' '+n.map(v=>archiveStop(l,v)).join('、')+'</p>').join('');
 }}
 out+=signHits(q);
 if(!results.length&&!out)out='<p class="text">未找到匹配地点。试试「月海大道」或「-6994 5660」。</p>';
 out+='<div class="probe-links">'+chronicleLink(q,'在秋鹿纪事中查询')+'</div>';
 return '<section>'+head('搜索结果','<span class="muted">'+results.length+' 个地点'+(projectCount?' · '+projectCount+' 个项目':'')+'</span>')+out+'</section><div class="list">'+(results.map(result).join('')||'')+'</div>'
}
let retained=0;
function render(scroll=0){
 let q=query.value.trim();
 $('#erase').hidden=!q;$('.search kbd').hidden=!!q;$('#tabs').hidden=!!(q||picked);
 pane.innerHTML=picked?detail(picked):q?findItems(q):tab==='layers'?layersPane():tab==='rail'?railPane():tab==='probe'?probePane():placesPane();
 $('#edition').textContent=period?'逐块选新':'旧档底图';$('#edition').classList.toggle('old',!period);const tagbox=$('#era-label');tagbox.hidden=!!period&&!coverage&&!markSigns;tagbox.textContent=[!period?'旧底图 · 现地名':'',coverage?'已叠加缓存日期':'',markSigns?'橙点 · 牌文有变化或仅一期收录':''].filter(Boolean).join('　');
 pane.scrollTop=scroll;setButtons();layout();redraw();
}
function fold(v){
 drawer.classList.toggle('folded',v);$('#fold').setAttribute('aria-expanded',!v);$('#fold').setAttribute('aria-label',v?'展开面板':'收起面板');layout();redraw();
}
function focusPicked(){
 let p=picked;if(!p)return;
 layout();view='';openInfo=null;
 if(p.frame)scaleTo(p.frame,.96,5);
 else if(isHall(p))scaleTo(extent([...db[87].poly,...db[88].poly]),.80,9);
 else if(p.id===17)scaleTo(extent(p.poly),.75,9);
 else if(p.frames)scaleTo(extent(shapeRings(p).flat()),.75,8);
 else if(p.id===37)scaleTo([-6684,5196,-6628,5265],.84,9);
 else if(p.id===40)scaleTo([-6960,5304,-6904,5340],.78,10);
 else if(p.id===96)scaleTo([-7010,5430,-6968,5488],.78,10);
 else if(p.survey&&p.id!==36)scaleTo(extent([...shapeRings(p),...(p.annex||[]),[[p.x,p.z]]].flat()),.72,10);
 else if(p.cat==='行政区')scaleTo(extent([p.poly,...p.islands].flat()),.92,5);
 else if(p.cat==='道路'){
 let [x,z,u,v]=extent(roadTrace(p));scaleTo([x-35,z-35,u+35,v+35],.9,6);
 }else{
  X=p.x;Z=p.z;
  k=p.cat==='地铁'?clamp(Math.min(aw/175,ah/140),1.6,4):p.cat==='坐标'?Math.max(3,k):clamp(Math.min(aw/104,ah/91),2.8,7.8);
 }
 limit();setButtons();redraw()
}
function pick(p,fly=true){
 if(!p)return;
 if(!picked)retained=pane.scrollTop;
 cursor=null;hot=null;hover.hidden=true;
 if(p.line){showLine(p.line);return}
 if(byCat[p.cat])layer[byCat[p.cat]]=true;
 if(p.survey)layer.build=true;
 openInfo=null;picked=p;focusLine='';query.blur();fold(false);render();
 if(fly)focusPicked();else manual()
}
function goTab(t,collapse=false){
 tab=t;mode='全部';query.value='';query.blur();focusLine='';picked=null;openInfo=null;
 fold(collapse);render();
}
function overview(v){
 goTab(v==='rail'?'rail':'layers',phone);
 if(v==='rail')layer.metro=true;if(v==='district')layer.district=true;

 render();fit(v);
}
function showLine(l){
 if(!lines[l]?.p){
  if(l==='QL15')pick(db[96]);
  else {
   goTab('rail');focusLine=l;render();
   const planned=document.getElementById('planned-'+l);
   if(planned)pane.scrollTop+=planned.getBoundingClientRect().top-pane.getBoundingClientRect().top;
  }
  return
 }
 let off=focusLine===l;
 layer.metro=true;goTab('rail',phone);
 if(off){fit('rail');return}
 focusLine=l;render();view='';let [x,z,u,v]=extent(lines[l].p);
 scaleTo([x-37,z-44,u+44,v+40],.94,4.5);setButtons();redraw();
 let el=pane.querySelector('[data-line="'+l+'"]');if(!phone&&el)pane.scrollTop+=el.closest('section').getBoundingClientRect().top-pane.getBoundingClientRect().top;
}
async function copy(v){
 try{await navigator.clipboard.writeText(v)}
 catch(e){let el=document.createElement('textarea');el.style.position='fixed';el.value=v;document.body.append(el);el.select();let ok=document.execCommand('copy');el.remove();if(!ok){notify('坐标　'+v);return}}
 notify('已复制坐标　'+v)
}
function back(){
 if(picked){picked=null;openInfo=null;render(retained)}
 else if(query.value.trim()){query.value='';render()}
 else if(phone)fold(true);else goTab('layers');
}
on(document,'click',e=>{
 let el=e.target.closest('button');if(!el)return;
 let d=el.dataset;
 probeButton(d);
 if(d.layer){let s=d.layer;layer[s]=!layer[s];el.setAttribute('aria-checked',layer[s]);hot=null;scheduleSync();redraw()}
 if(d.pos){openInfo=d.pos.split(',').map(Number);[X,Z]=openInfo;k=Math.max(k,picked?.frames?9:5);manual()}
 if(d.copy)copy(d.copy);
 if(d.view)overview(d.view);
 if(d.base){base=d.base;setButtons();redraw()}
 if(d.tab){if(d.tab!=='probe')ruler=false;goTab(d.tab)}
 if(d.id)pick(db[d.id]);
 if(d.line)showLine(d.line);
 if(d.filter){mode=d.filter;render()}
 switch(d.act){
 case 'home':overview('town');break;
 case 'plus':zoom(1.45);break;
 case 'minus':zoom(1/1.45);break;
 case 'fold':fold(!drawer.classList.contains('folded'));if(view)fit(view);break;
 case 'info':$('#about').showModal();break;
 case 'close':$('#about').close();break;
 case 'erase':query.value='';picked=null;render();query.focus();break;
 case 'refocus':focusPicked();break;
 case 'coord':copy((cursor||[X,Z]).map(Math.round).join(' '));break;
 case 'back':back();break
 }
});
on(query,'focus',()=>{fold(false);if(picked){picked=null;render()}});
on(query,'input',()=>{picked=null;focusLine='';fold(false);render()});
on(document,'keydown',e=>{
 if($('#about').open||e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return;
 if(e.key==='Escape'){if(document.activeElement===query)query.blur();back();return}
 if(e.target===query){if(e.key==='Enter'&&query.value.trim()){
  let first=pane.querySelector('button[data-line],button[data-id],button[data-sign]');if(first)first.click()}return}
 if(e.target.matches('select, input, textarea'))return;
 let key=e.key;
 if(key==='/'){e.preventDefault();query.focus();query.select();return}
 if(key==='Home'){e.preventDefault();overview('town')}
 if(key==='+'||key==='=')zoom(1.4);
 if(key==='-')zoom(1/1.4);
 if(key.startsWith('Arrow')&&!pane.contains(e.target)){
  e.preventDefault();let d=85/k;if(key==='ArrowUp')Z-=d;if(key==='ArrowDown')Z+=d;if(key==='ArrowLeft')X-=d;if(key==='ArrowRight')X+=d;
  cursor=null;manual()
 }
});

let touches=new Map(),pressed=null,didMove=false,twoFinger=false,lastTap=null,clickTimer;
function tooltip(e){
 let x=e.clientX,y=e.clientY;
 cursor=uv(x,y);readPos();
 let p=hit(x,y);
 if(hot!==p&&(!p?.line||p.line!==hot?.line)){hot=p;redraw()}
 city.style.cursor=hot?'pointer':'grab';
 if(!p){hover.hidden=true;return}
 hover.innerHTML=p.line?tag(p.line)+' '+lines[p.line].name:p.name+'<small>'+p.sub+(p.flag?' · '+p.flag:'')+'</small>';
 hover.hidden=false;
 hover.style.left=clamp(x+17,7,W-hover.offsetWidth-8)+'px';
 hover.style.top=(y+hover.offsetHeight+22>H?y-hover.offsetHeight-12:y+17)+'px';
}
function measure(){
 let [[x,y],[u,v]]=[...touches.values()];
 return [(x+u)/2,(y+v)/2,Math.hypot(x-u,y-v)||1]
}
on(city,'pointerdown',e=>{
 if(e.button!==0)return;
 city.setPointerCapture(e.pointerId);touches.set(e.pointerId,[e.clientX,e.clientY]);
 if(touches.size===1){pressed=[e.clientX,e.clientY];didMove=false;twoFinger=false}
 else{twoFinger=true;clearTimeout(clickTimer)}
 cursor=null;hover.hidden=true;hot=null;city.style.cursor='grabbing';
});
on(city,'pointermove',e=>{
 let x=e.clientX,y=e.clientY;
 if(!touches.has(e.pointerId)){
  if(e.pointerType==='mouse'&&!touches.size)tooltip(e);return
 }
 let [a,b]=touches.get(e.pointerId);
 if(touches.size===1){
  if(Math.hypot(x-pressed[0],y-pressed[1])<4&&!didMove&&!twoFinger)return;
  didMove=true;X-=(x-a)/k;Z-=(y-b)/k;
  touches.set(e.pointerId,[x,y]);
 }else{
  let [i,j,d]=measure(),[u,v]=uv(i,j);touches.set(e.pointerId,[x,y]);let [r,s,w]=measure();
  k*=w/d;limit();X=u-(r-ox)/k;Z=v-(s-oy)/k;
 }
 manual()
});
function release(e){
 if(!touches.has(e.pointerId))return;
 touches.delete(e.pointerId);
 if(!touches.size)city.style.cursor='grab';
 if(e.type!=='pointerup'||twoFinger||didMove||touches.size)return;
 let x=e.clientX,y=e.clientY,now=performance.now();
 if(lastTap&&now-lastTap[2]<270&&Math.hypot(lastTap[0]-x,lastTap[1]-y)<17){
  lastTap=null;clearTimeout(clickTimer);zoom(1.7,x,y);return;
 }
 lastTap=[x,y,now];let p=hit(x,y),point=uv(x,y);
 clearTimeout(clickTimer);clickTimer=setTimeout(()=>{
  if(touches.size)return;
  if(handleProbeClick(point,x,y))return;
  if(p)pick(p,true);
  else if(phone&&!drawer.classList.contains('folded')){fold(true);if(view)fit(view)}
  else if(picked){back()}
  else if(point[0]>=-7680&&point[0]<-6144&&point[1]>=4768&&point[1]<6304){
    let q=coordData(...point);pick(q,phone)
  }else notify('已超出存档底图范围')
 },255)
}
for(let ev of ['pointerup','pointercancel','lostpointercapture'])on(city,ev,release);
on(city,'pointerleave',()=>{cursor=null;hover.hidden=true;hot=null;redraw()});
on(city,'wheel',e=>{e.preventDefault();clearTimeout(clickTimer);let m=clamp(e.deltaY*(e.deltaMode===1?28:1),-380,380);zoom(Math.exp(-m*.0026),e.clientX,e.clientY);cursor=uv(e.clientX,e.clientY)},{passive:false});
on(window,'resize',resize);
new ResizeObserver(()=>{if(phone){let old=dock;layout();if(old!==dock&&view)fit(view);else redraw()}}).observe(drawer);
for(let im of Object.values(pics)){
 im.onload=draw;
 im.onerror=()=>notify('底图加载失败，请刷新重试。');
}

// 同页分享采用父页面的路由。独立打开地图时，普通网站链接仍然可用。
let pendingSync=false;
function scheduleSync(){
 if(pendingSync || parent===window)return;
 pendingSync=true;
 queueMicrotask(()=>{
  pendingSync=false;
  const params=new URLSearchParams();
  if(!period)params.set('old','1');
  if(isBlock())params.set('blocks','1');
  if(coverage)params.set('dates','1');
  if(markSigns)params.set('signs','1');
  const layers=Object.keys(layer).filter(s=>layer[s]).join(',');
  if(layers!=='build,road,metro,district')params.set('layers',layers);
  if(picked?.id===0)params.set('point',[picked.x,picked.y,picked.z].filter(v=>v!=null).join(','));
  else if(!picked){
   if(query.value.trim())params.set('q',query.value.trim());
   else if(focusLine)params.set('line',focusLine);
   else if(tab==='probe'&&points.length===2&&points.every(Boolean))params.set('measure',points.flat().join(','));
   else if(view==='district'&&tab==='layers'||view==='rail'&&tab==='rail')params.set('view',view);
   else if(tab!=='layers')params.set('tab',tab);
  }
  const route=picked?.id?'place-'+picked.id:'atlas';
  parent.postMessage({atlas:'state',hash:'#'+route+(params.size?'?'+params:'')},location.origin==='null'?'*':location.origin);
 });
}
function loadView(){
 const params=new URLSearchParams(location.search);
 if (params.has('layers')){
  const visible=params.get('layers').split(',');
  for(const name of Object.keys(layer))layer[name]=visible.includes(name);
 }
 coverage=params.has('dates');
 markSigns=params.has('signs');
 const id=Number(params.get('id'));
 const point=params.get('point')?.split(',').map(Number);
 const pair=params.get('measure')?.split(',').map(Number);
 const line=params.get('line'), wanted=params.get('view'), section=params.get('tab');
 const onMap=(x,z)=>x>=-7680&&x<-6144&&z>=4768&&z<6304;
 period=params.has('old')?0:1;
 base=params.has('blocks')?'blocks':'base';
 render();resize();
 if(id&&db[id])pick(db[id]);
 else if(point&&[2,3].includes(point.length)&&point.every(Number.isFinite)&&onMap(point[0],point.at(-1))){
  const p=coordData(point[0],point.at(-1),point.length===3?point[1]:null);
  if(point.length===3)p.y=point[1];
  const key=point.join(',');
  if(signmaps[period].has(key))selectSign(key);
  else pick(p);
 }else if(pair?.length===4&&onMap(...pair)&&onMap(...pair.slice(2))){
  points=[pair.slice(0,2),pair.slice(2)];goTab('probe');fitPair();
 }else if(line&&Object.hasOwn(lines,line))showLine(line);
 else if(params.get('q')){query.value=params.get('q').slice(0,200);fold(false);render()}
 else if(['district','rail','town'].includes(wanted))overview(wanted);
 else if(['places','rail','probe'].includes(section))goTab(section);
 draw();
}
on(document,'click',e=>{
 const a=e.target.closest('a');
 if(!a||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
 if(parent!==window && a.target==='_parent' && a.hash){
  e.preventDefault();parent.postMessage({atlas:'navigate',hash:a.hash},location.origin==='null'?'*':location.origin);
 }
});
on(document,'keydown',e=>{
 if(parent!==window&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!$('#about').open){
  e.preventDefault();parent.postMessage({atlas:'search'},location.origin==='null'?'*':location.origin);
 }
});
loadView();
