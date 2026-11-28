/* Optical assembly projected from a set of independently animated axial planes. */
(() => {
  'use strict';
  const canvas = document.getElementById('stage');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const TAU = Math.PI * 2;
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = t => t * t * (3 - 2 * t);
  const motionPref = matchMedia('(prefers-reduced-motion: reduce)');
  let motion = !motionPref.matches;
  let motionOverride = null;
  let width = 1, height = 1, dpr = 1, frame = 0, last = 0, time = 0;
  let mouseX = 0, mouseY = 0, lookX = 0, lookY = 0, scene = 0, targetScene = 0;
  let mode = 0, modeBlend = 0, burst = 0, lastPulse = -Infinity;
  let sections = [], bounds = [];
  let pilot = false, pilotMix = 0, drive = .4, smoothDrive = .4;
  let opening = 1;

  // x, y, scale, yaw, separation, pitch, roll across the seven sections.
  const shots = [
    [.725,.46,1, .64,.07,-.34,-.17], [.78,.49,.94, .92,.63,-.26,-.26],
    [.69,.48,.86, .24,.26,-.16,.08], [.76,.51,1.03, .79,.39,.24,.15],
    [.72,.5,.81,1.10,1.05,-.40,-.32], [.80,.48,.88, .43,.42,-.26,.04],
    [.70,.48,1.06, .25,.05,-.15,-.16]
  ];

  function polar(r, a) { return [r * Math.cos(a), r * Math.sin(a)]; }
  function ring(g, inner, outer, color, a = 0, b = TAU) {
    g.beginPath();
    g.arc(0,0,outer,a,b);
    g.arc(0,0,inner,b,a,true);
    g.closePath();
    g.fillStyle=color; g.fill();
  }
  function arc(g, r, color, line, a=0, b=TAU) {
    g.beginPath(); g.arc(0,0,r,a,b); g.strokeStyle=color; g.lineWidth=line; g.stroke();
  }
  function spoke(g, angle, r1, r2, color, line) {
    const [x,y]=polar(r1,angle), [u,v]=polar(r2,angle);
    g.beginPath(); g.moveTo(x,y); g.lineTo(u,v); g.strokeStyle=color; g.lineWidth=line; g.stroke();
  }
  function alloy(g, stops) {
    const p=g.createLinearGradient(-.92,-.82,.71,.93);
    stops.forEach(([at,color])=>p.addColorStop(at,color)); return p;
  }
  function disc(g,x,y,r,fill) {
    g.beginPath();g.arc(x,y,r,0,TAU);g.fillStyle=fill;g.fill();
  }
  function ticks(g,n,r1,r2,col,weight,mod=0) {
    for(let i=0;i<n;i++) spoke(g,TAU*i/n,mod && i%mod===0?r1-.028:r1,r2,col,weight);
  }
  function screw(g,r,a,size) {
    const [x,y]=polar(r,a);
    disc(g,x,y,size*1.22,'#d3c9b1');disc(g,x,y,size,'#252623');disc(g,x,y,size*.69,'#8c877b');
    g.save();g.translate(x,y);g.rotate(a+.8);
    g.fillStyle='#34342e';g.fillRect(-size*.55,-size*.14,size*1.1,size*.28);g.restore();
  }

  // Cache the engraving at print resolution. Only its projected pose changes per frame.
  const extent=1.22, tileSize=960;
  function plate(draw) {
    const layer=document.createElement('canvas');
    layer.width=layer.height=tileSize;
    const g=layer.getContext('2d');
    const magnification=tileSize/(2*extent);
    g.setTransform(magnification,0,0,magnification,tileSize/2,tileSize/2);
    draw(g);return layer;
  }
  const casing=plate(g=>{
    ring(g,.12,1.035,alloy(g,[[0,'#282c28'],[.19,'#ede3cc'],[.31,'#55564d'],[.51,'#161a18'],[.77,'#b7b09f'],[1,'#58584f']]));
    for(let i=0;i<96;i++) {
      const a=TAU*i/96;
      ring(g,.893,1.012,i%8===0?'#dacfb5':'#262925',a,a+.037);
      spoke(g,a,.925,1.013,'#a49f91',.003);
    }
    arc(g,1.028,'#e3dac2',.005);arc(g,.876,'#ece1c7',.006);
    ring(g,.74,.858,'#191c1b');ticks(g,144,.79,.842,'#888779',.003,8);
    for(let i=0;i<12;i++) screw(g,.865,i*TAU/12,.011);
  });
  const impeller=plate(g=>{
    disc(g,0,0,.88,'#171a18');
    const n=36, pitch=TAU/n;
    for(let i=0;i<n;i++) {
      const a=i*pitch, light=(Math.cos(a+1.1)+1)/2;
      const color=(v)=>'rgb('+[v+6,v+3,v-6].join(',')+')';
      g.save();g.rotate(a);
      const metal=g.createLinearGradient(.16,-.12,.78,.43);
      metal.addColorStop(0,color(Math.round(56+light*49)));
      metal.addColorStop(.43,color(Math.round(133+light*72)));
      metal.addColorStop(.62,color(Math.round(93+light*61)));
      metal.addColorStop(1,color(Math.round(44+light*48)));
      g.beginPath();g.moveTo(.275,-.019);
      g.bezierCurveTo(.425,-.078,.64,-.031,.837,.155);
      g.lineTo(.795,.294);
      g.bezierCurveTo(.60,.090,.412,.024,.275,.023);
      g.closePath();g.fillStyle=metal;g.fill();g.lineWidth=.0035;g.strokeStyle='#33352f';g.stroke();
      // Etched flow lines follow the sweep of each folded vane.
      for (let j=0;j<6;j++) {
        const t=j/6;
        g.beginPath();g.moveTo(.292,-.015+t*.036);
        g.bezierCurveTo(.433,-.069+t*.083,.64,-.012+t*.114,.823-t*.041,.164+t*.12);
        g.lineWidth=j===0?.004:.0017;
        g.strokeStyle=j===0?'#fbefd2':'rgba(40,42,36,.36)';g.stroke();
      }
      g.restore();
    }
    arc(g,.851,'#e6ddc6',.007);arc(g,.875,'#676a60',.009);
    ring(g,.198,.286,alloy(g,[[0,'#e7d6b1'],[.26,'#464940'],[.57,'#171b18'],[.85,'#d3c6a6'],[1,'#a39880']]));
    ticks(g,96,.258,.279,'#d9d0b6',.0023,8);
  });
  const bezel=plate(g=>{
    const metal=alloy(g,[[0,'#e5dcc6'],[.16,'#7a7b70'],[.31,'#a9a696'],[.43,'#d6cbb5'],[.58,'#5d6157'],[.82,'#9d9c8c'],[1,'#e2d5ba']]);
    ring(g,.866,.937,metal);
    arc(g,.867,'#ede4d2',.005);arc(g,.93,'#262a25',.006);
    for(let j=0;j<12;j++) {
      const a=j*TAU/12+.016;
      ring(g,.939,1.018,j%3===1?'#d65a3a':metal,a,a+.378);
      ring(g,.988,1.007,'#41433c',a+.01,a+.362);
      for(let k=0;k<9;k++) spoke(g,a+.024+k*.036,.991,1.006,'#cac2ad',.002);
      screw(g,.958,a+.043,.0085);screw(g,.958,a+.33,.0085);
    }
    ticks(g,120,.89,.911,'#4d5145',.0027,10);
  });
  const carrier=plate(g=>{
    for(let i=0;i<4;i++) {
      const a=i*TAU/4-.26;
      ring(g,.995,1.084,'#b9b5a4',a,a+.57);
      ring(g,1.015,1.071,'#222823',a+.014,a+.553);
      for(let j=0;j<20;j++)spoke(g,a+.031+j*.026,1.018,1.064,'#8c8d7e',.0032);
      ring(g,.90,1.084,'#beb8a5',a+.096,a+.146);
      ring(g,.90,1.084,'#595e53',a+.145,a+.16);
      screw(g,1.041,a+.123,.009);
    }
  });
  const diaphragm=plate(g=>{
    disc(g,0,0,.226,'#181a17');
    ring(g,.126,.215,'#b2a58d');
    for(let i=0;i<9;i++) {
      const a=i*TAU/9;g.save();g.rotate(a);
      g.beginPath();g.moveTo(.09,-.061);g.lineTo(.176,-.096);
      g.quadraticCurveTo(.235,-.01,.176,.104);g.lineTo(.101,.041);g.closePath();
      g.fillStyle=i%2?'#9b9585':'#777969';g.fill();g.lineWidth=.003;g.strokeStyle='#30332b';g.stroke();g.restore();
    }
    arc(g,.226,'#f4e1bc',.006);arc(g,.205,'#34372f',.006);
    ring(g,.086,.111,'#de5832');arc(g,.109,'#ffc394',.004);
    const glass=g.createRadialGradient(-.018,-.018,0,0,0,.089);
    glass.addColorStop(0,'#ffe7b3');glass.addColorStop(.18,'#ffbb6a');glass.addColorStop(.39,'#ff6331');
    glass.addColorStop(.6,'#b73420');glass.addColorStop(.9,'#492820');glass.addColorStop(1,'#151a17');
    disc(g,0,0,.088,glass);
    arc(g,.064,'#ffa16c',.0035,3.6,5.5);arc(g,.045,'#fcdcb8',.002,0,.8);
  });
  const stars=Array.from({length:90},(_,i)=>{
    const hash=n=>{const v=Math.sin(n*127.1+91.13)*43758.5453;return v-Math.floor(v);};
    return [hash(i+1),hash(i+137),hash(i+267)];
  });

  function measure() {
    const rect=canvas.getBoundingClientRect();
    width=Math.max(1,rect.width||innerWidth);height=Math.max(1,rect.height||innerHeight);
    dpr=Math.min(window.devicePixelRatio||1,width<700?1.5:1.65);
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
    sections=Array.from(document.querySelectorAll('section[data-scene]'));
    bounds=sections.map(section=>section.getBoundingClientRect().top+window.scrollY);
    onScroll();redraw();
  }
  function onScroll(){
    const y=window.scrollY;
    let idx=0;
    while(idx<bounds.length-1 && y>=bounds[idx+1])idx++;
    const span=bounds[idx+1]-bounds[idx];
    targetScene=Math.min(shots.length-1,idx+(span>0?smooth(clamp((y-bounds[idx])/span,0,1)):0));
    if (!motion) scene=targetScene;
    redraw();
  }

  function draw(){
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,width,height);
    const mobile=width<760;
    const currentScene=scene*(1-pilotMix);
    const index=Math.floor(currentScene), next=Math.min(index+1,shots.length-1);
    const shot=shots[index].map((a,i)=>mix(a,shots[next][i],currentScene-index));
    const standardRadius=(mobile?Math.min(width*.39,height*.239):Math.min(width*.222,height*.356))*shot[2];
    const pilotRadius=Math.min(width*(mobile?.40:.35),height*.35)*1.15;
    const radius=mix(standardRadius,pilotRadius,pilotMix);
    const cx=width*mix(mobile?.525:shot[0],.5,pilotMix);
    const cy=height*mix(mobile?.301:shot[1],.47,pilotMix);
    const px=motion?lookX:0, py=motion?lookY:0;
    const entrance=opening*(1-pilotMix)*(1-Math.min(1,currentScene));
    const angle=shot[3]+.092*Math.sin(time*.19)+px*.14+modeBlend*.09+entrance*.66;
    const pitch=shot[5]+py*.095+.057*Math.sin(time*.24);
    const roll=shot[6]+.045*Math.sin(time*.19)+px*.022;
    const ca=Math.cos(angle),sa=Math.sin(angle),cp=Math.cos(pitch),sp=Math.sin(pitch);
    const cr=Math.cos(roll),sr=Math.sin(roll);
    // Rotate a three-dimensional optical axis; its faces remain true ellipses.
    const ux=ca*cr-sa*sp*sr, uy=ca*sr+sa*sp*cr;
    const vx=-cp*sr, vy=cp*cr, zx=-sa*cr-ca*sp*sr, zy=-sa*sr+ca*sp*cr;
    const spread=shot[4]+modeBlend*.23+burst*.52+pilotMix*(smoothDrive-.4)*.7+entrance*2.8;
    function point(x,y,z){
      return [cx+radius*(x*ux+y*vx+z*zx),cy+radius*(x*uy+y*vy+z*zy)];
    }
    function plane(z){
      const [x,y]=point(0,0,z);
      ctx.setTransform(dpr*radius*ux,dpr*radius*uy,dpr*radius*vx,dpr*radius*vy,dpr*x,dpr*y);
    }
    function part(layer,z,spin=0){
      plane(z);ctx.rotate(spin);
      ctx.drawImage(layer,-extent,-extent,extent*2,extent*2);
    }
    function screen(){ctx.setTransform(dpr,0,0,dpr,0,0);}
    // Diffuse halo and the projection grid extend outside the mechanism.
    const halo=ctx.createRadialGradient(cx,cy,radius*.4,cx,cy,radius*2.05);
    halo.addColorStop(0,'rgba(133,125,104,.16)');halo.addColorStop(.62,'rgba(110,110,88,.065)');halo.addColorStop(1,'rgba(110,110,88,0)');
    ctx.fillStyle=halo;ctx.fillRect(0,0,width,height);
    ctx.lineWidth=1;
    for (let i=0;i<(mobile?35:72);i++){
      const [x,y,p]=stars[i];const sx=(x*width+px*4+width)%width, sy=(y*height+time*(1+p)*.75)%height;
      ctx.fillStyle=i%13===0?'rgba(231,106,68,.65)':'rgba(223,218,195,'+(.12+p*.23)+')';
      ctx.fillRect(sx,sy,p>.8?2:1,1);
      if(p>.92){ctx.fillRect(sx-3,sy,7,1);ctx.fillRect(sx,sy-3,1,7);}
    }

    const layers={rear:-.50-spread*.47,front:.045+spread*.12,rotor:.106+spread*.20,flange:.17+spread*.33,guard:.22+spread*.48,eye:.21+spread*.61};
    plane(layers.rear);
    ctx.setLineDash([.013,.016]);arc(ctx,1.35,'rgba(200,198,169,.30)',.0025);ctx.setLineDash([]);
    arc(ctx,1.335,'rgba(212,207,183,.20)',.0021,.91,3.76);
    ticks(ctx,72,1.345,1.36,'rgba(217,209,186,.46)',.0022,6);
    const gaugeAngle=.48+time*.052;
    arc(ctx,1.345,'#e3774e',.007,gaugeAngle,gaugeAngle+.42);

    // Finned barrel: draw its exposed cylindrical wall with shaded metal slats.
    function wall(r,back,front,n){
      screen();
      const direction=Math.atan2(-sp*ca, -sa);
      const tauStep=Math.PI/n;
      for(let i=0;i<n;i++){
        const a=direction-Math.PI*.5+i*tauStep, b=a+tauStep+.001;
        const cosA=Math.cos(a)*r,sinA=Math.sin(a)*r,cosB=Math.cos(b)*r,sinB=Math.sin(b)*r;
        const pts=[point(cosA,sinA,back),point(cosB,sinB,back),point(cosB,sinB,front),point(cosA,sinA,front)];
        ctx.beginPath();pts.forEach(([x,y],j)=>j?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();
        const light=clamp(Math.round(68+(42*Math.sin(a-2.3))+(i%5===0?32:0)),23,161);
        ctx.fillStyle='rgb('+[light+4,light+4,light-2].join(',')+')';ctx.fill();
        if(i%2===0){ctx.strokeStyle='#282b26';ctx.lineWidth=.6;ctx.stroke();}
      }
    }
    part(casing,layers.rear,-.04);
    wall(.948,layers.rear,layers.front,64);
    for(let j=1;j<=5;j++){
      plane(mix(layers.rear,layers.front,j/6));
      const side=Math.atan2(-sp*ca,-sa);
      arc(ctx,.948,j%2?'#777c6e':'#353933',.007,side-Math.PI/2,side+Math.PI/2);
    }
    part(casing,layers.front);
    part(impeller,layers.rotor,time*(.075+modeBlend*.041)+burst*.65);
    part(bezel,layers.flange,.065*Math.sin(time*.18));
    part(carrier,layers.guard,-.18+time*.026);
    part(diaphragm,layers.eye,-time*.071);
    // The prism traces a fan of rays through three transparent optical planes.
    const prism = Math.max(0, 1-Math.abs(modeBlend-1));
    if(prism>.01){
      ctx.save();
      ctx.globalAlpha=prism;
      for(let lens=0;lens<3;lens++){
        plane(layers.eye+.19+lens*.23);
        const aperture=.56-lens*.065;
        ring(ctx,aperture-.016,aperture,'#e3b292');
        arc(ctx,aperture*.93,'rgba(255,166,103,.5)',.004);
      }
      screen();
      const colors=['#ff633c','#ffae6a','#f3e8c9'];
      for(let ray=-7;ray<=7;ray++){
        const end=point(.1,ray*.14+Math.sin(time*.42)*.07,layers.eye+2.75);
        const start=point(0,ray*.012,layers.eye+.08);
        const beam=ctx.createLinearGradient(...start,...end);
        beam.addColorStop(0,colors[(ray+7)%3]);
        beam.addColorStop(1,'transparent');
        ctx.strokeStyle=beam;ctx.lineWidth=ray%3===0?2:1;
        ctx.beginPath();ctx.moveTo(...start);ctx.lineTo(...end);ctx.stroke();
      }
      ctx.restore();
    }
    // Echo mode sweeps polar waveform traces across the instrument face.
    const echo=clamp(modeBlend-1,0,1);
    if(echo>.01){
      plane(layers.eye+.08);
      ctx.save();ctx.globalAlpha=echo;
      for(let band=0;band<4;band++){
        ctx.beginPath();
        for(let n=0;n<=192;n++){
          const a=n*TAU/192;
          const envelope=Math.pow(.5+.5*Math.cos(a-time*.9),4);
          const r=.35+band*.15+envelope*Math.sin(16*a-time*3+band*.9)*.075;
          const x=Math.cos(a)*r,y=Math.sin(a)*r;
          if(n)ctx.lineTo(x,y);else ctx.moveTo(x,y);
        }
        ctx.strokeStyle=band%2?'#ff754d':'#eee1c2';ctx.lineWidth=.007;ctx.stroke();
      }
      spoke(ctx,time*.9,.23,.89,'#ff6439',.009);
      ctx.restore();
    }
    const [eyeX,eyeY]=point(0,0,layers.eye);
    screen();
    const glow=ctx.createRadialGradient(eyeX,eyeY,0,eyeX,eyeY,radius*(.26+burst*.58));
    glow.addColorStop(0,'rgba(255,158,75,'+(.17+burst*.31)+')');
    glow.addColorStop(.35,'rgba(251,87,37,'+(.12+burst*.12)+')');
    glow.addColorStop(1,'rgba(243,74,28,0)');
    ctx.fillStyle=glow;ctx.fillRect(0,0,width,height);
    if (burst>.01) {
      const wave=1-burst;
      plane(layers.eye+wave*.16);
      arc(ctx,.11+wave*1.94,'rgba(255,143,91,'+(burst*.8)+')',.006+burst*.004);
      for(let i=0;i<40;i++) {
        const a=i*2.39996+stars[i][2]*.08;
        spoke(ctx,a,.12+wave*(.68+stars[i][1]*1.15),.14+wave*(.71+stars[i][1]*1.15),'rgba(255,164,102,'+burst*.76+')',.0035);
      }
    }
    screen();
    if (!mobile) {
      const [x,y]=point(.67,-.66,layers.flange);
      const endX=clamp(x+radius*.47,32,width-46),endY=y-radius*.18;
      ctx.lineWidth=.75;ctx.strokeStyle='rgba(220,196,160,.53)';ctx.beginPath();
      ctx.moveTo(x,y);ctx.lineTo(endX-20,endY);ctx.lineTo(endX,endY);ctx.stroke();
      ctx.fillStyle='#f38054';ctx.fillRect(x-2,y-2,4,4);
    }
  }
  function animate(now){
    frame=0;
    if(document.hidden)return;
    const elapsed=now-last;
    if(!last || elapsed>=1000/(width<760?28:35) || !motion){
      const dt=Math.min(.09,(elapsed||32)/1000);last=now;
      const ease=motion?1-Math.exp(-dt*9):1;
      opening=motion?Math.max(0,opening-dt*.72):0;
      scene=mix(scene,targetScene,ease);lookX=mix(lookX,mouseX,ease);lookY=mix(lookY,mouseY,ease);
      modeBlend=mix(modeBlend,mode,ease);
      pilotMix=mix(pilotMix,pilot?1:0,ease);smoothDrive=mix(smoothDrive,drive,ease);
      if(motion){time+=dt*(.2+smoothDrive*2);burst=Math.max(0,burst-dt*.69);}
      draw();
    }
    if(motion) redraw();
  }
  function redraw(){if(!frame&&!document.hidden)frame=requestAnimationFrame(animate);}
  function pulse(){
    const now=performance.now();if(now-lastPulse<250)return;lastPulse=now;
    if(motion) burst=1;
    redraw();
  }
  function pointer(e){mouseX=clamp(e.clientX/width*2-1,-1,1);mouseY=clamp(e.clientY/height*2-1,-1,1);}
  function setMotion(value){motion=value;last=0;burst=0;redraw();}
  addEventListener('pointermove',pointer,{passive:true});
  addEventListener('pointerout',e=>{if(!e.relatedTarget)mouseX=mouseY=0;},{passive:true});
  addEventListener('click',e=>{
    if(e.defaultPrevented || e.target.closest?.('button,a,input,select,textarea,details,dialog'))return;
    if (window.getSelection()?.isCollapsed!==false)pulse();
  });
  addEventListener('stage-pilot',e=>{if(typeof e.detail==='boolean'){pilot=e.detail;redraw();}});
  addEventListener('stage-drive',e=>{if(Number.isFinite(e.detail)){drive=clamp(e.detail,0,1);redraw();}});
  addEventListener('stage-pulse',pulse);
  addEventListener('stage-mode',e=>{if(Number.isFinite(e.detail)){mode=clamp(e.detail,0,2);redraw();}});
  addEventListener('stage-motion',e=>{if(typeof e.detail==='boolean'){motionOverride=e.detail;setMotion(e.detail);}});
  motionPref.addEventListener('change',()=>setMotion(motionOverride??!motionPref.matches));
  addEventListener('scroll',onScroll,{passive:true});
  addEventListener('resize',measure,{passive:true});
  document.addEventListener('visibilitychange',()=>{last=0;redraw();});
  if(window.ResizeObserver) new ResizeObserver(measure).observe(document.body);
  document.fonts?.ready.then(measure);
  measure();
})();
