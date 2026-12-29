'use strict';

// The survey images share a one-block-per-pixel grid. X increases east, Z south.
function buildAtlas(initial) {
  show('atlas', pages.atlas, '地表来自主世界区块。拖动地图或选择地点，切换两版底图可对照街区变化。', `
    <div class="atlas-search filters">
      <label><svg aria-hidden="true"><use href="#glass"/></svg>
        <input type="search" aria-label="查地点" placeholder="搜地名、旧称、门牌或坐标" autocomplete="off"></label>
      <select aria-label="地点类别">${choices(db.places.map(p => p.cat), '全部地点')}</select>
      <button class="reset" type="button">重置</button>
    </div>
    <div class="atlas-frame">
      <div class="atlas-pane">
        <div class="surface" tabindex="0" aria-label="秋鹿地图，用方向键移动，加减键缩放">
          <img class="ground" src="images/terrain-1228.webp" alt="" draggable="false">
          <svg class="drawing" aria-hidden="true"></svg>
          <div class="markers"></div>
          <div class="layers">
            <select aria-label="地表版本"><option value="1228">12/28 续图</option><option value="1210">12/10 旧图</option></select>
            <label><input type="checkbox" checked>轨道</label>
          </div>
          <div class="zooms">
            <button type="button" aria-label="放大地图" data-zoom="1.45">＋</button>
            <button type="button" aria-label="缩小地图" data-zoom="0.69">−</button>
            <button type="button" aria-label="回到主城" title="回到主城" data-zoom="0">⌂</button>
          </div>
          <span class="scale"></span><span class="compass">↑ 北</span>
        </div>
        <div class="map-key">${joinHTML(db.lines.filter(l => l.path.length), l =>
          `<a href="#rail-${l.id}" style="--route:${l.color}">${l.id} ${l.name}</a>`)}<span>轨迹示意</span></div>
      </div>
      <div class="directory">
        <div class="location" aria-live="polite"></div>
        <div class="match-count" role="status"></div>
        <nav class="location-list" aria-label="地点列表"></nav>
      </div>
    </div>
    <div class="nearby"></div>
    <details class="atlas-notes"><summary>如何读图与查坐标</summary>
      <p>两张地表图都朝上为北，每个原始像素对应一个方块。旧图的主城以 12 月 10 日为主，续图逐区块采用 12 月 28 日及以前的较新记录，局部仍可能为旧貌。两图共用同一套地点和线路标记。</p>
      <p>门牌或指示牌是定位参考。道路描线、地物边缘和行政区轮廓仅作示意。轨迹包括部分铺轨路段，请查<a href="#rail">线路与车站</a>确认开放状态。</p>
      <p>在列表选地点可查 X、Y、Z 坐标。缺少高度时只给 X、Z。拖动或用方向键移动，双击、双指或加减按钮可缩放。</p>
    </details>`);
  const surface = $('.surface');
  const ground = $('.ground');
  const markers = $('.markers');
  const drawing = $('.drawing');
  const input = $('.atlas-search input');
  const categorySelect = $('.atlas-search select');
  const list = $('.location-list');
  const tracks = $('.layers input');
  const featured = [36, 89, 87, 28, 17, 22, 23, 11, 41, 37, 40, 25, 72, 52, 53, 42, 18, 19, 30, 85, 84, 88];
  const ordered = unique([...featured, ...places.keys()]).map(id => places.get(id));
  const minX = -7680.5, minZ = 4767.5, width = 1536;
  const center = { x: -6785, z: 5245 };
  let x, z, zoom, active, visible = ordered, frame;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));
  const startScale = () => Math.min(surface.clientWidth / 640, surface.clientHeight / 490);
  const resetCenter = () => { x = center.x; z = center.z; zoom = startScale(); redraw(); };
  const pins = new Map(ordered.map(p => {
    const pin = document.createElement('a');
    pin.href = '#place-' + p.id;
    pin.draggable = false;
    pin.title = pin.textContent = p.name;
    pin.dataset.cat = p.cat;
    markers.append(pin);
    return [p.id, pin];
  }));

  function redraw() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(paint);
  }
  function paint() {
    const w = surface.clientWidth, h = surface.clientHeight;
    if (!w || !h) return;
    zoom = clamp(zoom, Math.min(w, h) / width, 8);
    x = clamp(x, minX, minX + width);
    z = clamp(z, minZ, minZ + width);
    const px = nx => (nx - x) * zoom + w / 2;
    const py = nz => (nz - z) * zoom + h / 2;
    ground.style.transform = `translate(${px(minX)}px, ${py(minZ)}px) scale(${zoom})`;
    const shape = (type, coords, stroke) =>
      `<${type} points="${coords.map(([u,v]) => px(u)+','+py(v)).join(' ')}" stroke="${stroke}"/>`;
    let paths = tracks.checked ? joinHTML(db.lines.filter(l => l.path.length), l => shape('polyline',l.path,l.color)) : '';
    if (active?.poly) paths += shape('polygon',active.poly,'#b43d36');
    if (active?.p) paths += shape('polyline',active.p,'#b43d36');
    if (active?.ports) {
      for (const [code,[u,,v]] of Object.entries(active.ports)) {
        paths += `<circle cx="${px(u)}" cy="${py(v)}" r="6" fill="${db.lines.find(l => l.id === code)?.color || '#315f75'}" stroke="white"/>`;
      }
    }
    drawing.innerHTML = paths;
    // Reserve label space for the selected pin and notable landmarks first.
    const boxes = [[0, 0, 195, 56], [w - 60, 0, w, 150], [0,h-36,112,h], [w-48,h-36,w,h]];
    const near = new Set(visible);
    for (const p of active ? [active,...ordered.filter(p => p !== active)] : ordered) {
      const pin = pins.get(p.id);
      const sx = px(p.x), sy = py(p.z);
      pin.hidden = !near.has(p) || sx < 6 || sx > w - 6 || sy < 6 || sy > h - 6;
      if (pin.hidden) continue;
      const selected = p === active;
      const len = Array.from(p.name).reduce((n,c) => n + (c.charCodeAt(0) < 128 ? 8 : 13), 15);
      const left = sx - len / 2, right = sx + len / 2;
      const crowded = left < 3 || right > w - 3 || sy < 32 ||
        boxes.some(([a,b,c,d]) => right > a && left < c && sy > b && sy - 38 < d);
      const dot = crowded && !selected;
      pin.classList.toggle('dot', dot);
      pin.classList.toggle('chosen', selected);
      pin.style.left = sx + 'px';
      pin.style.top = sy + 'px';
      if (!dot) boxes.push([left - 4, sy - 38, right + 4, sy + 5]);
    }
    const size = [5,10,20,50,100,200,500].find(n => n*zoom >= 42) || 500;
    $('.scale').textContent = size + ' 格';
    $('.scale').style.width = size*zoom + 'px';
  }

  function filterPlaces() {
    visible = ordered.filter(p => (!categorySelect.value || categorySelect.value === p.cat) && matchesText(placeText(p), input.value));
    $('.match-count').textContent = `${visible.length} / ${places.size} 个地点`;
    list.innerHTML = joinHTML(visible, p => `
      <a href="#place-${p.id}" ${p === active ? 'aria-current="location"' : ''}>
        <span>${p.name}</span><small>${p.cat}</small></a>`) || '<p class="no-match">未找到地点，试试旧名或重置筛选。</p>';
    list.scrollTop = 0;
    if (visible.length && visible.length < ordered.length) {
      const xs = visible.map(p => p.x), zs = visible.map(p => p.z);
      x = (Math.min(...xs) + Math.max(...xs)) / 2;
      z = (Math.min(...zs) + Math.max(...zs)) / 2;
      zoom = Math.min(3.5, surface.clientWidth / (Math.max(...xs) - Math.min(...xs) + 130),
        surface.clientHeight / (Math.max(...zs) - Math.min(...zs) + 150));
    } else resetCenter();
    redraw();
  }
  function clearFilters() {
    input.value = '';
    categorySelect.value = '';
    filterPlaces();
  }
  function position(label, values) {
    return `<button type="button" data-copy="${values.join(' ')}" title="复制坐标">${label}　${values.join('　')} <svg aria-hidden="true"><use href="#copy"/></svg></button>`;
  }
  function select(id) {
    active = places.get(id);
    if (active && !visible.includes(active)) clearFilters();
    if (!active) {
      clearFilters();
      $('.location').innerHTML = '<h2>主城导览</h2><p>点地图标记或下方地点，查看来历与坐标。</p>';
      $('.nearby').innerHTML = '<h2>从这里开始</h2>' + crosslinks([36,72,47,22,23,87,89]);
    } else {
      const p = active;
      x = p.x;
      z = p.z;
      zoom = p.cat === '行政区' ? startScale() : Math.max(1.55, Math.min(zoom, 5));
      if (p.p || p.poly) {
        const coords = p.p || p.poly;
        const dx = Math.max(...coords.map(c => Math.abs(c[0] - x)));
        const dz = Math.max(...coords.map(c => Math.abs(c[1] - z)));
        zoom = Math.min(zoom, surface.clientWidth/(dx*2+44),surface.clientHeight/(dz*2+76));
      }
      const coords = p.ports ? joinHTML(Object.entries(p.ports), ([code, pos]) => position(code, pos))
        : p.y == null ? position('X Z', [p.x,p.z]) : position('X Y Z', [p.x,p.y,p.z]);
      $('.location').innerHTML = `<a class="clear-pin" href="#atlas" aria-label="取消选中">×</a>
        <h2>${p.name}</h2><p>${p.sub} · ${p.kind}</p><div class="coords">${coords}</div>`;
      const references = db.events.filter(e => e.places.includes(p.id));
      const projects = db.projects.filter(item => item.point === p.id || p.id === 88 && item.point === 87);
      const nearest = db.places.filter(item => item !== p && !['行政区','地理'].includes(item.cat))
        .map(item => ({item, distance: Math.hypot(item.x-p.x, item.z-p.z)}))
        .filter(n => n.distance <= 150).sort((a,b) => a.distance-b.distance).slice(0, 5);
      $('.nearby').innerHTML = `<div><h2>${p.name}</h2><p>${p.note}</p>
        <nav class="further">${joinHTML(projects, item => `<a href="#project-${item.id}">建设沿革 · ${item.name}</a>`)}
          ${p.id === 23 ? '<a href="#shop">查询货牌 →</a>' : ''}
          ${joinHTML(Object.keys(p.ports || {}).filter(k => k !== 'S6'), code => `<a href="#rail-${code}">${code} 站序 →</a>`)}
        </nav>${nearest.length ? '<h3>附近地点</h3>' + crosslinks(nearest.map(n => n.item.id)) : ''}</div>
        ${references.length ? '<div><h2>相关纪事</h2>' + eventList(references) + '</div>' : ''}`;
      if (surface.getBoundingClientRect().top < 0 || surface.getBoundingClientRect().top > innerHeight * .6) {
        $('.atlas-search').scrollIntoView();
      }
    }
    document.title = (active?.name || pages.atlas) + ' | 秋鹿市';
    for (const a of list.children) {
      if (a.hash === '#place-' + id) a.setAttribute('aria-current','location');
      else a.removeAttribute('aria-current');
    }
    redraw();
  }
  input.oninput = categorySelect.onchange = () => {
    if (active) {
      history.replaceState(history.state, '', '#atlas');
      active = null;
      $('.location').innerHTML = '<h2>地点检索</h2><p>选择一处以查看来历和坐标。</p>';
      $('.nearby').replaceChildren();
      document.title = pages.atlas + ' | 秋鹿市';
    }
    filterPlaces();
  };
  input.onkeydown = e => {
    if (e.key === 'Enter' && !e.isComposing && visible.length) location.hash = '#place-' + visible[0].id;
  };
  $('.atlas-search .reset').onclick = () => {
    if (active) location.hash = '#atlas';
    else select();
  };
  tracks.onchange = redraw;
  $('.layers select').onchange = e => { ground.src = 'images/terrain-' + e.target.value + '.webp'; };
  function magnify(factor, dx=0, dy=0) {
    const next = clamp(zoom * factor, Math.min(surface.clientWidth, surface.clientHeight) / width, 8);
    x += dx / zoom - dx / next;
    z += dy / zoom - dy / next;
    zoom = next;
    redraw();
  }
  for (const button of all('[data-zoom]')) {
    const factor = Number(button.dataset.zoom);
    button.onclick = () => factor ? magnify(factor) : resetCenter();
  }
  surface.onkeydown = e => {
    if (e.target !== surface) return;
    if (e.key === '+' || e.key === '=') magnify(1.45);
    else if (e.key === '-') magnify(0.69);
    else if (e.key === 'ArrowLeft') x -= 50/zoom;
    else if (e.key === 'ArrowRight') x += 50/zoom;
    else if (e.key === 'ArrowUp') z -= 50/zoom;
    else if (e.key === 'ArrowDown') z += 50/zoom;
    else return;
    e.preventDefault();
    redraw();
  };
  surface.ondblclick = e => {
    if (e.target.closest('a, button, label, select')) return;
    const rect = surface.getBoundingClientRect();
    magnify(1.65, e.clientX - rect.left - rect.width/2, e.clientY - rect.top - rect.height/2);
  };
  const pointers = new Map();
  let moved = false;
  const span = ([a,b]) => Math.hypot(a.x-b.x, a.y-b.y);
  surface.onpointerdown = e => {
    if (e.button !== 0 || e.target.closest('.zooms, .layers')) return;
    if (!pointers.size) moved = false;
    pointers.set(e.pointerId, {x:e.clientX, y:e.clientY});
    if (pointers.size > 1) moved = true;
  };
  surface.onpointermove = e => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
    if (!moved && Math.hypot(dx,dy) < 4) return;
    surface.setPointerCapture(e.pointerId);
    moved = true;
    const old = [...pointers.values()];
    pointers.set(e.pointerId, {x:e.clientX, y:e.clientY});
    if (pointers.size === 2) {
      const rect = surface.getBoundingClientRect();
      magnify(span([...pointers.values()]) / (span(old) || 1),
        (old[0].x + old[1].x - rect.width)/2 - rect.left,
        (old[0].y + old[1].y - rect.height)/2 - rect.top);
    }
    x -= dx / zoom / pointers.size;
    z -= dy / zoom / pointers.size;
    redraw();
  };
  surface.onpointerup = surface.onpointercancel = surface.onlostpointercapture = e => pointers.delete(e.pointerId);
  surface.onpointerleave = e => { if (!surface.hasPointerCapture(e.pointerId)) pointers.delete(e.pointerId); };
  surface.addEventListener('click', e => {
    if (moved && e.detail && !e.target.closest('.zooms, .layers')) { e.preventDefault(); e.stopPropagation(); }
    moved = false;
  }, true);
  let previousScale = startScale();
  const observer = new ResizeObserver(() => {
    const nextScale = startScale();
    if (!active && !input.value && !categorySelect.value && Math.abs(zoom - previousScale) < .001) {
      zoom = nextScale;
    }
    previousScale = nextScale;
    redraw();
  });
  observer.observe(surface);
  filterPlaces();
  select(initial);
  return { select, destroy() {observer.disconnect(); cancelAnimationFrame(frame);} };
}
