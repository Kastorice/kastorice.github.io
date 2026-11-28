(() => {
  const bench = document.querySelector('.workbench');
  const canvas = bench.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const probe = bench.querySelector('.probe');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const heights = [[1,1,2,2,1,1],[1,2,2,3,2,1],[2,2,3,4,3,2],[2,3,4,5,3,2],[1,2,3,3,2,1],[1,1,2,2,1,1]];
  const blocks = [];
  heights.forEach((row,x) => row.forEach((h,z) => {
    for (let y=0; y<h; y++) blocks.push({x,y,z});
  }));
  const materials = ['stone', 'andesite', 'tuff', 'granite', 'redstone'];
  const ink = '#242721';
  let angle = Math.PI/4, targetAngle = angle, spread = 0, exploded = false;
  let frame = 0, pointer = null, drag = null, scrollLift = 0;
  let boot = motion.matches ? 1 : 0;
  const stage = bench.querySelector('.viewport');
  bench.querySelector('img').hidden = true;
  canvas.hidden = probe.hidden = bench.querySelector('.controls').hidden = false;

  function render() {
    frame = 0;
    const {width,height} = stage.getBoundingClientRect();
    if (!width || !height) return;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    const w = Math.round(width*ratio), h = Math.round(height*ratio);
    if (canvas.width !== w || canvas.height !== h) { canvas.width=w; canvas.height=h; }
    ctx.setTransform(w/width,0,0,h/height,0,0);
    ctx.clearRect(0,0,width,height);
    const goal = exploded ? 1 : scrollLift;
    const ease = motion.matches ? 1 : .16;
    angle += (targetAngle-angle)*ease;
    spread += (goal-spread)*ease;
    boot += (1-boot)*(motion.matches ? 1 : .085);
    const scale = Math.min(width/10.3,height/9.7);
    const c = Math.cos(angle), s = Math.sin(angle);
    function project(x,y,z) {
      x -= 3; z -= 3;
      return [width/2+(x*c-z*s)*scale, height*.71+((x*s+z*c)*.47-y*.77)*scale];
    }
    function line(points,color,fill) {
      const path = new Path2D();
      points.forEach(([x,y],i)=> i ? path.lineTo(x,y) : path.moveTo(x,y));
      if (fill) { path.closePath(); ctx.fillStyle=fill; ctx.fill(path); }
      ctx.strokeStyle=color; ctx.stroke(path);
      return path;
    }
    ctx.lineWidth=.8;
    for(let i=-1;i<=7;i++) {
      line([project(i,-.16,-1),project(i,-.16,7)],'#888e785d');
      line([project(-1,-.16,i),project(7,-.16,i)],'#888e785d');
    }
    const ordered = blocks.slice().sort((a,b)=> (a.x-b.x)*s+(a.z-b.z)*c+(a.y-b.y)*2);
    let hit = null;
    const faces=[];
    for (const block of ordered) {
      const {x,y,z}=block;
      const base=y*(1+.7*spread)+(1-boot)*(y+1)*.7;
      const p=(dx,dy,dz)=>project(x+dx,base+dy,z+dz);
      const xf=s>=0 ? 1 : 0, zf=c>=0 ? 1 : 0;
      const crown=y===4;
      const facets=[
        [[p(xf,0,0),p(xf,0,1),p(xf,1,1),p(xf,1,0)],crown?'#ad3729':'#aaa698'],
        [[p(0,0,zf),p(1,0,zf),p(1,1,zf),p(0,1,zf)],crown?'#db5136':'#d2cbbb'],
        [[p(0,1,0),p(1,1,0),p(1,1,1),p(0,1,1)],crown?'#fa7150':'#f4eddb']
      ];
      for(const [points,color] of facets) {
        const path=line(points,ink,color);
        faces.push({block,path,color});
        if(pointer && ctx.isPointInPath(path,pointer.x*w/width,pointer.y*h/height)) hit=block;
      }
    }
    if(hit) {
      // Repaint in depth order so neighboring blocks still occlude the selected faces.
      for(const face of faces) {
        ctx.fillStyle=face.block===hit?'#f39b61':face.color;
        ctx.fill(face.path);ctx.strokeStyle=ink;ctx.stroke(face.path);
      }
    }
    const b=hit || {x:3,y:4,z:3};
    const label='block('+[b.x,b.y,b.z].join(', ')+') · '+materials[b.y];
    if(probe.textContent!==label) probe.textContent=label;
    if(Math.abs(angle-targetAngle)>.001 || Math.abs(spread-goal)>.001 || boot<.999) schedule();
  }
  function schedule(){ if(!frame) frame=requestAnimationFrame(render); }
  function rotate(){ targetAngle+=Math.PI/4; schedule(); }
  const split=bench.querySelector('#explode');
  function toggle(){exploded=!exploded; split.setAttribute('aria-pressed',String(exploded)); schedule();}
  bench.querySelector('#rotate').onclick=rotate;
  split.onclick=toggle;
  canvas.onpointerdown=e=>{drag={id:e.pointerId,x:e.clientX,angle:targetAngle};canvas.setPointerCapture(e.pointerId);};
  canvas.onpointermove=e=>{
    const r=canvas.getBoundingClientRect();
    pointer={x:e.clientX-r.left,y:e.clientY-r.top};
    if(drag?.id===e.pointerId) targetAngle=drag.angle+(e.clientX-drag.x)*.014;
    schedule();
  };
  canvas.onlostpointercapture=()=>{drag=null;pointer=null;schedule();};
  canvas.onpointerleave=()=>{pointer=null;schedule();};
  function scroll(){
    scrollLift=motion.matches ? 0 : Math.min(.65,scrollY/Math.max(innerHeight,1));
    if(stage.getBoundingClientRect().bottom>0) schedule();
  }
  window.addEventListener('scroll',scroll,{passive:true});
  motion.addEventListener('change',scroll);
  new ResizeObserver(schedule).observe(stage);
  const form=bench.querySelector('form'), shell=bench.querySelector('#shell');
  const input=form.querySelector('input'), reply=form.querySelector('output');
  shell.onclick=()=>{
    form.hidden=!form.hidden;shell.setAttribute('aria-expanded',String(!form.hidden));
    if(!form.hidden)input.focus();
  };
  form.onkeydown=e=>{if(e.key==='Escape'){shell.click();shell.focus();}};
  form.onsubmit=e=>{
    e.preventDefault();
    const command=input.value.trim().toLowerCase();
    const commands={
      help:()=> 'rotate 旋转 / split 拆解或合拢 / stats 地形数据 / reset 复位',
      rotate:()=>{rotate();return '视角已旋转 45°';},
      split:()=>{toggle();return exploded?'已切换到分层视图':'已切换到地形视图';},
      stats:()=> blocks.length+' 个方块 · 6 × 6 · 最高 5 层',
      reset:()=>{targetAngle=Math.PI/4;exploded=false;split.setAttribute('aria-pressed','false');schedule();return '视角已复位';}
    };
    reply.textContent=Object.hasOwn(commands,command)?commands[command]():'未知命令。输入 help 查看命令。';
    input.select();
  };
  scroll();
})();