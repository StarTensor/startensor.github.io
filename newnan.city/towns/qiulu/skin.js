'use strict';

// Local Java Edition geometry from the Qiulu skin preview. UV offsets refer to
// the 64 × 64 base skin and clothing layers. Only the arms change with model.
const mountSkin = (() => {
  function parts(slim) {
    const arm = slim ? 3 : 4;
    const part = (w,h,d,x,y,u,v,s,t) => ({w,h,d,x,y,uv:[[u,v],[s,t]]});
    return [
      part(8,8,8, -4,0, 0,0,32,0),            // head
      part(8,12,4, -4,8, 16,16,16,32),         // torso
      part(arm,12,4, -4-arm,8, 40,16,40,32),   // right arm
      part(arm,12,4, 4,8, 32,48,48,48),        // left arm
      part(4,12,4, -4,20, 0,16,0,32),          // right leg
      part(4,12,4, 0,20, 16,48,0,48)           // left leg
    ];
  }

  // Orthographic projection. A depth buffer preserves the transparent cutouts
  // of hair, sleeves and jackets even at side and rear viewing angles.
  function painter(canvas, pixels, slim) {
    const body = parts(slim);
    const {width, height} = canvas, size = height / 37;
    const ctx = canvas.getContext('2d');
    const frame = ctx.createImageData(width, height);
    const depth = new Float32Array(width * height);
    const radians = Math.PI / 180;

    function face(a,b,c,u,v,w,h,light,bottom=false) {
      const [x,y,z] = a;
      const ax=b[0]-x, ay=b[1]-y, az=b[2]-z;
      const bx=c[0]-x, by=c[1]-y, bz=c[2]-z;
      const det=ax*by-ay*bx;
      if (det <= 1e-6) return;
      const x0=Math.max(0, Math.floor(x + Math.min(0,ax) + Math.min(0,bx)));
      const x1=Math.min(width, Math.ceil(x + Math.max(0,ax) + Math.max(0,bx)));
      const y0=Math.max(0, Math.floor(y + Math.min(0,ay) + Math.min(0,by)));
      const y1=Math.min(height, Math.ceil(y + Math.max(0,ay) + Math.max(0,by)));
      const out = frame.data;
      for (let j=y0; j<y1; j++) for (let i=x0; i<x1; i++) {
        const dx=i+.5-x, dy=j+.5-y;
        const s=(dx*by-dy*bx)/det, t=(dy*ax-dx*ay)/det;
        if (s<0 || s>=1 || t<0 || t>=1) continue;
        const k=j*width+i, distance=z+s*az+t*bz;
        if (distance <= depth[k]) continue;
        const row=Math.floor(t*h);
        const tex=4*((v+(bottom?h-1-row:row))*64 + u+Math.floor(s*w));
        const alpha=pixels[tex+3]/255;
        if (!alpha) continue;
        depth[k]=distance;
        const off=4*k;
        for (let ch=0; ch<3; ch++) {
          out[off+ch]=out[off+ch]*(1-alpha) + pixels[tex+ch]*light*alpha;
        }
        out[off+3]=255;
      }
    }

    return (yaw,pitch) => {
      depth.fill(-Infinity);
      frame.data.fill(0);
      const cp=Math.cos(pitch*radians), sp=Math.sin(pitch*radians);
      for (const layer of [0,1]) body.forEach(({w,h,d,x,y,uv},i) => {
        const pad=layer*(i === 0 ? .5 : .25);
        const angle=(yaw+(i===0?4:0))*radians;
        const cos=Math.cos(angle), sin=Math.sin(angle);
        const project = (x,y,z) => {
          const dz=z*cos-x*sin;
          return [width/2+(x*cos+z*sin)*size, height/2+((y-16)*cp+dz*sp)*size, dz*cp-(y-16)*sp];
        };
        const l=x-pad, r=x+w+pad, top=y-pad, base=y+h+pad, z=d/2+pad;
        const a=project(l,top,z), b=project(r,top,z), c=project(r,base,z), e=project(l,base,z);
        const f=project(l,top,-z), g=project(r,top,-z), k=project(r,base,-z), m=project(l,base,-z);
        const [u,v]=uv[layer];
        face(a,b,e,u+d,v+d,w,h,1);
        face(f,a,m,u,v+d,d,h,.88);
        face(g,f,k,u+2*d+w,v+d,w,h,.97);
        face(b,g,c,u+d+w,v+d,d,h,.84);
        face(f,g,a,u+d,v,w,d,1.03);
        face(e,c,m,u+d+w,v,w,d,.74,true);
      });
      ctx.putImageData(frame,0,0);
    };
  }

  return function mountSkin(canvas, skin) {
    const image = new Image();
    image.onload = () => {
      if (!canvas.isConnected) return;
      const src = document.createElement('canvas');
      src.width = src.height = 64;
      const ctx = src.getContext('2d');
      ctx.drawImage(image,0,0);
      const draw = painter(canvas, ctx.getImageData(0,0,64,64).data, skin.model === 'slim');
      let yaw = -20, pitch = 7, drag = null, pending = false;
      draw(yaw,pitch);
      function turn(x, y) {
        yaw = x % 360;
        pitch = Math.max(-45, Math.min(45, y));
        if (pending) return;
        pending = true;
        requestAnimationFrame(() => {
          pending = false;
          if (canvas.isConnected) draw(yaw,pitch);
        });
      }
      canvas.onpointerdown = e => {
        if (!e.isPrimary || e.button !== 0) return;
        canvas.setPointerCapture(e.pointerId);
        drag = {id:e.pointerId, x:e.clientX, y:e.clientY, yaw, pitch};
      };
      canvas.onpointermove = e => {
        if (drag?.id !== e.pointerId) return;
        const dx = (e.clientX - drag.x) / canvas.clientWidth;
        const dy = (e.clientY - drag.y) / canvas.clientHeight;
        turn(drag.yaw + dx*245, drag.pitch + (e.pointerType==='touch' ? 0 : dy*110));
      };
      canvas.onlostpointercapture = e => { if (drag?.id === e.pointerId) drag = null; };
      canvas.ondblclick = () => turn(-20,7);
      canvas.onkeydown = e => {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        switch(e.key) {
          case 'ArrowLeft': turn(yaw-30,pitch); break;
          case 'ArrowRight': turn(yaw+30,pitch); break;
          case 'ArrowUp': turn(yaw,pitch-10); break;
          case 'ArrowDown': turn(yaw,pitch+10); break;
          case 'Home': turn(-20,7); break;
          default: return;
        }
        e.preventDefault();
      };
    };
    image.src = skin.src;
  };
})();
