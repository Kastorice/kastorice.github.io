const OrbitBoard = (() => {
  'use strict';
  const {hz, clamp, copy, step, trace, center, presets, measures} = Orbit;
  const palettes = {
    paper: ['#f7f2e6','#262322','#c52c21','#222322','#205c99','#23855d','#9e491c','#725399','#9f3173','#52702e'],
    blue: ['#103966','#e9f6ff','#ff876b','#fcf6db','#59dcfc','#ffd06f','#bfed9c','#eab9ff','#ff97bb','#bfc8ff'],
    night: ['#17191e','#eae6d8','#ff6044','#f8edd6','#65b8ff','#a0ebb6','#ffba6c','#c5adff','#ff9acf','#c4df70']
  };
  const name = id => String.fromCharCode(65+id);
  const separation = ({bs,alt}) => alt ? Math.max(...bs.map(b=>{
    const a=alt.find(a=>a.id===b.id);
    return a ? Math.hypot(b.x-a.x,b.y-a.y) : 0;
  })) : 0;

  function line(c,x,y,a,b) {
    c.beginPath(); c.moveTo(x,y); c.lineTo(a,b); c.stroke();
  }
  function circle(c,x,y,r,fill=false) {
    c.beginPath(); c.arc(x,y,r,0,2*Math.PI); fill?c.fill():c.stroke();
  }
  function drafting(c,w,h,project,ink,grid) {
    const {ox,oy,k}=project;
    const raw=60/k, decade=10**Math.floor(Math.log10(raw));
    const units=decade*([1,2,5,10].find(n=>decade*n>=raw) || 10);
    const d=units*k;
    c.save();
    c.strokeStyle=c.fillStyle=ink;
    if (grid) {
      for(const minor of [true,false]) {
        c.globalAlpha=minor?.045:.12;
        c.lineWidth=1;
        const pitch=minor?d/5:d;
        c.beginPath();
        for(let x=ox%pitch;x<=w;x+=pitch) {const a=Math.round(x)+.5;c.moveTo(a,0);c.lineTo(a,h);}
        for(let y=oy%pitch;y<=h;y+=pitch) {const a=Math.round(y)+.5;c.moveTo(0,a);c.lineTo(w,a);}
        c.stroke();
      }
      c.setLineDash([8,4,2,4]); c.globalAlpha=.36;
      line(c,0,oy,w,oy);line(c,ox,0,ox,h);
      c.setLineDash([]);
      c.globalAlpha=.5;
      for(let x=ox%d-d;x<=w;x+=d) for(let i=0;i<10;i++) {
        const a=Math.round(x+i*d/10)+.5,l=i===0?10:i===5?6:3;
        line(c,a,0,a,l);line(c,a,h-l,a,h);
      }
      for(let y=oy%d-d;y<=h;y+=d) for(let i=0;i<10;i++) {
        const a=Math.round(y+i*d/10)+.5,l=i===0?10:i===5?6:3;
        line(c,0,a,l,a);line(c,w-l,a,w,a);
      }
    }
    c.globalAlpha=.8;c.lineWidth=1.2;
    const x=20,y=h-23;
    line(c,x,y,x+d,y);line(c,x,y-4,x,y+4);line(c,x+d,y-4,x+d,y+4);
    c.font='11px "Noto Sans Mono", monospace';
    c.fillText(+units.toPrecision(4)+' u',x,y-9);
    c.restore();
  }

  function paths(frames, end, length, key, project) {
    const {ox,oy,k}=project, lines=new Map();
    const first=Math.max(0,end-length);
    for(let i=first;i<=end;i++) {
      const frame=frames[i];
      if (key==='alt' && !frame.alt) lines.clear();
      for(const b of frame[key]||[]) {
        let chain=lines.get(b.id);
        if (!chain || frame.cut) {chain=[];lines.set(b.id,chain);}
        chain.push([ox+k*b.x,oy-k*b.y]);
      }
    }
    return lines;
  }

  function tracks(c,lines,pal,width,dash=false) {
    c.save();c.lineJoin=c.lineCap='round';
    if(dash)c.setLineDash([5,5]);
    for (const [id,chain] of lines) {
      c.strokeStyle=pal[id+2];
      const groups=dash?1:Math.min(26,chain.length-1);
      for(let j=0;j<groups;j++){
        const start=Math.floor(j*(chain.length-1)/groups),end=Math.floor((j+1)*(chain.length-1)/groups);
        const f=(j+1)/groups;
        c.globalAlpha=dash?.64:.19+.81*f;
        c.lineWidth=width*(.45+.55*f);
        c.beginPath();c.moveTo(...chain[start]);
        for(let i=start+1;i<=end;i++)c.lineTo(...chain[i]);
        c.stroke();
      }
    }
    c.restore();
  }
  function marker(c,b,x,y,r,pal,active,ghost,labels) {
    c.save();c.translate(x,y);
    const color=pal[b.id+2];
    c.strokeStyle=color;c.lineWidth=1.3;
    if(ghost) {
      c.setLineDash([3,3]);circle(c,0,0,r+3);
      c.strokeRect(-r*.55,-r*.55,r*1.1,r*1.1);
      c.restore();return;
    }
    c.fillStyle=pal[0];circle(c,0,0,r+2,true);
    c.fillStyle=color;circle(c,0,0,r,true);
    c.globalAlpha=.28;
    c.save(); c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.clip();
    c.strokeStyle=pal[0];c.lineWidth=1;
    for(let i=-r*.02;i<2*r;i+=3.3) line(c,i-r,r,r,i-r);
    c.restore();c.globalAlpha=1;
    circle(c,0,0,r);
    if (active) {
      c.lineWidth=1.1;circle(c,0,0,r+5);
      for (let i=0;i<4;i++) {line(c,r+3,0,r+9,0); c.rotate(Math.PI/2);}
    }
    c.fillStyle=pal[0];circle(c,0,0,2.2,true);
    if(labels) {
      c.fillStyle=color;c.font='bold 13px "Noto Sans Mono", monospace';
      c.lineWidth=3;c.strokeStyle=pal[0];c.strokeText(name(b.id),r+6,-r-3);c.fillText(name(b.id),r+6,-r-3);
    }
    c.restore();
  }

  class Board {
    constructor(canvas,compact=false,initial=Orbit.sample(0)) {
      this.canvas=canvas;
      this.compact=compact;
      this.theme=compact?'night':'paper';
      this.view={grid:true,guide:true,com:true,arrows:!compact,labels:true,trail:2.3,stroke:compact?3.5:4};
      this.speed=compact?.6:1;
      this.tool='move';
      this.visible=true; this.activePointers=new Map();
      this.motion=matchMedia('(prefers-reduced-motion: reduce)');
      this.playing=!this.motion.matches;
      this.motion.addEventListener('change',()=>{if(this.motion.matches)this.play(false);});
      this.load(initial);
      this.resize();
      new ResizeObserver(()=>this.resize()).observe(canvas);
      if ('IntersectionObserver' in window) new IntersectionObserver(([e])=>{
        this.visible=e.isIntersecting;this.last=0;this.request();
      }).observe(canvas);
      document.addEventListener('visibilitychange',()=>{this.last=0;this.request();});
      this.bind();
    }
    get frame(){return this.frames[this.cursor];}
    get selected(){return this.frame.bs.find(b=>b.id===this.id)||this.frame.bs[0];}
    get pal(){return palettes[this.theme];}
    get radius(){return clamp(this.w/42,10,this.compact?15:20);}
    get velocityScale(){return clamp(this.w*.102,42,105);}
    get extent(){
      const p=presets[this.index];
      return Math.min((this.w-(this.w<460?74:120))/(p.rx*2),(this.h-(this.h<350?85:132))/(p.ry*2));
    }
    snapshot(){
      return {index:this.index,bs:copy(this.frame.bs),options:{...this.options},tick:this.frame.tick,edited:this.edited};
    }
    load(data) {
      this.index=data.index;this.options={...data.options};
      this.initial=JSON.parse(JSON.stringify(data));this.edited=!!data.edited;
      const bs=copy(data.bs);
      this.id=bs[0].id;
      this.reference=measures(bs,this.options.g).energy;
      const span=[2.28,2.8,5.62,6.235,17.329][this.index];
      const past=!this.edited && span ? trace(bs,this.options,-(this.compact?Math.min(3,span):span)).reverse() : [];
      this.frames=[...past,{bs,tick:data.tick}];
      this.first=this.cursor=this.frames.length-1;
      this.stamp();
      this.backup=null;this.force=null;this.pointer=null;this.future=null;
      this.autoFit();this.last=0;this.acc=0;
      this.changed('load');
    }
    // Each time slice carries its own parameters so rewinding past an edit
    // also restores the force law and the energy reference for that interval.
    stamp() {
      Object.assign(this.frame,{options:{...this.options},reference:this.reference,edited:this.edited});
    }
    recall() {
      this.options={...this.frame.options};
      this.reference=this.frame.reference;
      this.edited=this.frame.edited;
      this.id=this.selected.id;
    }
    autoFit() {
      this.camera={x:0,y:0,zoom:1,follow:null,auto:true};
      this.fit(true);
    }
    fit(now=false) {
      const cam=this.camera, bs=this.frame.bs;
      const tracked=bs.find(b=>b.id===cam.follow);
      if (tracked) {cam.x=tracked.x;cam.y=tracked.y;return;}
      if (!cam.auto || !this.w) return;
      const xs=bs.map(b=>b.x),ys=bs.map(b=>b.y);
      const x=(Math.max(...xs)+Math.min(...xs))/2,y=(Math.max(...ys)+Math.min(...ys))/2;
      const zx=Math.max(...xs)-Math.min(...xs),zy=Math.max(...ys)-Math.min(...ys);
      const scale=Math.min(1,(this.w-85)/Math.max(.001,zx*this.extent),(this.h-110)/Math.max(.001,zy*this.extent));
      const far=scale<1 || (Math.abs(x)+zx/2)*this.extent>this.w*.46 || (Math.abs(y)+zy/2)*this.extent>this.h*.43;
      const f=now ? 1:.1;
      cam.zoom+=(scale-cam.zoom)*f;
      cam.x+=((far?x:0)-cam.x)*f; cam.y+=((far?y:0)-cam.y)*f;
    }
    project(){
      const k=Math.max(.000001,this.extent*this.camera.zoom);
      return {k,ox:this.w/2-this.camera.x*k,oy:this.h/2+3+this.camera.y*k};
    }
    resize() {
      const {width,height}=this.canvas.getBoundingClientRect();
      if(!width||!height)return;
      this.w=width;this.h=height;
      const ratio=Math.min(2,devicePixelRatio||1);
      this.canvas.width=Math.round(width*ratio);this.canvas.height=Math.round(height*ratio);
      this.fit(true);this.draw();
    }
    changed(kind='paint') {
      this.onchange?.(kind);this.request();
    }
    play(on) {
      this.playing=on;this.last=0;this.future=null;this.changed('play');
    }
    request() {
      if(!this.raf && this.visible && !document.hidden) this.raf=requestAnimationFrame(t=>this.update(t));
    }
    update(t) {
      this.raf=0;
      if (!this.visible||document.hidden)return;
      if (this.playing) {
        this.acc+=this.last?Math.min(100,t-this.last)*hz*this.speed/1000:0;
        this.last=t;
        while(this.acc>=1){this.acc--;if(!this.advance())break;}
        this.fit();
        if(!this.uiTime || t-this.uiTime>80) {this.onchange?.('tick');this.uiTime=t;}
      }
      this.draw();
      if(this.playing)this.request();
    }
    advance() {
      if(this.cursor<this.frames.length-1){this.cursor++;this.recall();return true;}
      const {bs,alt,tick}=this.frame;
      const next={bs:copy(bs),tick:tick+1};
      if(alt) next.alt=copy(alt);
      if(!step(next.bs,this.options,1/hz,this.force) || (next.alt&&!step(next.alt,this.options,1/hz,this.force))) {
        this.play(false);
        this.message?.('近距离相遇，计算已暂停。请分开天体或改用合并模式。');
        return false;
      }
      if(next.bs.length!==bs.length) {
        this.message?.('天体已合并，质量与动量已合计');
        this.id=next.bs.some(b=>b.id===this.id)?this.id:next.bs[0].id;
        this.reference=measures(next.bs,this.options.g).energy;
        this.edited=true;
      }
      this.frames.push(next);this.cursor++;
      this.stamp();
      if(this.frames.length>(this.compact?360:3600)) {
        this.frames.shift();this.cursor--;this.first=Math.max(0,this.first-1);
      }
      return true;
    }
    seek(index) {
      this.play(false);
      this.cursor=clamp(index,this.first,this.frames.length-1);
      this.recall();this.fit(true);this.changed('seek');
    }
    beginEdit() {
      const {frames,cursor,first,reference,options,edited,id}=this;
      this.backup={frames:frames.slice(),cursor,first,reference,options:{...options},edited,id};
      this.frames=frames.slice(0,cursor+1);
      this.frames[cursor]={bs:copy(this.frame.bs),tick:this.frame.tick,cut:true};
      this.edited=true;
    }
    commit() {
      this.reference=measures(this.frame.bs,this.options.g).energy;
      this.stamp();this.future=null;this.changed('edit');
    }
    undo() {
      if(!this.backup)return;
      this.play(false);Object.assign(this,this.backup);this.backup=null;
      this.autoFit();this.changed('edit');
    }
    compare(delta) {
      const frame={...this.frame};
      this.frames.length=this.cursor+1;
      if(delta) {
        frame.alt=copy(frame.bs);frame.alt[0].x+=delta;
      } else delete frame.alt;
      this.future=null;
      this.frames[this.cursor]=frame;
      this.changed('compare');
    }
    predict() {
      this.future=[this.frame,...trace(this.frame.bs,this.options,1.4,2)];
      this.changed('input');
    }
    draw(target=this.canvas,art=false) {
      if(!this.w)return;
      const {w,h,pal,frame,view}=this;
      const c=target.getContext('2d'), project=this.project();
      const {k,ox,oy}=project;
      c.setTransform(target.width/w,0,0,target.height/h,0,0);
      c.fillStyle=pal[0];c.fillRect(0,0,w,h);
      if(this.theme==='night') {
        c.fillStyle='#eee0cd6e';
        for(let i=1;i<124;i++) c.fillRect((i*217.327)%w,(i*i*33.32)%h,i%4?1:2,1);
      }
      if(!art)drafting(c,w,h,project,pal[1],view.grid);
      const at=b=>[ox+k*b.x,oy-k*b.y], bs=frame.bs;
      if(view.guide&&!art&&bs.length>1) {
        c.save(); c.strokeStyle=pal[1];c.globalAlpha=.42;c.lineWidth=1;c.setLineDash([4,5]);
        c.beginPath();for(const b of bs)c.lineTo(...at(b));c.closePath();c.stroke();c.restore();
      }
      if(view.trail>0) {
        const n=Math.round(view.trail*hz);
        tracks(c,paths(this.frames,this.cursor,n,'bs',project),pal,view.stroke);
        if(frame.alt)tracks(c,paths(this.frames,this.cursor,n,'alt',project),pal,2,true);
      }
      if(art)return;
      if(this.future)tracks(c,paths(this.future,this.future.length-1,100,'bs',project),pal,1.9,true);
      if(view.com) {
        const [x,y]=at(center(bs));
        c.save();c.strokeStyle=pal[1];c.globalAlpha=.7;c.lineWidth=1.2;
        circle(c,x,y,6);line(c,x-10,y,x+10,y);line(c,x,y-10,x,y+10);c.restore();
      }
      if(this.force){
        const [x,y]=at(this.force);c.strokeStyle=pal[2];c.lineWidth=1.5;
        for(let r of [6,14,24])circle(c,x,y,r);
      }
      if(frame.alt)for(const b of frame.alt)marker(c,b,...at(b),this.radius,pal,false,true,false);
      this.hits=[];
      for(const b of bs) {
        const [x,y]=at(b), r=clamp(this.radius*Math.cbrt(b.m),8,30);
        const length=Math.hypot(b.u,b.v), scale=length>0?
          clamp(this.velocityScale*length,r+20,this.velocityScale*1.65)/length:0;
        const dx=b.u*scale,dy=-b.v*scale;
        if(view.arrows && Math.hypot(dx,dy)>r+6){
          c.save();c.translate(x,y);c.rotate(Math.atan2(dy,dx));c.strokeStyle=c.fillStyle=pal[b.id+2];
          const len=Math.hypot(dx,dy);
          c.lineWidth=1.8;line(c,0,0,len,0);
          c.beginPath();c.moveTo(len+3,0);c.lineTo(len-9,-5);c.lineTo(len-9,5);c.closePath();c.fill();
          if(!this.playing) {c.lineWidth=1;circle(c,len,0,9);}
          c.restore();this.hits.push({x:x+dx,y:y+dy,id:b.id,arrow:true,r:16});
        }
        marker(c,b,x,y,r,pal,this.selected.id===b.id,false,view.labels);
        this.hits.unshift({x,y,r:Math.max(22,r+5),id:b.id});
      }
      if(this.compact)this.touchTargets();
    }
    touchTargets() {
      // Only the actual planets own touch gestures on the scrolling homepage.
      const wrapper=this.canvas.parentElement;
      for (const hit of this.hits) {
        if (hit.arrow)continue;
        let area=wrapper.querySelector('[data-grab="'+hit.id+'"]');
        if(!area) {
          area=document.createElement('span');area.dataset.grab=hit.id;
          area.setAttribute('aria-hidden','true');wrapper.append(area);
        }
        area.style.transform='translate('+(hit.x-22)+'px,'+(hit.y-22)+'px)';
      }
    }
    zoom(factor,x=this.w/2,y=this.h/2){
      const cam=this.camera,{k}=this.project();
      const z=clamp(cam.zoom*factor,.000001,30);
      const delta=1/k-1/(z*this.extent);
      if(cam.follow===null){cam.x+=(x-this.w/2)*delta;cam.y-=(y-this.h/2-3)*delta;}
      cam.zoom=z;cam.auto=false;this.changed('camera');
    }
    bind() {
      const el=this.compact?this.canvas.parentElement:this.canvas;
      const pos=e=>{const r=this.canvas.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};};
      const hit=p=>this.hits?.find(o=>Math.hypot(o.x-p.x,o.y-p.y)<=o.r);
      const distance=()=>{const [a,b]=[...this.activePointers.values()];return Math.hypot(a.x-b.x,a.y-b.y);};
      const finish=()=>{
        const p=this.pointer;
        if(!p)return;
        this.pointer=null;this.force=null;
        if (p.edit) this.commit();
        if (p.type!=='pan') {
          this.play(p.running);
          if (p.edit && !p.running && !this.compact) this.predict();
        }
        this.canvas.style.cursor='';
      };
      el.addEventListener('pointerdown',e=>{
        if(e.button!==0 || e.target.closest('button,a,select'))return;
        const point=pos(e), h=hit(point);
        if(this.compact&&!h)return;
        if (this.activePointers.size>=2)return;
        el.setPointerCapture(e.pointerId);
        this.activePointers.set(e.pointerId,point);
        if(this.activePointers.size>=2){finish();return;}
        const p=this.pointer={...point,running:this.playing,base:{...this.camera},project:this.project()};
        if(h){
          this.id=h.id;this.play(false);
          Object.assign(p,{type:h.arrow?'velocity':'body',start:{...this.selected}});
          this.changed('select');
        } else if(this.tool!=='move'||e.shiftKey){
          this.beginEdit();p.edit=true;p.type='force';
          this.force={x:(p.x-p.project.ox)/p.project.k,y:(p.project.oy-p.y)/p.project.k,
            strength:e.shiftKey||this.tool==='repel'?-.84:.84};
          this.play(true);
        } else p.type='pan';
      });
      el.addEventListener('pointermove',e=>{
        const pt=pos(e);
        if(!this.activePointers.has(e.pointerId)){
          this.canvas.style.cursor=hit(pt)?'grab':this.tool==='move'?'move':'crosshair';
          return;
        }
        if(this.activePointers.size===2){
          const before=distance();this.activePointers.set(e.pointerId,pt);
          const [a,b]=this.activePointers.values();
          this.zoom(distance()/Math.max(1,before),(a.x+b.x)/2,(a.y+b.y)/2);return;
        }
        const p=this.pointer;if(!p)return;
        const dx=pt.x-p.x,dy=pt.y-p.y;
        if(!p.edit&&Math.hypot(dx,dy)<3)return;
        const {k,ox,oy}=p.project;
        this.canvas.style.cursor='grabbing';
        if (p.type==='pan') {
          this.camera={x:p.base.x-dx/k,y:p.base.y+dy/k,zoom:p.base.zoom,follow:null,auto:false};
          this.changed('camera');return;
        }
        if(p.type==='force') {this.force.x=(pt.x-ox)/k;this.force.y=(oy-pt.y)/k;return;}
        if(!p.edit){this.beginEdit();p.edit=true;}
        const b=this.selected;
        if(p.type==='velocity'){
          b.u=clamp(p.start.u+dx/this.velocityScale,-20,20);
          b.v=clamp(p.start.v-dy/this.velocityScale,-20,20);
        } else {b.x=p.start.x+dx/k;b.y=p.start.y-dy/k;}
        this.predict();
      });
      el.addEventListener('lostpointercapture',e=>{if(this.activePointers.delete(e.pointerId))finish();});
      if(this.compact)return;
      el.addEventListener('dblclick',e=>{const h=hit(pos(e));if(h)this.follow(h.id);});
      el.addEventListener('wheel',e=>{
        if(e.ctrlKey || e.metaKey)return;
        e.preventDefault();const p=pos(e);this.zoom(Math.exp(-.0016*clamp(e.deltaY,-200,200)),p.x,p.y);
      },{passive:false});
    }
    follow(id) {
      if(this.camera.follow===id)this.autoFit();
      else {this.camera.follow=id;this.camera.auto=false;this.fit(true);}
      this.changed('camera');
    }
  }
  Board.paths=paths;Board.nameOf=name;Board.separation=separation;
  return Board;
})();
