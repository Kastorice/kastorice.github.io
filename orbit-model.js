/* Units are dimensionless. The page, the preview, and the export worker use the same solver. */
const Orbit = (() => {
  'use strict';
  const hz = 60;
  const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
  const body = (id, x, y, u, v, m = 1) => ({id, x, y, u, v, m});
  const copy = bs => bs.map(b => ({...b}));
  const defaults = {g: 1, precision: 1, collision: 'point'};
  const rotate = (x, y, t) => [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t)];
  function line(u, v, t = 0) {
    return [-1, 1, 0].map((x,i) => body(i, ...rotate(x, 0, t), ...rotate(i === 2 ? -2*u : u, i === 2 ? -2*v : v, t)));
  }
  function circular(n) {
    const w = n === 2 ? Math.sqrt(1.25) : 3 ** (-.25);
    return [0,1,2].map(i => {
      const [x,y] = rotate(n === 2 ? i-1 : 1, 0, .39 + (n === 2 ? 0 : i * 2 * Math.PI/3));
      return body(i, x, y, -y*w, x*w);
    });
  }
  function random() {
    const turn = Math.random() * 2 * Math.PI;
    const bs = [0,1,2].map(i => {
      const [x,y] = rotate(.55 + .56*Math.random(), 0, turn + i*2*Math.PI/3 + .35*Math.random());
      const [u,v] = rotate(.34 + .55*Math.random(), 0, Math.atan2(y,x) + 1.15 + Math.random());
      return body(i,x,y,u,v,.65+.7*Math.random());
    });
    const c = center(bs);
    for (const b of bs) for (const k of ['x','y','u','v']) b[k] -= c[k];
    return bs;
  }

  // Initial velocity conventions for Butterfly I and Yin-Yang I, Table I:
  // https://arxiv.org/abs/1303.0181 . Refined by minimizing the one-period residual.
  const presets = [
    ['八字轨道','Figure eight',6.326,1.12,.48,() => line(.34711688811805536,.5327249453885827,-.09)],
    ['等边三角','Lagrange',8.27,1,1,() => circular(3)],
    ['欧拉共线','Euler',5.62,1,1,() => circular(2)],
    ['蝴蝶','Butterfly I',6.235,1.08,.3,() => line(.30689342076429166,.12550656693288806,.12)],
    ['阴阳','Yin-Yang I',17.329,1.3,1.1,() => line(.513938537458979,.30473591934679384)],
    ['混沌','Chaos',6,1.5,1.1,() => [body(0,-1,.4,.18,.39), body(1,.8,.52,-.4,-.22,1.4), body(2,.25,-.9,.38,-.082)]],
    ['逃逸','Escape',3,1.5,1.25,() => [body(0,-.48,0,.08,-.83),body(1,.48,0,.08,.41),body(2,-.23,.88,-.8,2.1,.2)]],
    ['随机实验','Random',4,1.42,1.16,random]
  ].map(([name,en,period,rx,ry,create]) => ({name,en,period,rx,ry,create}));

  function center(bs) {
    let m = 0, x = 0, y = 0, u = 0, v = 0;
    for (const b of bs) {
      m += b.m; x+=b.m*b.x; y+=b.m*b.y; u+=b.m*b.u; v+=b.m*b.v;
    }
    return {x:x/m,y:y/m,u:u/m,v:v/m};
  }
  // Uniform core only inside a very small separation to bound the singularity.
  const core = .003;
  function measures(bs, g) {
    let energy = 0, angular = 0;
    for (let i=0; i<bs.length; i++) {
      const b = bs[i];
      energy += .5*b.m*(b.u*b.u+b.v*b.v);
      angular += b.m*(b.x*b.v-b.y*b.u);
      for (let j=0;j<i;j++) {
        const a=bs[j], r=Math.hypot(b.x-a.x,b.y-a.y);
        energy -= g*a.m*b.m*(r>=core ? 1/r : (3-r*r/(core*core))/(2*core));
      }
    }
    return {energy, angular};
  }
  function collide(bs, rule) {
    if (rule === 'point') return;
    for (let i=0;i<bs.length;i++) for (let j=i+1;j<bs.length;j++) {
      const a=bs[i], b=bs[j];
      const limit=.037*(Math.cbrt(a.m)+Math.cbrt(b.m));
      const r=Math.hypot(b.x-a.x,b.y-a.y);
      if (r>=limit) continue;
      if (rule==='merge') {
        Object.assign(a,center([a,b]),{m:a.m+b.m});
        bs.splice(j--,1);
      } else {
        const nx=r?(b.x-a.x)/r:1, ny=r?(b.y-a.y)/r:0;
        const speed=Math.min(0,(b.u-a.u)*nx+(b.v-a.v)*ny);
        const left=b.m/(a.m+b.m), right=1-left;
        a.x-=nx*(limit-r)*left; a.y-=ny*(limit-r)*left;
        b.x+=nx*(limit-r)*right; b.y+=ny*(limit-r)*right;
        a.u+=2*speed*nx*left; a.v+=2*speed*ny*left;
        b.u-=2*speed*nx*right; b.v-=2*speed*ny*right;
      }
    }
  }

  // RK4 with a common substep limited by both local dynamical and crossing times.
  // Buffers hold [x, y, vx, vy] for at most eight bodies.
  const buffers = Array.from({length:6},()=>new Float64Array(32));
  const [p,q,k1,k2,k3,k4] = buffers;
  function rates(bs, z, out, g, force, estimate) {
    let limit = 1;
    for (let i=0;i<bs.length;i++) {
      const a=i*4;
      out[a]=z[a+2]; out[a+1]=z[a+3]; out[a+2]=out[a+3]=0;
      if (force) {
        const dx=force.x-z[a],dy=force.y-z[a+1],f=force.strength/(.065+dx*dx+dy*dy)**1.5;
        out[a+2]=dx*f; out[a+3]=dy*f;
      }
      for (let j=0;j<i;j++) {
        const b=j*4;
        const dx=z[b]-z[a],dy=z[b+1]-z[a+1];
        const r2=Math.max(dx*dx+dy*dy,core*core), r3=r2*Math.sqrt(r2), f=g/r3;
        out[a+2]+=dx*f*bs[j].m; out[a+3]+=dy*f*bs[j].m;
        out[b+2]-=dx*f*bs[i].m; out[b+3]-=dy*f*bs[i].m;
        if (estimate) {
          const du=z[b+2]-z[a+2],dv=z[b+3]-z[a+3];
          limit=Math.min(limit,r3/(g*(bs[i].m+bs[j].m)), r2/(du*du+dv*dv+1e-14));
        }
      }
    }
    return Math.sqrt(limit);
  }
  function step(bs, options=defaults, dt=1/hz, force=null) {
    const {g,precision,collision}=options;
    const quality=[.04,.012,.005][precision];
    let left=Math.abs(dt), count=0;
    while (left>1e-12) {
      if (++count>1200) return false;
      collide(bs,collision);
      const size=bs.length*4;
      for (let i=0;i<bs.length;i++) {
        const b=bs[i], j=i*4;
        p[j]=b.x; p[j+1]=b.y; p[j+2]=b.u; p[j+3]=b.v;
      }
      const h=Math.sign(dt)*Math.min(left,quality*Math.min(.5,rates(bs,p,k1,g,force,true)));
      for(let j=0;j<size;j++) q[j]=p[j]+k1[j]*h/2;
      rates(bs,q,k2,g,force);
      for(let j=0;j<size;j++) q[j]=p[j]+k2[j]*h/2;
      rates(bs,q,k3,g,force);
      for(let j=0;j<size;j++) q[j]=p[j]+k3[j]*h;
      rates(bs,q,k4,g,force);
      for(let j=0;j<size;j++) p[j]+=h/6*(k1[j]+2*k2[j]+2*k3[j]+k4[j]);
      for (let i=0;i<bs.length;i++) {
        const b=bs[i], j=i*4;
        b.x=p[j]; b.y=p[j+1]; b.u=p[j+2]; b.v=p[j+3];
        if (!Number.isFinite(b.x+b.y+b.u+b.v)) return false;
      }
      left-=Math.abs(h);
    }
    return true;
  }

  function trace(bs, options, duration, stride=1) {
    const frames=[], s=copy(bs);
    for (let i=0;i<Math.round(Math.abs(duration)*hz);i++) {
      if (!step(s,options,Math.sign(duration)/hz)) break;
      if (i%stride===0) frames.push({bs:copy(s)});
    }
    return frames;
  }
  function sample(index) {
    const preset=presets[index], bs=preset.create();
    // Start from a non-collinear phase of the figure eight.
    if (index===0) for(let i=0;i<25;i++) step(bs);
    return {index,bs,options:{...defaults},tick:0};
  }
  function valid(data) {
    if (!data || !presets[data.index] || !Number.isInteger(data.index) ||
        !Array.isArray(data.bs) || data.bs.length<1 || data.bs.length>8 ||
        !Number.isInteger(data.tick) || data.tick<0 || data.tick>1e10) return false;
    const s=data.options;
    if (!s || !Number.isFinite(s.g) || s.g<.05 || s.g>5 ||
        ![0,1,2].includes(s.precision) || !['point','merge','bounce'].includes(s.collision)) return false;
    return new Set(data.bs.map(b=>b?.id)).size===data.bs.length && data.bs.every(b=>
      b && Number.isInteger(b.id) && b.id>=0 && b.id<=7 && b.m>=.01 && b.m<=800 &&
      [b.x,b.y,b.u,b.v,b.m].every(n=>Number.isFinite(n)&&Math.abs(n)<1e7));
  }
  return {hz, presets, sample, valid, body, copy, step, trace, center, measures, clamp, defaults};
})();
