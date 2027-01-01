'use strict';

(() => {
  const el = id => document.getElementById(id);
  const plane = document.querySelector('.model-plane');
  const model = plane.closest('figure');
  const hero = model.parentElement;
  const dialog = el('model-dialog');
  const labels = plane.querySelector('.annotations');
  const compass = model.querySelector('.north');
  const poster = el('model-poster');
  let canvas = el('city-model');
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
  const radians = Math.PI / 180;

  // The static site can also run from disk. No request for a private survey or a tile server.
  async function loadMesh() {
    const script = document.createElement('script');
    await new Promise((resolve, reject) => {
      script.onload = resolve;
      script.onerror = reject;
      script.src = 'images/city-mesh.js?v=20270102';
      document.head.append(script);
    });
    script.remove();
    const source = atob(window.QIULU_MESH);
    delete window.QIULU_MESH;
    const bytes = new Uint8Array(source.length);
    for (let i = 0; i < bytes.length; i++) bytes[i] = source.charCodeAt(i);
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    const data = await new Response(stream).arrayBuffer();
    const header = new DataView(data);
    const origin = [0,2,4].map(i => header.getInt16(i, true));
    const size = [6,8,10].map(i => header.getUint16(i, true));
    let offset = 12;
    const groups = [1,-1,2,3,-3].map(side => {
      const axis = Math.abs(side) - 1;
      const count = header.getUint32(offset, true);
      offset += 4;
      const cols = new Uint8Array(data, offset, count * 13);
      offset += cols.length;
      // Interleave (x,y,z,du,dv) as 16-bit values and colour as RGBA.
      const records = new Uint8Array(count * 14);
      for (let c = 0; c < 13; c++) {
        for (let j = 0; j < count; j++) records[j*14 + c] = cols[c*count + j];
      }
      return {axis, sign:Math.sign(side), u:(axis+1)%3, v:(axis+2)%3, count,
              quads:new Uint16Array(records.buffer)};
    });
    if (offset !== data.byteLength) throw new Error('模型数据不完整');
    return {origin, size, groups};
  }

  function webGL(gl, groups) {
    const program = gl.createProgram();
    function shader(type, code) {
      const part = gl.createShader(type);
      gl.shaderSource(part, code);
      gl.compileShader(part);
      if (!gl.getShaderParameter(part, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(part));
      gl.attachShader(program, part);
      gl.deleteShader(part);
    }
    shader(gl.VERTEX_SHADER, '#version 300 es\n' + [
      'layout(location = 0) in vec3 point;',
      'layout(location = 1) in vec3 colour;',
      'uniform mat4 projection;',
      'out vec3 rgb;',
      'void main() { gl_Position = projection * vec4(point, 1.); rgb = colour; }'
    ].join('\n'));
    shader(gl.FRAGMENT_SHADER, '#version 300 es\n' + [
      'precision mediump float;',
      'in vec3 rgb;',
      'out vec4 fragment;',
      'void main() { fragment = vec4(rgb, 1.); }'
    ].join('\n'));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const projection = gl.getUniformLocation(program, 'projection');
    gl.enable(gl.DEPTH_TEST);
    gl.enableVertexAttribArray(0);
    gl.enableVertexAttribArray(1);
    // One shared index buffer. Only the three groups facing the eye are drawn.
    const indices = new Uint32Array(Math.max(...groups.map(g => g.count)) * 6);
    for (let n = 0, p = 0; n < indices.length; n += 6, p += 4) {
      indices[n] = p; indices[n+1] = p+1; indices[n+2] = p+2;
      indices[n+3] = p+2; indices[n+4] = p+1; indices[n+5] = p+3;
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    const buffers = groups.map(({u, v, quads:q, count}) => {
      const vertices = new Uint16Array(count * 20);
      for (let i = 0, k = 0; i < q.length; i += 7) {
        for (let j = 0; j < 4; j++, k += 5) {
          vertices[k] = q[i]; vertices[k+1] = q[i+1]; vertices[k+2] = q[i+2];
          if (j & 1) vertices[k+u] += q[i+3];
          if (j & 2) vertices[k+v] += q[i+4];
          vertices[k+3] = q[i+5]; vertices[k+4] = q[i+6];
        }
      }
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
      return buffer;
    });
    return ({right, up, eye, center, sx, sy}, w, h) => {
      gl.viewport(0, 0, w, h);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const x = 2/sx, y = 2/sy, z = -1/900;
      gl.uniformMatrix4fv(projection, false, [
        right[0]*x, up[0]*y, eye[0]*z, 0,
        right[1]*x, up[1]*y, eye[1]*z, 0,
        right[2]*x, up[2]*y, eye[2]*z, 0,
        -dot(center,right)*x, -dot(center,up)*y, -dot(center,eye)*z, 1
      ]);
      groups.forEach(({axis, sign, count}, i) => {
        if (eye[axis]*sign <= 1e-6) return;
        gl.bindBuffer(gl.ARRAY_BUFFER, buffers[i]);
        gl.vertexAttribPointer(0, 3, gl.UNSIGNED_SHORT, false, 10, 0);
        gl.vertexAttribPointer(1, 3, gl.UNSIGNED_BYTE, true, 10, 6);
        gl.drawElements(gl.TRIANGLES, count*6, gl.UNSIGNED_INT, 0);
      });
    };
  }

  // Orthographic scan conversion for browsers with hardware acceleration disabled.
  // On any one plane the depth gradients are constant across the entire face.
  function software(ctx, groups) {
    let image, pixels, depth;
    return ({right, up, eye, center, sx, sy}, w, h) => {
      if (!image || image.width !== w || image.height !== h) {
        image = ctx.createImageData(w, h);
        pixels = new Uint32Array(image.data.buffer);
        depth = new Float32Array(w*h);
      }
      pixels.fill(0);
      depth.fill(-Infinity);
      const rx = right.map(c => c*w/sx), ry = up.map(c => -c*h/sy);
      const tx = w/2 - dot(center,rx) - .5, ty = h/2 - dot(center,ry) - .5;
      for (const {axis, sign, u, v, quads:q} of groups) {
        if (eye[axis]*sign <= 1e-6) continue;
        const dzx = -right[axis]*sx/(w*eye[axis]), dzy = up[axis]*sy/(h*eye[axis]);
        const mu = ry[u] ? rx[u]/ry[u] : 0, mv = ry[v] ? rx[v]/ry[v] : 0;
        for (let i = 0; i < q.length; i += 7) {
          const x = q[i], y = q[i+1], z = q[i+2], du = q[i+3], dv = q[i+4];
          const ox = tx + rx[0]*x + rx[1]*y + rx[2]*z;
          const oy = ty + ry[0]*x + ry[1]*y + ry[2]*z;
          const uy = Math.abs(ry[u])*du, vy = Math.abs(ry[v])*dv;
          const top = oy - (ry[u]<0 ? uy : 0) - (ry[v]<0 ? vy : 0);
          const bottom = Math.min(h, Math.ceil(top+uy+vy));
          if (bottom <= 0 || top >= h) continue;
          const ux = rx[u]*du, vx = rx[v]*dv;
          if (ox + Math.max(0,ux) + Math.max(0,vx) < 0 || ox + Math.min(0,ux) + Math.min(0,vx) >= w) continue;
          const left = ox + (ry[u]<0 ? ux : 0) + (ry[v]<0 ? vx : 0);
          const ax = ry[u]<0 ? -ux : ux, bx = ry[v]<0 ? -vx : vx;
          const d = eye[0]*x+eye[1]*y+eye[2]*z;
          const rgba = 0xff000000 | q[i+5] | (q[i+6]<<16);
          for (let row = Math.max(0, Math.ceil(top)); row < bottom; row++) {
            const dy = row-top;
            const a = left + (dy < uy ? dy*mu : ax+(dy-uy)*mv);
            const b = left + (dy < vy ? dy*mv : bx+(dy-vy)*mu);
            const start = Math.max(0, Math.ceil(Math.min(a,b)));
            const end = Math.min(w, Math.ceil(Math.max(a,b)));
            let k = row*w+start, value = d + (start-ox)*dzx + (row-oy)*dzy;
            for (let col = start; col < end; col++, k++, value += dzx) {
              if (value > depth[k]) { depth[k] = value; pixels[k] = rgba; }
            }
          }
        }
      }
      ctx.putImageData(image, 0, 0);
    };
  }

  let origin = [-7018,57,5092], size = [502,109,324];
  let render, gpu = false, frame = 0, animation = 0, settle = 0;
  const minZoom = .5, maxZoom = 12;
  let yaw = 150, tilt = 26, zoom = 1, center;
  let scrollBefore, staticOnly = false;
  const directions = ['正南','东南','正东','东北','正北','西北','正西','西南'];
  const points = new Map();
  const wrap = angle => (angle % 360 + 360) % 360;
  const local = (...p) => p.map((n,i) => n-origin[i]);
  const overview = () => [size[0]/2, 78-origin[1], size[2]/2];
  center = overview();

  function camera(w, h) {
    const a = yaw*radians, b = tilt*radians;
    const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
    const right = [ca,0,-sa], up = [-sa*sb,cb,-ca*sb], eye = [sa*cb,sb,ca*cb];
    const footprint = Math.abs(sa)*size[0] + Math.abs(ca)*size[2];
    // The low-angle view on a landscape phone still needs room above the tallest roofs.
    const span = Math.max(606, Math.max(280, footprint*sb+54*cb+8)*w/h);
    const sx = span/zoom, sy = sx*h/w;
    return {right, up, eye, center, sx, sy, scale:w/sx, sb};
  }

  // Pins use the roof or bridge deck in world coordinates, independent of camera angle.
  const pins = [
    [29,-6705,159,5246], [42,-6811,73,5141], [36,-6973,87,5110],
    [88,-6659,88,5384], [87,-6646,90,5342], [28,-6546,81,5227]
  ].map(([id,x,y,z]) => {
    const place = window.QIULU.places.find(p => p.id === id);
    const link = document.createElement('a');
    link.href = '#place-' + id;
    link.title = '在地图上查看' + place.name + (id===29 ? '（楼名据沿街指引推定）' : '');
    link.innerHTML = '<svg aria-hidden="true"><path/><circle r="4"/></svg><span></span>';
    const tag = link.querySelector('span');
    tag.textContent = place.name;
    labels.append(link);
    return {id, x, y, z, link, tag, path:link.querySelector('path'), dot:link.querySelector('circle')};
  });

  function annotate(view, w, h) {
    if (labels.hidden) return;
    const used = [];
    for (const pin of pins) {
      const {id,link,tag} = pin;
      const p = local(pin.x+.5, pin.y+1, pin.z+.5).map((n,i) => n-center[i]);
      const x = w/2 + dot(view.right,p)*view.scale, y = h/2 - dot(view.up,p)*view.scale;
      const close = zoom >= 2;
      link.hidden = x<5 || x>w-5 || y<5 || y>h-5 ||
        (!close && (id===87 || (id===88 && view.eye[2]<.18 && !dialog.open)));
      if (link.hidden) continue;
      const labelW = tag.offsetWidth;
      const left = x < w*.5;
      const reach = Math.min(w*.14, 140);
      let dx = left ? -reach : reach;
      let dy = (y < h*.47 ? -1 : 1)*Math.min(h*.23, 116);
      if (id === 29) dy = -Math.min(h*.18, 85);
      if (id === 36 && (x < w*.19 || x > w*.81)) {
        dx = left ? -10 : 10;
        dy = (y < h*.56 ? -1 : 1)*Math.min(h*.28, 130);
      }
      if (id===88 || id===87) dy = (y < h*.5 ? -1 : 1)*Math.min(h*.21, 98);
      const tx = clamp(x+dx-(left ? labelW : 0), 4, w-labelW-4);
      const ty = clamp(y+dy, 13, h-13);
      if (used.some(box => tx+labelW+5>box.x && tx<box.right+5 && Math.abs(ty-box.y)<25)) {
        link.hidden = true;
        continue;
      }
      used.push({x:tx, right:tx+labelW, y:ty});
      tag.style.left = tx+'px';
      tag.style.top = ty+'px';
      const end = tx + (left ? labelW+5 : -5);
      const bend = x + Math.sign(end-x)*Math.min(Math.abs(end-x),Math.abs(y-ty));
      pin.path.setAttribute('d','M'+x+' '+y+' L'+bend+' '+ty+' H'+end);
      pin.dot.setAttribute('cx', x);
      pin.dot.setAttribute('cy', y);
    }
  }

  function draw() {
    frame = 0;
    const w = plane.clientWidth, h = plane.clientHeight;
    if (!w || !h) return;
    const view = camera(w,h);
    const moving = points.size || animation || settle;
    if (render) {
      // Supersample the still frame. Limit fill rate during direct manipulation.
      const budget = moving ? (gpu ? 1600000 : 500000) : (gpu ? 6100000 : 3000000);
      const factor = Math.min(moving ? 1 : Math.max(2,devicePixelRatio), Math.sqrt(budget/(w*h)));
      const width = Math.round(w*factor), height = Math.round(h*factor);
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      render(view,width,height);
      canvas.hidden = false;
      poster.hidden = true;
    }
    compass.style.transform = 'rotate('+Math.atan2(-view.right[2],-view.up[2])+'rad)';
    el('orientation').textContent = directions[Math.round(wrap(yaw)/45)%8]+'视角';
    if (dialog.open) {
      el('model-zoom').textContent = Math.round(zoom*100)+'%';
      el('model-out').disabled = zoom <= minZoom;
      el('model-in').disabled = zoom >= maxZoom;
    }
    if (!points.size) annotate(view,w,h);
  }
  function update() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  function stop() {
    cancelAnimationFrame(animation);
    animation = 0;
  }
  function orbit(dx, dy) {
    stop();
    if (staticOnly) {
      const views = [150,210,330,30];
      yaw = views[(views.indexOf(yaw)+Math.sign(dx)+4)%4];
      poster.src = el('model-open').href = 'images/city-'+yaw+'.webp?v=20270102';
      poster.alt = '从'+directions[Math.round(yaw/45)]+'看秋鹿主城';
      update();
      return;
    }
    const initial = yaw, pitch = tilt;
    const start = performance.now();
    const instant = matchMedia('(prefers-reduced-motion: reduce)').matches;
    function tick(now) {
      const t = instant ? 1 : 1 - (1 - clamp((now-start)/230,0,1))**3;
      yaw = wrap(initial + dx*t);
      tilt = clamp(pitch + dy*t, 10, 78);
      animation = t<1 ? requestAnimationFrame(tick) : 0;
      update();
    }
    tick(start);
  }
  function resetView() {
    stop();
    yaw = 150;
    tilt = 26;
    center = overview();
    zoom = 1;
    if (staticOnly) {
      poster.src = el('model-open').href = 'images/city-150.webp?v=20270102';
      poster.alt = '从东北看秋鹿主城';
    }
    update();
  }

  // Project the screen delta onto the survey plane for both viewport sizes.
  function translate(dx, dy, view) {
    center[0] = clamp(center[0] + view.right[0]*dx - view.right[2]*dy/view.sb, 0, size[0]);
    center[2] = clamp(center[2] + view.right[2]*dx + view.right[0]*dy/view.sb, 0, size[2]);
  }
  function magnify(factor,x=0,y=0) {
    const view = camera(plane.clientWidth,plane.clientHeight);
    const next = clamp(zoom*factor,minZoom,maxZoom);
    if (next === zoom) return;
    const delta = (1-zoom/next)/view.scale;
    translate(x*delta,y*delta,view);
    zoom = next;
    clearTimeout(settle);
    settle = setTimeout(() => { settle = 0; update(); }, 130);
    update();
  }

  function dragStart(e) {
    if (!render || e.button < 0 || e.button > 2) return;
    if (e.button !== 0) e.preventDefault();
    stop();
    canvas.setPointerCapture(e.pointerId);
    points.set(e.pointerId, {x:e.clientX,y:e.clientY,pan:e.shiftKey || e.button!==0});
    canvas.classList.add('dragging');
  }
  function dragMove(e) {
    const p = points.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX-p.x, dy = e.clientY-p.y;
    const w = plane.clientWidth, h = plane.clientHeight;
    if (points.size===2) {
      const other = [...points.values()].find(o => o!==p);
      const dist = Math.hypot(p.x-other.x,p.y-other.y);
      const box = plane.getBoundingClientRect();
      if (dist>1) magnify(Math.hypot(e.clientX-other.x,e.clientY-other.y)/dist,
        (other.x+p.x)/2-box.left-w/2,(other.y+p.y)/2-box.top-h/2);
      const view = camera(w,h);
      translate(-dx/2/view.scale,-dy/2/view.scale,view);
    } else if (p.pan) {
      const view = camera(w,h);
      translate(-dx/view.scale,-dy/view.scale,view);
    } else if (points.size===1) {
      yaw = wrap(yaw - dx*245/Math.min(980,w));
      tilt = clamp(tilt + dy*90/Math.min(600,h), 10, 78);
    }
    p.x = e.clientX; p.y = e.clientY;
    update();
  }
  function dragEnd(e) {
    if (!points.delete(e.pointerId)) return;
    if (!points.size) canvas.classList.remove('dragging');
    update();
  }
  plane.addEventListener('pointerdown', e => { if (e.target === canvas) dragStart(e); });
  plane.addEventListener('pointermove', dragMove);
  for (const type of ['pointerup','pointercancel','lostpointercapture']) plane.addEventListener(type,dragEnd);
  plane.addEventListener('dblclick', e => { if (e.target===canvas) resetView(); });
  plane.addEventListener('contextmenu', e => { if (e.target===canvas) e.preventDefault(); });
  plane.addEventListener('wheel', e => {
    if (!render || !e.deltaY) return;
    if (!dialog.open && !e.ctrlKey && zoom===minZoom && e.deltaY>0) return;
    e.preventDefault();
    const box = plane.getBoundingClientRect();
    magnify(Math.exp(-clamp(e.deltaY*(e.deltaMode ? 18 : 1),-180,180)*.002),
      e.clientX-box.left-box.width/2,e.clientY-box.top-box.height/2);
  }, {passive:false});

  el('rotate-left').onclick = () => orbit(-45,0);
  el('rotate-right').onclick = () => orbit(45,0);
  el('model-home').onclick = resetView;
  el('model-out').onclick = () => magnify(1/1.25);
  el('model-in').onclick = () => magnify(1.25);
  el('labels').onclick = e => {
    labels.hidden = !labels.hidden;
    e.currentTarget.setAttribute('aria-pressed', String(!labels.hidden));
    e.currentTarget.title = labels.hidden ? '显示地标' : '隐藏地标';
    update();
  };
  document.addEventListener('keydown', e => {
    if ((!dialog.open && e.target!==canvas) || e.metaKey || e.ctrlKey || e.altKey) return;
    switch (e.key) {
      case 'ArrowLeft': orbit(-30,0); break;
      case 'ArrowRight': orbit(30,0); break;
      case 'ArrowUp': orbit(0,8); break;
      case 'ArrowDown': orbit(0,-8); break;
      case 'Home': resetView(); break;
      case '+': case '=': magnify(1.25); break;
      case '-': magnify(1/1.25); break;
      default: return;
    }
    e.preventDefault();
  });


  el('model-open').onclick = e => {
    if (staticOnly || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    stop();
    scrollBefore = window.scrollY;
    // Keep the page anchored while its figure is in the dialog's top layer.
    hero.style.minHeight = hero.getBoundingClientRect().height+'px';
    dialog.append(model);
    dialog.showModal();
    canvas.focus({preventScroll:true});
    update();
  };
  el('model-close').onclick = () => dialog.close();
  dialog.addEventListener('close', () => {
    points.clear();
    canvas.classList.remove('dragging');
    hero.insertBefore(model, hero.querySelector('.arrival'));
    hero.style.minHeight = '';
    update();
    if (!el('home').hidden) {
      window.scrollTo(0,scrollBefore);
      el('model-open').focus({preventScroll:true});
    }
  });
  window.addEventListener('hashchange', () => { if (dialog.open) dialog.close(); });
  new ResizeObserver(update).observe(plane);

  function start(mesh) {
    origin = mesh.origin;
    size = mesh.size;
    center = overview();
    function useCPU() {
      points.clear();
      const fresh = canvas.cloneNode(false);
      fresh.classList.remove('dragging');
      canvas.replaceWith(fresh);
      canvas = fresh;
      gpu = false;
      render = software(canvas.getContext('2d'), mesh.groups);
      update();
    }
    try {
      const gl = canvas.getContext('webgl2', {alpha:true,antialias:true});
      if (gl) {
        render = webGL(gl,mesh.groups);
        gpu = true;
        canvas.addEventListener('webglcontextlost', useCPU, {once:true});
      } else useCPU();
    } catch { useCPU(); }
    const gestures = matchMedia('(pointer: coarse)').matches
      ? ['单指旋转','双指平移缩放'] : ['左键旋转','右键平移','滚轮缩放'];
    el('gesture').replaceChildren(...gestures.map(text => {
      const hint = document.createElement('span');
      hint.textContent = text;
      return hint;
    }));
    update();
  }
  function fallback() {
    if (dialog.open) dialog.close();
    staticOnly = true;
    el('gesture').textContent = '切换视角';
    el('model-open').removeAttribute('aria-haspopup');
    el('model-open').title = '查看原图';
    el('model-open').setAttribute('aria-label','查看原图');
    resetView();
  }
  const observer = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting)) {
      observer.disconnect();
      if (typeof DecompressionStream === 'undefined') fallback();
      else loadMesh().then(start).catch(fallback);
    }
  });
  observer.observe(plane);
})();
